import { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import {
  Box,
  CheckCircle2,
  Clock,
  History,
  LayoutGrid,
  Pause,
  Play,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { flowIn, scrubEach, scrubIn, useScrollReveal } from "@/lib/motion";

type SpatialTabId = "3d" | "dvr" | "designer";

interface LazyInteractiveVideoProps {
  src: string;
  poster: string;
  accent: string;
  scrubLabel: string;
  ariaLabel: string;
}

function LazyInteractiveVideo({
  src,
  poster,
  accent,
  scrubLabel,
  ariaLabel,
}: LazyInteractiveVideoProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);

  // Lazy-load and auto-play ONLY when scrolled into view (zero initial page load cost)
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setInView(true);
          const video = videoRef.current;
          if (video && !prefersReducedMotion) {
            void video.play().then(() => setIsPlaying(true)).catch(() => {});
          }
        } else {
          const video = videoRef.current;
          if (video && !video.paused) {
            video.pause();
            setIsPlaying(false);
          }
        }
      },
      { rootMargin: "200px 0px", threshold: 0.2 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [src]);

  // Reset state cleanly when switching tabs between 3D Twin and DVR Replay
  useEffect(() => {
    setProgress(0);
    setDuration(0);
    const video = videoRef.current;
    if (!video) return;
    video.load();
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (inView && !prefersReducedMotion) {
      void video.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  }, [src, inView]);

  const handleTogglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleScrub = (value: number) => {
    const video = videoRef.current;
    setProgress(value);
    if (video && duration > 0) {
      if (!video.paused) {
        video.pause();
        setIsPlaying(false);
      }
      video.currentTime = value * duration;
    }
  };

  return (
    <div ref={containerRef} className="space-y-3">
      <div className="relative rounded-[18px] overflow-hidden border border-[var(--cl-border-strong)] shadow-[0_24px_64px_-18px_rgba(0,0,0,0.5)] bg-[#070d1b]">
        <video
          ref={videoRef}
          src={inView ? src : undefined}
          poster={poster}
          muted
          loop
          playsInline
          preload={inView ? "auto" : "none"}
          aria-label={ariaLabel}
          onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (v.duration > 0) setProgress(v.currentTime / v.duration);
          }}
          className="w-full h-auto block aspect-[1280/760] object-cover"
        />
      </div>

      {/* Clean External Scrubber Bar (sits cleanly BELOW the frame, never overlapping the UI) */}
      <div className="flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] glass-subtle">
        <button
          type="button"
          onClick={handleTogglePlay}
          className="cl-btn-ghost inline-flex items-center gap-1.5 px-3 py-1.5 text-xs shrink-0 cursor-pointer"
        >
          {isPlaying ? (
            <>
              <Pause className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Play</span>
            </>
          )}
        </button>

        <input
          type="range"
          min={0}
          max={1}
          step={0.005}
          value={progress}
          aria-label={scrubLabel}
          onChange={(e) => handleScrub(Number(e.target.value))}
          style={{ accentColor: accent }}
          className="flex-1 h-1.5 cursor-pointer"
        />

        <span className="hidden sm:inline text-xs font-medium text-muted-foreground shrink-0">
          Drag to scrub
        </span>
      </div>
    </div>
  );
}

const TABS: readonly {
  id: SpatialTabId;
  name: string;
  tagline: string;
  description: string;
  icon: typeof Box;
  accent: string;
  points: readonly string[];
}[] = [
  {
    id: "3d",
    name: "3D Site Twin",
    tagline: "Interactive Three.js yard & dock view",
    description:
      "Orbit your distribution yard in real time, inspect occupied trailers and racks, and switch between Iso, Yard, Racks, and Top camera angles, driven directly by live site state.",
    icon: Box,
    accent: "var(--cl-blue)",
    points: [
      "Powered directly by live yard and dock occupancy",
      "Click any truck or rack in 3D to inspect status and contents",
      "Instant Iso, Top, Yard, and Racks camera presets",
    ],
  },
  {
    id: "dvr",
    name: "DVR Replay",
    tagline: "Rewind operational history on the map",
    description:
      "Scrub backward through any shift at 1x, 4x, or 10x directly on the site map, turning every check-in, slot change, and dock turn into an auditable visual timeline.",
    icon: History,
    accent: "var(--cl-orange)",
    points: [
      "Exact check-in, yard slot, and dock timestamps on one timeline",
      "Review peak inbound waves without scrubbing CCTV footage",
      "Jump back to Live Site in one click",
    ],
  },
  {
    id: "designer",
    name: "Site Designer",
    tagline: "Model your physical depot without code",
    description:
      "Paint gates, dock doors, yard slots, staging lanes, offices, and storage racks onto your site grid, with Ambient, Bulky, Cold chain, and Hazmat zones synced across all apps.",
    icon: LayoutGrid,
    accent: "var(--cl-purple)",
    points: [
      "Saved layouts update Control Tower, Gate, and 3D Twin together",
      "Automatically derives addressable locations and rack capacities",
      "Reconfigure seasonal overflow zones in minutes",
    ],
  },
];

const DVR_REASONS = [
  {
    icon: ShieldAlert,
    title: "Resolve detention & demurrage disputes",
    body: "When a carrier contests wait times or late dock access, scrub directly to the exact check-in, yard assignment, and dock arrival timestamp instead of hunting through hours of CCTV.",
  },
  {
    icon: Clock,
    title: "Spot recurring shift & gate bottlenecks",
    body: "Replay peak inbound waves at accelerated speed to see which dock doors stall, where yard slots overflow, and when handoffs between Gate and Warehouse slow down.",
  },
  {
    icon: History,
    title: "Faster shift handoffs & incident audits",
    body: "Incoming Control Tower planners can review the previous shift in seconds, seeing where trucks are now and how the yard got into that state.",
  },
] as const;

function revealSpatial(root: HTMLElement) {
  const head = root.querySelector("[data-reveal='head']");
  if (head) flowIn(head, {}, { drift: 3 });

  // Animate the whole tab bar, not each button: transforms on children of a scroll container
  // make the container scroll and show a scrollbar while they settle.
  const tabs = root.querySelector("[data-reveal='tabs']");
  if (tabs) scrubIn(tabs, { y: 24 });

  const panel = root.querySelector("[data-reveal='panel']");
  if (panel) flowIn(panel, { y: 80 }, { drift: 3 });

  const why = root.querySelector("[data-reveal='why']");
  if (why) flowIn(why, { y: 80 }, { drift: 3 });

  const reasons = root.querySelector("[data-reveal='reasons']");
  if (reasons) scrubEach(reasons.querySelectorAll("[data-reveal='reason']"), { y: 60 });
}

export function SpatialFeaturesShowcase() {
  const sectionRef = useScrollReveal<HTMLElement>(revealSpatial);
  const [activeId, setActiveId] = useState<SpatialTabId>("3d");
  const active = TABS.find((t) => t.id === activeId) ?? TABS[0];
  const tablistRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const tabRefs = useRef<Partial<Record<SpatialTabId, HTMLButtonElement | null>>>({});

  // Slide one indicator between tabs instead of restyling each button.
  // Re-measure on resize so it stays aligned when the tabs reflow.
  useEffect(() => {
    const list = tablistRef.current;
    const indicator = indicatorRef.current;
    if (!list || !indicator) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const place = (animate: boolean) => {
      const btn = tabRefs.current[activeId];
      if (!btn) return;
      gsap.to(indicator, {
        x: btn.offsetLeft,
        width: btn.offsetWidth,
        duration: animate && !reduce ? 0.5 : 0,
        ease: "power3.out",
        overwrite: "auto",
      });
    };

    place(true);
    const ro = new ResizeObserver(() => place(false));
    ro.observe(list);
    return () => ro.disconnect();
  }, [activeId]);

  return (
    <section
      ref={sectionRef}
      id="spatial-tools"
      aria-labelledby="spatial-heading"
      className="relative scroll-mt-24 py-20 sm:py-28 px-4 sm:px-6"
    >
      <div className="max-w-6xl mx-auto">
        <div data-reveal="head" className="max-w-3xl mb-10">
          <h2
            id="spatial-heading"
            className="text-3xl sm:text-5xl font-extrabold tracking-[-0.03em] text-foreground leading-[1.08] text-balance"
          >
            3D Site Twin, DVR Replay, and Site Designer
          </h2>
          <p className="mt-4 text-base sm:text-lg text-muted-foreground leading-relaxed max-w-[68ch]">
            Switch between isolated live recordings of our 3D Site Twin and DVR Replay, or inspect
            how Site Designer models your physical yard. Drag the timeline yourself at any time.
          </p>
        </div>

        {/* Clean 3-Tab Switcher */}
        <div
          data-reveal="tabs"
          role="tablist"
          aria-label="Spatial intelligence features"
          ref={tablistRef}
          className="relative glass-strong rounded-2xl p-1.5 grid grid-cols-3 gap-1 mb-6"
        >
            <span
              ref={indicatorRef}
              aria-hidden="true"
              className="pointer-events-none absolute top-1.5 bottom-1.5 left-0 rounded-xl border transition-[background-color,border-color,box-shadow] duration-500"
              style={{
                backgroundColor: `color-mix(in srgb, ${active.accent} 10%, transparent)`,
                borderColor: `color-mix(in srgb, ${active.accent} 32%, transparent)`,
                boxShadow: `0 0 20px -10px ${active.accent}`,
              }}
            />
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeId;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  type="button"
                  role="tab"
                  id={`spatial-tab-${tab.id}`}
                  aria-selected={isActive}
                  aria-controls={`spatial-panel-${tab.id}`}
                  onClick={() => setActiveId(tab.id)}
                  className={cn(
                    "relative z-10 min-w-0 inline-flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 rounded-xl px-2 sm:px-4 py-2 sm:py-2.5 text-xs sm:text-sm text-center font-semibold leading-tight transition-colors duration-200 cursor-pointer",
                    isActive
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground hover:bg-black/[0.03] dark:hover:bg-white/[0.04]",
                  )}
                >
                  <Icon
                    className="w-4 h-4 shrink-0 transition-colors duration-300"
                    style={{ color: isActive ? tab.accent : undefined }}
                    aria-hidden="true"
                  />
                  <span>{tab.name}</span>
                </button>
              );
            })}
        </div>

        {/* Unified Feature Stage */}
        <div
          data-reveal="panel"
          role="tabpanel"
          id={`spatial-panel-${active.id}`}
          aria-labelledby={`spatial-tab-${active.id}`}
          className="glass-panel rounded-[24px] p-5 sm:p-7 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <h3 className="text-2xl sm:text-3xl font-extrabold tracking-[-0.02em] text-foreground m-0">
                {active.name}
              </h3>
              <p className="mt-2 text-sm sm:text-base text-muted-foreground leading-relaxed m-0">
                {active.description}
              </p>
            </div>
            <ul className="flex flex-wrap gap-2 list-none p-0 m-0">
              {active.points.map((pt) => (
                <li
                  key={pt}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.04] dark:bg-white/[0.07] text-xs font-semibold text-foreground/90"
                >
                  <CheckCircle2
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: active.accent }}
                    aria-hidden="true"
                  />
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
          </div>

          {active.id === "3d" && (
            <LazyInteractiveVideo
              src="/captures/reel-3d-twin.mp4"
              poster="/captures/poster-3d-twin.png"
              accent="#3b82f6"
              scrubLabel="Scrub 3D Site Twin orbit recording"
              ariaLabel="Interactive recording of CoreLogistics 3D Site Twin orbiting the yard and switching camera presets"
            />
          )}

          {active.id === "dvr" && (
            <LazyInteractiveVideo
              src="/captures/reel-dvr-replay.mp4"
              poster="/captures/poster-dvr-replay.png"
              accent="#ff9500"
              scrubLabel="Scrub DVR Replay timeline recording"
              ariaLabel="Interactive recording of CoreLogistics DVR Replay scrubbing through historical yard and dock events"
            />
          )}

          {active.id === "designer" && (
            <div className="relative rounded-[18px] overflow-hidden border border-[var(--cl-border-strong)] shadow-xl bg-slate-950/5">
              <img
                src="/captures/tower-designer-light.png"
                alt="CoreLogistics Site Designer grid editor showing Brush & Placement Tools, Zone configuration, and Derived locations"
                width={1280}
                height={800}
                loading="lazy"
                className="theme-show-when-light w-full h-auto block"
              />
              <img
                src="/captures/tower-designer-dark.png"
                alt="CoreLogistics Site Designer grid editor showing Brush & Placement Tools, Zone configuration, and Derived locations"
                width={1280}
                height={800}
                loading="lazy"
                className="theme-show-when-dark w-full h-auto block"
              />
            </div>
          )}
        </div>

        {/* Dedicated Explanation: Why DVR Replay Matters */}
        <div data-reveal="why" className="mt-8 glass-panel rounded-[24px] p-6 sm:p-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 mb-6 border-b border-[var(--cl-border)]">
            <div className="max-w-2xl">
              <h3 className="text-xl sm:text-2xl font-extrabold tracking-[-0.02em] text-foreground m-0">
                Why DVR Replay matters for distribution sites
              </h3>
              <p className="mt-2 text-sm sm:text-[15px] text-muted-foreground leading-relaxed m-0">
                Live dashboards tell you what is happening right now, but most yard disputes,
                detention fees, and bottleneck investigations happen hours later. DVR Replay turns
                your site map into an instant operational flight recorder.
              </p>
            </div>
            {activeId !== "dvr" && (
              <button
                type="button"
                onClick={() => setActiveId("dvr")}
                className="cl-btn-ghost px-4 py-2 text-xs sm:text-sm shrink-0 self-start md:self-auto cursor-pointer"
              >
                Watch DVR Replay above
              </button>
            )}
          </div>

          {/* Three columns split by hairlines, not three boxed cards */}
          <div data-reveal="reasons" className="grid md:grid-cols-3 gap-8">
            {DVR_REASONS.map((reason) => {
              const Icon = reason.icon;
              return (
                <div
                  key={reason.title}
                  data-reveal="reason"
                  className="space-y-2.5 md:pl-7 md:first:pl-0 md:border-l md:first:border-l-0 border-[var(--cl-border)]"
                >
                  <Icon className="w-5 h-5 text-[var(--cl-orange)]" aria-hidden="true" />
                  <h4 className="text-base font-bold text-foreground m-0">{reason.title}</h4>
                  <p className="text-sm text-muted-foreground leading-relaxed m-0">{reason.body}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
