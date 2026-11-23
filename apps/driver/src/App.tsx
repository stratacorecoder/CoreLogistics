import { formatDuration, formatKg, humanize, ISSUE_KINDS, type Driver, type EventRecord, type IssueKind, type Trip, type Waybill } from "@corelogistics/contracts";
import {
  api,
  buildTripJourney,
  CameraScanner,
  Empty,
  ErrorNote,
  EventFeed,
  fmtDateTime,
  fmtTime,
  fromNow,
  LoginPage,
  NudgeBanner,
  PhotoProofPicker,
  Pill,
  qs,
  setActor,
  Toasts,
  useAction,
  useApi,
  useAuth,
  useNow,
  useRefs,
  useStreamStatus,
  WaybillModal,
  type Refs,
} from "@corelogistics/ui";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useCallback, useEffect, useRef, useState } from "react";
import { DriverNavigation, MiniNavigationCard, type NavState } from "./DriverNavigation";
import { DriverRouteMap, DriverRoutePanel, useRoadRoute, useRouteMetrics, type RouteMetrics } from "./DriverRoutePanel";

gsap.registerPlugin(useGSAP);

const rank = (t: Trip) => ({ in_transit: 0, arrived: 1, dispatched: 2, planned: 3 })[t.status as "planned"] ?? 9;

function driverInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}

function isReeferNotes(notes: string): boolean {
  return /reefer|cold|frost|frozen|°c|temp|chill|ice/i.test(notes);
}

function SnowflakeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="drv-callout-icon"
      aria-hidden="true"
    >
      <line x1="12" y1="2" x2="12" y2="22" />
      <line x1="3.34" y1="7" x2="20.66" y2="17" />
      <line x1="20.66" y1="7" x2="3.34" y2="17" />
    </svg>
  );
}

function NoteIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="drv-callout-icon"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="16" x2="12" y2="12" />
      <line x1="12" y1="8" x2="12.01" y2="8" />
    </svg>
  );
}

function NavigateIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polygon points="3 11 22 2 13 21 11 13 3 11" />
    </svg>
  );
}

function WaybillIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
      <polyline points="14 2 14 8 20 8" />
      <line x1="16" y1="13" x2="8" y2="13" />
      <line x1="16" y1="17" x2="8" y2="17" />
    </svg>
  );
}

function ReportIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
      <line x1="12" y1="9" x2="12" y2="13" />
      <line x1="12" y1="17" x2="12.01" y2="17" />
    </svg>
  );
}

function ChevronLeftIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 18 9 12 15 6" />
    </svg>
  );
}

function ChevronDownIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="drv-details-chevron" aria-hidden="true">
      <polyline points="6 9 12 15 18 9" />
    </svg>
  );
}

function ScanFrameIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 7V5a2 2 0 0 1 2-2h2" />
      <path d="M17 3h2a2 2 0 0 1 2 2v2" />
      <path d="M21 17v2a2 2 0 0 1-2 2h-2" />
      <path d="M7 21H5a2 2 0 0 1-2-2v-2" />
      <line x1="7" y1="12" x2="17" y2="12" />
    </svg>
  );
}

function PencilIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  );
}

export default function App() {
  const { user, ready, needsSetup, signIn, register, setup, signOut } = useAuth("driver");
  const refs = useRefs(Boolean(user));
  const driver = user?.driverId ? refs.drivers?.find((d) => d.id === user.driverId) ?? null : null;

  useEffect(() => {
    if (driver) setActor(driver.name);
  }, [driver]);

  if (!ready) return null;
  if (!user) return <LoginPage onSubmit={signIn} onRegister={register} onSetup={setup} needsSetup={needsSetup} defaultRole="driver" />;

  return (
    <div className="drv-shell drv">
      {!user.driverId ? (
        <main className="drv-scroll">
          <div className="drv-container">
            <section className="drv-card">
              <h1 className="drv-section-title">Account not linked</h1>
              <Empty>This login is not tied to a driver record. Ask ops to attach a driver id.</Empty>
              <button type="button" className="drv-signout-btn" onClick={() => void signOut()}>
                Sign out
              </button>
            </section>
          </div>
        </main>
      ) : driver ? (
        <DriverHome driver={driver} refs={refs} onSignOut={() => void signOut()} />
      ) : (
        <main className="drv-scroll">
          <div className="drv-container">
            <section className="drv-card">
              <h1 className="drv-section-title">Your trip</h1>
              <Empty>Loading…</Empty>
            </section>
          </div>
        </main>
      )}
      <Toasts />
    </div>
  );
}

function DriverHeader({ driver }: { driver: Driver }) {
  const online = useStreamStatus();
  return (
    <header className="drv-header">
      <div className="drv-driver-id">
        <span className="drv-avatar" aria-hidden="true">
          {driverInitials(driver.name)}
        </span>
        <div className="drv-driver-copy">
          <span className="drv-driver-name">{driver.name}</span>
          <span className="drv-driver-meta">
            {driver.code} · License {driver.licenseClass}
          </span>
        </div>
      </div>
      <span
        className={`drv-live-pill live-dot${online ? " is-on" : ""}`}
        title={online ? "Live updates connected" : "Reconnecting…"}
      >
        {online ? "Live" : "Offline"}
      </span>
    </header>
  );
}

function DriverHome({ driver, refs, onSignOut }: { driver: Driver; refs: Refs; onSignOut: () => void }) {
  const now = useNow(30_000);
  const driverTripEvent = (e: EventRecord) =>
    e.type.startsWith("trip.") || e.type === "gate.check_in" || e.type === "gate.check_out" || e.type.startsWith("dock.") || e.type === "device.read";
  const active = useApi<Trip[]>(`/trips${qs({ driverId: driver.id, active: "true" })}`, { live: driverTripEvent });
  const done = useApi<Trip[]>(`/trips${qs({ driverId: driver.id, status: "completed", limit: 5 })}`, {
    live: (e) => e.type === "trip.completed",
  });
  const [waybillTripId, setWaybillTripId] = useState<string | null>(null);
  const [screen, setScreen] = useState<"trip" | "epod">("trip");
  const [navState, setNavState] = useState<NavState>("off");

  const list = [...(active.data ?? [])].sort((a, b) => rank(a) - rank(b) || Date.parse(a.plannedDeparture) - Date.parse(b.plannedDeparture));
  const current = list[0] ?? null;
  const later = list.slice(1);

  useEffect(() => {
    if ((!current || current.status !== "arrived") && screen === "epod") {
      setScreen("trip");
    }
  }, [current?.id, current?.status, screen]);

  return (
    <>
      {current ? (
        <ActiveTripWorkspace
          key={current.id}
          driver={driver}
          trip={current}
          later={later}
          doneTrips={done.data ?? []}
          refs={refs}
          now={now}
          error={active.error || done.error}
          screen={screen}
          navState={navState}
          onChangeScreen={setScreen}
          onChangeNavState={setNavState}
          onOpenWaybill={setWaybillTripId}
          onSignOut={onSignOut}
        />
      ) : (
        <main className="drv-scroll">
          <div className="drv-container">
            <DriverHeader driver={driver} />
            <NudgeBanner role="driver" driverId={driver.id} />
            <ErrorNote error={active.error || done.error} />
            <section className="drv-card">
              <h1 className="drv-section-title">No active trip</h1>
              <Empty>Nothing assigned right now. Dispatch will send your next run here.</Empty>
            </section>
            {done.data?.length ? (
              <details className="drv-details">
                <summary>
                  <span>Earlier trips ({done.data.length})</span>
                  <ChevronDownIcon />
                </summary>
                <div className="drv-details-body">
                  {done.data.map((t) => (
                    <div key={t.id} className="drv-trip-list-item">
                      <div className="row-between">
                        <strong className="drv-num">{t.code}</strong>
                        <span className="drv-sub drv-num">{fmtDateTime(t.completedAt)}</span>
                      </div>
                      <span className="drv-sub">
                        {refs.siteCode(t.originSiteId)} → {refs.siteCode(t.destinationSiteId)}
                      </span>
                    </div>
                  ))}
                </div>
              </details>
            ) : null}
            <div className="drv-session-bar">
              <span className="drv-sub">Signed in as {driver.name}</span>
              <button type="button" className="drv-signout-btn" onClick={onSignOut}>
                Sign out
              </button>
            </div>
          </div>
        </main>
      )}

      {waybillTripId ? <WaybillModal tripId={waybillTripId} onClose={() => setWaybillTripId(null)} /> : null}
    </>
  );
}

function TripHeroCard({ trip, refs }: { trip: Trip; refs: Refs }) {
  const destSite = refs.siteById.get(trip.destinationSiteId);
  const nextStop = trip.status === "in_transit" ? trip.stops.find((s) => !s.departedAt) : undefined;
  const waypoint = nextStop && nextStop.siteId !== trip.destinationSiteId ? nextStop : undefined;
  const titleSiteId = trip.status === "arrived" ? trip.destinationSiteId : waypoint ? waypoint.siteId : trip.destinationSiteId;
  const titleSite = refs.siteById.get(titleSiteId) ?? destSite;

  return (
    <section className="drv-hero" aria-label="Active trip summary">
      <div className="drv-hero-top">
        <span className="drv-hero-code">
          {trip.code} · {trip.kind.toUpperCase()}
        </span>
        <span className={`drv-status-pill is-${trip.status}`}>{humanize(trip.status)}</span>
      </div>
      <h1 className="drv-hero-dest">{titleSite?.name ?? refs.siteName(titleSiteId)}</h1>
      <p className="drv-hero-addr">{titleSite?.address || "Address on file with dispatch"}</p>
      <div className="drv-hero-chips">
        {trip.delayed && trip.delayMinutes > 0 ? (
          <span className="drv-chip drv-chip-warn">{formatDuration(trip.delayMinutes)} late</span>
        ) : null}
        <span className="drv-chip drv-chip-dark">
          {trip.etaAt && trip.status === "in_transit"
            ? `ETA ${fmtTime(trip.etaAt)}`
            : `Window ${fmtTime(trip.plannedArrival)}`}
        </span>
      </div>
    </section>
  );
}

function TripProgressCard({
  trip,
  events,
  refs,
  now,
}: {
  trip: Trip;
  events: EventRecord[];
  refs: Refs;
  now: number;
}) {
  const stages = buildTripJourney(trip, events, refs);
  const doneCount = stages.filter((s) => s.state === "done").length;
  const stepNumber = Math.min(6, Math.max(1, doneCount > 0 ? doneCount : 1));

  const rightLabel =
    trip.status === "arrived"
      ? "Awaiting e-POD"
      : trip.status === "in_transit"
        ? trip.etaAt
          ? `ETA ${fmtTime(trip.etaAt)}`
          : "En route"
        : trip.status === "dispatched"
          ? "Ready to depart"
          : trip.status === "planned"
            ? "Awaiting dispatch"
            : "Delivered";

  const footLine = (() => {
    if (trip.status === "arrived") {
      return `Arrived ${fmtTime(trip.actualArrival)} · Delivery not yet confirmed`;
    }
    if (trip.status === "in_transit") {
      return `Departed ${fmtTime(trip.actualDeparture)} · ${trip.etaAt ? `ETA ${fmtTime(trip.etaAt)}` : "En route"}`;
    }
    if (trip.status === "dispatched") {
      return `Dispatched · Planned departure ${fmtTime(trip.plannedDeparture)}`;
    }
    if (trip.status === "planned") {
      return `Planned departure ${fmtTime(trip.plannedDeparture)} (${fromNow(trip.plannedDeparture, now)})`;
    }
    return `Completed ${fmtTime(trip.completedAt)}`;
  })();

  return (
    <section className="drv-card drv-progress-card" aria-label="Trip progress">
      <div className="drv-progress-head">
        <span className="drv-progress-step">Step {stepNumber} of 6</span>
        <span className="drv-progress-state">{rightLabel}</span>
      </div>
      <div className="drv-progress-bar" role="progressbar" aria-valuenow={stepNumber} aria-valuemin={1} aria-valuemax={6}>
        {stages.map((s, idx) => (
          <span key={s.key} className={`drv-progress-seg${idx < stepNumber ? " is-filled" : ""}`} />
        ))}
      </div>
      <p className="drv-progress-foot">{footLine}</p>
    </section>
  );
}

function DispatchCallout({ notes }: { notes: string }) {
  const reefer = isReeferNotes(notes);
  return (
    <section className="drv-callout" role="note" aria-label="Dispatch instructions">
      {reefer ? <SnowflakeIcon /> : <NoteIcon />}
      <div>
        <strong>Dispatch:</strong> {notes}
      </div>
    </section>
  );
}

function buildRouteStops(trip: Trip, refs: Refs, now: number) {
  return [
    {
      key: "origin",
      name: refs.siteName(trip.originSiteId),
      meta: trip.actualDeparture ? `Left ${fmtTime(trip.actualDeparture)}` : `Planned ${fmtTime(trip.plannedDeparture)}`,
      done: Boolean(trip.actualDeparture),
      here: !trip.actualDeparture && trip.status === "dispatched",
    },
    ...trip.stops.map((s) => ({
      key: s.id,
      name: refs.siteName(s.siteId),
      meta: s.departedAt
        ? `Left ${fmtTime(s.departedAt)}`
        : s.arrivedAt
          ? `Arrived ${fmtTime(s.arrivedAt)}`
          : s.plannedAt
            ? `Planned ${fmtTime(s.plannedAt)}`
            : "Stop",
      done: Boolean(s.departedAt),
      here: Boolean(s.arrivedAt && !s.departedAt),
    })),
    {
      key: "destination",
      name: refs.siteName(trip.destinationSiteId),
      meta: trip.actualArrival
        ? `Arrived ${fmtTime(trip.actualArrival)}`
        : trip.etaAt && trip.status === "in_transit"
          ? `ETA ${fmtTime(trip.etaAt)} (${fromNow(trip.etaAt, now)})`
          : `Planned ${fmtTime(trip.plannedArrival)}`,
      done: Boolean(trip.actualArrival) || trip.status === "arrived" || trip.status === "completed",
      here: false,
    },
  ];
}

function StopList({ points }: { points: ReturnType<typeof buildRouteStops> }) {
  return (
    <ol className="drv-route-list">
      {points.map((p) => (
        <li key={p.key} className={`drv-stop-row${p.done ? " is-done" : p.here ? " is-here" : ""}`}>
          <span className="drv-stop-dot" aria-hidden="true" />
          <div>
            <div className="drv-stop-name">{p.name}</div>
            <div className="drv-stop-time">{p.meta}</div>
          </div>
          <span className={`drv-stop-pill${p.done ? " is-done" : p.here ? " is-active" : ""}`}>
            {p.done ? "Done" : p.here ? "Active" : "Next"}
          </span>
        </li>
      ))}
    </ol>
  );
}

function PhoneRouteCard({
  trip,
  refs,
  metrics,
  now,
}: {
  trip: Trip;
  refs: Refs;
  metrics: RouteMetrics;
  now: number;
}) {
  const points = buildRouteStops(trip, refs, now);

  return (
    <section className="drv-card drv-route-card" aria-label="Route stops">
      <div className="drv-route-head">
        <h2 className="drv-section-title">Route</h2>
        <span className="drv-sub drv-num">
          {metrics.routeDistanceKm > 0 ? `${metrics.routeDistanceKm.toFixed(1)} km` : "Direct leg"} · {metrics.legProgressPct}% done
        </span>
      </div>
      <StopList points={points} />
    </section>
  );
}

function TabletStopsCard({
  trip,
  refs,
  metrics,
  waybill,
  now,
}: {
  trip: Trip;
  refs: Refs;
  metrics: RouteMetrics;
  waybill: Waybill | undefined;
  now: number;
}) {
  const points = buildRouteStops(trip, refs, now);
  const { detentionMinutes, nextStopSite } = metrics;

  const detentionLabel =
    detentionMinutes !== null
      ? detentionMinutes > 120
        ? `Overtime +${formatDuration(detentionMinutes - 120)}`
        : `Detention ${formatDuration(detentionMinutes)} / 2h free`
      : nextStopSite
        ? `Geofence ${nextStopSite.geofenceM}m`
        : "On schedule";

  const detentionTone =
    detentionMinutes !== null
      ? detentionMinutes > 120
        ? "is-danger"
        : detentionMinutes >= 90
          ? "is-warn"
          : "is-ok"
      : "";

  const footerText = [
    nextStopSite ? `Target geofence ${nextStopSite.geofenceM}m` : null,
    waybill && waybill.totalUnits > 0 ? `${waybill.totalUnits} units · ${formatKg(waybill.totalWeightKg)}` : null,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <section className="drv-card drv-route-card drv-tablet-stops-card" aria-label="Stops and detention">
      <div className="drv-route-head">
        <h2 className="drv-section-title">Stops</h2>
        <span className={`drv-detention-pill ${detentionTone}`}>{detentionLabel}</span>
      </div>
      <StopList points={points} />
      {footerText ? <p className="drv-sub drv-num">{footerText}</p> : null}
    </section>
  );
}

function RigSummaryCard({
  trip,
  refs,
  waybill,
}: {
  trip: Trip;
  refs: Refs;
  waybill: Waybill | undefined;
}) {
  const rigPlate = trip.vehicleId ? refs.vehicleById.get(trip.vehicleId)?.plate ?? refs.vehicleLabel(trip.vehicleId) : "Unassigned";
  const trailerCode = trip.trailerId ? refs.vehicleById.get(trip.trailerId)?.code ?? "—" : "None";
  const cargoLabel = waybill?.shipments.length ? waybill.shipments.map((s) => s.code).join(", ") : "Direct run";

  return (
    <section className="drv-card" aria-label="Rig and cargo summary">
      <div className="drv-rig-grid">
        <div className="drv-rig-cell">
          <span className="drv-rig-label">RIG</span>
          <span className="drv-rig-value">{rigPlate}</span>
        </div>
        <div className="drv-rig-cell">
          <span className="drv-rig-label">TRAILER</span>
          <span className="drv-rig-value">{trailerCode}</span>
        </div>
        <div className="drv-rig-cell">
          <span className="drv-rig-label">CARGO</span>
          <span className="drv-rig-value">{cargoLabel}</span>
        </div>
      </div>
    </section>
  );
}

function SignaturePad({ onSign, onClear }: { onSign: (dataUrl: string) => void; onClear: () => void }) {
  const boxRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const strokesRef = useRef<Array<Array<{ nx: number; ny: number }>>>([]);
  const drawingRef = useRef(false);
  const [hasStroke, setHasStroke] = useState(false);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    const box = boxRef.current;
    if (!canvas || !box) return;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.max(1, window.devicePixelRatio || 1);
    const targetW = Math.round(rect.width * dpr);
    const targetH = Math.round(rect.height * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.lineWidth = 2.5 * dpr;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#0F172A";
    for (const stroke of strokesRef.current) {
      if (stroke.length === 0) continue;
      ctx.beginPath();
      ctx.moveTo(stroke[0]!.nx * canvas.width, stroke[0]!.ny * canvas.height);
      for (let i = 1; i < stroke.length; i++) {
        ctx.lineTo(stroke[i]!.nx * canvas.width, stroke[i]!.ny * canvas.height);
      }
      ctx.stroke();
    }
  }, []);

  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    redraw();
    const ro = new ResizeObserver(() => redraw());
    ro.observe(box);
    return () => ro.disconnect();
  }, [redraw]);

  const normalizedPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    const nx = rect.width ? Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)) : 0;
    const ny = rect.height ? Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)) : 0;
    return { nx, ny };
  };

  const startDraw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture?.(e.pointerId);
    const pt = normalizedPoint(e);
    strokesRef.current.push([pt, pt]);
    drawingRef.current = true;
    setHasStroke(true);
    redraw();
  };

  const draw = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const currentStroke = strokesRef.current[strokesRef.current.length - 1];
    if (!currentStroke) return;
    currentStroke.push(normalizedPoint(e));
    redraw();
  };

  const stopDraw = () => {
    if (!drawingRef.current) return;
    drawingRef.current = false;
    const canvas = canvasRef.current;
    if (canvas && strokesRef.current.length > 0) {
      onSign(canvas.toDataURL("image/png"));
    }
  };

  const clear = () => {
    strokesRef.current = [];
    drawingRef.current = false;
    setHasStroke(false);
    redraw();
    onClear();
  };

  return (
    <div className="drv-epod-sig-col">
      <div className="drv-sig-head">
        <label htmlFor="epod-signature-canvas" className="drv-label">
          Recipient signature (e-POD)
        </label>
        <button type="button" className="drv-clear-btn" onClick={clear}>
          Clear
        </button>
      </div>
      <div ref={boxRef} className="drv-sig-box">
        {!hasStroke ? (
          <div className="drv-sig-placeholder" aria-hidden="true">
            <PencilIcon />
            <span>Sign here</span>
          </div>
        ) : null}
        <canvas
          id="epod-signature-canvas"
          ref={canvasRef}
          className="drv-sig-canvas"
          aria-label="Recipient signature pad"
          onPointerDown={startDraw}
          onPointerMove={draw}
          onPointerUp={stopDraw}
          onPointerCancel={stopDraw}
        />
      </div>
    </div>
  );
}

function ConfirmDeliveryScreen({
  trip,
  refs,
  busy,
  onBack,
  onSubmit,
  onReport,
}: {
  trip: Trip;
  refs: Refs;
  busy: boolean;
  onBack: () => void;
  onSubmit: (payload: { recipient?: string; notes?: string; signature?: string; proofPhoto?: string }) => void;
  onReport: () => void;
}) {
  const [recipient, setRecipient] = useState("");
  const [podNotes, setPodNotes] = useState("");
  const [signature, setSignature] = useState("");
  const [podPhoto, setPodPhoto] = useState("");
  const [scannerOpen, setScannerOpen] = useState(false);
  const epodRef = useRef<HTMLDivElement | null>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".drv-epod-head, .drv-epod-fields > *, .drv-epod-sig-col", {
          y: 12,
          autoAlpha: 0,
          duration: 0.24,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "all",
        });
      });
      return () => mm.revert();
    },
    { scope: epodRef },
  );

  const destName = refs.siteName(trip.destinationSiteId);
  const submit = () =>
    onSubmit({
      recipient: recipient || undefined,
      notes: podNotes || undefined,
      signature: signature || undefined,
      proofPhoto: podPhoto || undefined,
    });

  return (
    <>
      <main className="drv-scroll">
        <div ref={epodRef} className="drv-container drv-epod-container">
          <header className="drv-epod-head">
            <button type="button" className="drv-back-btn" onClick={onBack} aria-label="Back to active trip">
              <ChevronLeftIcon />
            </button>
            <div>
              <h1 className="drv-epod-title">Confirm delivery</h1>
              <p className="drv-epod-sub">
                {trip.code} · {destName}
                {trip.actualArrival ? <span className="drv-epod-sub-time"> · Arrived {fmtTime(trip.actualArrival)}</span> : null}
              </p>
            </div>
          </header>

          <div className="drv-epod-grid">
            <div className="drv-epod-fields">
              <div className="drv-field">
                <label htmlFor="epod-recipient" className="drv-label">
                  Received by
                </label>
                <input
                  id="epod-recipient"
                  type="text"
                  className="drv-input"
                  placeholder="e.g. John Doe, Receiving Lead"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                />
              </div>

              <div className="drv-field">
                <label htmlFor="epod-notes" className="drv-label">
                  Delivery notes
                </label>
                <div className="drv-notes-row">
                  <input
                    id="epod-notes"
                    type="text"
                    className="drv-input"
                    placeholder="Gate #, dock notes, conditions..."
                    value={podNotes}
                    onChange={(e) => setPodNotes(e.target.value)}
                  />
                  <button
                    type="button"
                    className="drv-scan-btn"
                    onClick={() => setScannerOpen(true)}
                  >
                    <ScanFrameIcon />
                    <span>Scan</span>
                  </button>
                </div>
                <p className="drv-helper">
                  A scanned code is saved as a delivery-note reference. It does not prove the document or the seal.
                </p>
              </div>

              <div className="drv-photo-field">
                <PhotoProofPicker value={podPhoto} onChange={setPodPhoto} label="Attach delivery / seal photo" />
              </div>
            </div>

            <SignaturePad onSign={setSignature} onClear={() => setSignature("")} />
          </div>
        </div>
      </main>

      <footer className="drv-bottom-bar">
        <div className="drv-bottom-inner">
          <div className="drv-bottom-mobile-stack">
            <button
              type="button"
              className="drv-btn drv-btn-primary drv-btn-block"
              disabled={busy}
              onClick={submit}
            >
              Sign &amp; finish delivery
            </button>
            <button
              type="button"
              className="drv-btn drv-report-link-btn"
              style={{ marginTop: 6 }}
              onClick={onReport}
            >
              <ReportIcon />
              <span>Report a problem</span>
            </button>
          </div>

          <div className="drv-bottom-tablet-row">
            <button
              type="button"
              className="drv-btn drv-btn-primary"
              disabled={busy}
              onClick={submit}
            >
              Sign &amp; finish delivery
            </button>
            <button type="button" className="drv-btn drv-btn-secondary" onClick={onReport}>
              <ReportIcon />
              <span>Report a problem</span>
            </button>
          </div>
        </div>
      </footer>

      {scannerOpen ? (
        <CameraScanner
          title="Scan a delivery-note reference"
          onClose={() => setScannerOpen(false)}
          onScan={(code) => {
            setScannerOpen(false);
            setPodNotes((prev) => (prev ? `${prev} [BOL: ${code}]` : `[BOL: ${code}]`));
          }}
        />
      ) : null}
    </>
  );
}

function SecondaryDetails({
  driver,
  trip,
  later,
  doneTrips,
  events,
  waybill,
  metrics,
  refs,
  now,
  onSignOut,
}: {
  driver: Driver;
  trip: Trip;
  later: Trip[];
  doneTrips: Trip[];
  events: EventRecord[];
  waybill: Waybill | undefined;
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
  onSignOut: () => void;
}) {
  const { nextStopSite, detentionMinutes } = metrics;

  return (
    <section className="drv-secondary" aria-label="Additional trip details">
      <details className="drv-details">
        <summary>
          <span>Cargo manifest, geofence &amp; map</span>
          <ChevronDownIcon />
        </summary>
        <div className="drv-details-body">
          <div className="drv-phone-only">
            <DriverRouteMap trip={trip} later={later} metrics={metrics} refs={refs} now={now} />
          </div>

          <div className="drv-kv-grid">
            <div className="drv-kv-box">
              <span className="drv-kv-label">Target geofence</span>
              <span className="drv-kv-val">
                {nextStopSite ? `${nextStopSite.geofenceM}m · ${nextStopSite.lat.toFixed(3)}, ${nextStopSite.lng.toFixed(3)}` : "—"}
              </span>
            </div>
            {detentionMinutes !== null ? (
              <div className="drv-kv-box">
                <span className="drv-kv-label">Detention timer</span>
                <span className="drv-kv-val">
                  {detentionMinutes > 120
                    ? `OVERTIME +${formatDuration(detentionMinutes - 120)}`
                    : `${formatDuration(detentionMinutes)} / 2h free`}
                </span>
              </div>
            ) : null}
            <div className="drv-kv-box">
              <span className="drv-kv-label">Total cargo</span>
              <span className="drv-kv-val">{waybill ? `${waybill.totalUnits} units` : "—"}</span>
            </div>
            <div className="drv-kv-box">
              <span className="drv-kv-label">Gross weight</span>
              <span className="drv-kv-val">{waybill ? formatKg(waybill.totalWeightKg) : "—"}</span>
            </div>
          </div>

          {waybill?.handlingUnits.length ? (
            <div className="drv-hu-list">
              {waybill.handlingUnits.map((h) => (
                <span key={h.code} className="drv-hu-pill">
                  {h.code} · {h.qty}×{h.skuCode}
                  {h.expiryDate ? ` · Exp ${h.expiryDate.slice(0, 10)}` : ""}
                </span>
              ))}
            </div>
          ) : waybill?.lines.length ? (
            <div className="drv-hu-list">
              {waybill.lines.map((l, idx) => (
                <span key={`${l.orderCode}-${l.skuCode}-${idx}`} className="drv-hu-pill">
                  {l.skuCode} · {l.qty} units ({l.orderCode})
                </span>
              ))}
            </div>
          ) : (
            <p className="drv-sub">No itemized outbound manifest attached to this trip.</p>
          )}
        </div>
      </details>

      <details className="drv-details">
        <summary>
          <span>Trip log ({events.length})</span>
          <ChevronDownIcon />
        </summary>
        <div className="drv-details-body">
          <EventFeed events={events} />
        </div>
      </details>

      {later.length ? (
        <details className="drv-details">
          <summary>
            <span>Up next ({later.length})</span>
            <ChevronDownIcon />
          </summary>
          <div className="drv-details-body">
            {later.map((t) => (
              <div key={t.id} className="drv-trip-list-item">
                <div className="row-between">
                  <strong className="drv-num">{t.code}</strong>
                  <Pill value={t.status} />
                </div>
                <span className="drv-sub">
                  {refs.siteName(t.originSiteId)} → {refs.siteName(t.destinationSiteId)}
                </span>
                <span className="drv-sub drv-num">
                  Departs {fmtDateTime(t.plannedDeparture)} ({fromNow(t.plannedDeparture, now)})
                </span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      {doneTrips.length ? (
        <details className="drv-details">
          <summary>
            <span>Earlier trips ({doneTrips.length})</span>
            <ChevronDownIcon />
          </summary>
          <div className="drv-details-body">
            {doneTrips.map((t) => (
              <div key={t.id} className="drv-trip-list-item">
                <div className="row-between">
                  <strong className="drv-num">{t.code}</strong>
                  <span className="drv-sub drv-num">{fmtDateTime(t.completedAt)}</span>
                </div>
                <span className="drv-sub">
                  {refs.siteCode(t.originSiteId)} → {refs.siteCode(t.destinationSiteId)}
                </span>
              </div>
            ))}
          </div>
        </details>
      ) : null}

      <div className="drv-session-bar">
        <span className="drv-sub">Signed in as {driver.name}</span>
        <button type="button" className="drv-signout-btn" onClick={onSignOut}>
          Sign out
        </button>
      </div>
    </section>
  );
}

function IssueModal({ trip, onClose }: { trip: Trip; onClose: () => void }) {
  const { busy, run } = useAction();
  const [kind, setKind] = useState<IssueKind>("delay");
  const [message, setMessage] = useState("");
  const [shareLocation, setShareLocation] = useState(true);
  const [proofPhoto, setProofPhoto] = useState("");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const position = () =>
    new Promise<{ lat?: number; lng?: number }>((resolve) => {
      if (!shareLocation || !navigator.geolocation) return resolve({});
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude }),
        () => resolve({}),
        { timeout: 4000 },
      );
    });

  return (
    <div className="modal-backdrop" onMouseDown={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-label="Report a problem" onMouseDown={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <h3>Report a problem</h3>
          <button type="button" className="drv-signout-btn" onClick={onClose}>
            Close
          </button>
        </header>

        <div className="drv-epod-fields">
          <div className="drv-issue-grid" role="group" aria-label="Problem type">
            {ISSUE_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                className={`drv-issue-choice${kind === k ? " is-on" : ""}`}
                aria-pressed={kind === k}
                onClick={() => setKind(k)}
              >
                {humanize(k)}
              </button>
            ))}
          </div>

          {kind === "breakdown" ? (
            <p className="drv-helper" style={{ color: "var(--drv-danger)", fontWeight: 600 }}>
              A breakdown sends the truck to maintenance and alerts dispatch.
            </p>
          ) : null}

          <div className="drv-field">
            <label htmlFor="issue-message" className="drv-label">
              What happened?
            </label>
            <textarea
              id="issue-message"
              className="drv-textarea"
              placeholder="Describe the delay, gate hold, or equipment issue..."
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          <div className="drv-photo-field">
            <PhotoProofPicker value={proofPhoto} onChange={setProofPhoto} label="Attach photo of issue" />
          </div>

          <label style={{ display: "flex", alignItems: "center", gap: 10, minHeight: 48, cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
            <input
              type="checkbox"
              checked={shareLocation}
              onChange={(e) => setShareLocation(e.target.checked)}
              style={{ width: 20, height: 20 }}
            />
            <span>Share my location</span>
          </label>

          <button
            type="button"
            className="drv-btn drv-btn-danger drv-btn-block"
            disabled={busy || !message.trim()}
            onClick={async () => {
              const ok = await run(
                async () =>
                  api.post(`/trips/${trip.id}/issues`, {
                    kind,
                    message: message.trim(),
                    ...(proofPhoto ? { proofPhoto } : {}),
                    ...(await position()),
                  }),
                "Dispatch has been notified",
              );
              if (ok) onClose();
            }}
          >
            Send to dispatch
          </button>
        </div>
      </div>
    </div>
  );
}

function ActiveTripWorkspace({
  driver,
  trip,
  later,
  doneTrips,
  refs,
  now,
  error,
  screen,
  navState,
  onChangeScreen,
  onChangeNavState,
  onOpenWaybill,
  onSignOut,
}: {
  driver: Driver;
  trip: Trip;
  later: Trip[];
  doneTrips: Trip[];
  refs: Refs;
  now: number;
  error: string | null;
  screen: "trip" | "epod";
  navState: NavState;
  onChangeScreen: (next: "trip" | "epod") => void;
  onChangeNavState: (next: NavState) => void;
  onOpenWaybill: (tripId: string) => void;
  onSignOut: () => void;
}) {
  const workspaceRef = useRef<HTMLDivElement | null>(null);
  const { busy, run } = useAction();
  const events = useApi<EventRecord[]>(`/trips/${trip.id}/events`, { live: (e) => e.tripId === trip.id });
  const waybill = useApi<Waybill>(`/trips/${trip.id}/waybill`, { live: false });
  const metrics = useRouteMetrics(trip, driver, refs, now);
  const [reporting, setReporting] = useState(false);
  const [livePos, setLivePos] = useState<[number, number] | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [gpsRetrySeq, setGpsRetrySeq] = useState(0);
  const lastPingAtRef = useRef<number>(0);

  const onRoad = trip.status === "in_transit";
  const isNavigating = navState !== "off";
  const shouldWatchGps = isNavigating || onRoad;

  useEffect(() => {
    if (onRoad && navState === "off") {
      onChangeNavState("minimized");
    }
  }, [onRoad, navState, onChangeNavState]);

  useGSAP(
    () => {
      if (screen !== "trip" || navState === "preview" || navState === "active") return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(".drv-hero, .drv-progress-card, .drv-callout, .drv-route-panel, .drv-col-left .drv-card", {
          y: 12,
          autoAlpha: 0,
          duration: 0.26,
          stagger: 0.04,
          ease: "power2.out",
          clearProps: "all",
        });
      });
      return () => mm.revert();
    },
    { scope: workspaceRef, dependencies: [trip.id, screen] },
  );

  useEffect(() => {
    if (!shouldWatchGps || typeof navigator === "undefined" || !navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGpsError(null);
        setLivePos([lat, lng]);
        const nowMs = Date.now();
        if (nowMs - lastPingAtRef.current >= 6000) {
          lastPingAtRef.current = nowMs;
          void api.post(`/trips/${trip.id}/location`, { lat, lng }).catch(() => {});
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError("Location & maps are required while on the road. Enable GPS access.");
        }
      },
      { enableHighAccuracy: true, maximumAge: 10_000, timeout: 10_000 },
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, [shouldWatchGps, trip.id, gpsRetrySeq]);

  const veh = trip.vehicleId ? refs.vehicleById.get(trip.vehicleId) : undefined;
  const navOrigin: [number, number] | null = livePos
    ? livePos
    : veh?.lastLat != null && veh?.lastLng != null
      ? [veh.lastLat, veh.lastLng]
      : metrics.routeSites[0]
        ? [metrics.routeSites[0].lat, metrics.routeSites[0].lng]
        : null;
  const navDest: [number, number] | null = metrics.nextStopSite
    ? [metrics.nextStopSite.lat, metrics.nextStopSite.lng]
    : null;
  const roadRoute = useRoadRoute(navOrigin, navDest, isNavigating);

  const act = (path: string, msg: string) => run(() => api.post<Trip>(`/trips/${trip.id}/${path}`), msg);
  const nextStop = trip.status === "in_transit" ? trip.stops.find((s) => !s.departedAt) : undefined;
  const waypoint = nextStop && nextStop.siteId !== trip.destinationSiteId ? nextStop : undefined;

  const primaryAction = (() => {
    if (trip.status === "arrived") {
      return {
        label: "Complete delivery",
        disabled: false,
        onClick: () => onChangeScreen("epod"),
      };
    }
    if (trip.status === "dispatched") {
      return {
        label: "Confirm departure",
        disabled: busy,
        onClick: () => void act("depart", "Departure confirmed"),
      };
    }
    if (waypoint) {
      return waypoint.arrivedAt
        ? {
            label: `Leaving ${refs.siteName(waypoint.siteId)}`,
            disabled: busy,
            onClick: () => void run(() => api.post(`/trips/${trip.id}/stops/${waypoint.id}/depart`), "Left stop"),
          }
        : {
            label: `Arrived at ${refs.siteName(waypoint.siteId)}`,
            disabled: busy,
            onClick: () => void run(() => api.post(`/trips/${trip.id}/stops/${waypoint.id}/arrive`), "Arrived at stop"),
          };
    }
    if (trip.status === "in_transit") {
      return {
        label: `Arrived at ${refs.siteName(trip.destinationSiteId)}`,
        disabled: busy,
        onClick: () => void act("arrive", "Arrival confirmed"),
      };
    }
    return {
      label: `Awaiting dispatch · ${fromNow(trip.plannedDeparture, now)}`,
      disabled: true,
      onClick: () => {},
    };
  })();

  return (
    <>
      {navState === "preview" || navState === "active" ? (
        <DriverNavigation
          phase={navState}
          trip={trip}
          later={later}
          metrics={metrics}
          refs={refs}
          now={now}
          livePos={livePos}
          navOrigin={navOrigin}
          roadRoute={roadRoute}
          onStart={() => onChangeNavState("active")}
          onMinimize={() => onChangeNavState("minimized")}
          onExit={() => onChangeNavState("off")}
        />
      ) : screen === "epod" ? (
        <ConfirmDeliveryScreen
          trip={trip}
          refs={refs}
          busy={busy}
          onBack={() => onChangeScreen("trip")}
          onReport={() => setReporting(true)}
          onSubmit={async (payload) => {
            const ok = await run(
              () => api.post<Trip>(`/trips/${trip.id}/complete`, payload),
              "Trip completed with e-POD",
            );
            if (ok) onChangeScreen("trip");
          }}
        />
      ) : (
        <>
          <main className="drv-scroll">
            <div ref={workspaceRef} className="drv-container">
              <DriverHeader driver={driver} />
              <NudgeBanner role="driver" driverId={driver.id} />
              <ErrorNote error={error} />
              {onRoad && gpsError ? (
                <section className="drv-callout" role="alert" style={{ justifyContent: "space-between", alignItems: "center" }}>
                  <span><strong>GPS required:</strong> {gpsError}</span>
                  <button
                    type="button"
                    className="drv-signout-btn"
                    onClick={() => setGpsRetrySeq((s) => s + 1)}
                  >
                    Retry GPS
                  </button>
                </section>
              ) : null}

              {navState === "minimized" ? (
                <div className="drv-phone-only">
                  <MiniNavigationCard
                    trip={trip}
                    later={later}
                    metrics={metrics}
                    refs={refs}
                    now={now}
                    livePos={livePos}
                    navOrigin={navOrigin}
                    roadRoute={roadRoute}
                    onExpand={() => onChangeNavState("active")}
                    onExit={() => onChangeNavState("off")}
                  />
                </div>
              ) : null}

              <div className="drv-grid">
                <div className="drv-col-left">
                  <TripHeroCard trip={trip} refs={refs} />
                  <TripProgressCard trip={trip} events={events.data ?? []} refs={refs} now={now} />
                  {trip.notes ? <DispatchCallout notes={trip.notes} /> : null}
                  <div className="drv-tablet-only drv-tablet-stops-wrap">
                    <TabletStopsCard trip={trip} refs={refs} metrics={metrics} waybill={waybill.data} now={now} />
                  </div>
                  <div className="drv-phone-only">
                    <PhoneRouteCard trip={trip} refs={refs} metrics={metrics} now={now} />
                  </div>
                  <div className="drv-phone-only">
                    <RigSummaryCard trip={trip} refs={refs} waybill={waybill.data} />
                  </div>
                </div>

                <div className="drv-col-right drv-tablet-only">
                  {navState === "minimized" ? (
                    <MiniNavigationCard
                      trip={trip}
                      later={later}
                      metrics={metrics}
                      refs={refs}
                      now={now}
                      livePos={livePos}
                      navOrigin={navOrigin}
                      roadRoute={roadRoute}
                      onExpand={() => onChangeNavState("active")}
                      onExit={() => onChangeNavState("off")}
                    />
                  ) : (
                    <DriverRoutePanel
                      trip={trip}
                      later={later}
                      metrics={metrics}
                      refs={refs}
                      now={now}
                      onStartNavigate={() => onChangeNavState("preview")}
                    />
                  )}
                  <RigSummaryCard trip={trip} refs={refs} waybill={waybill.data} />
                </div>
              </div>

              <SecondaryDetails
                driver={driver}
                trip={trip}
                later={later}
                doneTrips={doneTrips}
                events={events.data ?? []}
                waybill={waybill.data}
                metrics={metrics}
                refs={refs}
                now={now}
                onSignOut={onSignOut}
              />
            </div>
          </main>

          <footer className="drv-bottom-bar">
            <div className="drv-bottom-inner">
              <div className="drv-bottom-mobile-stack">
                <button
                  type="button"
                  className="drv-btn drv-btn-primary drv-btn-block"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.label}
                </button>
                <div className="drv-bottom-secondary-row" style={{ marginTop: 10 }}>
                  <button
                    type="button"
                    className="drv-btn drv-btn-nav"
                    disabled={!metrics.nextStopSite}
                    onClick={() => onChangeNavState(navState === "minimized" ? "active" : "preview")}
                  >
                    <NavigateIcon />
                    <span>Navigate</span>
                  </button>
                  <button type="button" className="drv-btn drv-btn-secondary" onClick={() => onOpenWaybill(trip.id)}>
                    <WaybillIcon />
                    <span>Waybill</span>
                  </button>
                  <button type="button" className="drv-btn drv-btn-secondary" onClick={() => setReporting(true)}>
                    <ReportIcon />
                    <span>Report</span>
                  </button>
                </div>
              </div>

              <div className="drv-bottom-tablet-row">
                <button
                  type="button"
                  className="drv-btn drv-btn-primary"
                  disabled={primaryAction.disabled}
                  onClick={primaryAction.onClick}
                >
                  {primaryAction.label}
                </button>
                <button type="button" className="drv-btn drv-btn-secondary" onClick={() => onOpenWaybill(trip.id)}>
                  <WaybillIcon />
                  <span>Waybill</span>
                </button>
                <button type="button" className="drv-btn drv-btn-secondary" onClick={() => setReporting(true)}>
                  <ReportIcon />
                  <span>Report a problem</span>
                </button>
              </div>
            </div>
          </footer>
        </>
      )}

      {reporting ? <IssueModal trip={trip} onClose={() => setReporting(false)} /> : null}
    </>
  );
}
