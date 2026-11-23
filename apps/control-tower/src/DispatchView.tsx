import {
  humanize,
  TRIP_KINDS,
  type EventRecord,
  type Trip,
  type TripInput,
  type TripKind,
  type TripPatch,
  type TripStatus,
} from "@corelogistics/contracts";
import {
  api,
  buildTripJourney,
  ErrorNote,
  EventFeed,
  Field,
  issueReport,
  fmtDateTime,
  fromLocalInput,
  fromNow,
  JourneyRibbon,
  Modal,
  Pill,
  SendNudgeModal,
  toLocalInput,
  useAction,
  useApi,
  useNow,
  WaybillModal,
  type Refs,
} from "@corelogistics/ui";
import {
  ArrowDownLeft,
  ArrowRight,
  ArrowRightLeft,
  ArrowUpRight,
  BellRing,
  Calendar,
  CalendarClock,
  CheckCircle2,
  FileText,
  Clock,
  MapPin,
  Navigation,
  Plus,
  Search,
  Send,
  Truck,
  User,
  X,
  type LucideIcon,
} from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { NewSiteModal } from "./NewSiteModal";

const COLUMNS: Array<{
  status: TripStatus;
  label: string;
  icon: LucideIcon;
  color: string;
}> = [
  { status: "planned", label: "Planned", icon: CalendarClock, color: "var(--info)" },
  { status: "dispatched", label: "Dispatched", icon: Send, color: "var(--accent)" },
  { status: "in_transit", label: "In transit", icon: Truck, color: "var(--warn)" },
  { status: "arrived", label: "Arrived", icon: MapPin, color: "var(--ok)" },
  { status: "completed", label: "Completed", icon: CheckCircle2, color: "var(--muted)" },
];

export function DispatchView({
  refs,
  focus,
  onOpenDesigner,
}: {
  refs: Refs;
  focus?: { query: string; key: number } | null;
  onOpenDesigner?: (siteId: string) => void;
}) {
  const now = useNow(30_000);
  const isTripEvent = (e: EventRecord) =>
    e.type.startsWith("trip.") || e.type.startsWith("gate.") || e.type.startsWith("dock.") || e.type === "device.read";
  const active = useApi<Trip[]>("/trips?active=true&limit=300", { live: isTripEvent });
  const recent = useApi<Trip[]>("/trips?status=completed,cancelled&active=false&limit=20", {
    live: (e) => e.type === "trip.completed" || e.type === "trip.cancelled",
  });
  const issues = useApi<EventRecord[]>("/events?type=trip.issue&limit=80", {
    live: (e) => e.type === "trip.issue",
  });
  const [openId, setOpenId] = useState<string | null>(null);
  const [quickWaybillId, setQuickWaybillId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [addingDestination, setAddingDestination] = useState(false);
  const [filter, setFilter] = useState("");
  const appliedFocus = useRef<number | null>(null);
  const [quickFilter, setQuickFilter] = useState<
    "all" | "delayed" | "needs_assets" | "outbound" | "inbound" | "transfer"
  >("all");

  const all = useMemo(() => [...(active.data ?? []), ...(recent.data ?? [])], [active.data, recent.data]);
  const latestIssue = useMemo(() => {
    const byTrip = new Map<string, EventRecord>();
    for (const event of issues.data ?? []) {
      if (event.tripId && !byTrip.has(event.tripId)) byTrip.set(event.tripId, event);
    }
    return byTrip;
  }, [issues.data]);

  useEffect(() => {
    if (!focus?.query || appliedFocus.current === focus.key) return;
    setFilter(focus.query);
    const trip = all.find((t) => t.code === focus.query);
    if (trip || (active.data && recent.data)) {
      appliedFocus.current = focus.key;
      if (trip) setOpenId(trip.id);
    }
  }, [focus?.key, focus?.query, all, active.data, recent.data]);

  const delayedCount = useMemo(() => all.filter((t) => t.delayed).length, [all]);
  const needsAssetsCount = useMemo(() => all.filter((t) => !t.vehicleId || !t.driverId).length, [all]);
  const outboundCount = useMemo(() => all.filter((t) => t.kind === "outbound").length, [all]);
  const inboundCount = useMemo(() => all.filter((t) => t.kind === "inbound").length, [all]);
  const transferCount = useMemo(() => all.filter((t) => t.kind === "transfer").length, [all]);

  const visible = all.filter((t) => {
    if (quickFilter === "delayed" && !t.delayed) return false;
    if (quickFilter === "needs_assets" && t.vehicleId && t.driverId) return false;
    if (quickFilter === "outbound" && t.kind !== "outbound") return false;
    if (quickFilter === "inbound" && t.kind !== "inbound") return false;
    if (quickFilter === "transfer" && t.kind !== "transfer") return false;

    if (!filter) return true;
    const hay = `${t.code} ${refs.siteCode(t.originSiteId)} ${refs.siteCode(t.destinationSiteId)} ${refs.plate(t.vehicleId)} ${refs.driverName(t.driverId)}`;
    return hay.toLowerCase().includes(filter.toLowerCase());
  });

  const open = all.find((t) => t.id === openId) ?? null;

  return (
    <div className="page stack dispatch-page" style={{ display: "flex" }}>
      <div className="dispatch-toolbar">
        <div className="dispatch-search-box">
          <Search className="dispatch-search-icon" size={15} />
          <input
            className="dispatch-search-input"
            placeholder="Search trip, route, plate, driver…"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          />
          {filter ? (
            <button
              type="button"
              className="dispatch-clear-btn"
              onClick={() => setFilter("")}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          ) : null}
        </div>

        <div className="dispatch-filter-pills">
          <button
            type="button"
            className={`filter-chip ${quickFilter === "all" ? "is-active" : ""}`}
            onClick={() => setQuickFilter("all")}
          >
            <span>All Trips</span>
            <span className="chip-count">{all.length}</span>
          </button>
          <button
            type="button"
            className={`filter-chip chip-delayed ${quickFilter === "delayed" ? "is-active" : ""}`}
            onClick={() => setQuickFilter(quickFilter === "delayed" ? "all" : "delayed")}
          >
            <span className="dot dot-danger" />
            <span>Delayed</span>
            <span className="chip-count chip-count-danger">{delayedCount}</span>
          </button>
          <button
            type="button"
            className={`filter-chip chip-warn ${quickFilter === "needs_assets" ? "is-active" : ""}`}
            onClick={() => setQuickFilter(quickFilter === "needs_assets" ? "all" : "needs_assets")}
          >
            <span className="dot dot-warn" />
            <span>Needs Assets</span>
            <span className="chip-count chip-count-warn">{needsAssetsCount}</span>
          </button>
          <button
            type="button"
            className={`filter-chip ${quickFilter === "outbound" ? "is-active" : ""}`}
            onClick={() => setQuickFilter(quickFilter === "outbound" ? "all" : "outbound")}
          >
            <ArrowUpRight size={12} className="text-accent" />
            <span>Outbound</span>
            <span className="chip-count">{outboundCount}</span>
          </button>
          <button
            type="button"
            className={`filter-chip ${quickFilter === "inbound" ? "is-active" : ""}`}
            onClick={() => setQuickFilter(quickFilter === "inbound" ? "all" : "inbound")}
          >
            <ArrowDownLeft size={12} className="text-info" />
            <span>Inbound</span>
            <span className="chip-count">{inboundCount}</span>
          </button>
          <button
            type="button"
            className={`filter-chip ${quickFilter === "transfer" ? "is-active" : ""}`}
            onClick={() => setQuickFilter(quickFilter === "transfer" ? "all" : "transfer")}
          >
            <ArrowRightLeft size={12} className="text-violet" />
            <span>Transfer</span>
            <span className="chip-count">{transferCount}</span>
          </button>
        </div>

        <div className="dispatch-spacer" />

        <button type="button" className="btn btn-ghost" onClick={() => setAddingDestination(true)}>
          <MapPin size={15} />
          <span>Add destination</span>
        </button>

        <button className="btn btn-primary" onClick={() => setCreating(true)}>
          <Plus size={15} />
          <span>New trip</span>
        </button>
      </div>

      <ErrorNote error={active.error || recent.error} />

      {/* Connected Pipeline Track */}
      <div className="pipeline-scroll">
        <div className="pipeline-track-header">
          {COLUMNS.map((col, idx) => (
            <div key={col.status} className={`pipeline-header-stage stage-${col.status}`}>
              <div className="pipeline-header-title">
                <col.icon size={15} className="stage-icon" />
                <span>{col.label}</span>
              </div>
              {idx < COLUMNS.length - 1 && (
                <div className={`pipeline-header-connector connector-${col.status}`}>
                  <span className="connector-line" />
                  <ArrowRight size={13} className="connector-arrow" />
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Pipeline Board Grid */}
        <div className="pipeline-board-grid">
          {COLUMNS.map((col, idx) => {
            const trips = visible.filter((t) => t.status === col.status);
            const isLastCol = idx === COLUMNS.length - 1;
            return (
              <div key={col.status} className={`pipeline-stage-column stage-${col.status}`}>
                <div className={`pipeline-mobile-head stage-${col.status}`}>
                  <span className="pipeline-header-title">
                    <col.icon size={15} className="stage-icon" />
                    <span>{col.label}</span>
                  </span>
                  <span className="chip-count">{trips.length}</span>
                </div>
                <div className="pipeline-column-cards">
                {trips.length ? (
                  trips.map((t) => {
                    const hasMissingAssets = !t.vehicleId || !t.driverId;
                    const reportEvent = latestIssue.get(t.id);
                    const report = reportEvent ? issueReport(reportEvent) : null;
                    return (
                      <div key={t.id} className="pipeline-card-wrapper">
                        <div
                          className={`trip-card${t.delayed ? " is-delayed" : ""} stage-${col.status}`}
                          onClick={() => setOpenId(t.id)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              setOpenId(t.id);
                            }
                          }}
                          role="button"
                          tabIndex={0}
                        >
                          <div className="trip-card-header">
                            <span className="trip-code">{t.code}</span>
                            <div className="trip-badges">
                              {t.delayed ? (
                                <span className="badge-delayed">
                                  <Clock size={11} />
                                  <span>+{t.delayMinutes}m</span>
                                </span>
                              ) : null}
                              <span className={`badge-kind badge-${t.kind}`}>
                                {t.kind === "outbound" && <ArrowUpRight size={11} />}
                                {t.kind === "inbound" && <ArrowDownLeft size={11} />}
                                {t.kind === "transfer" && <ArrowRightLeft size={11} />}
                                <span>{humanize(t.kind)}</span>
                              </span>
                            </div>
                          </div>

                          {report ? (
                            <div className={`trip-report is-${report.tone}`}>
                              <span className="trip-report-kind">{humanize(report.kind)}</span>
                              <span className="trip-report-text">{report.text}</span>
                            </div>
                          ) : null}

                          <div className={`trip-route-row route-${col.status} kind-${t.kind}`}>
                            <span className="site-tag origin" title={refs.siteName(t.originSiteId)}>
                              {refs.siteCode(t.originSiteId)}
                            </span>
                            <div className="route-connector">
                              <span className="route-line" />
                              <ArrowRight size={11} className="route-arrow" />
                              {t.stops.length > 0 ? (
                                <span className="stops-badge" title={t.stops.map((s) => refs.siteCode(s.siteId)).join(", ")}>
                                  +{t.stops.length} step{t.stops.length > 1 ? "s" : ""}
                                </span>
                              ) : null}
                            </div>
                            <span className="site-tag destination" title={refs.siteName(t.destinationSiteId)}>
                              {refs.siteCode(t.destinationSiteId)}
                            </span>
                          </div>

                          <div className="trip-resources">
                            {hasMissingAssets ? (
                              <div className="resource-alert-box">
                                {!t.vehicleId && (
                                  <div className="resource-alert-item">
                                    <Truck size={12} className="alert-icon" />
                                    <span>⚠ Truck required</span>
                                  </div>
                                )}
                                {!t.driverId && (
                                  <div className="resource-alert-item">
                                    <User size={12} className="alert-icon" />
                                    <span>⚠ Driver unassigned</span>
                                  </div>
                                )}
                                {t.vehicleId && (
                                  <div className="resource-row">
                                    <Truck size={12} className="resource-icon" />
                                    <span className="resource-val">
                                      {refs.vehicleLabel(t.vehicleId)}
                                      {t.trailerId ? ` + ${refs.vehicleById.get(t.trailerId)?.code}` : ""}
                                    </span>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="trip-resources-normal">
                                <div className="resource-row">
                                  <Truck size={12} className="resource-icon" />
                                  <span className="resource-val">
                                    {refs.vehicleLabel(t.vehicleId)}
                                    {t.trailerId ? ` + ${refs.vehicleById.get(t.trailerId)?.code}` : ""}
                                  </span>
                                </div>
                                <div className="resource-row">
                                  <User size={12} className="resource-icon" />
                                  <span className="resource-val">
                                    {refs.driverName(t.driverId)}
                                    {(t.status === "in_transit" || t.status === "dispatched") &&
                                    t.vehicleId &&
                                    refs.vehicleById.get(t.vehicleId)?.lastLat != null ? (
                                      <span className="muted small"> · Live GPS</span>
                                    ) : null}
                                  </span>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className="trip-card-footer row-between" style={{ gap: 6 }}>
                            <span className="timing-readout">
                              {t.status === "in_transit" ? (
                                <>
                                  <Navigation size={11} className="timing-icon text-accent" />
                                  <span>ETA {fmtDateTime(t.etaAt)} · {fromNow(t.etaAt, now)}</span>
                                </>
                              ) : t.status === "completed" ? (
                                <>
                                  <CheckCircle2 size={11} className="timing-icon text-ok" />
                                  <span>Done {fmtDateTime(t.completedAt)}</span>
                                </>
                              ) : t.status === "arrived" ? (
                                <>
                                  <MapPin size={11} className="timing-icon text-ok" />
                                  <span>Arrived {fmtDateTime(t.actualArrival)}</span>
                                </>
                              ) : (
                                <>
                                  <Calendar size={11} className="timing-icon" />
                                  <span>Departs {fmtDateTime(t.plannedDeparture)} · {fromNow(t.plannedDeparture, now)}</span>
                                </>
                              )}
                            </span>
                            <button
                              type="button"
                              className="btn btn-ghost btn-sm"
                              style={{ padding: "2px 7px", fontSize: 11 }}
                              onClick={(e) => {
                                e.stopPropagation();
                                setQuickWaybillId(t.id);
                              }}
                              title="Open printable Waybill & e-POD"
                            >
                              <FileText size={11} /> Waybill
                            </button>
                          </div>
                        </div>

                        {!isLastCol && (
                          <div className="pipeline-flow-arrow" aria-hidden="true">
                            <ArrowRight size={13} />
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="empty-stage">No trips in this stage</div>
                )}
              </div>
            </div>
          );
        })}
        </div>
      </div>
      {open ? <TripModal trip={open} refs={refs} onClose={() => setOpenId(null)} /> : null}
      {quickWaybillId ? <WaybillModal tripId={quickWaybillId} onClose={() => setQuickWaybillId(null)} /> : null}
      {creating ? (
        <NewTripModal
          refs={refs}
          onClose={() => setCreating(false)}
          onCreated={(t) => {
            setCreating(false);
            setOpenId(t.id);
          }}
        />
      ) : null}
      {addingDestination ? (
        <NewSiteModal
          initialKind="customer"
          onClose={() => setAddingDestination(false)}
          onCreated={(site, openInDesigner) => {
            setAddingDestination(false);
            if (openInDesigner && onOpenDesigner) onOpenDesigner(site.id);
          }}
        />
      ) : null}
    </div>
  );
}

function AssetSelects({
  refs,
  value,
  onChange,
}: {
  refs: Refs;
  value: { vehicleId: string | null; trailerId: string | null; driverId: string | null };
  onChange: (v: { vehicleId: string | null; trailerId: string | null; driverId: string | null }) => void;
}) {
  const powered = (refs.vehicles ?? []).filter((v) => v.kind !== "trailer");
  const trailers = (refs.vehicles ?? []).filter((v) => v.kind === "trailer");
  return (
    <div className="form-2">
      <Field label="Vehicle">
        <select className="select" value={value.vehicleId ?? ""} onChange={(e) => onChange({ ...value, vehicleId: e.target.value || null })}>
          <option value="">— none —</option>
          {powered.map((v) => (
            <option key={v.id} value={v.id} disabled={v.status === "maintenance" || v.status === "inactive"}>
              {v.code} · {v.plate} · {Math.round(v.capacityKg / 1000)}t · {humanize(v.status)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Trailer">
        <select className="select" value={value.trailerId ?? ""} onChange={(e) => onChange({ ...value, trailerId: e.target.value || null })}>
          <option value="">— none —</option>
          {trailers.map((v) => (
            <option key={v.id} value={v.id}>
              {v.code} · {v.model} · {humanize(v.status)}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Driver">
        <select className="select" value={value.driverId ?? ""} onChange={(e) => onChange({ ...value, driverId: e.target.value || null })}>
          <option value="">— none —</option>
          {(refs.drivers ?? []).map((d) => (
            <option key={d.id} value={d.id} disabled={d.status === "off_duty"}>
              {d.name} · {d.licenseClass} · {humanize(d.status)}
            </option>
          ))}
        </select>
      </Field>
    </div>
  );
}

function TripLiveMap({ trip, refs }: { trip: Trip; refs: Refs }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);

  const origin = refs.siteById.get(trip.originSiteId);
  const dest = refs.siteById.get(trip.destinationSiteId);
  const veh = trip.vehicleId ? refs.vehicleById.get(trip.vehicleId) : undefined;
  const hasGps = veh?.lastLat != null && veh?.lastLng != null;

  useEffect(() => {
    const host = hostRef.current;
    if (!host || mapRef.current) return;
    let disposed = false;
    const map = L.map(host, {
      center: [dest?.lat ?? 14.55, dest?.lng ?? 121.02],
      zoom: 11,
      zoomControl: true,
      attributionControl: true,
    });
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    const group = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerRef.current = group;

    const ro = new ResizeObserver((entries) => {
      if (disposed) return;
      const rect = entries[0]?.contentRect;
      if (!rect || rect.width === 0 || rect.height === 0) return;
      map.invalidateSize({ animate: false });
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
    const map = mapRef.current;
    const group = layerRef.current;
    const host = hostRef.current;
    if (!map || !group || !host || host.clientWidth === 0) return;
    group.clearLayers();

    const points: [number, number][] = [];
    if (origin && Number.isFinite(origin.lat) && Number.isFinite(origin.lng)) {
      points.push([origin.lat, origin.lng]);
      L.circleMarker([origin.lat, origin.lng], {
        radius: 7,
        color: "#ffffff",
        weight: 2,
        fillColor: "#16a34a",
        fillOpacity: 1,
      })
        .bindTooltip(`${origin.code} · ${origin.name}`, { direction: "top" })
        .addTo(group);
    }
    for (const s of trip.stops) {
      const stopSite = refs.siteById.get(s.siteId);
      if (stopSite && Number.isFinite(stopSite.lat) && Number.isFinite(stopSite.lng)) {
        points.push([stopSite.lat, stopSite.lng]);
        L.circleMarker([stopSite.lat, stopSite.lng], {
          radius: 6,
          color: "#ffffff",
          weight: 2,
          fillColor: "#0066cc",
          fillOpacity: 1,
        })
          .bindTooltip(`${stopSite.code} · ${stopSite.name}`, { direction: "top" })
          .addTo(group);
      }
    }
    if (dest && Number.isFinite(dest.lat) && Number.isFinite(dest.lng)) {
      points.push([dest.lat, dest.lng]);
      L.circle([dest.lat, dest.lng], {
        radius: dest.geofenceM,
        color: "#0066cc",
        weight: 1.5,
        dashArray: "4 4",
        fillColor: "#0066cc",
        fillOpacity: 0.12,
      }).addTo(group);
      L.circleMarker([dest.lat, dest.lng], {
        radius: 8,
        color: "#0066cc",
        weight: 3,
        fillColor: "#ffffff",
        fillOpacity: 1,
      })
        .bindTooltip(`${dest.code} · ${dest.name}`, { direction: "top" })
        .addTo(group);
    }

    if (points.length >= 2) {
      L.polyline(points, { color: "#0066cc", weight: 3.5, opacity: 0.75, dashArray: trip.status === "dispatched" ? "6 6" : undefined }).addTo(group);
    }

    if (hasGps && veh.lastLat != null && veh.lastLng != null) {
      const gpsPt: [number, number] = [veh.lastLat, veh.lastLng];
      points.push(gpsPt);
      L.marker(gpsPt, {
        icon: L.divIcon({
          className: "leaflet-cl-reset",
          html: `<div class="net-truck-pin${trip.delayed ? " is-delayed" : ""} is-selected">
            <span class="net-truck-dot"></span>
            <span class="net-truck-plate">${veh.plate}</span>
            <span class="net-truck-tag">${refs.driverName(trip.driverId)}</span>
          </div>`,
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        }),
        zIndexOffset: 900,
      }).addTo(group);
    }

    if (points.length >= 2) {
      map.fitBounds(L.latLngBounds(points), { padding: [36, 36], maxZoom: 14, animate: false });
    } else if (points.length === 1) {
      map.setView(points[0]!, 13, { animate: false });
    }
  }, [trip, origin, dest, veh?.lastLat, veh?.lastLng, hasGps, refs]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <div className="row-between">
        <span className="small strong">Live Driver Location</span>
        <span className="small muted">
          {hasGps && veh
            ? `${veh.lastLat!.toFixed(4)}, ${veh.lastLng!.toFixed(4)} · ${fromNow(veh.lastSeenAt)}`
            : "Awaiting live GPS ping from driver"}
        </span>
      </div>
      <div style={{ height: 220, borderRadius: 12, overflow: "hidden", border: "1px solid var(--line)" }}>
        <div ref={hostRef} style={{ width: "100%", height: "100%" }} aria-label="Live driver location map" />
      </div>
    </div>
  );
}

function TripModal({ trip, refs, onClose }: { trip: Trip; refs: Refs; onClose: () => void }) {
  const events = useApi<EventRecord[]>(`/trips/${trip.id}/events`, { live: (e) => e.tripId === trip.id });
  const { busy, run } = useAction();
  const [nudging, setNudging] = useState(false);
  const [waybillOpen, setWaybillOpen] = useState(false);
  const editable = trip.status === "planned" || trip.status === "dispatched";
  const [assets, setAssets] = useState({ vehicleId: trip.vehicleId, trailerId: trip.trailerId, driverId: trip.driverId });
  const [dep, setDep] = useState(toLocalInput(trip.plannedDeparture));
  const [arr, setArr] = useState(toLocalInput(trip.plannedArrival));
  const dirty =
    assets.vehicleId !== trip.vehicleId ||
    assets.trailerId !== trip.trailerId ||
    assets.driverId !== trip.driverId ||
    dep !== toLocalInput(trip.plannedDeparture) ||
    arr !== toLocalInput(trip.plannedArrival);

  const act = (path: string, label: string) => run(() => api.post<Trip>(`/trips/${trip.id}/${path}`), `${trip.code} ${label}`);
  const photos = (events.data ?? [])
    .map((e) => ({ id: e.id, msg: e.message, src: typeof e.payload?.proofPhoto === "string" ? e.payload.proofPhoto : null }))
    .filter((p): p is { id: number; msg: string; src: string } => Boolean(p.src));

  return (
    <Modal title={`${trip.code} · ${refs.siteCode(trip.originSiteId)} → ${refs.siteCode(trip.destinationSiteId)}`} onClose={onClose}>
      <div className="row-between">
        <div className="row">
          <Pill value={trip.status} />
          <Pill tone="muted">{humanize(trip.kind)}</Pill>
          {trip.delayed ? <Pill tone="danger">{trip.delayMinutes} min late</Pill> : <Pill tone="ok">On time</Pill>}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setWaybillOpen(true)}>
            <FileText size={13} /> Waybill / e-POD
          </button>
          {trip.status !== "completed" && trip.status !== "cancelled" ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNudging(true)}>
              <BellRing size={13} /> Nudge driver
            </button>
          ) : null}
        </div>
      </div>
      <JourneyRibbon stages={buildTripJourney(trip, events.data ?? [], refs)} />
      {trip.status === "dispatched" || trip.status === "in_transit" || trip.status === "arrived" ? (
        <TripLiveMap trip={trip} refs={refs} />
      ) : null}
      <dl className="kv">
        <dt>Route</dt>
        <dd>
          {refs.siteName(trip.originSiteId)} → {trip.stops.map((s) => `${refs.siteName(s.siteId)} → `).join("")}
          {refs.siteName(trip.destinationSiteId)}
        </dd>
        <dt>Planned</dt>
        <dd>
          {fmtDateTime(trip.plannedDeparture)} → {fmtDateTime(trip.plannedArrival)}
        </dd>
        <dt>Actual</dt>
        <dd>
          {fmtDateTime(trip.actualDeparture)} → {fmtDateTime(trip.actualArrival)}
          {trip.etaAt && trip.status === "in_transit" ? ` (ETA ${fmtDateTime(trip.etaAt)})` : ""}
        </dd>
        {trip.notes ? (
          <>
            <dt>Notes</dt>
            <dd>{trip.notes}</dd>
          </>
        ) : null}
        {(trip.podRecipient || trip.podSignature) ? (
          <>
            <dt>Proof of delivery</dt>
            <dd>
              <div>
                <strong>{trip.podRecipient || "Signed"}</strong>
                {trip.podAt ? <span className="muted small"> ({fmtDateTime(trip.podAt)})</span> : null}
              </div>
              {trip.podNotes ? <div className="muted small">{trip.podNotes}</div> : null}
              {trip.podSignature ? (
                <div style={{ marginTop: 6 }}>
                  <img
                    src={trip.podSignature}
                    alt="Proof of delivery signature"
                    style={{ maxHeight: 70, border: "1px solid var(--border)", background: "#ffffff", borderRadius: 4, padding: 4 }}
                  />
                </div>
              ) : null}
            </dd>
          </>
        ) : null}
      </dl>
      {editable ? (
        <div className="form">
          <AssetSelects refs={refs} value={assets} onChange={setAssets} />
          <div className="form-2">
            <Field label="Planned departure">
              <input className="input" type="datetime-local" value={dep} onChange={(e) => setDep(e.target.value)} />
            </Field>
            <Field label="Planned arrival">
              <input className="input" type="datetime-local" value={arr} onChange={(e) => setArr(e.target.value)} />
            </Field>
          </div>
          <div className="row">
            <button
              className="btn btn-ghost"
              disabled={!dirty || busy}
              onClick={() =>
                run(
                  () =>
                    api.patch<Trip>(`/trips/${trip.id}`, {
                      ...assets,
                      plannedDeparture: fromLocalInput(dep),
                      plannedArrival: fromLocalInput(arr),
                    } satisfies TripPatch),
                  "Trip updated",
                )
              }
            >
              Save changes
            </button>
            {trip.status === "planned" ? (
              <button className="btn btn-primary" disabled={busy || dirty} onClick={() => act("dispatch", "dispatched")}>
                Dispatch
              </button>
            ) : null}
            <button className="btn btn-danger" disabled={busy} onClick={() => act("cancel", "cancelled")}>
              Cancel trip
            </button>
          </div>
        </div>
      ) : (
        <dl className="kv">
          <dt>Vehicle</dt>
          <dd>
            {refs.vehicleLabel(trip.vehicleId)}
            {trip.trailerId ? ` + ${refs.vehicleLabel(trip.trailerId)}` : ""}
          </dd>
          <dt>Driver</dt>
          <dd>{refs.driverName(trip.driverId)}</dd>
        </dl>
      )}
      <div className="row">
        {trip.status === "dispatched" ? (
          <button className="btn btn-ghost" disabled={busy} onClick={() => act("depart", "departed")}>
            Mark departed
          </button>
        ) : null}
        {trip.status === "in_transit" ? (
          <button className="btn btn-ghost" disabled={busy} onClick={() => act("arrive", "arrived")}>
            Mark arrived
          </button>
        ) : null}
        {trip.status === "arrived" ? (
          <button className="btn btn-primary" disabled={busy} onClick={() => act("complete", "completed")}>
            Complete
          </button>
        ) : null}
      </div>
      {photos.length ? (
        <div>
          <p className="field-label" style={{ marginBottom: 6 }}>
            Photo proofs
          </p>
          <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
            {photos.map((p) => (
              <div key={p.id} className="stack" style={{ gap: 4 }}>
                <img
                  src={p.src}
                  alt={p.msg}
                  style={{ width: 130, height: 84, objectFit: "cover", borderRadius: 10, border: "1px solid var(--line)" }}
                />
                <span className="muted small" style={{ maxWidth: 130, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {p.msg}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
      <div>
        <p className="field-label" style={{ marginBottom: 6 }}>
          Timeline
        </p>
        <EventFeed events={events.data} />
      </div>
      {nudging ? (
        <SendNudgeModal
          targetRole="driver"
          siteId={trip.destinationSiteId}
          driverId={trip.driverId}
          tripId={trip.id}
          locationCode={trip.code}
          onClose={() => setNudging(false)}
        />
      ) : null}
      {waybillOpen ? <WaybillModal tripId={trip.id} onClose={() => setWaybillOpen(false)} /> : null}
    </Modal>
  );
}

function NewTripModal({ refs, onClose, onCreated }: { refs: Refs; onClose: () => void; onCreated: (t: Trip) => void }) {
  const { busy, run } = useAction();
  const sites = refs.sites ?? [];
  const own = sites.filter((s) => s.kind === "depot" || s.kind === "warehouse");
  const [kind, setKind] = useState<TripKind>("outbound");
  const [origin, setOrigin] = useState(own.find((s) => s.kind === "warehouse")?.id ?? "");
  const [dest, setDest] = useState(sites.find((s) => s.kind === "customer")?.id ?? "");
  const [dep, setDep] = useState(toLocalInput(Date.now() + 2 * 3600_000));
  const [arr, setArr] = useState(toLocalInput(Date.now() + 4 * 3600_000));
  const [assets, setAssets] = useState<{ vehicleId: string | null; trailerId: string | null; driverId: string | null }>({
    vehicleId: null,
    trailerId: null,
    driverId: null,
  });
  const [notes, setNotes] = useState("");

  const originOptions = kind === "inbound" ? sites.filter((s) => s.kind === "supplier") : own;
  const destOptions = kind === "outbound" ? sites.filter((s) => s.kind === "customer") : own;

  return (
    <Modal title="New trip" onClose={onClose}>
      <div className="form">
        <Field label="Kind">
          <select
            className="select"
            value={kind}
            onChange={(e) => {
              const k = e.target.value as TripKind;
              setKind(k);
              setOrigin((k === "inbound" ? sites.find((s) => s.kind === "supplier") : own[0])?.id ?? "");
              setDest((k === "outbound" ? sites.find((s) => s.kind === "customer") : own.find((s) => s.kind === "warehouse"))?.id ?? "");
            }}
          >
            {TRIP_KINDS.map((k) => (
              <option key={k} value={k}>
                {humanize(k)}
              </option>
            ))}
          </select>
        </Field>
        <div className="form-2">
          <Field label="From">
            <select className="select" value={origin} onChange={(e) => setOrigin(e.target.value)}>
              {originOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="To">
            <select className="select" value={dest} onChange={(e) => setDest(e.target.value)}>
              {destOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} · {s.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Planned departure">
            <input className="input" type="datetime-local" value={dep} onChange={(e) => setDep(e.target.value)} />
          </Field>
          <Field label="Planned arrival">
            <input className="input" type="datetime-local" value={arr} onChange={(e) => setArr(e.target.value)} />
          </Field>
        </div>
        <AssetSelects refs={refs} value={assets} onChange={setAssets} />
        <Field label="Notes">
          <textarea className="textarea" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </Field>
        <button
          className="btn btn-primary"
          disabled={busy || !origin || !dest}
          onClick={async () => {
            const body: TripInput = {
              kind,
              originSiteId: origin,
              destinationSiteId: dest,
              plannedDeparture: fromLocalInput(dep),
              plannedArrival: fromLocalInput(arr),
              notes,
              ...assets,
            };
            const t = await run(() => api.post<Trip>("/trips", body), (r) => `${r.code} planned`);
            if (t) onCreated(t);
          }}
        >
          Create trip
        </button>
      </div>
    </Modal>
  );
}
