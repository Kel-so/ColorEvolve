import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { SUPABASE_KEY, SUPABASE_URL } from '../config';

let client: SupabaseClient | null = null;
function db() {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false } });
  return client;
}

const OFFLINE_BASE = 2 ** 31; // offline numbers never collide with server numbers

/** Unique question number. Falls back to a device-local number when offline. */
export async function nextQuestionNo(): Promise<{ no: number; online: boolean }> {
  try {
    const { data, error } = await db().rpc('next_question');
    if (error) throw error;
    return { no: Number(data), online: true };
  } catch {
    const key = 'ce.offline';
    const dev = Number(localStorage.getItem('ce.device') ?? (() => {
      const v = Math.floor(Math.random() * 2 ** 20);
      localStorage.setItem('ce.device', String(v));
      return v;
    })());
    const n = Number(localStorage.getItem(key) ?? '0') + 1;
    localStorage.setItem(key, String(n));
    return { no: OFFLINE_BASE + ((dev * 4096 + n) % OFFLINE_BASE), online: false };
  }
}

export async function registerPlayer(name: string): Promise<string | null> {
  try {
    const { data, error } = await db().rpc('register_player', { p_name: name });
    if (error) throw error;
    return String(data);
  } catch {
    return null;
  }
}

export async function renamePlayer(id: string, name: string) {
  try { await db().rpc('rename_player', { p_player: id, p_name: name }); } catch { /* offline */ }
}

export async function submitResult(r: {
  player: string; question: number; phase: number; mode: string; score: number; durationMs: number;
}) {
  if (r.question >= OFFLINE_BASE) return false;
  try {
    const { error } = await db().rpc('submit_result', {
      p_player: r.player, p_question: r.question, p_phase: r.phase, p_mode: r.mode,
      p_score: Math.round(r.score), p_duration: Math.round(r.durationMs),
    });
    return !error;
  } catch {
    return false;
  }
}

export interface Row { name: string; total: number; plays: number; best: number }
export async function leaderboard(): Promise<Row[] | null> {
  try {
    const { data, error } = await db().rpc('leaderboard', { p_days: 7, p_limit: 20 });
    if (error) throw error;
    return (data as Row[]).map((d) => ({ ...d, total: Number(d.total), plays: Number(d.plays) }));
  } catch {
    return null;
  }
}

export interface FastRow { name: string; best_ms: number; plays: number }
export async function fastLeaderboard(): Promise<FastRow[] | null> {
  try {
    const { data, error } = await db().rpc('fast_leaderboard', { p_limit: 20 });
    if (error) throw error;
    return data as FastRow[];
  } catch {
    return null;
  }
}
