import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  ArrowRight,
  CheckCircle2,
  PackageCheck,
  Radio,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { flowIn, scrubEach, useScrollReveal } from "@/lib/motion";

type StationId = "tower" | "gate" | "warehouse" | "driver";

interface StationStep {
  id: StationId;
  order: number;
  name: string;
  role: string;
  summary: string;
  actionLabel: string;
  completedActionLabel: string;
  lightImg: string;
  darkImg: string;
  alt: string;
  telemetry: {
    tripStatus: string;
    statusTone: "blue" | "orange" | "purple" | "green";
    yardState: string;
    dockState: string;
    freightState: string;
    eventLog: string;
    actor: string;
  };
  highlights: readonly string[];
}

const STATIONS: readonly StationStep[] = [
  {
    id: "tower",
    order: 1,
    name: "Control Tower",
    role: "Planners & Dispatchers",
    summary:
      "Planners dispatch trip TRP-1050 on plate NGT 4359, watch live yard occupancy on the spatial map, and monitor active trips across sites.",
    actionLabel: "Dispatch Trip TRP-1050",
    completedActionLabel: "Dispatched to Gate & Cab",
    lightImg: "/captures/tower-live-light.png",
    darkImg: "/captures/tower-live-dark.png",
    alt: "CoreLogistics Control Tower showing the live Northgate Depot site map, yard occupancy, active trips, and operational activity log",
    telemetry: {
      tripStatus: "Dispatched",
      statusTone: "blue",
      yardState: "DEP-N · Expected",
      dockState: "Unassigned",
      freightState: "Manifest queued",
      eventLog: "Trip TRP-1050 (NGT 4359) dispatched from DEP-N to WH-C",
      actor: "Ava Chen · Planner",
    },
    highlights: [
      "Live spatial site map with Standard, Heat, Flow, 3D Twin, and DVR Replay views",
      "Five-column dispatch pipeline with waybill generation and instant operator nudges",
      "Fleet management, site layout designer, and operational analytics in one shell",
    ],
  },
  {
    id: "gate",
    order: 2,
    name: "Gate & Yard",
    role: "Yard Guards & Gate Operators",
    summary:
      "When NGT 4359 arrives at Northgate Depot, the gate operator checks the plate in, assigns yard slot P08 or dock door DD1, and issues the gate pass.",
    actionLabel: "Check In & Assign Dock DD1",
    completedActionLabel: "Checked In at Dock DD1",
    lightImg: "/captures/gate-light.png",
    darkImg: "/captures/gate-dark.png",
    alt: "CoreLogistics Gate & Yard station showing plate check-in, live yard and dock grid, detention alerts, and on-site truck queue",
    telemetry: {
      tripStatus: "At Dock",
      statusTone: "orange",
      yardState: "DEP-N · Yard P08",
      dockState: "Dock DD1 Assigned",
      freightState: "Ready for floor",
      eventLog: "Plate NGT 4359 checked in and moved to Dock DD1",
      actor: "Rico Santos · Yard Guard",
    },
    highlights: [
      "Fast plate check-in and check-out built for standing gate booths and tablets",
      "Real-time yard slot and dock door occupancy synced straight to Control Tower",
      "Automatic detention and overtime alerts with one-tap jockey or driver nudges",
    ],
  },
  {
    id: "warehouse",
    order: 3,
    name: "Warehouse Floor",
    role: "Floor Leads & Receivers",
    summary:
      "Warehouse staff see the docked load immediately, scan incoming SKUs against receipt RCV-1026, sort handling units, and stage outbound picks.",
    actionLabel: "Confirm Receive & Stage Pick",
    completedActionLabel: "Load Staged for Departure",
    lightImg: "/captures/warehouse-light.png",
    darkImg: "/captures/warehouse-dark.png",
    alt: "CoreLogistics Warehouse floor station showing open receipts, SKU progress bars, handling units, and Receive, Sort, Putaway, Pick, and Load tabs",
    telemetry: {
      tripStatus: "Loading Complete",
      statusTone: "purple",
      yardState: "WH-C · Dock DD1",
      dockState: "DD1 Sealed",
      freightState: "4 HUs · 100% Staged",
      eventLog: "Receipt RCV-1026 reconciled and outbound handling units staged",
      actor: "Mina Cruz · Floor Lead",
    },
    highlights: [
      "Dedicated floor workflows for Receive, Sort, Putaway, Pick & Stage, Load, and Stock",
      "Large touch targets and clear SKU progress bars designed for standing floor use",
      "Cold-chain, rack bin capacity, and expiry watch surfaced without leaving the task",
    ],
  },
  {
    id: "driver",
    order: 4,
    name: "Driver Cab",
    role: "Fleet Drivers",
    summary:
      "The driver follows their live route and geofenced stops in the cab, reads dispatch notes, views the digital waybill, and confirms arrival with e-POD.",
    actionLabel: "Confirm Arrival & e-POD",
    completedActionLabel: "Delivered · Record Closed",
    lightImg: "/captures/driver-light.png",
    darkImg: "/captures/driver-dark.png",
    alt: "CoreLogistics Driver cab interface showing active trip route map, geofenced stops, reefer dispatch note, waybill, and delivery confirmation action",
    telemetry: {
      tripStatus: "Delivered",
      statusTone: "green",
      yardState: "WH-C · Geofence 600m",
      dockState: "C-Zone Complete",
      freightState: "e-POD Captured",
      eventLog: "Driver confirmed arrival and closed delivery record for TRP-1050",
      actor: "Jose Mendoza · Driver",
    },
    highlights: [
      "Turn-by-turn route view with geofenced stop status and dispatch instructions",
      "One-tap digital waybill, problem reporting, and delivery confirmation in cab",
      "Every milestone writes back to the exact same trip record visible in Control Tower",
    ],
  },
];

const STATION_ICONS: Record<StationId, typeof Radio> = {
  tower: Radio,
  gate: ShieldCheck,
  warehouse: PackageCheck,
  driver: Truck,
};

function toneClasses(tone: StationStep["telemetry"]["statusTone"]): string {
  switch (tone) {
    case "blue":
      return "bg-[color-mix(in_srgb,var(--cl-blue)_14%,transparent)] text-[var(--cl-blue)]";
    case "orange":
      return "bg-[color-mix(in_srgb,var(--cl-orange)_16%,transparent)] text-[var(--cl-orange)]";
    case "purple":
      return "bg-[color-mix(in_srgb,var(--cl-purple)_16%,transparent)] text-[var(--cl-purple)]";
    case "green":
      return "bg-[color-mix(in_srgb,var(--cl-green)_16%,transparent)] text-[var(--cl-green)]";
  }
}

const BURST_COLORS = ["var(--cl-green)", "var(--cl-blue)", "var(--cl-orange)", "var(--cl-purple)"];

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

// Palette-coloured particles that fly out of `layer` and fade. Each one removes itself when done.
function burst(layer: HTMLElement, count: number) {
  for (let i = 0; i < count; i++) {
    const particle = document.createElement("span");
    particle.className = "absolute left-1/2 top-1/2 h-2 w-2 rounded-full";
    particle.style.marginLeft = "-4px";
    particle.style.marginTop = "-4px";
    particle.style.background = BURST_COLORS[i % BURST_COLORS.length];
    layer.appendChild(particle);

    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.5;
    const distance = 70 + Math.random() * 60;
    gsap.fromTo(
      particle,
      { x: 0, y: 0, scale: 0.4, opacity: 1 },
      {
        x: Math.cos(angle) * distance,
        y: Math.sin(angle) * distance - 20,
        rotation: Math.random() * 360,
        scale: 1,
        opacity: 0,
        duration: 1 + Math.random() * 0.4,
        ease: "power3.out",
        onComplete: () => particle.remove(),
      },
    );
  }
}

function revealHandoff(root: HTMLElement) {
  const head = root.querySelector("[data-reveal='head']");
  if (head) flowIn(head, {}, { drift: 3 });

  const tabs = root.querySelector("[data-reveal='tabs']");
  if (tabs) scrubEach(tabs.querySelectorAll("[role='tab']"), { y: 28 });

  const panel = root.querySelector("[data-reveal='panel']");
  if (panel) flowIn(panel, { y: 80, scale: 0.97 }, { drift: 3 });
}

export function StationHandoffSimulator() {
  const sectionRef = useScrollReveal<HTMLElement>(revealHandoff);
  const [activeIndex, setActiveIndex] = useState(0);
  const [completedStep, setCompletedStep] = useState(-1);
  const [towerSubView, setTowerSubView] = useState<"live" | "dispatch">("live");

  const station = STATIONS[activeIndex];
  const isCurrentCompleted = completedStep >= activeIndex;
  const allCompleted = completedStep >= STATIONS.length - 1;

  const lightSrc =
    station.id === "tower" && towerSubView === "dispatch"
      ? "/captures/tower-dispatch-light.png"
      : station.lightImg;
  const darkSrc =
    station.id === "tower" && towerSubView === "dispatch"
      ? "/captures/tower-dispatch-dark.png"
      : station.darkImg;

  const progressRef = useRef<HTMLDivElement>(null);
  const frameRef = useRef<HTMLDivElement>(null);
  const telemetryRef = useRef<HTMLDivElement>(null);
  const eventRef = useRef<HTMLDivElement>(null);
  const buttonLabelRef = useRef<HTMLSpanElement>(null);
  const actionRingRef = useRef<HTMLSpanElement>(null);
  const actionBurstRef = useRef<HTMLSpanElement>(null);
  const closedBadgeRef = useRef<HTMLSpanElement>(null);
  const prevActiveRef = useRef(activeIndex);
  const prevCompletedRef = useRef(completedStep);
  const syncedCount = Math.min(STATIONS.length, Math.max(0, completedStep + 1));

  // The progress bar fills as stations sync, and empties on reset.
  useEffect(() => {
    if (!progressRef.current) return;
    gsap.to(progressRef.current, {
      scaleX: syncedCount / STATIONS.length,
      duration: prefersReducedMotion() ? 0 : 0.8,
      ease: "power3.out",
      overwrite: "auto",
    });
  }, [syncedCount]);

  // Switching stations: the capture frame settles in and the record values write in one by one.
  useEffect(() => {
    if (prevActiveRef.current === activeIndex) return;
    prevActiveRef.current = activeIndex;
    if (prefersReducedMotion()) return;

    const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
    if (frameRef.current) {
      tl.fromTo(
        frameRef.current,
        { opacity: 0.4, scale: 0.985 },
        { opacity: 1, scale: 1, duration: 0.5 },
        0,
      );
    }
    if (telemetryRef.current) {
      tl.fromTo(
        Array.from(telemetryRef.current.children),
        { y: 8, opacity: 0 },
        { y: 0, opacity: 1, duration: 0.45, stagger: 0.06 },
        0,
      );
    }
    if (eventRef.current) {
      tl.fromTo(eventRef.current, { y: 6, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45 }, 0.15);
    }
  }, [activeIndex]);

  // The action label refreshes whenever the station or its state changes.
  useEffect(() => {
    if (!buttonLabelRef.current || prefersReducedMotion()) return;
    gsap.fromTo(
      buttonLabelRef.current,
      { y: 8, opacity: 0 },
      { y: 0, opacity: 1, duration: 0.4, ease: "power2.out", overwrite: "auto" },
    );
  }, [activeIndex, isCurrentCompleted]);

  // Forward progress only (not reset): each newly synced tab pulses and pops its check. The action
  // throws a burst. The final station adds a bigger burst and the "all synced" badge.
  useEffect(() => {
    const prev = prevCompletedRef.current;
    prevCompletedRef.current = completedStep;
    if (completedStep <= prev || prefersReducedMotion()) return;

    for (let i = prev + 1; i <= completedStep; i++) {
      const tab = document.getElementById(`tab-${STATIONS[i].id}`);
      const pulse = tab?.querySelector<HTMLElement>("[data-pulse]");
      const check = tab?.querySelector<HTMLElement>("[data-sync]");
      if (pulse) {
        gsap.fromTo(
          pulse,
          { scale: 1, opacity: 0.9 },
          { scale: 1.7, opacity: 0, duration: 0.9, ease: "power2.out", overwrite: "auto" },
        );
      }
      if (check) {
        gsap.fromTo(
          check,
          { scale: 0.3, rotation: -25, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: 0.6, ease: "back.out(2.4)", overwrite: "auto" },
        );
      }
    }

    if (actionRingRef.current) {
      gsap.fromTo(
        actionRingRef.current,
        { scale: 1, opacity: 0.9 },
        { scale: 1.12, opacity: 0, duration: 0.8, ease: "power2.out", overwrite: "auto" },
      );
    }
    if (actionBurstRef.current) burst(actionBurstRef.current, allCompleted ? 24 : 10);

    if (allCompleted && closedBadgeRef.current) {
      gsap.fromTo(
        closedBadgeRef.current,
        { scale: 0.6, opacity: 0 },
        { scale: 1, opacity: 1, duration: 0.6, ease: "back.out(2)", delay: 0.2, overwrite: "auto" },
      );
    }
  }, [completedStep, allCompleted]);

  const handleTriggerHandoff = () => {
    const nextCompleted = Math.max(completedStep, activeIndex);
    setCompletedStep(nextCompleted);
    if (activeIndex < STATIONS.length - 1) {
      setActiveIndex(activeIndex + 1);
    }
  };

  const handleReset = () => {
    setActiveIndex(0);
    setCompletedStep(-1);
    setTowerSubView("live");
  };

  return (
    <section
      ref={sectionRef}
      id="interactive-tour"
      aria-labelledby="handoff-heading"
      className="relative scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div data-reveal="head" className="max-w-3xl mb-10">
          <h2
            id="handoff-heading"
            className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
          >
            See how one trip moves across all four stations
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[68ch]">
            Every screen below is captured directly from CoreLogistics. Step through this
            illustrative handoff walkthrough to see how an action at one station updates the shared
            record for every other role, without exposing your live operations.
          </p>
        </div>

        {/* Station Selector Strip */}
        <div
          data-reveal="tabs"
          role="tablist"
          aria-label="CoreLogistics operational stations"
          className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6"
        >
          {STATIONS.map((item, idx) => {
            const Icon = STATION_ICONS[item.id];
            const isActive = idx === activeIndex;
            const isDone = completedStep >= idx;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                id={`tab-${item.id}`}
                aria-selected={isActive}
                aria-controls={`panel-${item.id}`}
                onClick={() => setActiveIndex(idx)}
                className={cn(
                  "text-left rounded-[16px] px-4 py-3.5 transition-all cursor-pointer border",
                  isActive
                    ? "glass-strong border-[var(--cl-blue)] shadow-md"
                    : "glass-subtle hover:border-[var(--cl-border-strong)]",
                )}
              >
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <span
                    className={cn(
                      "relative w-8 h-8 rounded-[10px] inline-flex items-center justify-center",
                      isActive
                        ? "bg-[color-mix(in_srgb,var(--cl-blue)_15%,transparent)] text-[var(--cl-blue)]"
                        : "bg-black/5 dark:bg-white/10 text-muted-foreground",
                    )}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span
                      data-pulse
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 rounded-[10px] border-2 border-[var(--cl-green)] opacity-0"
                    />
                  </span>
                  {isDone ? (
                    <span data-sync className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cl-green)]">
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Synced
                    </span>
                  ) : (
                    <span className="data-mono text-xs font-semibold text-muted-foreground">
                      Step {item.order}/4
                    </span>
                  )}
                </div>
                <p className="text-sm font-bold text-foreground leading-tight">{item.name}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{item.role}</p>
              </button>
            );
          })}
        </div>

        {/* Trip progress: fills as each station syncs */}
        <div className="mb-6">
          <div className="flex items-center justify-between gap-3 mb-2">
            <span className="text-xs font-semibold text-muted-foreground">Trip progress</span>
            <span className="data-mono text-xs font-semibold text-foreground">
              {syncedCount} of {STATIONS.length} synced
            </span>
          </div>
          <div className="h-1.5 rounded-full overflow-hidden bg-black/[0.07] dark:bg-white/[0.08]">
            <div
              ref={progressRef}
              className="h-full w-full rounded-full origin-left bg-[var(--cl-green)]"
              style={{ transform: "scaleX(0)" }}
            />
          </div>
        </div>

        {/* Main Interactive Stage */}
        <div
          data-reveal="panel"
          role="tabpanel"
          id={`panel-${station.id}`}
          aria-labelledby={`tab-${station.id}`}
          className="glass-panel rounded-[24px] p-5 sm:p-7"
        >
          {/* Synchronized Shared Operational Record Strip (Illustrative Demo State) */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[var(--cl-border)]">
            <div ref={telemetryRef} className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <div>
                <span className="block text-[11px] font-semibold text-muted-foreground">
                  Demo Trip Record
                </span>
                <span className="data-mono text-sm font-bold text-foreground">
                  TRP-1050 · NGT 4359
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-muted-foreground">
                  Status
                </span>
                <span
                  className={cn(
                    "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold",
                    toneClasses(station.telemetry.statusTone),
                  )}
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-current" aria-hidden="true" />
                  {station.telemetry.tripStatus}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-muted-foreground">
                  Yard & Dock
                </span>
                <span className="data-mono text-xs sm:text-sm font-semibold text-foreground">
                  {station.telemetry.yardState} · {station.telemetry.dockState}
                </span>
              </div>
              <div>
                <span className="block text-[11px] font-semibold text-muted-foreground">
                  Freight State
                </span>
                <span className="data-mono text-xs sm:text-sm font-semibold text-foreground">
                  {station.telemetry.freightState}
                </span>
              </div>
            </div>

            {allCompleted && (
              <div className="flex flex-wrap items-center gap-2">
                <span
                  ref={closedBadgeRef}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold text-[var(--cl-green)] bg-[color-mix(in_srgb,var(--cl-green)_14%,transparent)]"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  All {STATIONS.length} stations synced
                </span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="cl-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  Reset Walkthrough
                </button>
              </div>
            )}
          </div>

          <div className="grid lg:grid-cols-12 gap-6 lg:gap-8 items-start">
            {/* Left: Real App Capture Frame */}
            <div className="lg:col-span-8">
              <div className="flex items-center justify-between gap-3 mb-3">
                <p className="text-xs font-semibold text-muted-foreground">
                  Real interface capture ·{" "}
                  <span className="text-foreground">{station.name}</span>
                </p>
                {station.id === "tower" && (
                  <div className="inline-flex rounded-[10px] p-0.5 bg-black/5 dark:bg-white/10">
                    <button
                      type="button"
                      onClick={() => setTowerSubView("live")}
                      className={cn(
                        "px-2.5 py-1 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer",
                        towerSubView === "live"
                          ? "bg-[var(--cl-surface-strong)] text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Live Site Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setTowerSubView("dispatch")}
                      className={cn(
                        "px-2.5 py-1 rounded-[8px] text-xs font-semibold transition-colors cursor-pointer",
                        towerSubView === "dispatch"
                          ? "bg-[var(--cl-surface-strong)] text-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      Dispatch Pipeline
                    </button>
                  </div>
                )}
              </div>

              <div
                ref={frameRef}
                className="relative rounded-[16px] overflow-hidden border border-[var(--cl-border-strong)] shadow-lg bg-slate-950/5"
              >
                <img
                  src={lightSrc}
                  alt={station.alt}
                  width={1280}
                  height={800}
                  loading="lazy"
                  className="theme-show-when-light w-full h-auto block"
                />
                <img
                  src={darkSrc}
                  alt={station.alt}
                  width={1280}
                  height={800}
                  loading="lazy"
                  className="theme-show-when-dark w-full h-auto block"
                />
              </div>

              {/* Simulated Live Event Feed Line */}
              <div
                ref={eventRef}
                aria-live="polite"
                className="mt-3 flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-[12px] bg-black/[0.03] dark:bg-white/[0.04] border border-[var(--cl-border)] text-xs"
              >
                <span className="font-medium text-foreground">{station.telemetry.eventLog}</span>
                <span className="data-mono text-muted-foreground">{station.telemetry.actor}</span>
              </div>
            </div>

            {/* Right: Station Explanation & Interactive Handoff Trigger */}
            <div className="lg:col-span-4 flex flex-col justify-between h-full gap-6">
              <div>
                <h3 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-foreground">
                  {station.name}
                </h3>
                <p className="mt-2.5 text-sm sm:text-[15px] text-muted-foreground leading-relaxed">
                  {station.summary}
                </p>

                <ul className="mt-5 space-y-2.5 list-none p-0 m-0">
                  {station.highlights.map((bullet) => (
                    <li
                      key={bullet}
                      className="flex items-start gap-2.5 text-sm text-foreground/90 leading-snug"
                    >
                      <CheckCircle2
                        className="w-4 h-4 mt-0.5 shrink-0 text-[var(--cl-blue)]"
                        aria-hidden="true"
                      />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-[var(--cl-border)] space-y-3">
                <div className="relative w-full">
                  <button
                    type="button"
                    onClick={handleTriggerHandoff}
                    className="cl-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm cursor-pointer"
                  >
                    <span ref={buttonLabelRef}>
                      {isCurrentCompleted ? station.completedActionLabel : station.actionLabel}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                  {/* Ring and burst layers sit over the button and never take clicks */}
                  <span
                    ref={actionRingRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-xl border-2 border-[var(--cl-green)] opacity-0"
                  />
                  <span
                    ref={actionBurstRef}
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0"
                  />
                </div>
                <p className="text-xs text-muted-foreground text-center">
                  Simulated preview only. Live deployments are provisioned per client after
                  consultation.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
