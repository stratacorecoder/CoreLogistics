import { formatDuration, type Trip } from "@corelogistics/contracts";
import { fmtTime, type Refs } from "@corelogistics/ui";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  DriverRouteMap,
  formatStepDistance,
  haversineKm,
  TurnDirectionIcon,
  type NavStep,
  type RoadRoute,
  type RouteMetrics,
} from "./DriverRoutePanel";

gsap.registerPlugin(useGSAP);

export type NavState = "off" | "preview" | "active" | "minimized";

export function formatNavDuration(minutes: number): string {
  const m = Math.max(1, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rem = m % 60;
  return rem > 0 ? `${h} hr ${rem} min` : `${h} hr`;
}

export function useNavigationStep(
  isActive: boolean,
  livePos: [number, number] | null,
  roadRoute: RoadRoute,
  metrics: RouteMetrics,
  tripId: string,
  destName: string,
  now: number,
) {
  const [currentStepIdx, setCurrentStepIdx] = useState(0);

  const totalKm = roadRoute.distanceKm > 0 ? roadRoute.distanceKm : metrics.routeDistanceKm;
  const totalMin = roadRoute.durationMin > 0 ? roadRoute.durationMin : Math.max(1, Math.round((totalKm / 40) * 60));
  const etaIso = useMemo(() => new Date(now + totalMin * 60_000).toISOString(), [now, totalMin]);

  useEffect(() => {
    if (!isActive || !livePos || roadRoute.steps.length === 0) return;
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
  }, [isActive, livePos, roadRoute.steps, currentStepIdx]);

  useEffect(() => {
    setCurrentStepIdx(0);
  }, [roadRoute.steps.length, tripId]);

  const currentStep: NavStep = roadRoute.steps[currentStepIdx] ?? {
    instruction: roadRoute.loading ? `Calculating route to ${destName}…` : `Head toward ${destName}`,
    distanceM: Math.round(totalKm * 1000),
    maneuverType: "depart",
  };
  const nextStep = roadRoute.steps[currentStepIdx + 1] ?? null;

  return { currentStepIdx, currentStep, nextStep, totalKm, totalMin, etaIso };
}

function MinimizeIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="4 14 10 14 10 20" />
      <polyline points="20 10 14 10 14 4" />
      <line x1="14" y1="10" x2="21" y2="3" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  );
}

function ExpandIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="15 3 21 3 21 9" />
      <polyline points="9 21 3 21 3 15" />
      <line x1="21" y1="3" x2="14" y2="10" />
      <line x1="3" y1="21" x2="10" y2="14" />
    </svg>
  );
}

export function DriverNavigation({
  phase,
  trip,
  later,
  metrics,
  refs,
  now,
  livePos,
  navOrigin,
  roadRoute,
  onStart,
  onMinimize,
  onExit,
}: {
  phase: "preview" | "active";
  trip: Trip;
  later: Trip[];
  metrics: RouteMetrics;
  refs: Refs;
  now: number;
  livePos: [number, number] | null;
  navOrigin: [number, number] | null;
  roadRoute: RoadRoute;
  onStart: () => void;
  onMinimize: () => void;
  onExit: () => void;
}) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const [stepsOpen, setStepsOpen] = useState(false);

  const destSite = metrics.nextStopSite;
  const destName = destSite?.name ?? refs.siteName(trip.destinationSiteId);
  const originName = refs.siteName(trip.originSiteId);

  const { currentStepIdx, currentStep, nextStep, totalKm, totalMin, etaIso } = useNavigationStep(
    phase === "active",
    livePos,
    roadRoute,
    metrics,
    trip.id,
    destName,
    now,
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (phase === "preview") {
          gsap.from(".drv-gmaps-preview-top", { y: -16, autoAlpha: 0, duration: 0.24, ease: "power2.out", clearProps: "all" });
          gsap.from(".drv-gmaps-sheet", { y: 24, autoAlpha: 0, duration: 0.28, ease: "power3.out", clearProps: "all" });
        } else {
          gsap.from(".drv-gmaps-turn-card", { y: -20, autoAlpha: 0, duration: 0.26, ease: "power3.out", clearProps: "all" });
          gsap.from(".drv-gmaps-then-bar", { y: -8, autoAlpha: 0, duration: 0.2, delay: 0.06, ease: "power2.out", clearProps: "all" });
          gsap.from(".drv-gmaps-sheet", { y: 18, autoAlpha: 0, duration: 0.24, ease: "power2.out", clearProps: "all" });
        }
      });
      return () => mm.revert();
    },
    { scope: shellRef, dependencies: [phase] },
  );

  const activeFocusPoint: [number, number] | null =
    phase === "active" ? currentStep.location ?? livePos ?? navOrigin : null;

  return (
    <div ref={shellRef} className="drv-gmaps-shell">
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
          <button type="button" className="drv-gmaps-min-btn" onClick={onMinimize} aria-label="Minimize navigation" title="Minimize">
            <MinimizeIcon />
          </button>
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
            <button
              type="button"
              className="drv-gmaps-turn-min-btn"
              onClick={onMinimize}
              aria-label="Minimize navigation"
              title="Minimize to dashboard"
            >
              <MinimizeIcon />
            </button>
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
              <button type="button" className="drv-btn drv-btn-primary drv-gmaps-start-btn" onClick={onStart}>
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

/** Compact Picture-in-Picture navigation card shown on Phone while minimized over the dashboard. */
export function MiniNavigationCard({
  trip,
  later,
  metrics,
  refs,
  now,
  livePos,
  navOrigin,
  roadRoute,
  onExpand,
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
  onExpand: () => void;
  onExit: () => void;
}) {
  const cardRef = useRef<HTMLElement | null>(null);
  const destName = metrics.nextStopSite?.name ?? refs.siteName(trip.destinationSiteId);
  const { currentStep, totalKm, totalMin } = useNavigationStep(true, livePos, roadRoute, metrics, trip.id, destName, now);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.from(cardRef.current, { y: -12, autoAlpha: 0, duration: 0.24, ease: "power2.out", clearProps: "all" });
      });
      return () => mm.revert();
    },
    { scope: cardRef },
  );

  return (
    <section ref={cardRef} className="drv-mini-nav" aria-label="Minimized navigation">
      <div className="drv-mini-nav-bar">
        <span className="drv-mini-nav-icon">
          <TurnDirectionIcon modifier={currentStep.modifier} type={currentStep.maneuverType} size={20} />
        </span>
        <div className="drv-mini-nav-copy">
          <strong className="drv-mini-nav-inst">
            {currentStep.distanceM > 0 ? `${formatStepDistance(currentStep.distanceM)} · ` : ""}
            {currentStep.instruction}
          </strong>
          <span className="drv-mini-nav-eta">
            {formatNavDuration(totalMin)} ({totalKm.toFixed(1)} km)
          </span>
        </div>
        <div className="drv-mini-nav-actions">
          <button type="button" className="drv-mini-nav-btn" onClick={onExpand} aria-label="Expand navigation">
            <ExpandIcon />
          </button>
          <button type="button" className="drv-mini-nav-exit" onClick={onExit}>
            Exit
          </button>
        </div>
      </div>
      <div className="drv-mini-nav-map">
        <DriverRouteMap
          trip={trip}
          later={later}
          metrics={metrics}
          refs={refs}
          now={now}
          navigating
          livePos={livePos}
          roadCoords={roadRoute.coords}
          focusPoint={currentStep.location ?? livePos ?? navOrigin}
          focusZoom={15}
        />
      </div>
    </section>
  );
}
