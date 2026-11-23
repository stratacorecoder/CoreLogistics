import { formatDuration, humanize, type Driver, type Site, type Trip } from "@corelogistics/contracts";
import { Empty, fmtTime, fromNow, type Refs } from "@corelogistics/ui";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef } from "react";

const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function escapeHtml(text: string): string {
  return text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function haversineKm(a: [number, number], b: [number, number]): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function curvedLeg(a: [number, number], b: [number, number], offsetFactor = 0.08): [number, number][] {
  const dLat = b[0] - a[0];
  const dLng = b[1] - a[1];
  const midLat = (a[0] + b[0]) / 2 - dLng * offsetFactor;
  const midLng = (a[1] + b[1]) / 2 + dLat * offsetFactor;
  const pts: [number, number][] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24;
    const u = 1 - t;
    pts.push([
      u * u * a[0] + 2 * u * t * midLat + t * t * b[0],
      u * u * a[1] + 2 * u * t * midLng + t * t * b[1],
    ]);
  }
  return pts;
}

function shortSiteLabel(site: Site): string {
  if (site.name.length <= 22) return site.name;
  return site.name.replace("Distribution Center", "DC");
}

export interface RouteMetrics {
  sites: Site[];
  siteById: Map<string, Site>;
  routeSites: Site[];
  routeDistanceKm: number;
  legProgressPct: number;
  nextStopSite: Site | null;
  mapsUrl: string | null;
  detentionMinutes: number | null;
}

/** Computes shared route sites, Haversine distance, progress percentage, and external Maps deep-link. */
export function useRouteMetrics(trip: Trip | null, driver: Driver, refs: Refs, now: number): RouteMetrics {
  const sites = useMemo(
    () => (refs.sites ?? []).filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lng)),
    [refs.sites],
  );
  const siteById = useMemo(() => new Map(sites.map((s) => [s.id, s])), [sites]);

  const routeSites = useMemo(() => {
    if (!trip) {
      const home = driver.homeSiteId ? siteById.get(driver.homeSiteId) : undefined;
      return home ? [home] : [];
    }
    const list: Site[] = [];
    const orig = siteById.get(trip.originSiteId);
    if (orig) list.push(orig);
    for (const s of trip.stops) {
      const stopSite = siteById.get(s.siteId);
      if (stopSite) list.push(stopSite);
    }
    const dest = siteById.get(trip.destinationSiteId);
    if (dest) list.push(dest);
    return list;
  }, [trip, driver.homeSiteId, siteById]);

  const routeDistanceKm = useMemo(() => {
    if (routeSites.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < routeSites.length - 1; i++) {
      const a = routeSites[i]!;
      const b = routeSites[i + 1]!;
      total += haversineKm([a.lat, a.lng], [b.lat, b.lng]);
    }
    return total;
  }, [routeSites]);

  const nextStopSite = useMemo(() => {
    if (!trip) {
      return driver.homeSiteId ? siteById.get(driver.homeSiteId) ?? null : null;
    }
    if (trip.status === "arrived") return siteById.get(trip.destinationSiteId) ?? null;
    const openStop = trip.status === "in_transit" ? trip.stops.find((s) => !s.departedAt) : undefined;
    if (openStop) return siteById.get(openStop.siteId) ?? null;
    return siteById.get(trip.destinationSiteId) ?? null;
  }, [trip, driver.homeSiteId, siteById]);

  const legProgressPct = useMemo(() => {
    if (!trip) return 0;
    if (trip.status === "arrived" || trip.status === "completed") return 100;
    if (trip.status === "planned") return 5;
    if (trip.status === "dispatched") return 15;
    const start = Date.parse(trip.actualDeparture ?? trip.plannedDeparture);
    const end = Date.parse(trip.etaAt ?? trip.plannedArrival);
    if (end <= start) return 55;
    return Math.round(Math.max(18, Math.min(95, ((now - start) / (end - start)) * 100)));
  }, [trip, now]);

  const detentionMinutes = useMemo(() => {
    if (!trip || trip.status !== "arrived" || !trip.actualArrival) return null;
    const arrivedMs = Date.parse(trip.actualArrival);
    if (!Number.isFinite(arrivedMs)) return null;
    return Math.max(0, Math.round((now - arrivedMs) / 60_000));
  }, [trip, now]);

  const mapsUrl = nextStopSite
    ? `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${nextStopSite.lat},${nextStopSite.lng}`)}&travelmode=driving`
    : null;

  return {
    sites,
    siteById,
    routeSites,
    routeDistanceKm,
    legProgressPct,
    nextStopSite,
    mapsUrl,
    detentionMinutes,
  };
}

/** Real Leaflet + OpenStreetMap route map with site geofences, route polyline, and vehicle marker. */
export function DriverRouteMap({
  trip,
  later,
  metrics,
  refs,
  now,
}: {
  trip: Trip | null;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
}) {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const { sites, siteById, routeSites } = metrics;

  const fitRoute = useCallback(() => {
    const map = mapRef.current;
    const host = mapHostRef.current;
    if (!map || !host || host.clientWidth === 0 || host.clientHeight === 0) return;
    if (routeSites.length >= 2) {
      map.fitBounds(L.latLngBounds(routeSites.map((s) => [s.lat, s.lng] as [number, number])), {
        padding: [54, 54],
        maxZoom: 13,
      });
      return;
    }
    if (routeSites.length === 1) {
      map.setView([routeSites[0]!.lat, routeSites[0]!.lng], 12);
      return;
    }
    if (sites.length) {
      map.fitBounds(L.latLngBounds(sites.map((s) => [s.lat, s.lng] as [number, number])), {
        padding: [40, 40],
        maxZoom: 11,
      });
    }
  }, [routeSites, sites]);

  const fitRouteRef = useRef(fitRoute);
  fitRouteRef.current = fitRoute;

  useEffect(() => {
    const host = mapHostRef.current;
    if (!host || mapRef.current) return;
    const map = L.map(host, {
      center: [14.55, 121.02],
      zoom: 10,
      zoomControl: true,
      attributionControl: true,
    });
    L.tileLayer(OSM_TILES, {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    let wasZero = host.clientWidth === 0 || host.clientHeight === 0;
    const ro = new ResizeObserver((entries) => {
      const rect = entries[0]?.contentRect;
      map.invalidateSize();
      if (rect && rect.width > 0 && rect.height > 0 && wasZero) {
        wasZero = false;
        fitRouteRef.current();
      } else if (rect && (rect.width === 0 || rect.height === 0)) {
        wasZero = true;
      }
    });
    ro.observe(host);

    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) fitRoute();
  }, [trip?.id, fitRoute]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    later.forEach((t, idx) => {
      const orig = siteById.get(t.originSiteId);
      const dest = siteById.get(t.destinationSiteId);
      if (!orig || !dest) return;
      const pts = curvedLeg([orig.lat, orig.lng], [dest.lat, dest.lng], (idx % 2 === 0 ? 1 : -1) * 0.09);
      L.polyline(pts, {
        color: "#64748B",
        weight: 2,
        opacity: 0.4,
        dashArray: "5 6",
      }).addTo(group);
    });

    if (trip && routeSites.length >= 2) {
      const stroke = trip.status === "planned" ? "#64748B" : "#1D4ED8";
      const allPts: [number, number][] = [];
      for (let i = 0; i < routeSites.length - 1; i++) {
        const a = routeSites[i]!;
        const b = routeSites[i + 1]!;
        const segPts = curvedLeg([a.lat, a.lng], [b.lat, b.lng], 0.08);
        allPts.push(...(i === 0 ? segPts : segPts.slice(1)));
      }
      L.polyline(allPts, {
        color: stroke,
        weight: 4.5,
        opacity: 0.92,
        dashArray: trip.status === "planned" ? "7 7" : undefined,
      }).addTo(group);

      const veh = trip.vehicleId ? refs.vehicleById.get(trip.vehicleId) : undefined;
      let truckPos: [number, number] | null = null;
      if (veh?.lastLat != null && veh?.lastLng != null && trip.status === "in_transit") {
        truckPos = [veh.lastLat, veh.lastLng];
      } else if (trip.status === "in_transit" && allPts.length > 0) {
        const start = Date.parse(trip.actualDeparture ?? trip.plannedDeparture);
        const end = Date.parse(trip.etaAt ?? trip.plannedArrival);
        const u = end > start ? Math.max(0.12, Math.min(0.88, (now - start) / (end - start))) : 0.5;
        const ptIdx = Math.min(allPts.length - 1, Math.max(0, Math.round(u * (allPts.length - 1))));
        truckPos = allPts[ptIdx] ?? null;
      }

      if (truckPos) {
        const plateText = escapeHtml(veh?.plate ?? trip.code);
        const badgeText = trip.delayed ? `${formatDuration(trip.delayMinutes)} late` : escapeHtml(humanize(trip.status));
        L.marker(truckPos, {
          icon: L.divIcon({
            className: "leaflet-cl-reset",
            html: `<div class="drv-map-truck${trip.delayed ? " is-delayed" : ""}">
              <span class="drv-map-truck-dot"></span>
              <span class="drv-map-truck-plate">${plateText}</span>
              <span class="drv-map-truck-tag">${badgeText}</span>
            </div>`,
            iconSize: [0, 0],
            iconAnchor: [0, 0],
          }),
          zIndexOffset: 900,
        }).addTo(group);
      }
    }

    routeSites.forEach((site, idx) => {
      const isOrigin = idx === 0;
      const isDest = idx === routeSites.length - 1 && routeSites.length > 1;
      const stopMeta = trip
        ? isOrigin
          ? trip.actualDeparture
            ? `left ${fmtTime(trip.actualDeparture)}`
            : `planned ${fmtTime(trip.plannedDeparture)}`
          : isDest
            ? trip.actualArrival
              ? `arrived ${fmtTime(trip.actualArrival)}`
              : trip.etaAt && trip.status === "in_transit"
                ? `ETA ${fmtTime(trip.etaAt)} (${fromNow(trip.etaAt, now)})`
                : `window ${fmtTime(trip.plannedArrival)}`
            : "stop"
        : site.code;

      if (isDest || !trip) {
        L.circle([site.lat, site.lng], {
          radius: site.geofenceM,
          color: "#1D4ED8",
          weight: 1.5,
          opacity: 0.65,
          fillColor: "#DBEAFE",
          fillOpacity: 0.25,
          dashArray: "4 4",
        }).addTo(group);
      }

      const pinClass = isDest ? "drv-map-pin is-dest" : "drv-map-pin is-origin";
      const labelPlacement = isDest ? "is-above" : "is-below";
      L.marker([site.lat, site.lng], {
        icon: L.divIcon({
          className: "leaflet-cl-reset",
          html: `<div class="${pinClass} ${labelPlacement}">
            <span class="drv-map-dot"></span>
            <span class="drv-map-label">${escapeHtml(shortSiteLabel(site))} · ${escapeHtml(stopMeta)}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: isDest ? 800 : 700,
      }).addTo(group);
    });
  }, [trip, later, routeSites, siteById, refs.vehicleById, now]);

  if (!sites.length) {
    return <Empty>No site coordinates available yet.</Empty>;
  }

  return (
    <div className="drv-map-stage">
      <div ref={mapHostRef} className="drv-leaflet-host" aria-label="Route map" />
      <button type="button" className="drv-map-fit-btn" onClick={fitRoute} aria-label="Center map on route" title="Fit route">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M15 3h6v6" />
          <path d="M9 21H3v-6" />
          <path d="M21 3l-7 7" />
          <path d="M3 21l7-7" />
        </svg>
      </button>
    </div>
  );
}

/** Tablet route panel with header telemetry, solid blue Navigate button, and full-height real map. */
export function DriverRoutePanel({
  trip,
  later,
  metrics,
  refs,
  now,
}: {
  trip: Trip | null;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
}) {
  const { routeDistanceKm, legProgressPct, mapsUrl } = metrics;

  return (
    <section className="drv-card drv-route-panel" aria-label="Route map and navigation">
      <div className="drv-route-panel-head">
        <div>
          <h2 className="drv-section-title">Route</h2>
          <p className="drv-route-sub">
            {routeDistanceKm > 0 ? `${routeDistanceKm.toFixed(1)} km` : "Direct leg"}
            {trip ? ` · ${legProgressPct}% done` : " · Standby"}
          </p>
        </div>
        {mapsUrl ? (
          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="drv-btn drv-btn-primary drv-nav-solid"
          >
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polygon points="3 11 22 2 13 21 11 13 3 11" />
            </svg>
            <span>Navigate</span>
          </a>
        ) : (
          <button type="button" className="drv-btn drv-btn-primary drv-nav-solid" disabled>
            <span>Navigate</span>
          </button>
        )}
      </div>
      <div className="drv-route-panel-map">
        <DriverRouteMap trip={trip} later={later} metrics={metrics} refs={refs} now={now} />
      </div>
    </section>
  );
}
