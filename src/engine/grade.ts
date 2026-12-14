// Color grade model inspired by DaVinci Resolve's primaries.
// All math runs on normalized display-referred RGB (0..1).

export type RGB = [number, number, number];

export interface Grade {
  lift: RGB;     // added to shadows, 0 = neutral
  gamma: RGB;    // bends mids, 0 = neutral (positive brightens)
  gain: RGB;     // multiplies highlights, 1 = neutral
  offset: RGB;   // added everywhere, 0 = neutral
  contrast: number; // 1 = neutral
  pivot: number;    // 0.435 like Resolve
  sat: number;      // 1 = neutral
  temp: number;     // -1..1, 0 = neutral (positive = warmer)
  tint: number;     // -1..1, 0 = neutral (positive = magenta)
}

export const neutral = (): Grade => ({
  lift: [0, 0, 0],
  gamma: [0, 0, 0],
  gain: [1, 1, 1],
  offset: [0, 0, 0],
  contrast: 1,
  pivot: 0.435,
  sat: 1,
  temp: 0,
  tint: 0,
});

export const cloneGrade = (g: Grade): Grade => ({
  ...g,
  lift: [...g.lift] as RGB,
  gamma: [...g.gamma] as RGB,
  gain: [...g.gain] as RGB,
  offset: [...g.offset] as RGB,
});

const LR = 0.2126, LG = 0.7152, LB = 0.0722;

/** Precomputed per-grade constants so the hot loop stays cheap. */
export interface Compiled {
  wb: RGB;
  gain: RGB;
  lift: RGB;
  gexp: RGB;
  offset: RGB;
  contrast: number;
  pivot: number;
  sat: number;
  identity: boolean;
}

export function compile(g: Grade): Compiled {
  const t = g.temp * 0.12, n = g.tint * 0.1;
  const wb: RGB = [1 + t, 1 - n, 1 - t];
  const gexp = g.gamma.map((v) => Math.pow(2, -v * 2.2)) as RGB;
  const identity =
    g.lift.every((v) => v === 0) && g.gamma.every((v) => v === 0) && g.gain.every((v) => v === 1) &&
    g.offset.every((v) => v === 0) && g.contrast === 1 && g.sat === 1 && g.temp === 0 && g.tint === 0;
  return { wb, gain: g.gain, lift: g.lift, gexp, offset: g.offset, contrast: g.contrast, pivot: g.pivot, sat: g.sat, identity };
}

const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Applies a compiled grade to an RGBA float-ish byte buffer in place. */
export function applyCompiled(c: Compiled, src: Uint8ClampedArray, dst: Uint8ClampedArray) {
  if (c.identity) {
    if (src !== dst) dst.set(src);
    return;
  }
  const [wr, wg, wbb] = c.wb;
  const [gr, gg, gb] = c.gain;
  const [lr, lg, lb] = c.lift;
  const [er, eg, eb] = c.gexp;
  const [or, og, ob] = c.offset;
  const { contrast, pivot, sat } = c;
  for (let i = 0; i < src.length; i += 4) {
    let r = (src[i] / 255) * wr;
    let g = (src[i + 1] / 255) * wg;
    let b = (src[i + 2] / 255) * wbb;
    // lift + gain: v = v*gain + lift*(1-v)
    r = r * gr + lr * (1 - r);
    g = g * gg + lg * (1 - g);
    b = b * gb + lb * (1 - b);
    // gamma
    r = r > 0 ? Math.pow(r, er) : r;
    g = g > 0 ? Math.pow(g, eg) : g;
    b = b > 0 ? Math.pow(b, eb) : b;
    // offset
    r += or; g += og; b += ob;
    // contrast around pivot
    if (contrast !== 1) {
      r = (r - pivot) * contrast + pivot;
      g = (g - pivot) * contrast + pivot;
      b = (b - pivot) * contrast + pivot;
    }
    if (sat !== 1) {
      const y = r * LR + g * LG + b * LB;
      r = y + (r - y) * sat;
      g = y + (g - y) * sat;
      b = y + (b - y) * sat;
    }
    dst[i] = clamp01(r) * 255;
    dst[i + 1] = clamp01(g) * 255;
    dst[i + 2] = clamp01(b) * 255;
    dst[i + 3] = 255;
  }
}

export function applyGrade(g: Grade, src: Uint8ClampedArray, dst: Uint8ClampedArray) {
  applyCompiled(compile(g), src, dst);
}

/** One grade step on a float RGB buffer (3 floats per pixel), no clamping. */
function stepFloat(c: Compiled, buf: Float32Array) {
  if (c.identity) return;
  const [wr, wg, wbb] = c.wb;
  const [gr, gg, gb] = c.gain;
  const [lr, lg, lb] = c.lift;
  const [er, eg, eb] = c.gexp;
  const [or, og, ob] = c.offset;
  const { contrast, pivot, sat } = c;
  for (let i = 0; i < buf.length; i += 3) {
    let r = buf[i] * wr, g = buf[i + 1] * wg, b = buf[i + 2] * wbb;
    r = r * gr + lr * (1 - r);
    g = g * gg + lg * (1 - g);
    b = b * gb + lb * (1 - b);
    r = r > 0 ? Math.pow(r, er) : r;
    g = g > 0 ? Math.pow(g, eg) : g;
    b = b > 0 ? Math.pow(b, eb) : b;
    r += or; g += og; b += ob;
    if (contrast !== 1) {
      r = (r - pivot) * contrast + pivot;
      g = (g - pivot) * contrast + pivot;
      b = (b - pivot) * contrast + pivot;
    }
    if (sat !== 1) {
      const y = r * LR + g * LG + b * LB;
      r = y + (r - y) * sat; g = y + (g - y) * sat; b = y + (b - y) * sat;
    }
    buf[i] = r; buf[i + 1] = g; buf[i + 2] = b;
  }
}

/**
 * Chains grades in order (node 1 -> node 2 ...) in floating point, like Resolve's 32-bit pipeline:
 * values outside 0..1 survive between nodes and are only clipped at the output.
 */
export function applyChain(grades: Grade[], src: Uint8ClampedArray, dst: Uint8ClampedArray) {
  const comp = grades.map(compile).filter((c) => !c.identity);
  if (!comp.length) { if (src !== dst) dst.set(src); return; }
  if (comp.length === 1) { applyCompiled(comp[0], src, dst); return; }
  const n = src.length / 4;
  const buf = new Float32Array(n * 3);
  for (let p = 0; p < n; p++) { buf[p * 3] = src[p * 4] / 255; buf[p * 3 + 1] = src[p * 4 + 1] / 255; buf[p * 3 + 2] = src[p * 4 + 2] / 255; }
  for (const c of comp) stepFloat(c, buf);
  for (let p = 0; p < n; p++) {
    dst[p * 4] = clamp01(buf[p * 3]) * 255;
    dst[p * 4 + 1] = clamp01(buf[p * 3 + 1]) * 255;
    dst[p * 4 + 2] = clamp01(buf[p * 3 + 2]) * 255;
    dst[p * 4 + 3] = 255;
  }
}

/** Converts a wheel puck (x,y in -1..1, color plane) + master into an RGB triple of deltas with zero mean. */
export function puckToRGB(x: number, y: number, amount: number): RGB {
  // Resolve wheel: red at ~103deg (up-left), so map angle so that R is top-ish.
  // Use the standard hue: angle 0 = red direction.
  const ang = Math.atan2(y, x);
  const mag = Math.min(1, Math.hypot(x, y)) * amount;
  const r = Math.cos(ang - (103 * Math.PI) / 180);
  const g = Math.cos(ang - (241 * Math.PI) / 180);
  const b = Math.cos(ang - (347 * Math.PI) / 180);
  const m = (r + g + b) / 3;
  return [(r - m) * mag, (g - m) * mag, (b - m) * mag];
}

/** Inverse of puckToRGB for displaying an RGB delta as a puck position. */
export function rgbToPuck(d: RGB, amount: number): [number, number] {
  const m = (d[0] + d[1] + d[2]) / 3;
  const v = [d[0] - m, d[1] - m, d[2] - m];
  const angs = [103, 241, 347].map((a) => (a * Math.PI) / 180);
  let x = 0, y = 0;
  for (let i = 0; i < 3; i++) {
    x += v[i] * Math.cos(angs[i]);
    y += v[i] * Math.sin(angs[i]);
  }
  // Projection factor: each channel contributes 1/1.5 of magnitude
  return [x / (amount * 1.5), y / (amount * 1.5)];
}
