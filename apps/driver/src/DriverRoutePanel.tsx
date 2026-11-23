import { formatDuration, humanize, type Driver, type Site, type Trip } from "@corelogistics/contracts";
import { Empty, fmtTime, fromNow, type Refs } from "@corelogistics/ui";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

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

function formatStepDistance(meters: number): string {
  if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
  return `${Math.max(10, Math.round(meters / 10) * 10)} m`;
}

export interface NavStep {
  instruction: string;
  distanceM: number;
  maneuverType: string;
  modifier?: string;
}

export interface RoadRoute {
  coords: [number, number][];
  distanceKm: number;
  durationMin: number;
  steps: NavStep[];
  loading: boolean;
}

function formatOsrmStep(step: {
  name?: string;
  distance?: number;
  maneuver?: { type?: string; modifier?: string };
}): NavStep {
  const type = step.maneuver?.type ?? "continue";
  const mod = step.maneuver?.modifier;
  const road = step.name?.trim();
  const distanceM = Math.round(step.distance ?? 0);

  if (type === "arrive") {
    return { instruction: "Arrive at destination", distanceM, maneuverType: type, modifier: mod };
  }
  if (type === "depart") {
    return {
      instruction: road ? `Head ${mod ?? "out"} on ${road}` : "Start route",
      distanceM,
      maneuverType: type,
      modifier: mod,
    };
  }
  if (type === "roundabout" || type === "rotary") {
    return {
      instruction: road ? `Take roundabout onto ${road}` : "Enter roundabout",
      distanceM,
      maneuverType: type,
      modifier: mod,
    };
  }
  const action = mod ? `${humanize(type)} ${mod}` : humanize(type);
  return {
    instruction: road ? `${action} onto ${road}` : action,
    distanceM,
    maneuverType: type,
    modifier: mod,
  };
}

/** Fetches real road geometry and turn-by-turn steps from OSRM when in-app navigation is active. */
export function useRoadRoute(
  from: [number, number] | null,
  to: [number, number] | null,
  enabled: boolean,
): RoadRoute {
  const [route, setRoute] = useState<RoadRoute>({
    coords: [],
    distanceKm: 0,
    durationMin: 0,
    steps: [],
    loading: false,
  });

  const fromKey = from ? `${from[0].toFixed(4)},${from[1].toFixed(4)}` : "";
  const toKey = to ? `${to[0].toFixed(4)},${to[1].toFixed(4)}` : "";

  useEffect(() => {
    if (!enabled || !from || !to) {
      setRoute({ coords: [], distanceKm: 0, durationMin: 0, steps: [], loading: false });
      return;
    }

    const controller = new AbortController();
    setRoute((prev) => ({ ...prev, loading: true }));

    const url = `https://router.project-osrm.org/route/v1/driving/${from[1]},${from[0]};${to[1]},${to[0]}?overview=full&geometries=geojson&steps=true`;
    fetch(url, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`OSRM ${res.status}`))))
      .then((json: {
        routes?: Array<{
          distance?: number;
          duration?: number;
          geometry?: { coordinates?: [number, number][] };
          legs?: Array<{
            steps?: Array<{ name?: string; distance?: number; maneuver?: { type?: string; modifier?: string } }>;
          }>;
        }>;
      }) => {
        const best = json.routes?.[0];
        const rawCoords = best?.geometry?.coordinates ?? [];
        const coords = rawCoords.map(([lng, lat]) => [lat, lng] as [number, number]);
        const rawSteps = best?.legs?.[0]?.steps ?? [];
        const steps = rawSteps.map(formatOsrmStep);
        setRoute({
          coords,
          distanceKm: best?.distance ? best.distance / 1000 : haversineKm(from, to),
          durationMin: best?.duration ? Math.max(1, Math.round(best.duration / 60)) : Math.max(1, Math.round((haversineKm(from, to) / 40) * 60)),
          steps,
          loading: false,
        });
      })
      .catch((err: unknown) => {
        if ((err as { name?: string })?.name === "AbortError") return;
        const dist = haversineKm(from, to);
        setRoute({
          coords: curvedLeg(from, to, 0.05),
          distanceKm: dist,
          durationMin: Math.max(1, Math.round((dist / 40) * 60)),
          steps: [
            {
              instruction: "Proceed along corridor to destination",
              distanceM: Math.round(dist * 1000),
              maneuverType: "continue",
            },
          ],
          loading: false,
        });
      });

    return () => controller.abort();
  }, [enabled, fromKey, toKey]);

  return route;
}

export interface RouteMetrics {
  sites: Site[];
  siteById: Map<string, Site>;
  routeSites: Site[];
  routeDistanceKm: number;
  legProgressPct: number;
  nextStopSite: Site | null;
  detentionMinutes: number | null;
}

/** Computes shared route sites, Haversine distance, progress percentage, and detention timer. */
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

  return {
    sites,
    siteById,
    routeSites,
    routeDistanceKm,
    legProgressPct,
    nextStopSite,
    detentionMinutes,
  };
}

function TurnDirectionIcon({ modifier, type }: { modifier?: string; type: string }) {
  if (type === "arrive") {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>
    );
  }
  if (modifier?.includes("left")) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="9 14 4 9 9 4" />
        <path d="M20 20v-7a4 4 0 0 0-4-4H4" />
      </svg>
    );
  }
  if (modifier?.includes("right")) {
    return (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <polyline points="15 14 20 9 15 4" />
        <path d="M4 20v-7a4 4 0 0 1 4-4h12" />
      </svg>
    );
  }
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="12" y1="19" x2="12" y2="5" />
      <polyline points="5 12 12 5 19 12" />
    </svg>
  );
}

/** High-contrast turn-by-turn instruction banner shown during in-app navigation. */
export function TurnByTurnBanner({
  roadRoute,
  destinationName,
  fallbackDistanceKm,
}: {
  roadRoute: RoadRoute;
  destinationName: string;
  fallbackDistanceKm: number;
}) {
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
  }, [roadRoute.steps.length, destinationName]);

  const steps = roadRoute.steps;
  const activeStep = steps[stepIdx] ?? {
    instruction: roadRoute.loading ? `Calculating route to ${destinationName}…` : `Head toward ${destinationName}`,
    distanceM: Math.round(fallbackDistanceKm * 1000),
    maneuverType: "depart",
  };

  return (
    <div className="drv-nav-banner" role="region" aria-label="Turn-by-turn navigation">
      <div className="drv-nav-banner-main">
        <span className="drv-nav-turn-icon">
          <TurnDirectionIcon modifier={activeStep.modifier} type={activeStep.maneuverType} />
        </span>
        <div className="drv-nav-banner-copy">
          <strong className="drv-nav-instruction">{activeStep.instruction}</strong>
          <span className="drv-nav-meta">
            {activeStep.distanceM > 0 ? `${formatStepDistance(activeStep.distanceM)}` : ""}
            {roadRoute.distanceKm > 0 ? ` · ${roadRoute.distanceKm.toFixed(1)} km total` : ""}
            {roadRoute.durationMin > 0 ? ` · ~${formatDuration(roadRoute.durationMin)}` : ""}
          </span>
        </div>
      </div>
      {steps.length > 1 ? (
        <div className="drv-nav-step-controls">
          <button
            type="button"
            className="drv-nav-step-btn"
            disabled={stepIdx === 0}
            onClick={() => setStepIdx((i) => Math.max(0, i - 1))}
            aria-label="Previous turn instruction"
          >
            Prev
          </button>
          <span className="drv-nav-step-count">
            {stepIdx + 1}/{steps.length}
          </span>
          <button
            type="button"
            className="drv-nav-step-btn"
            disabled={stepIdx >= steps.length - 1}
            onClick={() => setStepIdx((i) => Math.min(steps.length - 1, i + 1))}
            aria-label="Next turn instruction"
          >
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}

/** Real Leaflet + OpenStreetMap route map with site geofences, road/corridor polyline, and vehicle marker. */
export function DriverRouteMap({
  trip,
  later,
  metrics,
  refs,
  now,
  navigating = false,
  livePos = null,
  roadCoords = [],
}: {
  trip: Trip | null;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
  navigating?: boolean;
  livePos?: [number, number] | null;
  roadCoords?: [number, number][];
}) {
  const mapHostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const { sites, siteById, routeSites } = metrics;

  const fitRoute = useCallback(() => {
    const map = mapRef.current;
    const host = mapHostRef.current;
    if (!map || !host || !host.isConnected || host.clientWidth === 0 || host.clientHeight === 0) return;

    if (navigating && roadCoords.length >= 2) {
      map.fitBounds(L.latLngBounds(roadCoords), { padding: [46, 46], maxZoom: 15, animate: false });
      return;
    }
    if (navigating && livePos && metrics.nextStopSite) {
      map.fitBounds(L.latLngBounds([livePos, [metrics.nextStopSite.lat, metrics.nextStopSite.lng]]), {
        padding: [48, 48],
        maxZoom: 15,
        animate: false,
      });
      return;
    }
    if (routeSites.length >= 2) {
      map.fitBounds(L.latLngBounds(routeSites.map((s) => [s.lat, s.lng] as [number, number])), {
        padding: [54, 54],
        maxZoom: 13,
        animate: false,
      });
      return;
    }
    if (routeSites.length === 1) {
      map.setView([routeSites[0]!.lat, routeSites[0]!.lng], 12, { animate: false });
      return;
    }
    if (sites.length) {
      map.fitBounds(L.latLngBounds(sites.map((s) => [s.lat, s.lng] as [number, number])), {
        padding: [40, 40],
        maxZoom: 11,
        animate: false,
      });
    }
  }, [navigating, roadCoords, livePos, metrics.nextStopSite, routeSites, sites]);

  const fitRouteRef = useRef(fitRoute);
  fitRouteRef.current = fitRoute;

  useEffect(() => {
    const host = mapHostRef.current;
    if (!host || mapRef.current) return;
    let disposed = false;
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
      if (disposed) return;
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) {
        wasZero = true;
        return;
      }
      map.invalidateSize({ animate: false });
      if (wasZero) {
        wasZero = false;
        fitRouteRef.current();
      }
    });
    ro.observe(host);

    return () => {
      disposed = true;
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (mapRef.current) fitRoute();
  }, [trip?.id, navigating, roadCoords.length, fitRoute]);

  useEffect(() => {
    const group = layerRef.current;
    if (!group) return;
    group.clearLayers();

    if (!navigating) {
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
    }

    if (navigating && roadCoords.length >= 2) {
      L.polyline(roadCoords, {
        color: "#1D4ED8",
        weight: 5,
        opacity: 0.95,
      }).addTo(group);
    } else if (trip && routeSites.length >= 2) {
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
    }

    const veh = trip?.vehicleId ? refs.vehicleById.get(trip.vehicleId) : undefined;
    const activePos: [number, number] | null = livePos
      ? livePos
      : veh?.lastLat != null && veh?.lastLng != null && (navigating || trip?.status === "in_transit")
        ? [veh.lastLat, veh.lastLng]
        : navigating && routeSites[0]
          ? [routeSites[0].lat, routeSites[0].lng]
          : null;

    if (activePos && trip) {
      const plateText = escapeHtml(veh?.plate ?? trip.code);
      const badgeText = navigating
        ? "GPS"
        : trip.delayed
          ? `${formatDuration(trip.delayMinutes)} late`
          : escapeHtml(humanize(trip.status));
      L.marker(activePos, {
        icon: L.divIcon({
          className: "leaflet-cl-reset",
          html: `<div class="drv-map-truck${!navigating && trip.delayed ? " is-delayed" : ""}">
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
  }, [trip, later, routeSites, siteById, refs.vehicleById, now, navigating, livePos, roadCoords]);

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

/** Tablet route panel with header telemetry, in-app Navigate toggle, and full-height real map. */
export function DriverRoutePanel({
  trip,
  later,
  metrics,
  refs,
  now,
  navigating,
  livePos,
  roadRoute,
  onToggleNavigate,
}: {
  trip: Trip | null;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
  navigating: boolean;
  livePos: [number, number] | null;
  roadRoute: RoadRoute;
  onToggleNavigate: () => void;
}) {
  const { routeDistanceKm, legProgressPct, nextStopSite } = metrics;
  const distDisplay = navigating && roadRoute.distanceKm > 0 ? roadRoute.distanceKm : routeDistanceKm;

  return (
    <section className="drv-card drv-route-panel" aria-label="Route map and navigation">
      <div className="drv-route-panel-head">
        <div>
          <h2 className="drv-section-title">{navigating ? "In-App Navigation" : "Route"}</h2>
          <p className="drv-route-sub">
            {distDisplay > 0 ? `${distDisplay.toFixed(1)} km` : "Direct leg"}
            {navigating && roadRoute.durationMin > 0
              ? ` · ~${formatDuration(roadRoute.durationMin)}`
              : trip
                ? ` · ${legProgressPct}% done`
                : " · Standby"}
          </p>
        </div>
        <button
          type="button"
          className={`drv-btn ${navigating ? "drv-btn-secondary" : "drv-btn-primary drv-nav-solid"}`}
          disabled={!nextStopSite}
          onClick={onToggleNavigate}
        >
          {navigating ? (
            <span>Stop navigation</span>
          ) : (
            <>
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <polygon points="3 11 22 2 13 21 11 13 3 11" />
              </svg>
              <span>Navigate</span>
            </>
          )}
        </button>
      </div>
      {navigating && nextStopSite ? (
        <TurnByTurnBanner
          roadRoute={roadRoute}
          destinationName={nextStopSite.name}
          fallbackDistanceKm={routeDistanceKm}
        />
      ) : null}
      <div className="drv-route-panel-map">
        <DriverRouteMap
          trip={trip}
          later={later}
          metrics={metrics}
          refs={refs}
          now={now}
          navigating={navigating}
          livePos={livePos}
          roadCoords={roadRoute.coords}
        />
      </div>
    </section>
  );
}
