import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { CalendarCheck, PackageCheck, Play, Radio, Truck } from "lucide-react";
import { cn } from "@/lib/utils";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

const INJECTED_STYLES = `
  .gsap-reveal { visibility: hidden; }

  @media (prefers-reduced-motion: reduce) {
    .gsap-reveal { visibility: visible !important; }
  }

  /* Brief full-screen cinema title-card intro */
  .intro-video-cover {
      color-scheme: only dark;
      color: #f8fafc;
      background:
          radial-gradient(circle at 22% 20%, rgba(30, 64, 175, 0.28) 0%, transparent 52%),
          radial-gradient(circle at 78% 82%, rgba(14, 116, 144, 0.22) 0%, transparent 52%),
          #050a15;
  }

  .intro-grid-dark {
      background-size: 56px 56px;
      background-image:
          linear-gradient(to right, rgba(255, 255, 255, 0.045) 1px, transparent 1px),
          linear-gradient(to bottom, rgba(255, 255, 255, 0.045) 1px, transparent 1px);
      mask-image: radial-gradient(ellipse at center, black 10%, transparent 76%);
      -webkit-mask-image: radial-gradient(ellipse at center, black 10%, transparent 76%);
  }

  .bg-grid-theme {
      background-size: 60px 60px;
      background-image:
          linear-gradient(to right, color-mix(in srgb, var(--color-foreground) 6%, transparent) 1px, transparent 1px),
          linear-gradient(to bottom, color-mix(in srgb, var(--color-foreground) 6%, transparent) 1px, transparent 1px);
      mask-image: radial-gradient(ellipse at center, black 0%, transparent 72%);
      -webkit-mask-image: radial-gradient(ellipse at center, black 0%, transparent 72%);
  }

  .text-3d-matte {
      color: var(--color-foreground);
      text-shadow:
          0 10px 30px color-mix(in srgb, var(--color-foreground) 14%, transparent),
          0 2px 4px color-mix(in srgb, var(--color-foreground) 8%, transparent);
  }

  .text-card-silver-matte {
      color: #f8fafc;
      text-shadow:
          0 12px 28px rgba(0, 0, 0, 0.72),
          0 2px 6px rgba(0, 0, 0, 0.55);
  }

  /* Deep Obsidian Physical Card with Real App Backdrop & Dynamic Mouse Lighting */
  .premium-depth-card {
      color-scheme: only dark;
      color: #f8fafc;
      accent-color: #4da3ff;
      background: linear-gradient(145deg, #102552 0%, #091326 52%, #060b16 100%);
      box-shadow:
          0 40px 100px -20px rgba(4, 10, 24, 0.85),
          0 20px 40px -20px rgba(4, 10, 24, 0.75),
          inset 0 1px 2px rgba(255, 255, 255, 0.22),
          inset 0 -2px 4px rgba(0, 0, 0, 0.75);
      border: 1px solid rgba(255, 255, 255, 0.1);
      position: relative;
  }

  .card-backdrop-vignette {
      background:
          radial-gradient(ellipse at center, rgba(6, 12, 26, 0.42) 0%, rgba(5, 10, 22, 0.86) 72%, rgba(4, 8, 18, 0.96) 100%);
  }

  .card-sheen {
      position: absolute; inset: 0; border-radius: inherit; pointer-events: none; z-index: 50;
      background: radial-gradient(800px circle at var(--mouse-x, 50%) var(--mouse-y, 50%), rgba(125, 190, 255, 0.1) 0%, transparent 42%);
      mix-blend-mode: screen; transition: opacity 0.3s ease;
  }

  /* Realistic iPhone Mockup Hardware */
  .iphone-bezel {
      background-color: #11141b;
      box-shadow:
          inset 0 0 0 2px #525866,
          inset 0 0 0 7px #05070c,
          0 40px 80px -15px rgba(0, 0, 0, 0.9),
          0 15px 25px -5px rgba(0, 0, 0, 0.7);
      transform-style: preserve-3d;
  }

  .hardware-btn {
      background: linear-gradient(90deg, #475569 0%, #171c26 100%);
      box-shadow:
          -2px 0 5px rgba(0, 0, 0, 0.8),
          inset -1px 0 1px rgba(255, 255, 255, 0.16),
          inset 1px 0 2px rgba(0, 0, 0, 0.8);
      border-left: 1px solid rgba(255, 255, 255, 0.06);
  }

  .screen-glare {
      background: linear-gradient(112deg, rgba(255, 255, 255, 0.1) 0%, rgba(255, 255, 255, 0) 42%);
  }

  .floating-ui-badge {
      background: linear-gradient(135deg, rgba(15, 28, 56, 0.92) 0%, rgba(10, 18, 36, 0.86) 100%);
      backdrop-filter: blur(22px);
      -webkit-backdrop-filter: blur(22px);
      box-shadow:
          0 0 0 1px rgba(255, 255, 255, 0.14),
          0 24px 48px -12px rgba(0, 0, 0, 0.8),
          inset 0 1px 1px rgba(255, 255, 255, 0.2);
  }

  /* Physical Tactile Buttons */
  .btn-modern-light, .btn-modern-dark {
      transition: transform 0.28s cubic-bezier(0.25, 1, 0.5, 1), box-shadow 0.28s ease, background-color 0.2s ease;
  }
  .btn-modern-light {
      background: linear-gradient(180deg, #0a74e0 0%, #0066cc 100%);
      color: #ffffff;
      box-shadow:
          0 0 0 1px rgba(0, 102, 204, 0.35),
          0 4px 10px rgba(0, 102, 204, 0.28),
          0 16px 32px -6px rgba(0, 102, 204, 0.45),
          inset 0 1px 1px rgba(255, 255, 255, 0.35);
  }
  .btn-modern-light:hover {
      transform: translateY(-2px);
      box-shadow:
          0 0 0 1px rgba(0, 102, 204, 0.45),
          0 8px 16px -2px rgba(0, 102, 204, 0.35),
          0 22px 36px -6px rgba(0, 102, 204, 0.52),
          inset 0 1px 1px rgba(255, 255, 255, 0.4);
  }
  .btn-modern-light:active {
      transform: scale(0.98);
  }

  .btn-modern-dark {
      background: var(--cl-surface-strong);
      color: var(--cl-ink);
      box-shadow:
          0 0 0 1px var(--cl-border-strong),
          0 10px 26px -8px rgba(15, 23, 42, 0.2),
          inset 0 1px 1px var(--cl-highlight);
  }
  .btn-modern-dark:hover {
      transform: translateY(-2px);
      box-shadow:
          0 0 0 1px var(--cl-blue),
          0 16px 32px -8px rgba(15, 23, 42, 0.26),
          inset 0 1px 1px var(--cl-highlight);
  }
  .btn-modern-dark:active {
      transform: scale(0.98);
  }

  .progress-ring {
      transform: rotate(-90deg);
      transform-origin: center;
      stroke-dasharray: 251;
      stroke-dashoffset: 251;
      stroke-linecap: round;
  }

  @media (prefers-reduced-motion: reduce) {
    .progress-ring {
      stroke-dashoffset: 38;
    }
  }
`;

export interface CinematicHeroProps extends React.HTMLAttributes<HTMLDivElement> {
  brandName?: string;
  tagline1?: string;
  tagline2?: string;
  cardHeading?: string;
  cardDescription?: React.ReactNode;
  metricValue?: number;
  metricLabel?: string;
  ctaHeading?: string;
  ctaDescription?: string;
  primaryCtaHref?: string;
  secondaryCtaHref?: string;
}

export function CinematicHero({
  brandName = "CoreLogistics",
  tagline1 = "Run the whole site,",
  tagline2 = "from one live record.",
  cardHeading = "Four stations, one picture.",
  cardDescription = (
    <>
      <span className="text-white font-semibold">CoreLogistics</span> connects Control Tower, Gate,
      Warehouse, and Driver around one live site map—so every truck, dock door, and pallet stays in
      sync.
    </>
  ),
  metricValue = 4,
  metricLabel = "Unified Stations",
  ctaHeading = "Tailored to your distribution site.",
  ctaDescription = "We configure CoreLogistics around your yard layout, dock count, and floor workflows. Schedule a consultation to map your operation.",
  primaryCtaHref = "#consultation",
  secondaryCtaHref = "#interactive-tour",
  className,
  ...props
}: CinematicHeroProps) {
  const [showIntroCover, setShowIntroCover] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  });

  const introCoverRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mainCardRef = useRef<HTMLDivElement>(null);
  const mockupRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef<number>(0);

  // Brief ~2.2s full-screen video-style title-card intro
  useEffect(() => {
    if (!showIntroCover || !introCoverRef.current) return;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const ctx = gsap.context(() => {
      gsap.set(".cover-line-1", { autoAlpha: 0, y: 36, scale: 0.94, filter: "blur(12px)" });
      gsap.set(".cover-line-2", { autoAlpha: 1, clipPath: "inset(0 100% 0 0)" });

      const tl = gsap.timeline({
        onComplete: () => {
          document.body.style.overflow = prevOverflow;
          setShowIntroCover(false);
        },
      });

      tl.to(".cover-line-1", {
        duration: 0.85,
        autoAlpha: 1,
        y: 0,
        scale: 1,
        filter: "blur(0px)",
        ease: "expo.out",
      })
        .to(
          ".cover-line-2",
          {
            duration: 0.8,
            clipPath: "inset(0 0% 0 0)",
            ease: "power4.inOut",
          },
          "-=0.45",
        )
        .to(
          introCoverRef.current,
          {
            yPercent: -100,
            duration: 0.85,
            ease: "expo.inOut",
          },
          "+=0.55",
        );
    }, introCoverRef);

    return () => {
      document.body.style.overflow = prevOverflow;
      ctx.revert();
    };
  }, [showIntroCover]);

  // 1. Desktop-only 3D Mouse Tilt (respects reduced motion & touch devices)
  useEffect(() => {
    const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    if (prefersReducedMotion || !finePointer) return;

    const handleMouseMove = (e: MouseEvent) => {
      if (window.scrollY > window.innerHeight * 3) return;

      cancelAnimationFrame(requestRef.current);

      requestRef.current = requestAnimationFrame(() => {
        if (mainCardRef.current && mockupRef.current) {
          const rect = mainCardRef.current.getBoundingClientRect();
          const mouseX = e.clientX - rect.left;
          const mouseY = e.clientY - rect.top;

          mainCardRef.current.style.setProperty("--mouse-x", `${mouseX}px`);
          mainCardRef.current.style.setProperty("--mouse-y", `${mouseY}px`);

          const xVal = (e.clientX / window.innerWidth - 0.5) * 2;
          const yVal = (e.clientY / window.innerHeight - 0.5) * 2;

          gsap.to(mockupRef.current, {
            rotationY: xVal * 10,
            rotationX: -yVal * 10,
            ease: "power3.out",
            duration: 1.1,
          });
        }
      });
    };

    window.addEventListener("mousemove", handleMouseMove);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      cancelAnimationFrame(requestRef.current);
    };
  }, []);

  // 2. Reversible, Responsive GSAP Scroll Timeline via gsap.matchMedia()
  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add(
      {
        isDesktop: "(min-width: 768px) and (prefers-reduced-motion: no-preference)",
        isMobile: "(max-width: 767px) and (prefers-reduced-motion: no-preference)",
      },
      (context) => {
        const isMobile = Boolean(context.conditions?.isMobile);
        const cardW = isMobile ? "92vw" : "86vw";
        const cardH = isMobile ? "86vh" : "84vh";
        const cardR = isMobile ? "24px" : "36px";

        // Explicit deterministic initial states so forward & reverse scrub match 100%
        gsap.set(".hero-text-wrapper", { autoAlpha: 1 });
        gsap.set(".hero-headline-block", { autoAlpha: 1, y: 0, scale: 1, filter: "blur(0px)" });
        gsap.set(".text-track", { autoAlpha: 1 });
        gsap.set(".bg-grid-theme", { autoAlpha: 0.6, scale: 1, filter: "blur(0px)" });
        gsap.set(".hero-app-left", { x: 0, y: 14, rotationY: 14, scale: 0.92, autoAlpha: 1 });
        gsap.set(".hero-app-right", { x: 0, y: 14, rotationY: -14, scale: 0.92, autoAlpha: 1 });
        gsap.set(".hero-app-center", { y: 0, scale: 1, autoAlpha: 1, filter: "blur(0px)" });

        gsap.set(".main-card", {
          y: () => window.innerHeight + 160,
          width: cardW,
          height: cardH,
          borderRadius: cardR,
          autoAlpha: 1,
        });
        gsap.set(".card-live-backdrop", {
          x: 0,
          y: 30,
          scale: 1.14,
          opacity: 0.5,
          filter: "blur(1px)",
        });
        gsap.set(".phone-screen-img", { y: 0 });
        gsap.set(".phone-station-1", { autoAlpha: 1, y: 0, scale: 1 });
        gsap.set([".phone-station-2", ".phone-station-3", ".phone-station-4"], {
          autoAlpha: 0,
          y: 28,
          scale: 0.96,
        });
        gsap.set(".station-pill-1", { backgroundColor: "rgba(59, 130, 246, 0.28)", color: "#ffffff" });
        gsap.set([".station-pill-2", ".station-pill-3", ".station-pill-4"], {
          backgroundColor: "rgba(255, 255, 255, 0.06)",
          color: "rgba(191, 219, 254, 0.7)",
        });
        gsap.set(".progress-ring", { strokeDashoffset: 188 });
        gsap.set(
          [
            ".card-left-text",
            ".card-right-text",
            ".mockup-scroll-wrapper",
            ".floating-badge",
            ".floating-badge-mid",
          ],
          { autoAlpha: 0 },
        );
        gsap.set(".cta-wrapper", { autoAlpha: 0, scale: 0.9, filter: "blur(18px)" });

        const counterObj = { val: 1 };
        const counterEl = containerRef.current?.querySelector<HTMLElement>(".counter-val");
        if (counterEl) counterEl.textContent = "1";

        const scrollTl = gsap.timeline({
          scrollTrigger: {
            trigger: containerRef.current,
            start: "top top",
            end: isMobile ? "+=2200" : "+=3000",
            pin: true,
            scrub: 0.75,
            invalidateOnRefresh: true,
            anticipatePin: 1,
          },
        });

        scrollTl
          // Act 1: 3D multi-app constellation splits outward while Control Tower zooms into the rising obsidian card
          .to(
            ".hero-app-left",
            {
              x: isMobile ? -60 : -160,
              y: -26,
              rotationY: 24,
              scale: 0.85,
              autoAlpha: 0,
              ease: "power2.inOut",
              duration: 1.0,
            },
            0,
          )
          .to(
            ".hero-app-right",
            {
              x: isMobile ? 60 : 160,
              y: -26,
              rotationY: -24,
              scale: 0.85,
              autoAlpha: 0,
              ease: "power2.inOut",
              duration: 1.0,
            },
            0,
          )
          .to(
            ".hero-app-center",
            {
              scale: 1.14,
              y: -36,
              autoAlpha: 0,
              filter: "blur(8px)",
              ease: "power2.inOut",
              duration: 1.0,
            },
            0,
          )
          .to(
            [".hero-headline-block", ".bg-grid-theme"],
            {
              y: -48,
              scale: 0.96,
              filter: "blur(10px)",
              autoAlpha: 0,
              ease: "power2.inOut",
              duration: 0.95,
            },
            0,
          )
          .to(".main-card", { y: 0, ease: "power3.inOut", duration: 1.1 }, 0.05)
          .to(
            ".card-live-backdrop",
            { scale: 1.04, y: 0, opacity: 0.36, filter: "blur(2px)", ease: "power2.out", duration: 1.2 },
            0.25,
          )
          .to(
            ".main-card",
            {
              width: "100%",
              height: "100%",
              borderRadius: "0px",
              ease: "power3.inOut",
              duration: 0.85,
            },
            0.85,
          )
          // Act 2: Phone glides in showing Station 1 (Control Tower)
          .fromTo(
            ".mockup-scroll-wrapper",
            { y: 150, z: -280, rotationX: 26, rotationY: -16, autoAlpha: 0, scale: 0.74 },
            {
              y: 0,
              z: 0,
              rotationX: 0,
              rotationY: isMobile ? 0 : -6,
              autoAlpha: 1,
              scale: 1,
              ease: "expo.out",
              duration: 1.1,
            },
            1.05,
          )
          .to(
            ".card-live-backdrop",
            { scale: 1.0, opacity: 0.22, filter: "blur(4px)", ease: "power2.inOut", duration: 1.0 },
            1.1,
          )
          .fromTo(
            ".card-left-text",
            { x: isMobile ? 0 : -36, y: isMobile ? 20 : 0, autoAlpha: 0 },
            { x: 0, y: 0, autoAlpha: 1, ease: "power3.out", duration: 0.85 },
            1.3,
          )
          .fromTo(
            ".card-right-text",
            { x: isMobile ? 0 : 36, y: isMobile ? -16 : 0, autoAlpha: 0, scale: 0.94 },
            { x: 0, y: 0, autoAlpha: 1, scale: 1, ease: "expo.out", duration: 0.85 },
            1.3,
          )
          .fromTo(
            ".floating-badge-2",
            { y: 36, autoAlpha: 0, scale: 0.84 },
            { y: 0, autoAlpha: 1, scale: 1, ease: "back.out(1.4)", duration: 0.7 },
            1.45,
          )
          // Act 3: Cycle smoothly through all 4 real stations (1 Tower -> 2 Gate -> 3 Warehouse -> 4 Driver)
          // Station 1 -> Station 2 (Gate & Yard)
          .to(".phone-station-1", { autoAlpha: 0, y: -24, scale: 0.96, duration: 0.45 }, 2.15)
          .to(".phone-station-2", { autoAlpha: 1, y: 0, scale: 1, duration: 0.5 }, 2.2)
          .to(".station-pill-1", { backgroundColor: "rgba(255, 255, 255, 0.06)", color: "rgba(191, 219, 254, 0.7)", duration: 0.35 }, 2.2)
          .to(".station-pill-2", { backgroundColor: "rgba(245, 158, 11, 0.28)", color: "#ffffff", duration: 0.35 }, 2.2)
          .to(".progress-ring", { strokeDashoffset: 126, duration: 0.5 }, 2.2)
          .to(
            counterObj,
            {
              val: 2,
              duration: 0.45,
              onUpdate: () => {
                if (counterEl) counterEl.textContent = String(Math.round(counterObj.val));
              },
            },
            2.2,
          )
          .to(".mockup-scroll-wrapper", { rotationY: isMobile ? 0 : -2, ease: "sine.inOut", duration: 0.7 }, 2.2)
          .fromTo(
            ".floating-badge-mid",
            { y: 32, autoAlpha: 0, scale: 0.84 },
            { y: 0, autoAlpha: 1, scale: 1, ease: "back.out(1.4)", duration: 0.6 },
            2.3,
          )
          // Station 2 -> Station 3 (Warehouse Floor)
          .to(".phone-station-2", { autoAlpha: 0, y: -24, scale: 0.96, duration: 0.45 }, 3.0)
          .to(".phone-station-3", { autoAlpha: 1, y: 0, scale: 1, duration: 0.5 }, 3.05)
          .to(".station-pill-2", { backgroundColor: "rgba(255, 255, 255, 0.06)", color: "rgba(191, 219, 254, 0.7)", duration: 0.35 }, 3.05)
          .to(".station-pill-3", { backgroundColor: "rgba(20, 184, 166, 0.28)", color: "#ffffff", duration: 0.35 }, 3.05)
          .to(".progress-ring", { strokeDashoffset: 63, duration: 0.5 }, 3.05)
          .to(
            counterObj,
            {
              val: 3,
              duration: 0.45,
              onUpdate: () => {
                if (counterEl) counterEl.textContent = String(Math.round(counterObj.val));
              },
            },
            3.05,
          )
          .to(".mockup-scroll-wrapper", { rotationY: isMobile ? 0 : 2, y: -6, ease: "sine.inOut", duration: 0.7 }, 3.05)
          .to(".card-live-backdrop", { x: isMobile ? -10 : -22, scale: 1.05, duration: 0.9 }, 3.05)
          // Station 3 -> Station 4 (Driver Cab)
          .to(".phone-station-3", { autoAlpha: 0, y: -24, scale: 0.96, duration: 0.45 }, 3.85)
          .to(".phone-station-4", { autoAlpha: 1, y: 0, scale: 1, duration: 0.5 }, 3.9)
          .to(".station-pill-3", { backgroundColor: "rgba(255, 255, 255, 0.06)", color: "rgba(191, 219, 254, 0.7)", duration: 0.35 }, 3.9)
          .to(".station-pill-4", { backgroundColor: "rgba(34, 197, 94, 0.28)", color: "#ffffff", duration: 0.35 }, 3.9)
          .to(".progress-ring", { strokeDashoffset: 0, duration: 0.5 }, 3.9)
          .to(
            counterObj,
            {
              val: metricValue,
              duration: 0.45,
              onUpdate: () => {
                if (counterEl) counterEl.textContent = String(Math.round(counterObj.val));
              },
            },
            3.9,
          )
          .to(".mockup-scroll-wrapper", { rotationY: isMobile ? 0 : 6, y: -10, ease: "sine.inOut", duration: 0.8 }, 3.9)
          .fromTo(
            ".floating-badge-1",
            { y: 36, autoAlpha: 0, scale: 0.84 },
            { y: 0, autoAlpha: 1, scale: 1, ease: "back.out(1.4)", duration: 0.6 },
            3.95,
          )
          .to(".phone-screen-img", { y: -28, ease: "sine.inOut", duration: 0.8 }, 4.1)
          // Act 4: Smooth reversible pullback into Consultation CTA
          .to(".hero-text-wrapper", { autoAlpha: 0, duration: 0.01 }, 4.95)
          .to(
            [
              ".mockup-scroll-wrapper",
              ".floating-badge",
              ".floating-badge-mid",
              ".card-left-text",
              ".card-right-text",
            ],
            {
              scale: 0.92,
              y: -24,
              z: -120,
              autoAlpha: 0,
              ease: "power3.in",
              duration: 0.65,
              stagger: 0.03,
            },
            5.0,
          )
          .to(
            ".main-card",
            {
              width: cardW,
              height: cardH,
              borderRadius: cardR,
              ease: "expo.inOut",
              duration: 0.95,
            },
            "pullback",
          )
          .to(
            ".cta-wrapper",
            { autoAlpha: 1, scale: 1, filter: "blur(0px)", ease: "expo.inOut", duration: 0.95 },
            "pullback",
          )
          .to(
            ".main-card",
            { y: () => -window.innerHeight - 260, ease: "power3.in", duration: 0.85 },
          );
      },
      containerRef,
    );

    return () => mm.revert();
  }, [metricValue]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: INJECTED_STYLES }} />

      {/* Brief Full-Screen Cinema Title-Card Intro Cover */}
      {showIntroCover && (
        <div
          ref={introCoverRef}
          aria-hidden="true"
          className="intro-video-cover fixed inset-0 z-[100] w-screen h-screen overflow-hidden flex flex-col items-center justify-center text-center px-6"
        >
          <div className="intro-grid-dark absolute inset-0 pointer-events-none" />
          <p className="cover-line-1 gsap-reveal relative z-10 text-white text-4xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.03em] leading-[1.04] mb-2 text-balance">
            {tagline1}
          </p>
          <p className="cover-line-2 gsap-reveal relative z-10 text-blue-400 text-4xl sm:text-6xl md:text-7xl lg:text-[5.5rem] font-extrabold tracking-[-0.03em] leading-[1.06] text-balance">
            {tagline2}
          </p>
        </div>
      )}

      <section
        ref={containerRef}
        aria-label="CoreLogistics overview"
        className={cn(
          "relative w-full h-screen min-h-[640px] overflow-hidden flex items-center justify-center text-foreground font-sans antialiased",
          className,
        )}
        style={{ perspective: "1500px" }}
        {...props}
      >
        <div
          className="bg-grid-theme absolute inset-0 z-0 pointer-events-none opacity-60"
          aria-hidden="true"
        />

        {/* BACKGROUND LAYER 1: Brand Title + Responsive Big Scroll-Animated 3D Multi-App Showcase */}
        <div
          className="hero-text-wrapper absolute inset-0 z-10 flex flex-col items-center justify-center text-center w-full px-4 sm:px-6 pt-24 pb-6 will-change-transform"
          style={{ perspective: "1400px" }}
        >
          <div className="hero-headline-block max-w-3xl mx-auto z-20">
            <h1 className="text-track gsap-reveal text-3d-matte text-4xl sm:text-6xl lg:text-[4.5rem] font-extrabold tracking-[-0.03em] leading-[1.02] text-balance">
              {brandName}
            </h1>
            <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-3 w-full sm:w-auto">
              <a
                href={primaryCtaHref}
                className="btn-modern-light w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
              >
                <CalendarCheck className="w-4 h-4" aria-hidden="true" />
                Request a Consultation
              </a>
              <a
                href={secondaryCtaHref}
                className="btn-modern-dark w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl text-sm font-semibold"
              >
                <Play className="w-4 h-4" aria-hidden="true" />
                See How It Interacts
              </a>
            </div>
          </div>

          {/* Expanded Responsive 3D Scroll-Animated Application Stage */}
          <div
            className="relative w-full max-w-6xl mx-auto mt-6 sm:mt-8 h-[240px] sm:h-[350px] lg:h-[460px] flex items-center justify-center"
            style={{ perspective: "1400px" }}
          >
            {/* Left Wing: Gate & Yard Station (peeks behind on mobile too!) */}
            <div className="hero-app-left absolute left-[-8%] sm:left-0 lg:left-2 w-[56%] sm:w-[44%] md:w-[42%] rounded-[14px] sm:rounded-[18px] overflow-hidden border border-[var(--cl-border-strong)] shadow-2xl will-change-transform">
              <img
                src="/captures/gate-light.png"
                alt="CoreLogistics Gate & Yard station"
                width={1280}
                height={800}
                className="theme-show-when-light w-full h-auto block"
              />
              <img
                src="/captures/gate-dark.png"
                alt="CoreLogistics Gate & Yard station"
                width={1280}
                height={800}
                className="theme-show-when-dark w-full h-auto block"
              />
              <div className="hidden sm:block absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-full bg-slate-950/80 text-white text-[11px] font-semibold backdrop-blur-md">
                Gate & Yard · DEP-N
              </div>
            </div>

            {/* Right Wing: Warehouse Floor Station */}
            <div className="hero-app-right absolute right-[-8%] sm:right-0 lg:right-2 w-[56%] sm:w-[44%] md:w-[42%] rounded-[14px] sm:rounded-[18px] overflow-hidden border border-[var(--cl-border-strong)] shadow-2xl will-change-transform">
              <img
                src="/captures/warehouse-light.png"
                alt="CoreLogistics Warehouse Floor station"
                width={1280}
                height={800}
                className="theme-show-when-light w-full h-auto block"
              />
              <img
                src="/captures/warehouse-dark.png"
                alt="CoreLogistics Warehouse Floor station"
                width={1280}
                height={800}
                className="theme-show-when-dark w-full h-auto block"
              />
              <div className="hidden sm:block absolute bottom-2.5 right-2.5 px-2.5 py-1 rounded-full bg-slate-950/80 text-white text-[11px] font-semibold backdrop-blur-md">
                Warehouse Floor · WH-C
              </div>
            </div>

            {/* Center Stage: Control Tower Live Site Map */}
            <div className="hero-app-center relative z-10 w-[86%] sm:w-[74%] md:w-[58%] lg:w-[60%] rounded-[16px] sm:rounded-[20px] overflow-hidden border border-[var(--cl-border-strong)] shadow-[0_32px_80px_-18px_rgba(0,0,0,0.55)] will-change-transform">
              <img
                src="/captures/tower-live-light.png"
                alt="CoreLogistics Control Tower live site map"
                width={1280}
                height={800}
                {...({ fetchpriority: "high" } as Record<string, string>)}
                className="theme-show-when-light w-full h-auto block"
              />
              <img
                src="/captures/tower-live-dark.png"
                alt="CoreLogistics Control Tower live site map"
                width={1280}
                height={800}
                {...({ fetchpriority: "high" } as Record<string, string>)}
                className="theme-show-when-dark w-full h-auto block"
              />
              <div className="absolute bottom-2.5 sm:bottom-3 left-1/2 -translate-x-1/2 px-2.5 sm:px-3 py-1 rounded-full bg-slate-950/85 text-white text-[10px] sm:text-xs font-semibold backdrop-blur-md inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap">
                <span className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-400" aria-hidden="true" />
                <span>Control Tower · Scroll to explore</span>
              </div>
            </div>
          </div>
        </div>

        {/* BACKGROUND LAYER 2: Consultation CTA Reveal */}
        <div className="cta-wrapper absolute z-10 flex flex-col items-center justify-center text-center w-full px-6 gsap-reveal pointer-events-auto will-change-transform">
          <h2 className="text-3xl sm:text-5xl lg:text-6xl font-extrabold mb-4 sm:mb-5 tracking-[-0.03em] text-3d-matte max-w-3xl text-balance">
            {ctaHeading}
          </h2>
          <p className="text-muted-foreground text-sm sm:text-lg lg:text-xl mb-8 sm:mb-10 max-w-2xl mx-auto leading-relaxed">
            {ctaDescription}
          </p>
          <div className="flex flex-col sm:flex-row gap-3.5 sm:gap-4 w-full sm:w-auto max-w-sm sm:max-w-none">
            <a
              href={primaryCtaHref}
              className="btn-modern-light flex items-center justify-center gap-3 px-7 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base font-semibold"
            >
              <CalendarCheck className="w-5 h-5" aria-hidden="true" />
              <span>Request a Consultation</span>
            </a>
            <a
              href={secondaryCtaHref}
              className="btn-modern-dark flex items-center justify-center gap-3 px-7 py-3.5 sm:py-4 rounded-2xl text-sm sm:text-base font-semibold"
            >
              <Play className="w-5 h-5" aria-hidden="true" />
              <span>Explore Interactive Handoff</span>
            </a>
          </div>
        </div>

        {/* FOREGROUND LAYER: Obsidian Liquid Glass Card with Real Control Tower Backdrop + Scroll-Pinned 3D Phone */}
        <div
          className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none"
          style={{ perspective: "1500px" }}
        >
          <div
            ref={mainCardRef}
            className="main-card premium-depth-card relative overflow-hidden gsap-reveal flex items-center justify-center pointer-events-auto w-[92vw] md:w-[86vw] h-[86vh] md:h-[84vh] rounded-[24px] md:rounded-[36px]"
          >
            {/* Real CoreLogistics Control Tower Live Site Map as persistent animated backdrop */}
            <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none" aria-hidden="true">
              <img
                src="/captures/tower-live-dark.png"
                alt=""
                width={1280}
                height={800}
                className="card-live-backdrop w-full h-full object-cover object-center will-change-transform"
              />
              <div className="card-backdrop-vignette absolute inset-0" />
            </div>

            <div className="card-sheen" aria-hidden="true" />

            <div className="relative w-full h-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-12 flex flex-col justify-between lg:grid lg:grid-cols-3 items-center lg:gap-8 z-10 pt-20 pb-8 lg:py-0">
              {/* TOP (Mobile) / RIGHT (Desktop): BRAND WORDMARK + SYNC RING */}
              <div className="card-right-text gsap-reveal order-1 lg:order-3 flex flex-col items-center lg:items-end text-center lg:text-right z-20 w-full gap-3 lg:gap-4">
                <h2 className="text-2xl sm:text-4xl lg:text-5xl font-black tracking-[-0.03em] text-card-silver-matte">
                  {brandName}
                </h2>
                <div className="hidden lg:flex flex-col gap-3 p-4 rounded-2xl bg-slate-950/65 backdrop-blur-md border border-white/12">
                  <div className="flex items-center gap-4">
                    <div className="relative w-14 h-14 flex items-center justify-center shrink-0">
                      <svg className="absolute inset-0 w-full h-full" viewBox="0 0 96 96" aria-hidden="true">
                        <circle
                          cx="48"
                          cy="48"
                          r="40"
                          fill="none"
                          stroke="rgba(255,255,255,0.12)"
                          strokeWidth="7"
                        />
                        <circle
                          className="progress-ring"
                          cx="48"
                          cy="48"
                          r="40"
                          fill="none"
                          stroke="#3B82F6"
                          strokeWidth="7"
                        />
                      </svg>
                      <span className="counter-val data-mono text-xl font-bold text-white">1</span>
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-semibold text-white">{metricLabel}</p>
                      <p className="text-xs text-blue-200/75">Scroll to cycle all 4 apps</p>
                    </div>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-[11px] font-semibold">
                    <span className="station-pill-1 px-2 py-1 rounded-lg text-center">Tower</span>
                    <span className="station-pill-2 px-2 py-1 rounded-lg text-center">Gate</span>
                    <span className="station-pill-3 px-2 py-1 rounded-lg text-center">Floor</span>
                    <span className="station-pill-4 px-2 py-1 rounded-lg text-center">Cab</span>
                  </div>
                </div>
              </div>

              {/* MIDDLE (Mobile) / CENTER (Desktop): IPHONE HARDWARE MOCKUP WITH REAL DRIVER APP */}
              <div
                className="mockup-scroll-wrapper order-2 lg:order-2 relative w-full h-[320px] sm:h-[420px] lg:h-[580px] flex items-center justify-center z-10"
                style={{ perspective: "1000px" }}
              >
                <div className="relative w-full h-full flex items-center justify-center transform scale-[0.54] sm:scale-[0.72] lg:scale-100">
                  <div
                    ref={mockupRef}
                    className="relative w-[280px] h-[576px] rounded-[3rem] iphone-bezel flex flex-col will-change-transform transform-style-3d"
                  >
                    <div className="absolute top-[118px] -left-[3px] w-[3px] h-[25px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                    <div className="absolute top-[158px] -left-[3px] w-[3px] h-[45px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                    <div className="absolute top-[218px] -left-[3px] w-[3px] h-[45px] hardware-btn rounded-l-md z-0" aria-hidden="true" />
                    <div className="absolute top-[168px] -right-[3px] w-[3px] h-[68px] hardware-btn rounded-r-md z-0 scale-x-[-1]" aria-hidden="true" />

                    <div className="absolute inset-[7px] bg-[#f4f7fc] rounded-[2.5rem] overflow-hidden shadow-[inset_0_0_15px_rgba(0,0,0,0.85)] z-10">
                      <div className="absolute inset-0 screen-glare z-40 pointer-events-none" aria-hidden="true" />
                      <div className="absolute top-[6px] left-1/2 -translate-x-1/2 w-[94px] h-[24px] bg-black rounded-full z-50 flex items-center justify-end px-2.5 shadow-[inset_0_-1px_2px_rgba(255,255,255,0.12)]">
                        <div className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      </div>
                      <div className="phone-widget relative w-full h-full bg-[#0b1324] overflow-hidden">
                        {/* Station 1: Control Tower (genuine 390x812 mobile capture) */}
                        <div className="phone-station-1 absolute inset-0 pt-8 bg-[#0b1324]">
                          <img
                            src="/captures/tower-mobile-dark.png"
                            alt="CoreLogistics Control Tower mobile live site view"
                            width={390}
                            height={812}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>

                        {/* Station 2: Gate & Yard (genuine 390x812 mobile capture) */}
                        <div className="phone-station-2 absolute inset-0 pt-8 bg-[#0b1324]">
                          <img
                            src="/captures/gate-mobile-dark.png"
                            alt="CoreLogistics Gate and Yard mobile check-in view"
                            width={390}
                            height={812}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>

                        {/* Station 3: Warehouse Floor (genuine 390x812 mobile capture) */}
                        <div className="phone-station-3 absolute inset-0 pt-8 bg-[#0b1324]">
                          <img
                            src="/captures/warehouse-mobile-dark.png"
                            alt="CoreLogistics Warehouse floor mobile receiving view"
                            width={390}
                            height={812}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>

                        {/* Station 4: Driver Cab (genuine 390x812 mobile capture) */}
                        <div className="phone-station-4 absolute inset-0 pt-8 bg-[#f4f7fc]">
                          <img
                            src="/captures/driver-mobile-light.png"
                            alt="CoreLogistics Driver mobile station showing trip TRP-1045 arrived at Central Distribution Center with route progress and dispatch instructions"
                            width={390}
                            height={812}
                            {...({ fetchpriority: "high" } as Record<string, string>)}
                            className="phone-screen-img w-full h-[108%] object-cover object-top will-change-transform"
                          />
                        </div>
                      </div>
                      <div
                        className="absolute bottom-2 left-1/2 -translate-x-1/2 w-[112px] h-[4px] bg-slate-900/25 rounded-full z-50"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  {/* Floating Glass Badges (framed cleanly outside the phone screen) */}
                  <div className="floating-badge floating-badge-1 absolute flex top-8 lg:top-10 left-[-28px] sm:left-[-60px] lg:left-[-168px] floating-ui-badge rounded-xl lg:rounded-2xl p-3 lg:p-3.5 items-center gap-2.5 lg:gap-3 z-30">
                    <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl bg-blue-500/20 flex items-center justify-center border border-blue-400/30 text-blue-300 shrink-0">
                      <Truck className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="whitespace-nowrap">
                      <p className="text-white text-xs lg:text-sm font-semibold tracking-tight data-mono">
                        TRP-1045 · Arrived
                      </p>
                      <p className="text-blue-200/75 text-[11px] font-medium">
                        Synced to Gate & Tower
                      </p>
                    </div>
                  </div>

                  <div className="floating-badge-mid gsap-reveal hidden sm:flex absolute top-1/2 -translate-y-1/2 right-[-56px] lg:right-[-146px] floating-ui-badge rounded-xl lg:rounded-2xl p-3 lg:p-3.5 items-center gap-3 z-30">
                    <div className="w-9 h-9 rounded-xl bg-amber-500/20 flex items-center justify-center border border-amber-400/30 text-amber-300 shrink-0">
                      <PackageCheck className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="whitespace-nowrap">
                      <p className="text-white text-xs lg:text-sm font-semibold tracking-tight data-mono">
                        Dock DD1 · Active
                      </p>
                      <p className="text-blue-200/75 text-[11px] font-medium">
                        Warehouse floor notified
                      </p>
                    </div>
                  </div>

                  <div className="floating-badge floating-badge-2 absolute flex bottom-8 lg:bottom-14 right-[-28px] sm:right-auto sm:left-[-56px] lg:left-[-120px] floating-ui-badge rounded-xl lg:rounded-2xl p-3 lg:p-3.5 items-center gap-2.5 lg:gap-3 z-30">
                    <div className="w-8 h-8 lg:w-9 lg:h-9 rounded-xl bg-emerald-500/20 flex items-center justify-center border border-emerald-400/30 text-emerald-300 shrink-0">
                      <Radio className="w-4 h-4" aria-hidden="true" />
                    </div>
                    <div className="whitespace-nowrap">
                      <p className="text-white text-xs lg:text-sm font-semibold tracking-tight">
                        Live Site Map
                      </p>
                      <p className="text-blue-200/75 text-[11px] font-medium">
                        Shared operational record
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* BOTTOM (Mobile) / LEFT (Desktop): OPERATIONAL THESIS */}
              <div className="card-left-text gsap-reveal order-3 lg:order-1 flex flex-col justify-center text-center lg:text-left z-20 w-full px-2 lg:px-0">
                <h3 className="text-white text-xl sm:text-3xl lg:text-4xl font-bold mb-1.5 lg:mb-4 tracking-[-0.02em]">
                  {cardHeading}
                </h3>
                <p className="text-blue-100/85 text-xs sm:text-base lg:text-lg font-normal leading-relaxed mx-auto lg:mx-0 max-w-sm lg:max-w-none">
                  {cardDescription}
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
