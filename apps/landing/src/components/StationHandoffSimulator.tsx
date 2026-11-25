import { useState } from "react";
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

export function StationHandoffSimulator() {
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
      id="interactive-tour"
      aria-labelledby="handoff-heading"
      className="relative scroll-mt-24 py-24 sm:py-32 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-3xl mb-10">
          <h2
            id="handoff-heading"
            className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
          >
            See how one trip moves across all four stations
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[68ch]">
            Every screen below is captured directly from CoreLogistics. Step through this
            illustrative handoff walkthrough to see how an action at one station updates the shared
            record for every other role—without exposing your live operations.
          </p>
        </div>

        {/* Station Selector Strip */}
        <div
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
                      "w-8 h-8 rounded-[10px] inline-flex items-center justify-center",
                      isActive
                        ? "bg-[color-mix(in_srgb,var(--cl-blue)_15%,transparent)] text-[var(--cl-blue)]"
                        : "bg-black/5 dark:bg-white/10 text-muted-foreground",
                    )}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </span>
                  {isDone ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--cl-green)]">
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

        {/* Main Interactive Stage */}
        <div
          role="tabpanel"
          id={`panel-${station.id}`}
          aria-labelledby={`tab-${station.id}`}
          className="glass-panel rounded-[24px] p-5 sm:p-7"
        >
          {/* Synchronized Shared Operational Record Strip (Illustrative Demo State) */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-5 mb-6 border-b border-[var(--cl-border)]">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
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
              <button
                type="button"
                onClick={handleReset}
                className="cl-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                Reset Walkthrough
              </button>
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

              <div className="relative rounded-[16px] overflow-hidden border border-[var(--cl-border-strong)] shadow-lg bg-slate-950/5">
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
                <button
                  type="button"
                  onClick={handleTriggerHandoff}
                  className="cl-btn-primary w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm cursor-pointer"
                >
                  <span>
                    {isCurrentCompleted ? station.completedActionLabel : station.actionLabel}
                  </span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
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
