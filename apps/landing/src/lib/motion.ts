import { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const REDUCED_MOTION_OFF = "(prefers-reduced-motion: no-preference)";
const DEFAULT_START = 92; // viewport % where a reveal begins
const DEFAULT_END = 58; // viewport % where a reveal completes
const STAGGER_SHIFT = 3; // viewport % each later sibling starts after the previous one

// Layout can shift after images and web fonts load. Re-measure the triggers once they settle.
if (typeof window !== "undefined") {
  window.addEventListener("load", () => ScrollTrigger.refresh());
  void document.fonts?.ready.then(() => ScrollTrigger.refresh());
}

export interface RevealRange {
  /** Viewport % (0 = top, 100 = bottom) where the reveal starts. */
  start?: number;
  /** Viewport % where the reveal finishes. */
  end?: number;
}

/**
 * Scroll-linked reveal: the element moves from `from` to its resting state as the user scrolls
 * through its entry range, and reverses when scrolling back. There is no play-once snap, so
 * motion is continuous while the user moves through the page.
 */
export function scrubIn(el: Element, from: gsap.TweenVars = {}, range: RevealRange = {}) {
  const start = range.start ?? DEFAULT_START;
  const end = range.end ?? DEFAULT_END;
  return gsap.from(el, {
    autoAlpha: 0,
    y: 48,
    ease: "power2.out",
    ...from,
    scrollTrigger: {
      trigger: el,
      start: `top ${start}%`,
      end: `top ${end}%`,
      scrub: 0.8,
    },
  });
}

/**
 * Scrub-reveals each matched element with its own trigger, shifted by position so a row or
 * list cascades as the user scrolls past it.
 */
export function scrubEach(elements: ArrayLike<Element>, from: gsap.TweenVars = {}, range: RevealRange = {}) {
  Array.from(elements).forEach((el, index) => {
    const shift = index * STAGGER_SHIFT;
    scrubIn(el, from, {
      start: (range.start ?? DEFAULT_START) - shift,
      end: (range.end ?? DEFAULT_END) - shift,
    });
  });
}

/**
 * One scroll-linked timeline for a group of elements, anchored to `trigger`.
 *
 * Use an untransformed wrapper as the trigger. The timeline completes when the wrapper's centre
 * reaches `endAt` (viewport %), so everything in it is in place before the section reaches the
 * middle of the screen. Add tweens inside `build` at timeline positions.
 */
export function scrubTimeline(
  trigger: Element,
  build: (tl: gsap.core.Timeline) => void,
  options: { start?: number; endAt?: number } = {},
) {
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger,
      start: `top ${options.start ?? DEFAULT_START}%`,
      end: `center ${options.endAt ?? 60}%`,
      scrub: 0.8,
    },
  });
  build(tl);
  return tl;
}

/**
 * Reveal plus continuous parallax drift, driven by one scrubbed timeline.
 *
 * The reveal runs first, then the element keeps drifting as its passage moves through the
 * viewport. Both segments live in one timeline, so the element has a single transform writer.
 * Separate tweens on the same transform cached values out of sync and left content stuck
 * mid-animation.
 */
export function flowIn(el: Element, from: gsap.TweenVars = {}, options: { start?: number; drift?: number } = {}) {
  const start = options.start ?? DEFAULT_START;
  const drift = options.drift ?? 3;
  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: el,
      start: `top ${start}%`,
      end: "bottom top",
      scrub: 0.8,
    },
  });

  tl.from(el, { autoAlpha: 0, y: 48, ease: "power2.out", ...from, duration: 0.4 }).fromTo(
    el,
    { yPercent: drift },
    { yPercent: -drift, ease: "none", duration: 0.6 },
  );
  return tl;
}

/**
 * Runs `build` once the section mounts, only when the user has not asked for reduced motion.
 * Every tween and ScrollTrigger created inside is reverted on unmount (safe under StrictMode).
 */
export function useScrollReveal<T extends HTMLElement>(build: (root: T) => void) {
  const ref = useRef<T>(null);

  // useEffect (not useLayoutEffect) so the hero's pinned timeline exists first. Its pin spacer
  // shifts every section below it, and triggers created before that point read stale positions.
  useEffect(() => {
    const root = ref.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    mm.add(REDUCED_MOTION_OFF, () => {
      build(root);
    });
    ScrollTrigger.refresh();

    return () => mm.revert();
  }, [build]);

  return ref;
}
