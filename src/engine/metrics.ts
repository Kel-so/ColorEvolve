// Scoring: compares the player's image with the target in CIE Lab (ΔE76),
// split by tonal zone and by what each scope "sees".

import type { Sample } from './scopes';

function srgbToLinear(c: number) {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}
const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) LIN[i] = srgbToLinear(i);

function f(t: number) {
  return t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116;
}

export function toLab(r: number, g: number, b: number): [number, number, number] {
  const R = LIN[r | 0], G = LIN[g | 0], B = LIN[b | 0];
  const X = (0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047;
  const Y = 0.2126 * R + 0.7152 * G + 0.0722 * B;
  const Z = (0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883;
  const fx = f(X), fy = f(Y), fz = f(Z);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

export interface Report {
  score: number;        // 0..100
  deltaE: number;       // mean ΔE
  zones: { sombras: number; medios: number; altas: number }; // mean ΔE per zone
  scopes: { parade: number; waveform: number; vectorscope: number; histograma: number }; // 0..100 each
  hints: string[];
}

const scoreFromDE = (de: number) => Math.max(0, Math.min(100, Math.round(100 - de * 6.5)));

export function compare(player: Sample, target: Sample): Report {
  const n = player.w * player.h;
  let sum = 0;
  const zs = [0, 0, 0], zc = [0, 0, 0];
  let dL = 0, dA = 0, dB = 0, dC = 0;
  const meanP = [0, 0, 0], meanT = [0, 0, 0];
  for (let p = 0; p < n; p++) {
    const i = p * 4;
    const a = toLab(player.data[i], player.data[i + 1], player.data[i + 2]);
    const b = toLab(target.data[i], target.data[i + 1], target.data[i + 2]);
    const de = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
    sum += de;
    const z = b[0] < 33 ? 0 : b[0] < 70 ? 1 : 2;
    zs[z] += de; zc[z]++;
    dL += Math.abs(a[0] - b[0]);
    dA += a[1] - b[1];
    dB += a[2] - b[2];
    dC += Math.hypot(a[1], a[2]) - Math.hypot(b[1], b[2]);
    for (let c = 0; c < 3; c++) { meanP[c] += player.data[i + c]; meanT[c] += target.data[i + c]; }
  }
  const de = sum / n;
  dL /= n; dA /= n; dB /= n; dC /= n;
  for (let c = 0; c < 3; c++) { meanP[c] /= n; meanT[c] /= n; }
  // Channel balance error (what the parade shows)
  const balP = meanP.map((v) => v - (meanP[0] + meanP[1] + meanP[2]) / 3);
  const balT = meanT.map((v) => v - (meanT[0] + meanT[1] + meanT[2]) / 3);
  const balErr = Math.hypot(balP[0] - balT[0], balP[1] - balT[1], balP[2] - balT[2]) / 2.55; // in %
  const zones = {
    sombras: zc[0] ? zs[0] / zc[0] : 0,
    medios: zc[1] ? zs[1] / zc[1] : 0,
    altas: zc[2] ? zs[2] / zc[2] : 0,
  };
  const clamp = (v: number) => Math.max(0, Math.min(100, Math.round(v)));
  const scopes = {
    parade: clamp(100 - balErr * 9),
    waveform: clamp(100 - dL * 7),
    vectorscope: clamp(100 - Math.abs(dC) * 6 - Math.hypot(dA, dB) * 3),
    histograma: clamp(100 - dL * 6),
  };
  const hints: string[] = [];
  const lumP = meanP[0] * 0.2126 + meanP[1] * 0.7152 + meanP[2] * 0.0722;
  const lumT = meanT[0] * 0.2126 + meanT[1] * 0.7152 + meanT[2] * 0.0722;
  if (Math.abs(lumP - lumT) > 6) hints.push(lumP > lumT ? 'A exposição ficou alta.' : 'A exposição ficou baixa.');
  if (Math.hypot(dA, dB) > 2) {
    const ang = (Math.atan2(dB, dA) * 180) / Math.PI;
    const name = ang > -30 && ang <= 30 ? 'magenta' : ang > 30 && ang <= 75 ? 'laranja' : ang > 75 && ang <= 120 ? 'amarelo'
      : ang > 120 || ang <= -150 ? 'verde' : ang > -150 && ang <= -100 ? 'ciano' : 'azul';
    hints.push(`A imagem ficou puxando para o ${name}.`);
  }
  if (Math.abs(dC) > 3) hints.push(dC > 0 ? 'A saturação passou do ponto.' : 'Faltou saturação.');
  const worst = (Object.entries(zones) as [string, number][]).sort((a, b) => b[1] - a[1])[0];
  if (worst[1] > 4) hints.push(`O maior erro está nas ${worst[0] === 'medios' ? 'médias' : worst[0]}.`);
  return { score: scoreFromDE(de), deltaE: de, zones, scopes, hints };
}

/** 0..1 closeness used by the "perto do alvo" meter. */
export function closeness(player: Sample, target: Sample) {
  return compare(player, target).score / 100;
}
