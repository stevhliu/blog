"use client";

import { useEffect } from "react";

// How long into a visit a shooting star may fall, and the odds it does at all.
const METEOR_ODDS = 0.35;
const METEOR_EARLIEST_MS = 15_000;
const METEOR_WINDOW_MS = 45_000;
// The streak's shape and flight, as globals.css draws it (.sky-meteor and
// @keyframes sky-meteor): this long, turned this far about its head, and
// carried this far along that line.
const METEOR_LENGTH = 110;
const METEOR_ANGLE = (153 * Math.PI) / 180;
const METEOR_TRAVEL = 240;
// Room kept between the streak and the field's edge.
const METEOR_MARGIN = 8;

/**
 * The opacity at the bottom of a layer's breath tonight: its own dip
 * (`data-dip`, stars.tsx), lifted toward 1 in deep night (`--sky-deep`,
 * globals.css), when a settled air lets every star twinkle less.
 */
function twinkleLow(dip: number, deep: number): number {
  return dip + (1 - dip) * 0.7 * deep;
}

/**
 * One breath of a layer's twinkle as Web Animations keyframes, from full
 * (opacity 1) down to `low` and back. A breathing layer eases down and up
 * across the whole cycle; a glinting one holds steady and dips quickly
 * around the middle, the way a star flickers rather than breathes. Every
 * value here is a plain number: a keyframe that reads a var() is run on
 * the main thread, which is what this replaces (see .sky-stars-layer in
 * globals.css).
 */
function twinkleKeyframes(low: number, glint: boolean): Keyframe[] {
  // The easing is on each keyframe, as a CSS animation's timing function
  // is, so it shapes each leg of the breath rather than the whole cycle.
  const at = (offset: number, opacity: number): Keyframe => ({ offset, opacity, easing: "ease-in-out" });
  return glint
    ? [at(0, 1), at(0.4, 1), at(0.5, low), at(0.6, 1), at(1, 1)]
    : [at(0, 1), at(0.5, low), at(1, 1)];
}

/** How far `--sky-deep` must move before a layer's keyframes are reset:
 * about a minute's change in deep night, so the reset (which is a style
 * update, not a repaint) is rare, and the breath is never visibly cut. */
const DEEP_STEP = 0.01;

/**
 * Where the streak's head may start so that all of it, tail and flight,
 * stays inside a field this size: the head as `left`/`top` for the
 * element, in pixels, or null when the field is too small to hold it.
 */
function meteorStart(width: number, height: number): { left: number; top: number } | null {
  // Every point of the streak over the flight lies on the line through the
  // head, from METEOR_LENGTH behind it (the tail before it moves) to
  // METEOR_TRAVEL ahead (the head when it lands).
  const dx = Math.cos(METEOR_ANGLE), dy = Math.sin(METEOR_ANGLE);
  const xs = [-METEOR_LENGTH * dx, METEOR_TRAVEL * dx], ys = [-METEOR_LENGTH * dy, METEOR_TRAVEL * dy];
  const minX = METEOR_MARGIN - Math.min(...xs), maxX = width - METEOR_MARGIN - Math.max(...xs);
  const minY = METEOR_MARGIN - Math.min(...ys), maxY = height - METEOR_MARGIN - Math.max(...ys);
  if (maxX < minX || maxY < minY) return null;
  const headX = minX + Math.random() * (maxX - minX), headY = minY + Math.random() * (maxY - minY);
  // The element's box starts METEOR_LENGTH left of its head, at the head's height.
  return { left: headX - METEOR_LENGTH, top: headY };
}

/**
 * The small amount of JavaScript the star field needs. It runs the
 * twinkle: each layer breathes on its own clock, as a compositor
 * animation with numeric keyframes (twinkleKeyframes), its depth reset
 * from the sky once a minute. It pauses the twinkle when the sky is
 * scrolled out of view (a long post leaves it behind after 45svh) and by
 * day, when every star is at zero anyway, so the six layers cost nothing
 * then; and not at all for readers who ask for reduced motion. And, once
 * a visit at most and only on a dark, clear night, it lets one shooting
 * star fall.
 */
export function StarsEffects() {
  useEffect(() => {
    const field = document.querySelector<HTMLElement>(".sky-stars");
    if (!field) return;
    const root = document.documentElement;
    const number = (name: string, fallback: number, on: Element = root) => {
      const value = parseFloat(getComputedStyle(on).getPropertyValue(name));
      return isNaN(value) ? fallback : value;
    };

    // The twinkle. Each layer's animation is made once, so its phase
    // carries across resets; a reset swaps the keyframes in place.
    const layers = Array.from(field.querySelectorAll<SVGSVGElement>(".sky-stars-layer"));
    const twinkles = new Map<SVGSVGElement, Animation>();
    let deepShown = NaN;
    const retune = () => {
      const deep = number("--sky-deep", 0, field);
      if (Math.abs(deep - deepShown) < DEEP_STEP) return;
      deepShown = deep;
      for (const [layer, twinkle] of twinkles) {
        const low = twinkleLow(Number(layer.dataset.dip), deep);
        (twinkle.effect as KeyframeEffect).setKeyframes(twinkleKeyframes(low, layer.classList.contains("glint")));
      }
    };
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const startTwinkle = () => {
      if (twinkles.size || reduce.matches) return;
      for (const layer of layers) {
        const breath = Number(layer.dataset.breath) * 1000;
        const twinkle = layer.animate([], {
          duration: breath,
          // Starts part-way through a breath, so no two layers are in step.
          delay: -Number(layer.dataset.phase) * 1000,
          iterations: Infinity,
        });
        twinkles.set(layer, twinkle);
      }
      deepShown = NaN;
      retune();
    };
    const stopTwinkle = () => {
      for (const twinkle of twinkles.values()) twinkle.cancel();
      twinkles.clear();
    };

    // Resting: scrolled out of view, or by day. The first class of star
    // shows with the sun 3.6° down (globals.css); above that the field is
    // empty, and its animations can rest.
    let onScreen = true;
    let day = true;
    const rest = () => {
      field.classList.toggle("is-offscreen", !onScreen);
      field.classList.toggle("is-day", day);
      for (const twinkle of twinkles.values()) {
        if (onScreen && !day) twinkle.play();
        else twinkle.pause();
      }
    };
    const watcher = new IntersectionObserver(([entry]) => {
      onScreen = entry.isIntersecting;
      rest();
    });
    watcher.observe(field);
    const onLight = () => {
      day = number("--sky-sun", 90) > -3.6;
      rest();
      retune();
    };
    const onMotion = () => {
      if (reduce.matches) stopTwinkle();
      else startTwinkle();
      rest();
    };
    startTwinkle();
    onLight();
    document.addEventListener("sky-light", onLight);
    reduce.addEventListener("change", onMotion);

    let meteor = 0;
    try {
      if (!reduce.matches && !sessionStorage.getItem("sky-meteor") && Math.random() < METEOR_ODDS) {
        meteor = window.setTimeout(() => {
          // Only across a dark sky the reader can see.
          const dark = number("--sky-sun", 90) < -8;
          if (!dark || !onScreen || document.hidden) return;
          const streak = field.querySelector<HTMLElement>(".sky-meteor");
          if (!streak) return;
          // Placed in pixels from the field's real size, so the whole flight
          // shows: the field clips, and a streak placed by percentage near
          // the right edge of a phone lost its tail.
          const start = meteorStart(field.clientWidth, field.clientHeight);
          if (!start) return;
          sessionStorage.setItem("sky-meteor", "1");
          streak.style.setProperty("--mx", `${start.left.toFixed(1)}px`);
          streak.style.setProperty("--my", `${start.top.toFixed(1)}px`);
          streak.classList.add("is-live");
        }, METEOR_EARLIEST_MS + Math.random() * METEOR_WINDOW_MS);
      }
    } catch {
      // no storage: no shooting star this visit
    }

    return () => {
      watcher.disconnect();
      document.removeEventListener("sky-light", onLight);
      reduce.removeEventListener("change", onMotion);
      stopTwinkle();
      window.clearTimeout(meteor);
    };
  }, []);
  return null;
}
