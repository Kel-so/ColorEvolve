// Player progress, kept on this device. The server only stores name + results.

import { PHASES, type Mode, type Skill } from './questions';

export interface HistoryItem {
  id: string; phase: number; mode: Mode | 'leitura'; score: number; at: number; ms: number;
}

export interface Profile {
  name: string;
  playerId: string | null;
  xp: number;
  progress: number[];          // 0..100 per phase
  skills: Record<Skill, number>; // 0..100
  history: HistoryItem[];
  streakDays: string[];        // ISO dates played
  sinceReading: number;        // questions since the last reading challenge
}

const KEY = 'ce.profile.v1';

export function emptyProfile(): Profile {
  return {
    name: '', playerId: null, xp: 0,
    progress: [0, 0, 0, 0, 0],
    skills: { balanco: 20, exposicao: 20, contraste: 20, saturacao: 20, leitura: 20 },
    history: [], streakDays: [], sinceReading: 0,
  };
}

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...emptyProfile(), ...JSON.parse(raw) };
  } catch { /* ignore */ }
  return emptyProfile();
}

export function saveProfile(p: Profile) {
  localStorage.setItem(KEY, JSON.stringify(p));
}

export const level = (xp: number) => Math.floor(xp / 1000) + 1;

/** Highest phase the player can play (the first not yet at 100%). */
export function currentPhase(p: Profile) {
  for (let i = 0; i < PHASES.length; i++) if (p.progress[i] < 100) return i + 1;
  return PHASES.length;
}

export const isUnlocked = (p: Profile, phase: number) => phase === 1 || p.progress[phase - 2] >= 100;

export function streak(p: Profile) {
  const days = new Set(p.streakDays);
  let n = 0;
  const d = new Date();
  for (;;) {
    const iso = d.toISOString().slice(0, 10);
    if (!days.has(iso)) break;
    n++;
    d.setDate(d.getDate() - 1);
  }
  return n;
}

export interface Gain { xp: number; progress: number; skill: Skill; skillDelta: number; unlocked: number | null }

export function applyResult(p: Profile, r: { id: string; phase: number; mode: Mode | 'leitura'; score: number; ms: number; skill: Skill }): Gain {
  const mult = r.mode === 'dificil' ? 1.6 : r.mode === 'medio' ? 1.25 : 1;
  const xp = Math.round(r.score * mult);
  p.xp += xp;
  let progress = 0;
  let unlocked: number | null = null;
  if (r.mode !== 'fast' && r.mode !== 'leitura' && r.score >= 60) {
    const before = p.progress[r.phase - 1];
    progress = Math.round((r.score / 100) * 28 * mult);
    p.progress[r.phase - 1] = Math.min(100, before + progress);
    if (before < 100 && p.progress[r.phase - 1] >= 100 && r.phase < PHASES.length) unlocked = r.phase + 1;
  }
  const old = p.skills[r.skill];
  p.skills[r.skill] = Math.round(old * 0.8 + r.score * 0.2);
  // Playing without the ghost outline also trains scope reading.
  if (r.mode === 'dificil') p.skills.leitura = Math.round(p.skills.leitura * 0.85 + r.score * 0.15);
  p.history.unshift({ id: r.id, phase: r.phase, mode: r.mode, score: r.score, at: Date.now(), ms: r.ms });
  p.history = p.history.slice(0, 200);
  const today = new Date().toISOString().slice(0, 10);
  if (!p.streakDays.includes(today)) p.streakDays = [today, ...p.streakDays].slice(0, 60);
  if (r.mode !== 'leitura') p.sinceReading++;
  else p.sinceReading = 0;
  saveProfile(p);
  return { xp, progress, skill: r.skill, skillDelta: p.skills[r.skill] - old, unlocked };
}

export const SKILL_NAMES: Record<Skill, string> = {
  balanco: 'Balanço', exposicao: 'Exposição', contraste: 'Contraste', saturacao: 'Saturação', leitura: 'Leitura de scope',
};

export function weakest(p: Profile): Skill {
  return (Object.entries(p.skills) as [Skill, number][]).sort((a, b) => a[1] - b[1])[0][0];
}

/** Next phase to practice: the weakest unlocked skill's phase, or the current phase. */
export function suggestedPhase(p: Profile) {
  const cur = currentPhase(p);
  const w = weakest(p);
  const ph = PHASES.find((x) => x.skill === w && isUnlocked(p, x.n));
  return ph && Math.random() < 0.35 ? ph.n : cur;
}
