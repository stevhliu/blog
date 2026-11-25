import type { CSSProperties } from "react";

import { seeded } from "./stars";

/**
 * A string of Christmas lights looped across the top of the page.
 *
 * The wire hangs in swags between hooks, and bulbs hang from it. The wire
 * is a twisted pair, drawn as a cord with a dashed glint along it, and
 * each bulb sits in its socket at its own lean (`lean`, below). Like the
 * stars, it is drawn once on the server and knows nothing about time: how
 * bright the bulbs glow comes from the sky (`--sky-adapted`, `--sky-sun`,
 * set on the root by sky-lighting.ts) and is decided in CSS (globals.css,
 * .holiday-lights).
 *
 * A string hung by hand is never even, so no two swags match. Each is its
 * own width, its hooks sit at slightly different heights, a wider swag
 * sags deeper (as a longer run of wire does) with some slack of its own on
 * top. The bulbs are another matter: they are fixed to the wire at a set
 * pitch, so they stay evenly spaced along it however it drapes. The
 * random generator is seeded, so the server and the client hang the same
 * string.
 *
 * The wire is an SVG stretched to the full width, so its swags widen with
 * the window while the bulbs stay the same size in pixels. Each bulb is
 * placed at its fraction across, and at the wire's height there in
 * pixels, so it always sits on the wire. Phones get fewer swags and bulbs
 * than desktops, so the bulbs are never crowded.
 *
 * Where two swags meet, the wire rests in a brass cup hook.
 *
 * The string burns steady, the way a vintage one does, except for a few
 * twinkler bulbs that click off for a moment and back on (`twinklers`,
 * below). A twinkler is drawn twice: unlit with the steady bulbs, and lit
 * in one of three layers on top, each on its own clock. Blinking a layer's
 * opacity then shows the dark glass underneath, so nothing repaints per
 * frame, the way the stars twinkle. The bulbs themselves hang still: a
 * sway on each one was tried, and 31 more animations running beside the
 * 3D models (sky-lit-model.tsx) made those stutter as they turned.
 *
 * After dark the bulbs throw pools of their colour onto the page below
 * (the spill), one soft gradient per bulb, painted once.
 */

/** The classic five, in the order a vintage box of C9s lays them out. */
const COLORS = ["red", "green", "white", "blue", "orange"] as const;

/** The viewBox width the swags are laid out in. */
const WIDTH = 1000;
/** The deepest any part of the wire may hang, px, so the lights stay
 * clear of the page below. */
const LOWEST = 28;

type Swag = { x0: number; x1: number; y0: number; y1: number; cy: number };

/** The wire's height at fraction t along a swag: a quadratic Bézier with
 * its control point midway across, so x runs evenly with t. */
const wireY = (s: Swag, t: number) => (1 - t) ** 2 * s.y0 + 2 * t * (1 - t) * s.cy + t ** 2 * s.y1;

/**
 * How far a bulb leans from hanging straight down, in degrees. Positive
 * turns it clockwise about its socket, which swings the tip to the left.
 *
 * `slope` is the wire's fall at the bulb, px down per px across at the
 * strand's typical width: 0 at the bottom of a swag, positive where the
 * wire runs downhill to the right, about ±0.35 at its steepest. A bulb
 * square to the wire leans by atan(slope). `random` is the strand's seeded
 * generator, 0 to 1.
 */
function lean(slope: number, random: () => number): number {
  // The socket is moulded onto the cord, so it wants to sit square to it,
  // but the cord twists under the bulb's weight and gives most of that
  // back to gravity. A bulb ends up about a third of the way to square.
  const square = (Math.atan(slope) * 180) / Math.PI;
  // On top of that, each socket was left turned however the string was
  // hung. Two rolls averaged bunch the wobble near zero, so most bulbs sit
  // close to true and a few lean well out, up to 16° either way.
  const wobble = (random() + random() - 1) * 16;
  // About one bulb in nine got knocked, and hangs further out again.
  const knocked = random() < 0.11 ? Math.sign(wobble) * 9 : 0;
  return square * 0.35 + wobble + knocked;
}

/** How many clocks the twinklers blink on (globals.css, .holiday-group.t1
 * to .t3). */
const CLOCKS = 3;

/**
 * Which bulbs are twinklers. Returns one number per bulb: 0 for a bulb
 * that burns steady, or 1 to CLOCKS for a twinkler on that clock. Bulbs
 * on the same clock blink together, so they are best kept far apart.
 */
function twinklers(total: number, random: () => number): number[] {
  // One twinkler in every full run of eight bulbs, which keeps the string
  // calm, the way a vintage set with a few flasher bulbs is. Never at the
  // run's edge (so no two are neighbours), taking the clocks in turn.
  const clocks = Array.from({ length: total }, () => 0);
  for (let run = 0; (run + 1) * 8 <= total; run++) {
    clocks[run * 8 + 1 + Math.floor(random() * 6)] = (run % CLOCKS) + 1;
  }
  return clocks;
}

function Strand({
  swags: count,
  bulbs: perStrand,
  width: refWidth,
  seed,
  className,
}: {
  swags: number;
  bulbs: number;
  /** A typical window width for this strand, px, to measure the wire at. */
  width: number;
  seed: number;
  className: string;
}) {
  const random = seeded(seed);
  const between = (lo: number, hi: number) => lo + random() * (hi - lo);

  // Widths first, as shares of the whole, then scaled to fill it.
  const shares = Array.from({ length: count }, () => between(0.7, 1.35));
  const total = shares.reduce((a, b) => a + b, 0);
  const hooks = Array.from({ length: count + 1 }, () => between(3, 9));
  const swags: Swag[] = [];
  let x = 0;
  for (let i = 0; i < count; i++) {
    const span = (shares[i] / total) * WIDTH;
    const y0 = hooks[i], y1 = hooks[i + 1];
    const chord = (y0 + y1) / 2;
    // Sag below the chord's middle: deeper for a wider swag, plus slack.
    const sag = Math.min(LOWEST - chord, 20 * (span / (WIDTH / count)) * between(0.8, 1.15));
    // A quadratic Bézier reaches half its control point's offset at t = 0.5.
    swags.push({ x0: x, x1: x + span, y0, y1, cy: chord + 2 * sag });
    x += span;
  }

  let d = `M 0 ${swags[0].y0.toFixed(2)}`;
  for (const s of swags) {
    d += ` Q ${((s.x0 + s.x1) / 2).toFixed(2)} ${s.cy.toFixed(2)} ${s.x1.toFixed(2)} ${s.y1.toFixed(2)}`;
  }

  // The bulbs are clipped to the wire at a fixed pitch, whatever the swags
  // do, so they are spaced evenly along the wire itself, not across the
  // page: walk the wire in small steps, measuring its length, and hang a
  // bulb at every equal share of it. Length is measured at a typical width
  // for the strand; at other widths the wire stretches sideways but the
  // swags are shallow, so the spacing stays even to within a pixel or so.
  const scale = refWidth / WIDTH;
  const walk: { x: number; y: number; along: number }[] = [];
  for (const sw of swags) {
    for (let k = walk.length ? 1 : 0; k <= 64; k++) {
      const t = k / 64;
      const px = sw.x0 + t * (sw.x1 - sw.x0), py = wireY(sw, t);
      const last = walk[walk.length - 1];
      const along = last ? last.along + Math.hypot((px - last.x) * scale, py - last.y) : 0;
      walk.push({ x: px, y: py, along });
    }
  }
  const length = walk[walk.length - 1].along;
  const bulbs: { x: number; y: number; lean: number; color: string; clock: number }[] = [];
  let i = 0;
  for (let n = 0; n < perStrand; n++) {
    const target = ((n + 0.5) / perStrand) * length;
    while (walk[i + 1].along < target) i++;
    const a = walk[i], b = walk[i + 1];
    const f = (target - a.along) / (b.along - a.along);
    bulbs.push({
      x: ((a.x + f * (b.x - a.x)) / WIDTH) * 100,
      y: a.y + f * (b.y - a.y),
      lean: lean((b.y - a.y) / ((b.x - a.x) * scale), random),
      color: COLORS[n % COLORS.length],
      clock: 0,
    });
  }
  twinklers(perStrand, random).forEach((clock, n) => (bulbs[n].clock = clock));

  // The hooks between swags (the two at the page's edges are out of
  // sight).
  const pins = swags.slice(0, -1).map((sw) => ({ x: (sw.x1 / WIDTH) * 100, y: sw.y1 }));

  // The spill: a pool of each bulb's colour on the page under it.
  const spill = bulbs
    .map((b) => `radial-gradient(ellipse 80px 105px at ${b.x.toFixed(2)}% ${(b.y + 18).toFixed(0)}px, var(--spill-${b.color}), transparent)`)
    .join(", ");

  const bulb = (b: (typeof bulbs)[number], key: number, off = false) => (
    <span
      key={key}
      className={`holiday-bulb ${b.color}${off ? " off" : ""}`}
      style={
        {
          left: `${b.x.toFixed(3)}%`,
          top: `${b.y.toFixed(2)}px`,
          "--lean": `${b.lean.toFixed(1)}deg`,
        } as CSSProperties
      }
    />
  );
  return (
    <div className={`holiday-strand ${className}`}>
      <svg className="holiday-wire" viewBox={`0 0 ${WIDTH} 48`} preserveAspectRatio="none" focusable="false">
        <path d={d} vectorEffect="non-scaling-stroke" />
        <path className="twist" d={d} vectorEffect="non-scaling-stroke" />
      </svg>
      {pins.map((p, k) => (
        <svg
          key={k}
          className="holiday-hook"
          width="8"
          height={(p.y + 4).toFixed(1)}
          style={{ left: `${p.x.toFixed(3)}%` }}
          focusable="false"
        >
          <path d={`M5 0 V${(p.y - 1).toFixed(1)} a2 2 0 0 1 -4 0 v-1.2`} />
        </svg>
      ))}
      <div className="holiday-spill" style={{ backgroundImage: spill }} />
      <div className="holiday-group">{bulbs.map((b, n) => bulb(b, n, b.clock > 0))}</div>
      {Array.from({ length: CLOCKS }, (_, c) => (
        <div key={c} className={`holiday-group twinkle t${c + 1}`}>
          {bulbs.map((b, n) => (b.clock === c + 1 ? bulb(b, n) : null))}
        </div>
      ))}
    </div>
  );
}

export function HolidayLights() {
  return (
    <div className="holiday-lights" aria-hidden="true">
      <Strand swags={3} bulbs={12} width={390} seed={1225} className="narrow" />
      <Strand swags={6} bulbs={28} width={1280} seed={2412} className="wide" />
    </div>
  );
}
