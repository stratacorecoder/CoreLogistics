import { formatDuration, humanize, type Driver, type EventRecord, type Trip, type Waybill } from "@corelogistics/contracts";
import {
  api,
  buildTripJourney,
  Empty,
  ErrorNote,
  fmtTime,
  fromNow,
  LoginPage,
  NudgeBanner,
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
import { useEffect, useState } from "react";
import { DriverRoutePanel, useRouteMetrics, type RouteMetrics } from "./DriverRoutePanel";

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

export default function App() {
  const { user, ready, signIn, signOut } = useAuth("driver");
  const refs = useRefs(Boolean(user));
  const driver = user?.driverId ? refs.drivers?.find((d) => d.id === user.driverId) ?? null : null;

  useEffect(() => {
    if (driver) setActor(driver.name);
  }, [driver]);

  if (!ready) return null;
  if (!user) return <LoginPage onSubmit={signIn} />;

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

  const list = [...(active.data ?? [])].sort((a, b) => rank(a) - rank(b) || Date.parse(a.plannedDeparture) - Date.parse(b.plannedDeparture));
  const current = list[0] ?? null;
  const later = list.slice(1);

  useEffect(() => {
    if (!current || current.status !== "arrived") {
      setScreen("trip");
    }
  }, [current?.id, current?.status]);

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
          onChangeScreen={setScreen}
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
  const points = [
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

  return (
    <section className="drv-card drv-route-card" aria-label="Route stops">
      <div className="drv-route-head">
        <h2 className="drv-section-title">Route</h2>
        <span className="drv-sub drv-num">
          {metrics.routeDistanceKm > 0 ? `${metrics.routeDistanceKm.toFixed(1)} km` : "Direct leg"} · {metrics.legProgressPct}% done
        </span>
      </div>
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

function ActiveTripWorkspace({
  driver,
  trip,
  later,
  doneTrips,
  refs,
  now,
  error,
  screen,
  onChangeScreen,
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
  onChangeScreen: (next: "trip" | "epod") => void;
  onOpenWaybill: (tripId: string) => void;
  onSignOut: () => void;
}) {
  const { busy, run } = useAction();
  const events = useApi<EventRecord[]>(`/trips/${trip.id}/events`, { live: (e) => e.tripId === trip.id });
  const waybill = useApi<Waybill>(`/trips/${trip.id}/waybill`, { live: false });
  const metrics = useRouteMetrics(trip, driver, refs, now);
  const [reporting, setReporting] = useState(false);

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

  if (screen === "epod") {
    return (
      <main className="drv-scroll">
        <div className="drv-container">
          <div className="drv-epod-head">
            <button type="button" className="drv-back-btn" onClick={() => onChangeScreen("trip")} aria-label="Back to active trip">
              &lt;
            </button>
            <div>
              <h1 className="drv-epod-title">Confirm delivery</h1>
              <p className="drv-epod-sub">
                {trip.code} · {refs.siteName(trip.destinationSiteId)}
              </p>
            </div>
          </div>
          <p className="drv-sub">Loading confirmation view…</p>
        </div>
      </main>
    );
  }

  return (
    <>
      <main className="drv-scroll">
        <div className="drv-container">
          <DriverHeader driver={driver} />
          <NudgeBanner role="driver" driverId={driver.id} />
          <ErrorNote error={error} />

          <div className="drv-grid">
            <div className="drv-col-left">
              <TripHeroCard trip={trip} refs={refs} />
              <TripProgressCard trip={trip} events={events.data ?? []} refs={refs} now={now} />
              {trip.notes ? <DispatchCallout notes={trip.notes} /> : null}
              <div className="drv-phone-only">
                <PhoneRouteCard trip={trip} refs={refs} metrics={metrics} now={now} />
              </div>
              <div className="drv-phone-only">
                <RigSummaryCard trip={trip} refs={refs} waybill={waybill.data} />
              </div>
            </div>

            <div className="drv-col-right drv-tablet-only">
              <DriverRoutePanel trip={trip} later={later} metrics={metrics} refs={refs} now={now} />
              <RigSummaryCard trip={trip} refs={refs} waybill={waybill.data} />
            </div>
          </div>

          <div className="drv-session-bar">
            <span className="drv-sub">
              {doneTrips.length} completed · {later.length} queued
            </span>
            <button type="button" className="drv-signout-btn" onClick={onSignOut}>
              Sign out
            </button>
          </div>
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
              {metrics.mapsUrl ? (
                <a
                  href={metrics.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="drv-btn drv-btn-nav"
                >
                  <NavigateIcon />
                  <span>Navigate</span>
                </a>
              ) : (
                <button type="button" className="drv-btn drv-btn-nav" disabled>
                  <NavigateIcon />
                  <span>Navigate</span>
                </button>
              )}
              <button type="button" className="drv-btn drv-btn-secondary" onClick={() => onOpenWaybill(trip.id)}>
                <WaybillIcon />
                <span>Waybill</span>
              </button>
              <button type="button" className="drv-btn drv-btn-secondary" onClick={() => setReporting((v) => !v)}>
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
            <button type="button" className="drv-btn drv-btn-secondary" onClick={() => setReporting((v) => !v)}>
              <ReportIcon />
              <span>Report a problem</span>
            </button>
          </div>
        </div>
      </footer>

      {reporting ? (
        <div className="modal-backdrop" onMouseDown={() => setReporting(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Report a problem" onMouseDown={(e) => e.stopPropagation()}>
            <header className="modal-head">
              <h3>Report a problem</h3>
              <button type="button" className="drv-signout-btn" onClick={() => setReporting(false)}>
                Close
              </button>
            </header>
            <p className="drv-sub">Issue form loading in next step.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
