import { applyChain, applyGrade, type Grade } from './grade';
import type { Sample } from './scopes';

const cache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string) {
  let p = cache.get(src);
  if (!p) {
    p = new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = rej;
      im.src = src;
    });
    cache.set(src, p);
  }
  return p;
}

export function pixels(im: HTMLImageElement, w: number, h: number): Sample {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.drawImage(im, 0, 0, w, h);
  return { w, h, data: ctx.getImageData(0, 0, w, h).data };
}

export function graded(src: Sample, grades: (Grade | null | undefined)[]): Sample {
  const list = grades.filter(Boolean) as Grade[];
  const out = new Uint8ClampedArray(src.data.length);
  if (!list.length) out.set(src.data);
  else applyChain(list, src.data, out);
  return { w: src.w, h: src.h, data: out };
}

export function gradeInto(src: Sample, g: Grade, dst: Sample) {
  applyGrade(g, src.data, dst.data);
}

export function paint(canvas: HTMLCanvasElement, s: Sample) {
  if (canvas.width !== s.w) canvas.width = s.w;
  if (canvas.height !== s.h) canvas.height = s.h;
  const ctx = canvas.getContext('2d')!;
  ctx.putImageData(new ImageData(new Uint8ClampedArray(s.data), s.w, s.h), 0, 0);
}

/** The three resolutions used by a question: display, scopes, scoring. */
export interface Plates { view: Sample; scope: Sample; score: Sample }

export async function plates(src: string): Promise<Plates> {
  const im = await loadImage(src);
  return { view: pixels(im, 960, 540), scope: pixels(im, 320, 180), score: pixels(im, 160, 90) };
}

export function gradePlates(p: Plates, grades: (Grade | null | undefined)[]): Plates {
  return { view: graded(p.view, grades), scope: graded(p.scope, grades), score: graded(p.score, grades) };
}
