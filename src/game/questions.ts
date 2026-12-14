// Question generator. Every question is fully derived from a unique number handed out by the
// server (or by this device when offline), so no two players ever get the same question.

import { neutral, type Grade, type RGB } from '../engine/grade';

export type Mode = 'facil' | 'medio' | 'dificil' | 'fast';
export type Skill = 'balanco' | 'exposicao' | 'contraste' | 'saturacao' | 'leitura';
export type ScopeKind = 'histogram' | 'waveform' | 'parade' | 'vectorscope';
export type Tool =
  | 'lift' | 'gamma' | 'gain' | 'offset'          // color wheels (puck)
  | 'liftM' | 'gammaM' | 'gainM' | 'offsetM'      // master (luminance) rings
  | 'contrast' | 'sat' | 'temp' | 'tint';

export interface Phase {
  n: 1 | 2 | 3 | 4 | 5;
  scope: ScopeKind | 'todos';
  name: string;
  title: string;
  skill: Skill;
  tools: Tool[];
  goal: string;
  scopeTip: string;
  tip: string;
}

export const PHASES: Phase[] = [
  {
    n: 1, scope: 'histogram', name: 'Histograma', title: 'Exposição', skill: 'exposicao',
    tools: ['gainM', 'gammaM', 'liftM'],
    goal: 'Devolver a exposição da imagem: nem estourada, nem escura demais.',
    scopeTip: '<b>Histograma</b>: a montanha mostra quantos pixels há em cada brilho. Esquerda = preto, direita = branco. Encaixe a montanha no tracejado.',
    tip: 'Comece pelo Gain (altas). Depois ajuste o Lift (sombras).',
  },
  {
    n: 2, scope: 'waveform', name: 'Waveform', title: 'Contraste', skill: 'contraste',
    tools: ['liftM', 'gammaM', 'gainM', 'contrast'],
    goal: 'Acertar o contraste: pretos firmes, brancos limpos, meios no lugar.',
    scopeTip: '<b>Waveform</b>: cada coluna do scope é uma coluna da imagem. Embaixo é preto, em cima é branco. Os tracejados marcam o topo e a base do alvo.',
    tip: 'Contraste afasta sombras e altas a partir do pivô. O Gamma mexe só nos meios.',
  },
  {
    n: 3, scope: 'parade', name: 'Parade', title: 'Balanço de branco', skill: 'balanco',
    tools: ['gain', 'offset', 'gainM'],
    goal: 'Tirar a dominante de cor. O branco tem que voltar a ser branco.',
    scopeTip: '<b>Parade</b>: o mesmo waveform separado em R, G e B. Quando os três ficam na mesma altura nas áreas neutras, não há dominante.',
    tip: 'Arraste a roda Gain para a cor oposta à dominante. O Offset corrige a imagem inteira de uma vez.',
  },
  {
    n: 4, scope: 'vectorscope', name: 'Vectorscope', title: 'Saturação e pele', skill: 'saturacao',
    tools: ['sat', 'gamma', 'offset', 'temp', 'tint'],
    goal: 'Acertar a saturação e trazer a pele de volta para a linha de pele.',
    scopeTip: '<b>Vectorscope</b>: o centro é cinza; quanto mais longe, mais saturado. O ângulo é o matiz. A linha rosa é onde a pele costuma morar.',
    tip: 'Primeiro a saturação (distância do centro). Depois o matiz com a roda Gamma.',
  },
  {
    n: 5, scope: 'todos', name: 'Color completo', title: 'Look completo', skill: 'leitura',
    tools: ['lift', 'gamma', 'gain', 'offset', 'liftM', 'gammaM', 'gainM', 'contrast', 'sat', 'temp', 'tint'],
    goal: 'Recriar o look da referência usando tudo o que aprendeu.',
    scopeTip: 'Use os quatro scopes. Comece pela exposição, depois balanço, depois o look.',
    tip: 'Um ajuste por nó: exposição no nó 1, balanço no 2, look no 3.',
  },
];

export interface ImageInfo { id: string; src: string; skin: boolean; name: string }
export const IMAGES: ImageInfo[] = [
  { id: 'p64', src: '/img/p64.jpg', skin: true, name: 'Retrato no campo' },
  { id: 'p65', src: '/img/p65.jpg', skin: true, name: 'Contraluz dourado' },
  { id: 'p195', src: '/img/p195.jpg', skin: false, name: 'Rua à noite' },
  { id: 'p338', src: '/img/p338.jpg', skin: false, name: 'Praia fria' },
  { id: 'p177', src: '/img/p177.jpg', skin: false, name: 'Trilha na montanha' },
  { id: 'p342', src: '/img/p342.jpg', skin: true, name: 'Mercado' },
  { id: 'p349', src: '/img/p349.jpg', skin: true, name: 'Cidade ao longe' },
  { id: 'p375', src: '/img/p375.jpg', skin: true, name: 'Capuz e flores' },
];

export interface Look { name: string; grade: Grade }

export interface Question {
  no: number;            // unique number
  id: string;            // printable id, e.g. 3F9A-C21E
  phase: Phase;
  mode: Mode;
  image: ImageInfo;
  damage: Grade;         // applied to the source to make the "como está" image
  look: Look | null;     // applied to the source to make the target (null = natural)
  tools: Tool[];
  ghost: boolean;
  meter: boolean;
  hints: boolean;
  timeLimit: number;     // seconds, 0 = none
  fast?: { tool: Tool; label: string };
}

// ---------------------------------------------------------------- PRNG

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Bijective 32-bit mix: different numbers always give different ids. */
export function mix32(n: number) {
  let x = n >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b) >>> 0;
  return (x ^ (x >>> 16)) >>> 0;
}

export function printableId(no: number) {
  const h = mix32(no).toString(16).toUpperCase().padStart(8, '0');
  return `${h.slice(0, 4)}-${h.slice(4)}`;
}

const range = (r: () => number, a: number, b: number) => a + (b - a) * r();
const signed = (r: () => number, min: number, max: number) => (r() < 0.5 ? -1 : 1) * range(r, min, max);

/** A random colour cast as a zero-mean RGB triple with the given strength. */
function cast(r: () => number, strength: number): RGB {
  const ang = r() * Math.PI * 2;
  const v: RGB = [Math.cos(ang), Math.cos(ang - (2 * Math.PI) / 3), Math.cos(ang + (2 * Math.PI) / 3)];
  return v.map((x) => (x * strength * 2) / 3) as RGB;
}

const LOOKS: ((r: () => number) => Look)[] = [
  (r) => { const g = neutral(); const k = range(r, 0.6, 1);
    g.lift = [-0.02 * k, 0.01 * k, 0.045 * k]; g.gain = [1 + 0.06 * k, 1 + 0.01 * k, 1 - 0.05 * k]; g.contrast = 1 + 0.12 * k; g.sat = 1 + 0.1 * k;
    return { name: 'Teal & orange', grade: g }; },
  (r) => { const g = neutral(); const k = range(r, 0.6, 1);
    g.sat = 1 - 0.5 * k; g.contrast = 1 + 0.22 * k; g.lift = [0.015 * k, 0.015 * k, 0.015 * k];
    return { name: 'Bleach bypass', grade: g }; },
  (r) => { const g = neutral(); const k = range(r, 0.6, 1);
    g.lift = [0.05 * k, 0.035 * k, 0.015 * k]; g.gain = [1.02, 0.99, 1 - 0.07 * k]; g.contrast = 1 - 0.1 * k; g.sat = 1 - 0.15 * k;
    return { name: 'Vintage quente', grade: g }; },
  (r) => { const g = neutral(); const k = range(r, 0.6, 1);
    g.gain = [1 - 0.06 * k, 1 + 0.01 * k, 1 + 0.07 * k]; g.gamma = [-0.04 * k, 0, 0.05 * k]; g.contrast = 1 + 0.08 * k; g.sat = 1 - 0.12 * k;
    return { name: 'Noite azul', grade: g }; },
];

function damageFor(phase: number, r: () => number, hard: boolean): Grade {
  const g = neutral();
  const s = hard ? 1.25 : 1;
  switch (phase) {
    case 1: {
      const e = signed(r, 0.18, 0.35) * s;
      g.gain = [1 + e, 1 + e, 1 + e];
      const l = signed(r, 0, 0.05);
      g.lift = [l, l, l];
      break;
    }
    case 2: {
      g.contrast = r() < 0.5 ? range(r, 0.6, 0.78) : range(r, 1.25, 1.45);
      const gm = signed(r, 0.05, 0.18) * s;
      g.gamma = [gm, gm, gm];
      break;
    }
    case 3: {
      const c = cast(r, range(r, 0.12, 0.22) * s);
      g.gain = [1 + c[0], 1 + c[1], 1 + c[2]];
      const o = cast(r, range(r, 0, 0.03));
      g.offset = o;
      break;
    }
    case 4: {
      g.sat = r() < 0.5 ? range(r, 0.5, 0.7) : range(r, 1.4, 1.75);
      g.gamma = cast(r, range(r, 0.06, 0.14) * s);
      break;
    }
    default: {
      const e = signed(r, 0.08, 0.2);
      const c = cast(r, range(r, 0.08, 0.16));
      g.gain = [1 + e + c[0], 1 + e + c[1], 1 + e + c[2]];
      g.contrast = range(r, 0.75, 1.3);
      g.sat = range(r, 0.6, 1.4);
    }
  }
  return g;
}

const FAST: { tool: Tool; label: string; damage: (r: () => number) => Grade }[] = [
  { tool: 'temp', label: 'Temperatura', damage: (r) => ({ ...neutral(), temp: signed(r, 0.4, 0.9) }) },
  { tool: 'tint', label: 'Tint', damage: (r) => ({ ...neutral(), tint: signed(r, 0.4, 0.9) }) },
  { tool: 'sat', label: 'Saturação', damage: (r) => ({ ...neutral(), sat: r() < 0.5 ? range(r, 0.5, 0.7) : range(r, 1.45, 1.8) }) },
  { tool: 'contrast', label: 'Contraste', damage: (r) => ({ ...neutral(), contrast: r() < 0.5 ? range(r, 0.6, 0.8) : range(r, 1.25, 1.5) }) },
  { tool: 'gainM', label: 'Gain (exposição)', damage: (r) => { const e = signed(r, 0.2, 0.4); return { ...neutral(), gain: [1 + e, 1 + e, 1 + e] as RGB }; } },
];

export function toolsUpTo(phase: number): Tool[] {
  const set = new Set<Tool>();
  for (const p of PHASES) if (p.n <= phase) p.tools.forEach((t) => set.add(t));
  return [...set];
}

export function makeQuestion(no: number, phaseN: number, mode: Mode): Question {
  const r = mulberry32(mix32(no) ^ 0x9e3779b9);
  const phase = PHASES[phaseN - 1];
  const pool = phase.n === 4 ? IMAGES.filter((i) => i.skin) : IMAGES;
  const image = pool[Math.floor(r() * pool.length)];
  const base = { no, id: printableId(no), phase, mode, image };
  if (mode === 'fast') {
    const f = FAST[Math.floor(r() * FAST.length)];
    return { ...base, damage: f.damage(r), look: null, tools: [f.tool], ghost: true, meter: true, hints: false, timeLimit: 20, fast: { tool: f.tool, label: f.label } };
  }
  const hard = mode === 'dificil';
  const damage = damageFor(phase.n, r, hard);
  const look = phase.n === 5 ? LOOKS[Math.floor(r() * LOOKS.length)](r) : null;
  const tools = mode === 'facil' ? phase.tools : toolsUpTo(Math.max(phase.n, mode === 'dificil' ? 5 : phase.n));
  return {
    ...base, damage, look, tools,
    ghost: mode !== 'dificil',
    meter: mode !== 'dificil',
    hints: mode === 'facil',
    timeLimit: 0,
  };
}
