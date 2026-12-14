// Scopes drawn on a 2D canvas from a small RGBA sample (e.g. 320x180).

export interface Sample {
  w: number;
  h: number;
  data: Uint8ClampedArray;
}

export type ScopeKind = 'histogram' | 'waveform' | 'parade' | 'vectorscope';

const BG = '#141415';
const GRID = 'rgba(255,255,255,.10)';
const COLS = ['#ff3b4e', '#3fdc7a', '#4c8dff'];

function setup(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = BG;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = GRID;
  ctx.lineWidth = 1;
}

/** Per column, min/max of a channel (used for ghost outlines). */
function columnStats(s: Sample, ch: number | 'y', cols: number) {
  const top = new Float32Array(cols).fill(1);
  const bot = new Float32Array(cols).fill(0);
  const hist: Float32Array[] = [];
  for (let c = 0; c < cols; c++) hist.push(new Float32Array(64));
  for (let y = 0; y < s.h; y++) {
    for (let x = 0; x < s.w; x++) {
      const i = (y * s.w + x) * 4;
      const v = ch === 'y'
        ? (0.2126 * s.data[i] + 0.7152 * s.data[i + 1] + 0.0722 * s.data[i + 2]) / 255
        : s.data[i + ch] / 255;
      const c = Math.min(cols - 1, Math.floor((x / s.w) * cols));
      hist[c][Math.min(63, Math.floor(v * 64))]++;
    }
  }
  // robust top/bottom: ignore the 3% extremes per column
  for (let c = 0; c < cols; c++) {
    const hc = hist[c];
    let total = 0;
    for (let k = 0; k < 64; k++) total += hc[k];
    const cut = total * 0.03;
    let acc = 0;
    for (let k = 63; k >= 0; k--) { acc += hc[k]; if (acc > cut) { top[c] = (k + 0.5) / 64; break; } }
    acc = 0;
    for (let k = 0; k < 64; k++) { acc += hc[k]; if (acc > cut) { bot[c] = (k + 0.5) / 64; break; } }
  }
  return { top, bot };
}

function plotTrace(
  ctx: CanvasRenderingContext2D, s: Sample, ch: number | 'y', x0: number, w: number, H: number, color: string, alpha: number,
) {
  const img = ctx.getImageData(Math.round(x0), 0, Math.round(w), H);
  const d = img.data;
  const W = img.width;
  const [cr, cg, cb] = hexToRgb(color);
  const step = Math.max(1, Math.floor((s.w * s.h) / 60000));
  for (let p = 0; p < s.w * s.h; p += step) {
    const i = p * 4;
    const x = p % s.w;
    const v = ch === 'y'
      ? (0.2126 * s.data[i] + 0.7152 * s.data[i + 1] + 0.0722 * s.data[i + 2]) / 255
      : s.data[i + ch] / 255;
    const px = Math.floor((x / s.w) * W);
    const py = Math.floor((1 - v) * (H - 1));
    const o = (py * W + px) * 4;
    d[o] = Math.min(255, d[o] + cr * alpha);
    d[o + 1] = Math.min(255, d[o + 1] + cg * alpha);
    d[o + 2] = Math.min(255, d[o + 2] + cb * alpha);
    d[o + 3] = 255;
  }
  ctx.putImageData(img, Math.round(x0), 0);
}

function ghostLine(ctx: CanvasRenderingContext2D, vals: Float32Array, x0: number, w: number, H: number) {
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  for (let c = 0; c < vals.length; c++) {
    const x = x0 + ((c + 0.5) / vals.length) * w;
    const y = (1 - vals[c]) * (H - 1);
    if (c === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function hexToRgb(h: string): [number, number, number] {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function hLines(ctx: CanvasRenderingContext2D, W: number, H: number) {
  ctx.beginPath();
  for (let k = 1; k < 4; k++) {
    const y = Math.round((H * k) / 4) + 0.5;
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
  }
  ctx.stroke();
}

export function drawParade(ctx: CanvasRenderingContext2D, s: Sample, ghost?: Sample | null) {
  const { width: W, height: H } = ctx.canvas;
  setup(ctx, W, H);
  hLines(ctx, W, H);
  const pw = W / 3;
  for (let c = 0; c < 3; c++) {
    plotTrace(ctx, s, c, c * pw + 2, pw - 4, H, COLS[c], 0.5);
  }
  for (let c = 0; c < 3; c++) {
    if (ghost) {
      const st = columnStats(ghost, c, 24);
      ghostLine(ctx, st.top, c * pw + 2, pw - 4, H);
    }
    if (c) {
      ctx.beginPath();
      ctx.moveTo(Math.round(c * pw) + 0.5, 0);
      ctx.lineTo(Math.round(c * pw) + 0.5, H);
      ctx.stroke();
    }
    ctx.fillStyle = COLS[c];
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.fillText('RGB'[c], c * pw + 8, 14);
  }
}

export function drawWaveform(ctx: CanvasRenderingContext2D, s: Sample, ghost?: Sample | null) {
  const { width: W, height: H } = ctx.canvas;
  setup(ctx, W, H);
  hLines(ctx, W, H);
  plotTrace(ctx, s, 'y', 0, W, H, '#cfe8d6', 0.45);
  if (ghost) {
    const st = columnStats(ghost, 'y', 40);
    ghostLine(ctx, st.top, 0, W, H);
    ghostLine(ctx, st.bot, 0, W, H);
  }
}

export function lumaHistogram(s: Sample, bins = 128) {
  const hs = [new Float32Array(bins), new Float32Array(bins), new Float32Array(bins)];
  for (let i = 0; i < s.data.length; i += 4) {
    for (let c = 0; c < 3; c++) hs[c][Math.min(bins - 1, (s.data[i + c] * bins) >> 8)]++;
  }
  return hs;
}

export function drawHistogram(ctx: CanvasRenderingContext2D, s: Sample, ghost?: Sample | null) {
  const { width: W, height: H } = ctx.canvas;
  setup(ctx, W, H);
  ctx.beginPath();
  for (let k = 1; k < 4; k++) {
    const x = Math.round((W * k) / 4) + 0.5;
    ctx.moveTo(x, 0);
    ctx.lineTo(x, H);
  }
  ctx.stroke();
  const hs = lumaHistogram(s);
  const max = Math.max(...hs.map((h) => Math.max(...h))) || 1;
  ctx.globalCompositeOperation = 'lighter';
  hs.forEach((h, c) => {
    ctx.fillStyle = COLS[c] + '99';
    ctx.beginPath();
    ctx.moveTo(0, H);
    for (let k = 0; k < h.length; k++) ctx.lineTo((k / (h.length - 1)) * W, H - Math.sqrt(h[k] / max) * (H - 6));
    ctx.lineTo(W, H);
    ctx.fill();
  });
  ctx.globalCompositeOperation = 'source-over';
  if (ghost) {
    const g = lumaHistogram(ghost);
    const y = new Float32Array(g[0].length);
    for (let k = 0; k < y.length; k++) y[k] = (g[0][k] + g[1][k] + g[2][k]) / 3;
    const gm = Math.max(...y) || 1;
    ctx.save();
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = 'rgba(255,255,255,.75)';
    ctx.beginPath();
    for (let k = 0; k < y.length; k++) {
      const px = (k / (y.length - 1)) * W, py = H - Math.sqrt(y[k] / gm) * (H - 6);
      if (k) ctx.lineTo(px, py); else ctx.moveTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/** Cb/Cr in -0.5..0.5 for Rec.709 */
function cbcr(r: number, g: number, b: number): [number, number] {
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return [(b - y) / 1.8556, (r - y) / 1.5748];
}

const TARGETS: [string, number, number, number][] = [
  ['R', 0.75, 0, 0], ['YL', 0.75, 0.75, 0], ['G', 0, 0.75, 0], ['CY', 0, 0.75, 0.75], ['B', 0, 0, 0.75], ['MG', 0.75, 0, 0.75],
];

export function drawVectorscope(ctx: CanvasRenderingContext2D, s: Sample, ghost?: Sample | null) {
  const { width: W, height: H } = ctx.canvas;
  setup(ctx, W, H);
  const cx = W / 2, cy = H / 2, R = Math.min(W, H) / 2 - 8;
  const scale = R / 0.5;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(cx, cy, R / 2, 0, Math.PI * 2); ctx.stroke();
  // skin tone line (~123deg in Resolve)
  ctx.save();
  ctx.setLineDash([3, 3]);
  ctx.strokeStyle = '#ffc4ec';
  const sk = (123 * Math.PI) / 180;
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sk) * R, cy - Math.sin(sk) * R); ctx.stroke();
  ctx.restore();
  ctx.font = '9px "JetBrains Mono", monospace';
  for (const [n, r, g, b] of TARGETS) {
    const [u, v] = cbcr(r, g, b);
    const x = cx + u * scale, y = cy - v * scale;
    ctx.strokeStyle = 'rgba(255,255,255,.35)';
    ctx.strokeRect(x - 5, y - 5, 10, 10);
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillText(n, x + 8, y + 3);
  }
  const plot = (smp: Sample, color: [number, number, number], alpha: number) => {
    const img = ctx.getImageData(0, 0, W, H);
    const d = img.data;
    const step = Math.max(1, Math.floor((smp.w * smp.h) / 40000));
    for (let p = 0; p < smp.w * smp.h; p += step) {
      const i = p * 4;
      const [u, v] = cbcr(smp.data[i] / 255, smp.data[i + 1] / 255, smp.data[i + 2] / 255);
      const x = Math.round(cx + u * scale), y = Math.round(cy - v * scale);
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const o = (y * W + x) * 4;
      d[o] = Math.min(255, d[o] + color[0] * alpha);
      d[o + 1] = Math.min(255, d[o + 1] + color[1] * alpha);
      d[o + 2] = Math.min(255, d[o + 2] + color[2] * alpha);
    }
    ctx.putImageData(img, 0, 0);
  };
  if (ghost) plot(ghost, [255, 196, 236], 0.18);
  plot(s, [220, 240, 225], 0.4);
}

export function drawScope(kind: ScopeKind, ctx: CanvasRenderingContext2D, s: Sample, ghost?: Sample | null) {
  if (kind === 'parade') drawParade(ctx, s, ghost);
  else if (kind === 'waveform') drawWaveform(ctx, s, ghost);
  else if (kind === 'histogram') drawHistogram(ctx, s, ghost);
  else drawVectorscope(ctx, s, ghost);
}
