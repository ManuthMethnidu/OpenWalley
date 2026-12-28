"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Share2 } from "lucide-react";
import { ShareGraphModal } from "./ShareGraphModal";

/* ══ Budget donut ═══════════════════════════════════════════
   MIT licensed — bencho.dev/licence.
   A month's budget as a ring of soft slices, one a category. Tap one
   and it comes forward, the others step back, and the figure in the
   middle rolls to what that category costs. Tap it again, or the
   hole, and it settles back.

   ── TWO VIEWS, ONE RING ───────────────────────────────────
   Flat is the ring seen from straight above; 3D is the same ring lying
   on the table with walls under it. `t` is how far it has tipped over,
   and everything in between is drawn, so a change of view is the ring
   itself going over: it leans back, widens and turns once round, and
   its slices rise out of the table one after another. Going back they
   sink first and the ring stands up.

   ── DRAWN, NOT 3D ──────────────────────────────────────────
   Plain SVG. A point at angle a, radius r and height z sits at
   (r cos, r sin × tilt − z). A wall is the stretch of a slice's
   outline that faces you, pulled down to the table. Walls first, far
   to near, then the tops, and the lifted slice last of all.

   ── SPRINGS ────────────────────────────────────────────────
   Each slice has a lift, a hover, a drop and a rise, all integrated
   here on one rAF that only runs while something is moving. Lift is
   slightly under-damped, so a slice comes out a touch past its mark
   and settles, the way a thing picked up does.

   ── OPENWALLEY ADAPTATION ──────────────────────────────────
   Accepts live ledger categories, currency code, and privacy masking
   while preserving Bencho's exact geometry and spring constants.
   Defaults to "Mono" tone to match OpenWalley's monochrome palette. */

export type DonutCategory = { name: string; amount: number; hue?: string };

const DEFAULT_CATS: DonutCategory[] = [
  { name: "Housing", amount: 144, hue: "#3d7bff" },
  { name: "Food", amount: 61, hue: "#c86ff0" },
  { name: "Transport", amount: 29, hue: "#ffb224" },
  { name: "Fun", amount: 32, hue: "#34c759" },
  { name: "Savings", amount: 93, hue: "#38bdf8" },
];
const FALLBACK_HUES = ["#3d7bff", "#c86ff0", "#ffb224", "#34c759", "#38bdf8", "#8b5cf6"];
const MONO = [100, 74, 56, 40, 26, 18]; /* ink steps for Mono */

const PLOT = 320; /* the card's inner width */
const VIEWS = ["3D", "Flat"] as const;
type View = (typeof VIEWS)[number];
const H = 204; /* the drawing's height, the same in both styles */
const CX = PLOT / 2;
const CY = H / 2; /* and where the figure sits in both */
/* each pair is [Flat, 3D] */
const BIG = [92, 130] as const; /* outer radius */
const TILT = [1, 0.6] as const; /* 1 is straight down */
const ROUND = [8, 10] as const; /* a slice's corners */
const GAP = 5; /* air between two slices */
const SWELL = 7; /* Flat: how far a picked slice grows outward */
const LIFT_OUT = 16; /* 3D: how far it moves out along its middle */
const LIFT_UP = 12; /* and how far up at the back; a slice at the front only comes
   forward, or the two would cancel and it would hardly move */
const DROP = 46; /* 3D: px the slices fall from on first view */
const mix = (p: readonly [number, number], t: number) => p[0] + (p[1] - p[0]) * t;

const rad = (a: number) => ((a - 90) * Math.PI) / 180;
type Pt = [number, number];

/* a slice from above, clockwise. Each corner is a small circle touching
   both the arc and the cut */
function outline(a0: number, a1: number, ri: number, ro: number, c: number): Pt[] {
  if (a1 - a0 <= 0.6) return [];
  const safeC = Math.min(c, Math.max(0, (ro - ri) / 2.6));
  const off = GAP / 2 + safeC;
  const bend = (x: number, y: number, rr: number, from: number, to: number, n: number, out: Pt[]) => {
    for (let k = 0; k <= n; k++) {
      const t = from + ((to - from) * k) / n;
      out.push([x + rr * Math.cos(t), y + rr * Math.sin(t)]);
    }
  };
  const A = rad(a0), B = rad(a1), Q = Math.PI / 2;
  const go = Math.min((B - A) / 2.2, Math.asin(Math.min(0.95, off / Math.max(1, ro - safeC))));
  const gi = Math.min((B - A) / 2.2, Math.asin(Math.min(0.95, off / Math.max(1, ri + safeC))));
  const at = (t: number, rr: number): Pt => [rr * Math.cos(t), rr * Math.sin(t)];
  const out: Pt[] = [];
  const p1 = at(A + go, ro - safeC);
  const p2 = at(B - go, ro - safeC);
  const p3 = at(B - gi, ri + safeC);
  const p4 = at(A + gi, ri + safeC);
  bend(p1[0], p1[1], safeC, A - Q, A + go, 6, out);
  bend(0, 0, ro, A + go, B - go, Math.max(2, Math.ceil((a1 - a0) / 3)), out);
  bend(p2[0], p2[1], safeC, B - go, B + Q, 6, out);
  bend(p3[0], p3[1], safeC, B + Q, B - gi + Math.PI, 6, out);
  bend(0, 0, ri, B - gi, A + gi, Math.max(2, Math.ceil((a1 - a0) / 3)), out);
  bend(p4[0], p4[1], safeC, A + gi - Math.PI, A - Q, 6, out);
  /* where two bends meet the point is there twice, which would cut a wall in two */
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-4;
  });
}

/* the stretches of an outline that face you: the ones running right to left */
function facing(pts: Pt[]): Pt[][] {
  const n = pts.length;
  const runs: Pt[][] = [];
  const near = pts.map((p, k) => pts[(k + 1) % n][0] < p[0] - 1e-6);
  const start = near.findIndex((v, k) => v && !near[(k + n - 1) % n]);
  for (let k = 0; k < n && start >= 0; k++) {
    const j = (start + k) % n;
    if (!near[j]) continue;
    if (!near[(j + n - 1) % n]) runs.push([pts[j]]);
    runs[runs.length - 1].push(pts[(j + 1) % n]);
  }
  return runs;
}
const line = (pts: Pt[]) => pts.map(([x, y]) => `${x.toFixed(2)} ${y.toFixed(2)}`).join(" L ");

/* a spring per value, integrated by hand so one loop moves them all */
type Spring = { x: number; v: number; to: number };
const settle = (s: Spring) => Math.abs(s.x - s.to) < 0.001 && Math.abs(s.v) < 0.001;

function Figure({ v, up }: { v: string; up: boolean }) {
  return (
    <span className="bdg-roll" aria-hidden="true">
      {v.split("").map((c, i) => (
        <span key={`${v.length - i}`} className="bdg-wheel">
          <AnimatePresence initial={false} mode="popLayout">
            <motion.span
              key={c}
              className="bdg-digit"
              initial={{ y: up ? "0.3em" : "-0.3em", opacity: 0, filter: "blur(3px)" }}
              animate={{ y: "0em", opacity: 1, filter: "blur(0px)" }}
              exit={{ opacity: 0, filter: "blur(3px)", transition: { duration: 0.14 } }}
              transition={{ duration: 0.45, ease: [0.34, 1.45, 0.64, 1], delay: i * 0.03 }}
            >
              {c}
            </motion.span>
          </AnimatePresence>
        </span>
      ))}
    </span>
  );
}

export function BudgetDonut({
  categories = DEFAULT_CATS,
  title = "Spending",
  currency = "LKR",
  tone = "Mono",
  depth = 24,
  hole = 68,
  masked = false,
  allowToneToggle = true,
  initialView = "3D",
}: {
  categories?: DonutCategory[];
  title?: string;
  currency?: string;
  tone?: "Colour" | "Mono";
  depth?: number;
  hole?: number;
  masked?: boolean;
  allowToneToggle?: boolean;
  initialView?: View;
}) {
  const CATS = useMemo(() => {
    const clean = categories.filter((c) => c.amount > 0);
    if (!clean.length) return [];
    return clean.slice(0, 6).map((c, i) => ({
      ...c,
      hue: c.hue || FALLBACK_HUES[i % FALLBACK_HUES.length],
    }));
  }, [categories]);
  const TOTAL = useMemo(() => CATS.reduce((s, c) => s + c.amount, 0), [CATS]);
  const SPANS = useMemo(() => {
    let a = 0;
    return CATS.map((c) => {
      const s = a;
      a += TOTAL > 0 ? (c.amount / TOTAL) * 360 : 0;
      return [s, a] as const;
    });
  }, [CATS, TOTAL]);

  const [activeTone, setActiveTone] = useState<"Colour" | "Mono">(tone);
  useEffect(() => setActiveTone(tone), [tone]);

  const root = useRef<HTMLDivElement>(null);
  const [sel, setSel] = useState<number | null>(null);
  const [hot, setHot] = useState<number | null>(null);
  const [shareOpen, setShareOpen] = useState(false);
  const [, setFrame] = useState(0);
  /* the slice drawn last: the lifted one, and still the one coming down
     until another is lifted, so it never sinks under its neighbours
     on the way back into the ring */
  const top = useRef<number | null>(null);
  const lift = useRef<Spring[]>([]);
  const hov = useRef<Spring[]>([]);
  const drop = useRef<Spring[]>([]);
  const rise = useRef<Spring[]>([]);
  const uid = useId();
  const [view, setView] = useState<View>(initialView);
  const solid = view === "3D";
  const tip = useRef<Spring>({ x: solid ? 1 : 0, v: 0, to: solid ? 1 : 0 });
  const raf = useRef(0);
  const seen = useRef(false);
  const prevSel = useRef<number | null>(null);

  // Keep spring arrays aligned with live category count without mutating active motion.
  while (lift.current.length < CATS.length) lift.current.push({ x: 0, v: 0, to: 0 });
  while (hov.current.length < CATS.length) hov.current.push({ x: 0, v: 0, to: 0 });
  while (drop.current.length < CATS.length) drop.current.push({ x: seen.current ? 0 : 1, v: 0, to: seen.current ? 0 : 1 });
  while (rise.current.length < CATS.length) rise.current.push({ x: solid ? 1 : 0, v: 0, to: solid ? 1 : 0 });
  if (sel !== null && sel >= CATS.length) setSel(null);

  const fmt = (n: number) =>
    masked ? "****" : Math.round(n).toLocaleString("en-GB");
  const pct = (n: number) => {
    if (TOTAL <= 0 || n <= 0) return "0%";
    const rounded = Math.round((n / TOTAL) * 100);
    return rounded === 0 ? "<1%" : `${rounded}%`;
  };

  const kick = () => {
    if (raf.current) return;
    let last = performance.now();
    const step = (now: number) => {
      const dt = Math.min(1 / 30, (now - last) / 1000);
      last = now;
      let moving = false;
      const run = (s: Spring, k: number, c: number) => {
        /* two half steps keep a stiff spring stable at 30fps */
        for (let n = 0; n < 2; n++) {
          const a = -k * (s.x - s.to) - c * s.v;
          s.v += a * (dt / 2);
          s.x += s.v * (dt / 2);
        }
        if (settle(s)) {
          s.x = s.to;
          s.v = 0;
        } else moving = true;
      };
      lift.current.slice(0, CATS.length).forEach((s) => run(s, 320, 22)); /* zeta 0.61: up a touch past, settles */
      hov.current.slice(0, CATS.length).forEach((s) => run(s, 500, 40));
      drop.current.slice(0, CATS.length).forEach((s) => run(s, 260, 20));
      run(tip.current, 40, 12.6); /* critically damped: a ring tipping past flat would look broken */
      rise.current.slice(0, CATS.length).forEach((s) => run(s, 190, 17));
      setFrame((f) => f + 1);
      raf.current = moving ? requestAnimationFrame(step) : 0;
    };
    raf.current = requestAnimationFrame(step);
  };

  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  /* first view: the slices fall into the ring one after another */
  useEffect(() => {
    const el = root.current;
    if (!el || !CATS.length) return;
    const reduce = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      seen.current = true;
      drop.current.forEach((s) => { s.x = s.to = 0; s.v = 0; });
      setFrame((f) => f + 1);
      return;
    }
    const timers: number[] = [];
    const startDrop = () => {
      if (seen.current) return;
      seen.current = true;
      CATS.forEach((_, i) => {
        timers.push(
          window.setTimeout(() => {
            if (drop.current[i]) {
              drop.current[i].to = 0;
              kick();
            }
          }, 80 + i * 70),
        );
      });
    };
    const io = new IntersectionObserver(
      (es) => {
        if (es.some((e) => e.isIntersecting)) startDrop();
      },
      { threshold: 0.01 },
    );
    io.observe(el);
    // Fallback ensures slices never stay hidden on off-screen captures or very short viewports.
    const fallback = window.setTimeout(startDrop, 120);
    return () => {
      io.disconnect();
      clearTimeout(fallback);
      timers.forEach(clearTimeout);
    };
  }, [CATS.length]);

  /* a change of view: over it goes, and the slices rise once it is on
     its way down; standing up, they sink first */
  const was = useRef(solid);
  useEffect(() => {
    if (was.current === solid) return;
    was.current = solid;
    const to = solid ? 1 : 0;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      [tip.current, ...rise.current].forEach((s) => { s.x = s.to = to; s.v = 0; });
      kick();
      return;
    }
    const timers = CATS.map((_, i) =>
      window.setTimeout(() => {
        if (rise.current[i]) {
          rise.current[i].to = to;
          kick();
        }
      }, solid ? 340 + i * 80 : i * 30),
    );
    timers.push(window.setTimeout(() => { tip.current.to = to; kick(); }, solid ? 0 : 120));
    return () => timers.forEach(clearTimeout);
  }, [solid, CATS.length]);

  const pick = (i: number | null) => {
    const next = i === sel ? null : i;
    lift.current.forEach((s, k) => { s.to = k === next ? 1 : 0; });
    if (next !== null) top.current = next;
    prevSel.current = sel;
    setSel(next);
    kick();
  };

  const point = (i: number | null) => {
    if (i === hot) return;
    hov.current.forEach((s, k) => { s.to = k === i ? 1 : 0; });
    setHot(i);
    kick();
  };

  if (!CATS.length) {
    return (
      <div className="bdg" data-tone={activeTone === "Mono" ? "mono" : "colour"}>
        <div className="bdg-head">
          <h3 className="bdg-title">{title}</h3>
        </div>
        <div className="bdg-empty">Add an expense record to inspect the ring breakdown.</div>
      </div>
    );
  }

  const t = tip.current.x;
  const tilt = mix(TILT, t);
  const big = mix(BIG, t);
  const table = CY + (depth / 2) * t;

  /* one slice as it is this frame: its top, and the walls under it */
  const slice = (i: number) => {
    const [s0, s1] = SPANS[i];
    const turn = 360 * t;
    const m = rad((s0 + s1) / 2 + turn);
    const L = lift.current[i].x;
    const up = hov.current[i].x * (1 - Math.min(1, Math.max(0, L)));
    const d = drop.current[i].x;
    const ro = big + (L * SWELL + up * 2 - d * 14) * (1 - t);
    const ri = (big * hole) / 100 - d * 14 * (1 - t);
    const tall = Math.max(0, depth * rise.current[i].x);
    const ox = CX + Math.cos(m) * L * LIFT_OUT * t;
    const oy = table + Math.sin(m) * L * LIFT_OUT * t * tilt - (L * LIFT_UP * (1 - Math.max(0, Math.sin(m))) + up * 3 + d * DROP) * t;
    const at = (z: number) => ([x, y]: Pt): Pt => [ox + x, oy + y * tilt - z];
    if (s1 - s0 >= 359.5) {
      const steps = 96;
      const outer: Pt[] = [];
      const inner: Pt[] = [];
      for (let k = 0; k < steps; k++) {
        const a = rad((k / steps) * 360 + turn);
        outer.push([ro * Math.cos(a), ro * Math.sin(a)]);
      }
      for (let k = steps - 1; k >= 0; k--) {
        const a = rad((k / steps) * 360 + turn);
        inner.push([ri * Math.cos(a), ri * Math.sin(a)]);
      }
      const wallRuns = [...facing(outer), ...facing(inner)];
      return {
        top: `M ${line(outer.map(at(tall)))} Z M ${line(inner.map(at(tall)))} Z`,
        walls: tall < 0.3 ? [] : wallRuns.map((run) => ({
          d: `M ${line(run.map(at(tall + 0.5)))} L ${line([...run].reverse().map(at(0)))} Z`,
          y: run.reduce((sum, p) => sum + p[1], 0) / run.length,
        })),
        fullRing: true,
      };
    }
    const pts = outline(s0 + turn, s1 + turn, ri, ro, mix(ROUND, t));
    if (!pts.length) return { top: "", walls: [] as { d: string; y: number }[], fullRing: false };
    return {
      top: `M ${line(pts.map(at(tall)))} Z`,
      walls: tall < 0.3 ? [] : facing(pts).map((run) => ({
        d: `M ${line(run.map(at(tall + 0.5)))} L ${line([...run].reverse().map(at(0)))} Z`,
        y: run.reduce((sum, p) => sum + p[1], 0) / run.length,
      })),
      fullRing: false,
    };
  };

  const colour = (i: number) =>
    activeTone === "Mono"
      ? `color-mix(in srgb, var(--on) ${MONO[i % MONO.length]}%, var(--sl))`
      : CATS[i].hue || FALLBACK_HUES[i % FALLBACK_HUES.length];

  const all = CATS.map((_, i) => slice(i));
  /* nearly home, it goes back to its own place in the order */
  const last = top.current !== null && top.current < CATS.length && lift.current[top.current]?.x > 0.08 ? top.current : null;
  const rest = CATS.map((_, i) => i).filter((i) => i !== last);
  const walls = rest.flatMap((i) => all[i].walls.map((w, k) => ({ ...w, i, k }))).sort((a, b) => a.y - b.y);
  const sliceProps = (i: number) => ({
    style: { ["--c" as string]: colour(i), opacity: Math.min(1, Math.max(0, 1 - drop.current[i].x) ** 2) },
    "data-dim": (sel !== null && sel !== i) || undefined,
    onPointerEnter: () => point(i),
    onClick: (e: React.MouseEvent) => { e.stopPropagation(); pick(i); },
  });

  const shown = sel === null ? TOTAL : CATS[sel].amount;
  const up = sel === null ? prevSel.current !== null : true;

  return (
    <div className="bdg" ref={root} data-tone={activeTone === "Mono" ? "mono" : "colour"}>
      <div className="bdg-head">
        <h3 className="bdg-title">{title}</h3>
        <div className="bdg-seg-group">
          {allowToneToggle && (
            <div className="bdg-seg" role="radiogroup" aria-label="Palette">
              {(["Mono", "Colour"] as const).map((x) => (
                <button key={x} type="button" role="radio" aria-checked={activeTone === x} className="bdg-seg-opt" onClick={() => setActiveTone(x)}>
                  {activeTone === x && <motion.span layoutId={`${uid}-tone`} className="bdg-seg-thumb" transition={{ type: "spring", stiffness: 380, damping: 39 }} />}
                  <span className="bdg-seg-text">{x}</span>
                </button>
              ))}
            </div>
          )}
          <div className="bdg-seg" role="radiogroup" aria-label="View">
            {VIEWS.map((x) => (
              <button key={x} type="button" role="radio" aria-checked={view === x} className="bdg-seg-opt" onClick={() => setView(x)}>
                {view === x && <motion.span layoutId={`${uid}-thumb`} className="bdg-seg-thumb" transition={{ type: "spring", stiffness: 380, damping: 39 }} />}
                <span className="bdg-seg-text">{x}</span>
              </button>
            ))}
          </div>
          {!masked && (
            <button
              type="button"
              className="ow-icon-btn"
              style={{ minWidth: 32, minHeight: 32 }}
              aria-label={`Share ${title} graph`}
              title="Share graph"
              onClick={() => setShareOpen(true)}
            >
              <Share2 size={15} strokeWidth={1.9} />
            </button>
          )}
        </div>
      </div>

      <div className="bdg-plot" style={{ height: H }} onPointerLeave={() => point(null)} onClick={() => sel !== null && pick(null)}>
        <svg width={PLOT} height={H} viewBox={`0 0 ${PLOT} ${H}`} aria-hidden="true">
          {walls.map(({ i, k, d }) => <path key={`w${i}${k}`} className="bdg-wall" d={d} {...sliceProps(i)} />)}
          {rest.map((i) => all[i].top && <path key={`t${i}`} className="bdg-top" fillRule={all[i].fullRing ? "evenodd" : undefined} d={all[i].top} {...sliceProps(i)} />)}
          {last !== null && (
            <g>
              {all[last].walls.map((w, k) => <path key={k} className="bdg-wall" d={w.d} {...sliceProps(last)} />)}
              {all[last].top && <path className="bdg-top" fillRule={all[last].fullRing ? "evenodd" : undefined} d={all[last].top} {...sliceProps(last)} />}
            </g>
          )}
        </svg>

        <div className="bdg-mid" style={{ top: CY }}>
          <span className="bdg-fig" role="img" aria-label={sel === null ? `Total ${fmt(shown)} ${currency}` : `${CATS[sel].name} ${fmt(shown)} ${currency}`}>
            {masked ? "****" : <Figure v={fmt(shown)} up={up} />}
          </span>
          <span className="bdg-mid-label">{sel === null ? `Total · ${currency}` : `${CATS[sel].name} · ${currency}`}</span>
        </div>
      </div>

      <div className="bdg-keys" role="radiogroup" aria-label="Category">
        {CATS.map((c, i) => (
          <button
            key={c.name}
            type="button"
            role="radio"
            aria-checked={sel === i}
            className="bdg-key"
            data-dim={(sel !== null && sel !== i) || undefined}
            style={{ ["--c" as string]: colour(i) }}
            onClick={() => pick(i)}
            onPointerEnter={() => point(i)}
            onPointerLeave={() => point(null)}
          >
            <span className="bdg-dot" />
            <span className="bdg-key-name">{c.name}</span>
            <span className="bdg-key-pct">{pct(c.amount)}</span>
          </button>
        ))}
      </div>
      <ShareGraphModal
        isOpen={shareOpen}
        onClose={() => setShareOpen(false)}
        filename="openwalley-spending-ring.png"
        spec={
          shareOpen
            ? {
                heading: `${fmt(TOTAL)} ${currency}`,
                subheading: title,
                badge: "Breakdown",
                chart: {
                  kind: "donut",
                  slices: CATS.map((c) => ({ name: c.name, amount: c.amount })),
                  centerValue: fmt(TOTAL),
                  centerLabel: `Total · ${currency}`,
                  currency,
                },
                rows: CATS.slice(0, 5).map((c) => [c.name, `${Math.round(c.amount).toLocaleString("en-GB")} ${currency} (${pct(c.amount)})`]),
                ariaLabel: `${title} ring chart`,
              }
            : null
        }
      />
    </div>
  );
}

export default BudgetDonut;
