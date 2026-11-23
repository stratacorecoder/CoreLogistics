import { formatDuration, type Trip } from "@corelogistics/contracts";
import { fmtTime, type Refs } from "@corelogistics/ui";
import { useEffect, useMemo, useState } from "react";
import {
  DriverRouteMap,
  formatStepDistance,
  haversineKm,
  TurnDirectionIcon,
  type RoadRoute,
  type RouteMetrics,
} from "./DriverRoutePanel";

function formatNavDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h} hr ${rem} min` : `${h} hr`;
}

export function DriverNavigation({
  trip,
  later,
  metrics,
  refs,
  now,
  livePos,
  navOrigin,
  roadRoute,
  onExit,
}: {
  trip: Trip;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
  livePos: [number, number] | null;
  navOrigin: [number, number] | null;
  roadRoute: RoadRoute;
  onExit: () => void;
}) {
  const [phase, setPhase] = useState<"preview" | "active">("preview");
  const [stepsOpen, setStepsOpen] = useState(false);
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  const destSite = metrics.nextStopSite;
  const destName = destSite?.name ?? refs.siteName(trip.destinationSiteId);
  const originName = refs.siteName(trip.originSiteId);

  const totalKm = roadRoute.distanceKm > 0 ? roadRoute.distanceKm : metrics.routeDistanceKm;
  const totalMin = roadRoute.durationMin > 0 ? roadRoute.durationMin : Math.max(1, Math.round((totalKm / 40) * 60));
  const etaIso = useMemo(() => new Date(now + totalMin * 60_000).toISOString(), [now, totalMin]);

  // Automatically advance to the closest upcoming maneuver when live GPS moves.
  useEffect(() => {
    if (phase !== "active" || !livePos || roadRoute.steps.length === 0) return;
    let bestIdx = currentStepIdx;
    let bestDist = Infinity;
    for (let i = currentStepIdx; i < roadRoute.steps.length; i++) {
      const loc = roadRoute.steps[i]?.location;
      if (!loc) continue;
      const d = haversineKm(livePos, loc);
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx > currentStepIdx && bestDist < 0.08) {
      setCurrentStepIdx(bestIdx);
    }
  }, [phase, livePos, roadRoute.steps, currentStepIdx]);

  useEffect(() => {
    setCurrentStepIdx(0);
  }, [roadRoute.steps.length, trip.id]);

  const currentStep = roadRoute.steps[currentStepIdx] ?? {
    instruction: roadRoute.loading ? `Calculating route to ${destName}…` : `Head toward ${destName}`,
    distanceM: Math.round(totalKm * 1000),
    maneuverType: "depart",
  };
  const nextStep = roadRoute.steps[currentStepIdx + 1] ?? null;

  const activeFocusPoint: [number, number] | null =
    phase === "active"
      ? currentStep.location ?? livePos ?? navOrigin
      : null;

  return (
    <div className="drv-gmaps-shell">
      {phase === "preview" ? (
        <header className="drv-gmaps-preview-top">
          <button type="button" className="drv-back-btn" onClick={onExit} aria-label="Back to active trip">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <div className="drv-gmaps-route-pill">
            <span className="drv-gmaps-route-text">
              {livePos ? "Current location" : originName} → {destName}
            </span>
          </div>
        </header>
      ) : (
        <header className="drv-gmaps-turn-wrap" role="region" aria-label="Turn-by-turn navigation">
          <div className="drv-gmaps-turn-card">
            <span className="drv-gmaps-turn-icon">
              <TurnDirectionIcon modifier={currentStep.modifier} type={currentStep.maneuverType} size={32} />
            </span>
            <div className="drv-gmaps-turn-copy">
              {currentStep.distanceM > 0 ? (
                <span className="drv-gmaps-turn-dist">{formatStepDistance(currentStep.distanceM)}</span>
              ) : null}
              <strong className="drv-gmaps-turn-street">{currentStep.instruction}</strong>
            </div>
          </div>
          {nextStep ? (
            <div className="drv-gmaps-then-bar">
              <span className="drv-gmaps-then-label">Then</span>
              <TurnDirectionIcon modifier={nextStep.modifier} type={nextStep.maneuverType} size={16} />
              <span className="drv-gmaps-then-text">{nextStep.instruction}</span>
            </div>
          ) : null}
        </header>
      )}

      <div className="drv-gmaps-map">
        <DriverRouteMap
          trip={trip}
          later={later}
          metrics={metrics}
          refs={refs}
          now={now}
          navigating
          livePos={livePos}
          roadCoords={roadRoute.coords}
          focusPoint={activeFocusPoint}
          focusZoom={16}
        />
      </div>

      {phase === "preview" ? (
        <footer className="drv-gmaps-sheet">
          <div className="drv-gmaps-sheet-inner">
            <div className="drv-gmaps-preview-meta">
              <div className="drv-gmaps-eta-row">
                <span className="drv-gmaps-eta-time">{formatNavDuration(totalMin)}</span>
                <span className="drv-gmaps-eta-dist">({totalKm.toFixed(1)} km)</span>
              </div>
              <p className="drv-gmaps-preview-sub">
                {roadRoute.loading
                  ? "Finding fastest driving route…"
                  : roadRoute.summary
                    ? `Fastest route via ${roadRoute.summary}`
                    : `Route to ${destName}`}
              </p>
            </div>
            <div className="drv-gmaps-preview-actions">
              <button
                type="button"
                className="drv-btn drv-btn-primary drv-gmaps-start-btn"
                onClick={() => setPhase("active")}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <polygon points="3 11 22 2 13 21 11 13 3 11" />
                </svg>
                <span>Start</span>
              </button>
              <button
                type="button"
                className="drv-btn drv-btn-secondary drv-gmaps-steps-btn"
                onClick={() => setStepsOpen(true)}
                disabled={roadRoute.steps.length === 0}
              >
                <span>Steps</span>
              </button>
            </div>
          </div>
        </footer>
      ) : (
        <footer className="drv-gmaps-sheet">
          <div className="drv-gmaps-active-bar">
            <div className="drv-gmaps-active-eta">
              <span className="drv-gmaps-active-min">{formatNavDuration(totalMin)}</span>
              <span className="drv-gmaps-active-sub">
                {totalKm.toFixed(1)} km · {fmtTime(etaIso)}
              </span>
            </div>
            <div className="drv-gmaps-active-actions">
              <button
                type="button"
                className="drv-btn drv-btn-secondary"
                onClick={() => setStepsOpen(true)}
                disabled={roadRoute.steps.length === 0}
              >
                <span>Steps</span>
              </button>
              <button type="button" className="drv-gmaps-exit-btn" onClick={onExit}>
                Exit
              </button>
            </div>
          </div>
        </footer>
      )}

      {stepsOpen ? (
        <div className="modal-backdrop" onMouseDown={() => setStepsOpen(false)}>
          <div className="modal" role="dialog" aria-modal="true" aria-label="Route directions" onMouseDown={(e) => e.stopPropagation()}>
            <header className="modal-head">
              <h3>Directions · {formatDuration(totalMin)} ({totalKm.toFixed(1)} km)</h3>
              <button type="button" className="drv-signout-btn" onClick={() => setStepsOpen(false)}>
                Close
              </button>
            </header>
            <ol className="drv-gmaps-steps-list">
              {roadRoute.steps.map((step, idx) => (
                <li key={`${idx}-${step.instruction}`} className={`drv-gmaps-step-item${phase === "active" && idx === currentStepIdx ? " is-current" : ""}`}>
                  <span className="drv-gmaps-step-icon">
                    <TurnDirectionIcon modifier={step.modifier} type={step.maneuverType} size={18} />
                  </span>
                  <span className="drv-gmaps-step-text">{step.instruction}</span>
                  <span className="drv-gmaps-step-dist">
                    {step.distanceM > 0 ? formatStepDistance(step.distanceM) : ""}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : null}
    </div>
  );
}
