export type ShareChartSpec =
  | {
      kind: "donut";
      slices: { name: string; amount: number }[];
      centerValue: string;
      centerLabel: string;
      currency: string;
    }
  | {
      kind: "area";
      values: number[];
      startLabel: string;
      endLabel: string;
      lowLabel: string;
      highLabel: string;
    }
  | {
      kind: "heatmap";
      levels: number[]; // 112 items (16 weeks x 7 days), 0..4
      avgLabel: string;
    }
  | {
      kind: "bars3d";
      buckets: { label: string; income: number; expense: number; net: number }[];
      currency: string;
    };

export interface SummaryCardSpec {
  heading: string;
  subheading?: string;
  badge?: string;
  rows: [string, string][];
  chart?: ShareChartSpec;
  ariaLabel?: string;
}

function getPalette() {
  const explicit = typeof document !== "undefined" ? document.documentElement.dataset.theme : undefined;
  const dark = explicit
    ? explicit === "dark"
    : typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches;
  return dark
    ? {
        dark: true,
        page: "#121212",
        surface: "#1e1e1e",
        card: "#1a1a1a",
        ink: "#f2f2f2",
        quiet: "#b4b4b4",
        rule: "#333333",
        edge: "#484848",
        monoTops: ["#f2f2f2", "#bcbcbc", "#888888", "#5f5f5f", "#414141", "#2e2e2e"],
        monoWalls: ["#b8b8b8", "#898989", "#606060", "#424242", "#2b2b2b", "#1e1e1e"],
        heat: ["#232323", "#464646", "#737373", "#b4b4b4", "#f2f2f2"],
        barIn: ["#f2f2f2", "#c8c8c8", "#ffffff"],
        barEx: ["#9c9c9c", "#747474", "#b8b8b8"],
        barNt: ["#565656", "#3d3d3d", "#6e6e6e"],
      }
    : {
        dark: false,
        page: "#ffffff",
        surface: "#f3f3f3",
        card: "#fafafa",
        ink: "#141414",
        quiet: "#5c5c5c",
        rule: "#e0e0e0",
        edge: "#d1d1d1",
        monoTops: ["#171717", "#4a4a4a", "#777777", "#9f9f9f", "#c2c2c2", "#dcdcdc"],
        monoWalls: ["#000000", "#323232", "#595959", "#7f7f7f", "#a3a3a3", "#bdbdbd"],
        heat: ["#ebebeb", "#cfcfcf", "#9f9f9f", "#5e5e5e", "#171717"],
        barIn: ["#171717", "#383838", "#2d2d2d"],
        barEx: ["#7b7b7b", "#999999", "#666666"],
        barNt: ["#bcbcbc", "#d0d0d0", "#a6a6a6"],
      };
}

type Pt = [number, number];

function donutOutline(a0: number, a1: number, ri: number, ro: number, gap = 6): Pt[] {
  const span = a1 - a0;
  if (span <= 0.5) return [];
  const rad = (a: number) => ((a - 90) * Math.PI) / 180;
  const c = Math.min(8, Math.max(0, (ro - ri) / 3));
  const off = gap / 2 + c;
  const A = rad(a0);
  const B = rad(a1);
  const Q = Math.PI / 2;
  const go = Math.min((B - A) / 2.2, Math.asin(Math.min(0.95, off / Math.max(1, ro - c))));
  const gi = Math.min((B - A) / 2.2, Math.asin(Math.min(0.95, off / Math.max(1, ri + c))));
  const out: Pt[] = [];
  const bend = (x: number, y: number, rr: number, from: number, to: number, n: number) => {
    for (let k = 0; k <= n; k++) {
      const t = from + ((to - from) * k) / n;
      out.push([x + rr * Math.cos(t), y + rr * Math.sin(t)]);
    }
  };
  const at = (t: number, rr: number): Pt => [rr * Math.cos(t), rr * Math.sin(t)];
  const p1 = at(A + go, ro - c);
  const p2 = at(B - go, ro - c);
  const p3 = at(B - gi, ri + c);
  const p4 = at(A + gi, ri + c);
  bend(p1[0], p1[1], c, A - Q, A + go, 5);
  bend(0, 0, ro, A + go, B - go, Math.max(3, Math.ceil(span / 3)));
  bend(p2[0], p2[1], c, B - go, B + Q, 5);
  bend(p3[0], p3[1], c, B + Q, B - gi + Math.PI, 5);
  bend(0, 0, ri, B - gi, A + gi, Math.max(3, Math.ceil(span / 3)));
  bend(p4[0], p4[1], c, A + gi - Math.PI, A - Q, 5);
  return out.filter((p, k) => {
    const q = out[(k + 1) % out.length];
    return Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-3;
  });
}

function facingRuns(pts: Pt[]): Pt[][] {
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

function drawDonutChart(
  ctx: CanvasRenderingContext2D,
  spec: Extract<ShareChartSpec, { kind: "donut" }>,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ReturnType<typeof getPalette>,
) {
  const clean = spec.slices.filter((s) => s.amount > 0).slice(0, 6);
  const total = clean.reduce((s, c) => s + c.amount, 0) || 1;
  const cx = x + w / 2;
  const cy = y + h * 0.45;
  const ro = 205;
  const ri = 138;
  const tilt = 0.6;
  const depth = 46;
  const tableY = cy + depth / 2;

  let a = 0;
  const items = clean.map((s, idx) => {
    const s0 = a;
    const deg = (s.amount / total) * 360;
    a += deg;
    const pts = donutOutline(s0, a, ri, ro, clean.length === 1 ? 0 : 8);
    return { s, idx, pts, walls: facingRuns(pts) };
  });

  const allWalls = items
    .flatMap(({ idx, walls }) =>
      walls.map((run) => ({
        idx,
        run,
        ySort: run.reduce((sum, p) => sum + p[1], 0) / run.length,
      })),
    )
    .sort((u, v) => u.ySort - v.ySort);

  // Walls first (far -> near)
  for (const wall of allWalls) {
    ctx.beginPath();
    wall.run.forEach(([px, py], i) => {
      const sx = cx + px;
      const sy = tableY + py * tilt - depth - 0.5;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    for (let i = wall.run.length - 1; i >= 0; i--) {
      const [px, py] = wall.run[i];
      ctx.lineTo(cx + px, tableY + py * tilt);
    }
    ctx.closePath();
    ctx.fillStyle = pal.monoWalls[wall.idx % pal.monoWalls.length];
    ctx.fill();
  }

  // Tops
  for (const item of items) {
    if (!item.pts.length) continue;
    ctx.beginPath();
    item.pts.forEach(([px, py], i) => {
      const sx = cx + px;
      const sy = tableY + py * tilt - depth;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.fillStyle = pal.monoTops[item.idx % pal.monoTops.length];
    ctx.fill();
  }

  // Center figure
  ctx.textAlign = "center";
  ctx.fillStyle = pal.ink;
  ctx.font = "700 54px Bricolage, sans-serif";
  ctx.fillText(spec.centerValue, cx, cy - 2, 240);
  ctx.fillStyle = pal.quiet;
  ctx.font = "500 24px DM, sans-serif";
  ctx.fillText(spec.centerLabel, cx, cy + 32, 240);

  // Compact bottom dot legend (wraps neatly into 2 lines max)
  const legendItems = clean.map((s, idx) => {
    const rawPct = Math.round((s.amount / total) * 100);
    const pctText = s.amount > 0 && rawPct === 0 ? "<1%" : `${rawPct}%`;
    return { text: `${s.name} ${pctText}`, color: pal.monoTops[idx % pal.monoTops.length] };
  });
  ctx.font = "500 22px DM, sans-serif";
  const maxLineW = w - 64;
  const lines: typeof legendItems[] = [[]];
  let curW = 0;
  for (const li of legendItems) {
    const itemW = ctx.measureText(li.text).width + 44;
    if (lines[lines.length - 1].length > 0 && curW + itemW > maxLineW) {
      lines.push([li]);
      curW = itemW;
    } else {
      lines[lines.length - 1].push(li);
      curW += itemW;
    }
  }
  lines.forEach((row, rIdx) => {
    const rowW = row.reduce((sum, li) => sum + ctx.measureText(li.text).width + 44, -22);
    let lx = cx - rowW / 2;
    const ly = y + h - 42 - (lines.length - 1 - rIdx) * 34;
    for (const li of row) {
      ctx.beginPath();
      ctx.arc(lx + 7, ly - 7, 7, 0, Math.PI * 2);
      ctx.fillStyle = li.color;
      ctx.fill();
      ctx.textAlign = "left";
      ctx.fillStyle = pal.ink;
      ctx.fillText(li.text, lx + 22, ly);
      lx += ctx.measureText(li.text).width + 44;
    }
  });
}

function drawAreaChart(
  ctx: CanvasRenderingContext2D,
  spec: Extract<ShareChartSpec, { kind: "area" }>,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ReturnType<typeof getPalette>,
) {
  const vals = spec.values.length >= 2 ? spec.values : [spec.values[0] || 0, spec.values[0] || 0];
  const min = Math.min(...vals);
  const max = Math.max(...vals);
  const range = Math.max(1, max - min);
  const padL = 44;
  const padR = 44;
  const padT = 46;
  const padB = 72;
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  const bx = x + padL;
  const by = y + padT;

  // Gridlines
  ctx.strokeStyle = pal.rule;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const gy = by + (ih * i) / 3;
    ctx.setLineDash(i === 3 ? [] : [6, 8]);
    ctx.beginPath();
    ctx.moveTo(bx, gy);
    ctx.lineTo(bx + iw, gy);
    ctx.stroke();
  }
  ctx.setLineDash([]);

  const pts = vals.map((v, i) => ({
    x: bx + (iw * i) / Math.max(1, vals.length - 1),
    y: by + ih - ((v - (min - range * 0.1)) / (range * 1.25)) * ih,
  }));

  const traceSmooth = () => {
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const cur = pts[i];
      const midX = (prev.x + cur.x) / 2;
      ctx.bezierCurveTo(midX, prev.y, midX, cur.y, cur.x, cur.y);
    }
  };

  // Gradient area fill
  const grad = ctx.createLinearGradient(0, by, 0, by + ih);
  grad.addColorStop(0, pal.dark ? "rgba(242,242,242,0.22)" : "rgba(20,20,20,0.16)");
  grad.addColorStop(1, pal.dark ? "rgba(242,242,242,0.01)" : "rgba(20,20,20,0.01)");
  ctx.beginPath();
  traceSmooth();
  ctx.lineTo(pts[pts.length - 1].x, by + ih);
  ctx.lineTo(pts[0].x, by + ih);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Stroke line
  ctx.beginPath();
  traceSmooth();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 5.5;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  // Endpoint beacon
  const last = pts[pts.length - 1];
  ctx.beginPath();
  ctx.arc(last.x, last.y, 16, 0, Math.PI * 2);
  ctx.fillStyle = pal.dark ? "rgba(242,242,242,0.18)" : "rgba(20,20,20,0.12)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(last.x, last.y, 9, 0, Math.PI * 2);
  ctx.fillStyle = pal.card;
  ctx.fill();
  ctx.strokeStyle = pal.ink;
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.font = "500 22px DM, sans-serif";
  ctx.fillStyle = pal.quiet;
  ctx.textAlign = "left";
  ctx.fillText(spec.startLabel, bx, by + ih + 38);
  ctx.textAlign = "right";
  ctx.fillText(spec.endLabel, bx + iw, by + ih + 38);
  ctx.font = "600 20px DM, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(spec.lowLabel, bx, y + h - 18);
  ctx.textAlign = "right";
  ctx.fillText(spec.highLabel, bx + iw, y + h - 18);
}

function drawHeatmapChart(
  ctx: CanvasRenderingContext2D,
  spec: Extract<ShareChartSpec, { kind: "heatmap" }>,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ReturnType<typeof getPalette>,
) {
  const cols = 16;
  const rows = 7;
  const padL = 96;
  const padR = 44;
  const gap = 10;
  const cell = Math.min(38, Math.floor((w - padL - padR - gap * (cols - 1)) / cols));
  const gridW = cell * cols + gap * (cols - 1);
  const gridH = cell * rows + gap * (rows - 1);
  const startX = x + padL + Math.max(0, (w - padL - padR - gridW) / 2);
  const startY = y + Math.max(46, (h - gridH) / 2 - 12);

  ctx.font = "500 20px DM, sans-serif";
  ctx.fillStyle = pal.quiet;
  ctx.textAlign = "right";
  [
    [1, "Mon"],
    [3, "Wed"],
    [5, "Fri"],
  ].forEach(([r, lbl]) => {
    ctx.fillText(String(lbl), startX - 18, startY + Number(r) * (cell + gap) + cell * 0.72);
  });

  for (let c = 0; c < cols; c++) {
    for (let r = 0; r < rows; r++) {
      const idx = c * rows + r;
      const lv = Math.max(0, Math.min(4, spec.levels[idx] || 0));
      const cx = startX + c * (cell + gap);
      const cy = startY + r * (cell + gap);
      ctx.fillStyle = pal.heat[lv];
      ctx.beginPath();
      ctx.roundRect(cx, cy, cell, cell, 8);
      ctx.fill();
      if (lv === 0) {
        ctx.strokeStyle = pal.edge;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  }

  // Avg label left + Low -> High right
  const legY = startY + gridH + 44;
  ctx.textAlign = "left";
  ctx.fillStyle = pal.ink;
  ctx.font = "600 22px DM, sans-serif";
  ctx.fillText(spec.avgLabel, startX, legY);

  let lx = startX + gridW;
  ctx.textAlign = "right";
  ctx.fillStyle = pal.quiet;
  ctx.font = "500 20px DM, sans-serif";
  ctx.fillText("High", lx, legY);
  lx -= 54;
  for (let lv = 4; lv >= 0; lv--) {
    lx -= 24;
    ctx.fillStyle = pal.heat[lv];
    ctx.beginPath();
    ctx.roundRect(lx, legY - 17, 20, 20, 4);
    ctx.fill();
    lx -= 6;
  }
  ctx.fillText("Low", lx - 8, legY);
}

function drawBars3DChart(
  ctx: CanvasRenderingContext2D,
  spec: Extract<ShareChartSpec, { kind: "bars3d" }>,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: ReturnType<typeof getPalette>,
) {
  const buckets = spec.buckets.slice(-6);
  const maxVal = Math.max(10000, ...buckets.flatMap((b) => [b.income, b.expense, b.net]));
  const padL = 96;
  const padR = 44;
  const padT = 66;
  const padB = 62;
  const iw = w - padL - padR;
  const ih = h - padT - padB;
  const bx = x + padL;
  const by = y + padT;
  const baseY = by + ih;
  const dx = 8;
  const dy = -6;

  // Legend top right
  const legs: [string, string][] = [
    ["Income", pal.barIn[0]],
    ["Expense", pal.barEx[0]],
    ["Net", pal.barNt[0]],
  ];
  let legX = x + w - padR;
  ctx.font = "500 20px DM, sans-serif";
  ctx.textAlign = "right";
  for (let i = legs.length - 1; i >= 0; i--) {
    const [lbl, col] = legs[i];
    ctx.fillStyle = pal.quiet;
    ctx.fillText(lbl, legX, y + 36);
    const tw = ctx.measureText(lbl).width;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.roundRect(legX - tw - 24, y + 21, 16, 16, 3);
    ctx.fill();
    legX -= tw + 48;
  }

  // Gridlines
  ctx.font = "500 20px DM, sans-serif";
  ctx.textAlign = "right";
  for (let i = 0; i <= 4; i++) {
    const frac = i / 4;
    const gy = baseY - frac * ih;
    ctx.strokeStyle = pal.rule;
    ctx.lineWidth = 1.8;
    ctx.setLineDash(i === 0 ? [] : [5, 7]);
    ctx.beginPath();
    ctx.moveTo(bx, gy);
    ctx.lineTo(bx + iw, gy);
    ctx.stroke();
    const label = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 }).format((maxVal * frac) / 100);
    ctx.fillStyle = pal.quiet;
    ctx.fillText(label, bx - 16, gy + 7);
  }
  ctx.setLineDash([]);

  const groupW = iw / Math.max(1, buckets.length);
  const barW = Math.min(26, Math.floor((groupW - 30) / 3));
  const gap = 8;

  const drawBar = (px: number, val: number, fills: string[]) => {
    if (val <= 0) return;
    const bh = Math.max(8, (val / maxVal) * ih);
    const py = baseY - bh;
    ctx.fillStyle = fills[0];
    ctx.beginPath();
    ctx.roundRect(px, py, barW, bh, 3);
    ctx.fill();
    ctx.fillStyle = fills[2];
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + dx, py + dy);
    ctx.lineTo(px + barW + dx, py + dy);
    ctx.lineTo(px + barW, py);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = fills[1];
    ctx.beginPath();
    ctx.moveTo(px + barW, py);
    ctx.lineTo(px + barW + dx, py + dy);
    ctx.lineTo(px + barW + dx, baseY + dy);
    ctx.lineTo(px + barW, baseY);
    ctx.closePath();
    ctx.fill();
  };

  buckets.forEach((b, idx) => {
    const cx = bx + idx * groupW + groupW / 2;
    const totalW = barW * 3 + gap * 2;
    const sx = cx - totalW / 2;
    drawBar(sx, b.income, pal.barIn);
    drawBar(sx + barW + gap, b.expense, pal.barEx);
    drawBar(sx + (barW + gap) * 2, b.net, pal.barNt);
    ctx.fillStyle = pal.quiet;
    ctx.textAlign = "center";
    ctx.font = "500 22px DM, sans-serif";
    ctx.fillText(b.label, cx, baseY + 38);
  });
}

// Pure Canvas 2D renderer: never taints on iOS/Android WebView and renders real monochrome charts.
export function renderSummaryCardCanvas({
  heading,
  subheading = "",
  badge = "",
  rows = [],
  chart,
  ariaLabel = "",
}: SummaryCardSpec): HTMLCanvasElement {
  const palette = getPalette();

  const padX = 68;
  const innerW = 1080 - padX * 2;
  const chartTop = 310;
  const chartH = chart ? (chart.kind === "donut" ? 490 : chart.kind === "heatmap" ? 430 : 420) : 0;
  const rowsTop = chart ? chartTop + chartH + 28 : 324;
  const rowH = 82;
  const cardH = rows.length ? rows.length * rowH + 34 : 0;
  const totalH = (rows.length ? rowsTop + cardH : chartTop + chartH) + 108;

  const canvas = document.createElement("canvas");
  canvas.width = 1080;
  canvas.height = totalH;

  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = palette.page;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  ctx.translate(padX, 64);
  ctx.scale(1.05, 1.05);
  ctx.fillStyle = palette.ink;
  ctx.fill(new Path2D("M3 9 20 15.5V38L3 31.5ZM23 14 38 5v22l-15 9ZM42 13l3-1.5v19L23 42v-3.5L42 28.5Z"));
  ctx.restore();

  const write = (value: string, x: number, y: number, font: string, colour: string, align: CanvasTextAlign = "left", max = innerW) => {
    ctx.font = font;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.fillText(value, x, y, max);
  };

  write("OpenWalley", padX + 66, 104, "650 38px Bricolage, sans-serif", palette.ink, "left", innerW * 0.6);
  if (badge) write(badge, padX + innerW, 104, "500 28px DM, sans-serif", palette.quiet, "right", innerW * 0.34);
  write(heading, padX, 206, "700 72px Bricolage, sans-serif", palette.ink);
  write(subheading, padX, 266, "400 32px DM, sans-serif", palette.quiet);

  if (chart) {
    ctx.fillStyle = palette.card;
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(padX, chartTop, innerW, chartH, 24);
    ctx.fill();
    ctx.stroke();

    if (chart.kind === "donut") drawDonutChart(ctx, chart, padX, chartTop, innerW, chartH, palette);
    else if (chart.kind === "area") drawAreaChart(ctx, chart, padX, chartTop, innerW, chartH, palette);
    else if (chart.kind === "heatmap") drawHeatmapChart(ctx, chart, padX, chartTop, innerW, chartH, palette);
    else if (chart.kind === "bars3d") drawBars3DChart(ctx, chart, padX, chartTop, innerW, chartH, palette);
  }

  if (rows.length) {
    ctx.fillStyle = palette.surface;
    ctx.strokeStyle = palette.edge;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(padX, rowsTop, innerW, cardH, 20);
    ctx.fill();
    ctx.stroke();

    const rowPad = 42;
    rows.forEach(([label, value], i) => {
      const y = rowsTop + 17 + i * rowH;
      if (i > 0) {
        ctx.fillStyle = palette.rule;
        ctx.fillRect(padX + rowPad, y, innerW - rowPad * 2, 2);
      }
      write(label, padX + rowPad, y + 54, "400 30px DM, sans-serif", value ? palette.quiet : palette.ink, "left", value ? innerW * 0.46 : innerW - rowPad * 2);
      if (value) {
        write(value, padX + innerW - rowPad, y + 54, "600 32px DM, sans-serif", palette.ink, "right", innerW * 0.46);
      }
    });
  }

  write("openwalley.mteck.tech", padX, canvas.height - 48, "400 24px DM, sans-serif", palette.quiet);
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", ariaLabel);
  return canvas;
}
