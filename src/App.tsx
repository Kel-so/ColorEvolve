import { useCallback, useEffect, useState } from 'react';
import { gradePlates, plates, type Plates } from './engine/image';
import type { Report } from './engine/metrics';
import { nextQuestionNo, registerPlayer, renamePlayer, submitResult } from './game/api';
import { applyResult, currentPhase, isUnlocked, loadProfile, saveProfile, suggestedPhase, type Gain, type Profile } from './game/profile';
import { makeQuestion, PHASES, type Mode, type Question, type ScopeKind } from './game/questions';
import { Toast, type Screen } from './ui/common';
import Entrada from './screens/Entrada';
import Trilha from './screens/Trilha';
import Briefing from './screens/Briefing';
import Sala, { type SalaResult } from './screens/Sala';
import Resultado from './screens/Resultado';
import Leitura from './screens/Leitura';
import Ranking from './screens/Ranking';
import Como from './screens/Como';

interface Round { q: Question; source: Plates | null; before: Plates | null; target: Plates | null }
interface Done { report: Report; result: Plates; ms: number; gain: Gain; saved: boolean | null }

export default function App() {
  const [profile, setProfile] = useState<Profile>(loadProfile);
  const [screen, setScreen] = useState<Screen>(() => (loadProfile().history.length ? 'trilha' : 'entrada'));
  const [phase, setPhase] = useState(() => currentPhase(loadProfile()));
  const [mode, setMode] = useState<Mode>('facil');
  const [round, setRound] = useState<Round | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [leitura, setLeitura] = useState<{ seed: number; scope: ScopeKind } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [fading, setFading] = useState(false);

  useEffect(() => { if (toast) { const id = setTimeout(() => setToast(null), 3200); return () => clearTimeout(id); } }, [toast]);
  useEffect(() => { window.scrollTo(0, 0); }, [screen]);

  const go = useCallback((s: Screen) => {
    if (s === 'sala') {
      // Soft fade from the white pages into the graphite room.
      setFading(true);
      setTimeout(() => { setScreen('sala'); setFading(false); }, 450);
    } else setScreen(s);
  }, []);

  const ensurePlayer = useCallback(async (p: Profile) => {
    if (p.playerId || !p.name) return p.playerId;
    const id = await registerPlayer(p.name);
    if (id) { p.playerId = id; saveProfile(p); setProfile({ ...p }); }
    return id;
  }, []);

  const onStart = (name: string) => {
    const p = { ...profile, name: name.trim().slice(0, 32) };
    if (p.playerId && p.name && p.name !== profile.name) renamePlayer(p.playerId, p.name);
    saveProfile(p);
    setProfile(p);
    ensurePlayer(p);
    setScreen('trilha');
  };

  const startRound = async (m: Mode, ph = phase) => {
    setMode(m);
    const { no, online } = await nextQuestionNo();
    if (!online) setToast('Sem conexão: questão gerada neste aparelho');
    const q = makeQuestion(no, ph, m);
    setRound({ q, source: null, before: null, target: null });
    setDone(null);
    if (m !== 'fast') setScreen('briefing');
    const src = await plates(q.image.src);
    const r = { q, source: src, before: gradePlates(src, [q.damage]), target: gradePlates(src, [q.look?.grade]) };
    setRound(r);
    if (m === 'fast') go('sala');
  };

  const finish = async (r: SalaResult) => {
    if (!round) return;
    const q = round.q;
    const p = { ...profile, progress: [...profile.progress], skills: { ...profile.skills } };
    const gain = applyResult(p, { id: q.id, phase: q.phase.n, mode: q.mode, score: r.report.score, ms: r.ms, skill: q.phase.skill });
    setProfile(p);
    setDone({ report: r.report, result: r.result, ms: r.ms, gain, saved: null });
    setScreen('resultado');
    if (gain.unlocked) setToast(`Fase 0${gain.unlocked} liberada: ${PHASES[gain.unlocked - 1].name}`);
    const id = await ensurePlayer(p);
    const saved = id ? await submitResult({ player: id, question: q.no, phase: q.phase.n, mode: q.mode, score: r.report.score, durationMs: r.ms }) : false;
    setDone((d) => (d ? { ...d, saved } : d));
  };

  const next = () => {
    if (profile.sinceReading >= 3) {
      const scopes: ScopeKind[] = ['histogram', 'waveform', 'parade', 'vectorscope'];
      const open = scopes.filter((_, i) => isUnlocked(profile, i + 1));
      setLeitura({ seed: Date.now() & 0x7fffffff, scope: open[Math.floor(Math.random() * open.length)] });
      setScreen('leitura');
      return;
    }
    const ph = mode === 'fast' ? phase : suggestedPhase(profile);
    if (ph !== phase && isUnlocked(profile, ph)) setPhase(ph);
    startRound(mode, isUnlocked(profile, ph) ? ph : phase);
  };

  const finishLeitura = async (score: number, ms: number) => {
    const p = { ...profile, progress: [...profile.progress], skills: { ...profile.skills } };
    applyResult(p, { id: 'leitura', phase: phase, mode: 'leitura', score, ms, skill: 'leitura' });
    setProfile(p);
    const { no, online } = await nextQuestionNo();
    const id = await ensurePlayer(p);
    if (online && id) submitResult({ player: id, question: no, phase, mode: 'leitura', score, durationMs: ms });
    startRound(mode, phase);
  };

  let body: React.ReactNode = null;
  if (screen === 'entrada') body = <Entrada name={profile.name} onStart={onStart} go={go} />;
  else if (screen === 'trilha') body = <Trilha profile={profile} go={go} start={(m) => startRound(m)} phase={phase} setPhase={setPhase} />;
  else if (screen === 'ranking') body = <Ranking go={go} name={profile.name} />;
  else if (screen === 'como') body = <Como go={go} />;
  else if (screen === 'briefing' && round) body = <Briefing q={round.q} before={round.before} target={round.target} go={go} begin={() => go('sala')} />;
  else if (screen === 'sala' && round?.before && round.target && round.source)
    body = <Sala key={round.q.no} q={round.q} source={round.source} before={round.before} target={round.target} go={go} finish={finish} />;
  else if (screen === 'resultado' && round?.before && done)
    body = <Resultado q={round.q} report={done.report} result={done.result} before={round.before} gain={done.gain} ms={done.ms} go={go} next={next} saved={done.saved} />;
  else if (screen === 'leitura' && leitura) body = <Leitura key={leitura.seed} seed={leitura.seed} scope={leitura.scope} go={go} finish={finishLeitura} />;
  else body = <Trilha profile={profile} go={go} start={(m) => startRound(m)} phase={phase} setPhase={setPhase} />;

  return (
    <>
      {body}
      {fading && <div className="fade-dark" />}
      {toast && <Toast>{toast}</Toast>}
    </>
  );
}
