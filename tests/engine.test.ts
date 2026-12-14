import { describe, expect, it } from 'vitest';
import { applyGrade, neutral, puckToRGB } from '../src/engine/grade';
import { compare } from '../src/engine/metrics';
import { makeQuestion, mix32, printableId, PHASES } from '../src/game/questions';

const noise = (w: number, h: number, seed = 1) => {
  const d = new Uint8ClampedArray(w * h * 4);
  let s = seed;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    d[i] = s & 255; d[i + 1] = (s >> 8) & 255; d[i + 2] = (s >> 16) & 255; d[i + 3] = 255;
  }
  return { w, h, data: d };
};

describe('grade', () => {
  it('neutral grade leaves pixels unchanged', () => {
    const s = noise(16, 9);
    const out = new Uint8ClampedArray(s.data.length);
    applyGrade(neutral(), s.data, out);
    expect([...out]).toEqual([...s.data]);
  });
  it('wheel puck gives zero-mean deltas pointing at the dragged colour', () => {
    const red = puckToRGB(Math.cos((103 * Math.PI) / 180), Math.sin((103 * Math.PI) / 180), 0.3);
    expect(red[0]).toBeGreaterThan(red[1]);
    expect(red[0]).toBeGreaterThan(red[2]);
    expect(red[0] + red[1] + red[2]).toBeCloseTo(0, 6);
  });
});

describe('metrics', () => {
  it('identical images score 100, a heavy cast scores low', () => {
    const s = noise(40, 20);
    expect(compare(s, s).score).toBe(100);
    const g = neutral(); g.gain = [1.3, 1, 0.7];
    const out = { ...s, data: new Uint8ClampedArray(s.data.length) };
    applyGrade(g, s.data, out.data);
    expect(compare(out, s).score).toBeLessThan(70);
  });
});

describe('questions', () => {
  it('ids are unique for distinct numbers', () => {
    const seen = new Set<number>();
    for (let n = 4096; n < 4096 + 200000; n++) seen.add(mix32(n));
    expect(seen.size).toBe(200000);
    expect(printableId(4096)).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
  it('same number gives the same question, and every phase builds', () => {
    for (const p of PHASES) {
      for (const mode of ['facil', 'medio', 'dificil', 'fast'] as const) {
        const a = makeQuestion(5000 + p.n, p.n, mode);
        const b = makeQuestion(5000 + p.n, p.n, mode);
        expect(JSON.stringify(a)).toBe(JSON.stringify(b));
        expect(a.tools.length).toBeGreaterThan(0);
      }
    }
  });
});
