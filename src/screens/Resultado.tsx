import type { Plates } from '../engine/image';
import type { Report } from '../engine/metrics';
import type { Question } from '../game/questions';
import { SKILL_NAMES, type Gain } from '../game/profile';
import { Header, Wipe, type Screen } from '../ui/common';

export default function Resultado({ q, report, result, before, gain, ms, go, next, saved }: {
  q: Question; report: Report; result: Plates; before: Plates; gain: Gain; ms: number;
  go: (s: Screen) => void; next: () => void; saved: boolean | null;
}) {
  const rows: [string, number][] = [
    ['Parade', report.scopes.parade],
    ['Waveform', report.scopes.waveform],
    [q.phase.n >= 4 ? 'Vectorscope' : 'Histograma', q.phase.n >= 4 ? report.scopes.vectorscope : report.scopes.histograma],
  ];
  const verdict = report.score >= 90 ? 'Na mosca.' : report.score >= 75 ? 'Muito perto.' : report.score >= 60 ? 'Passou.' : 'Ainda não.';
  const share = async () => {
    const text = `Fiz ${report.score}/100 na questão #${q.id} do Color Evolve (${q.phase.name}).`;
    try {
      if (navigator.share) await navigator.share({ text, url: location.origin });
      else await navigator.clipboard.writeText(`${text} ${location.origin}`);
    } catch { /* cancelled */ }
  };
  return (
    <div className="page enter">
      <div className="holo" style={{ left: -200, top: -200, width: 1000, height: 900, opacity: 0.65 }} />
      <Header go={go} active="trilha" />
      <main className="wrap">
        <div className="res">
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14, position: 'relative' }}>
            <div className="m">{report.score >= 60 ? 'Concluída' : 'Tente de novo'} · Fase 0{q.phase.n} · #{q.id}</div>
            <div style={{ display: 'flex', alignItems: 'flex-end', gap: 12 }}>
              <span className="x" style={{ fontSize: 'clamp(120px, 14vw, 200px)', lineHeight: 0.8 }}>{report.score}</span>
              <span className="m" style={{ fontSize: 16, paddingBottom: 12 }}>/100</span>
            </div>
            <p style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>
              {verdict} <span className="m mute" style={{ fontSize: 12, fontWeight: 400 }}>ΔE médio {report.deltaE.toFixed(1)} · {(ms / 1000).toFixed(1)}s</span>
            </p>
            <div className="idx" style={{ marginTop: 14 }}>Por scope</div>
            <div>
              {rows.map(([a, v]) => (
                <div className="bar-row" key={a}>
                  <span style={{ fontWeight: 700, fontSize: 20, fontStretch: '115%' }}>{a}</span>
                  <div className="track"><i style={{ width: `${v}%`, background: v < 70 ? '#ff003c' : '#0a0a0a' }} /></div>
                  <span className="m" style={{ fontSize: 14, textAlign: 'right' }}>{v}</span>
                </div>
              ))}
            </div>
            <p style={{ margin: '6px 0 0', fontSize: 16, lineHeight: 1.45 }}>
              <b>{report.hints.length ? 'O que faltou: ' : 'Sem erros visíveis. '}</b>{report.hints.join(' ')}
            </p>
          </section>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0, position: 'relative' }}>
            <div style={{ position: 'relative', aspectRatio: '16/9', boxShadow: '0 0 0 1px rgba(10,10,10,.1),0 18px 50px rgba(10,10,10,.28)' }}>
              <Wipe left={result.view} right={before.view} leftLabel="Seu resultado" rightLabel="Antes" auto style={{ position: 'absolute', inset: 0 }} />
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '14px 0', borderTop: '1.5px solid #0a0a0a', borderBottom: '1px solid rgba(10,10,10,.14)', flexWrap: 'wrap' }}>
              <span className="x" style={{ fontSize: 26 }}>+{gain.xp} XP</span>
              <span style={{ fontSize: 16 }}>
                {SKILL_NAMES[gain.skill]} {gain.skillDelta >= 0 ? '+' : ''}{gain.skillDelta}
                {gain.progress > 0 && <> · {q.phase.name} +{gain.progress}%</>}
              </span>
              {gain.unlocked && <span className="m" style={{ display: 'flex', gap: 8, alignItems: 'center' }}><span className="rec" />Fase 0{gain.unlocked} liberada</span>}
              <span className="m mute" style={{ marginLeft: 'auto', fontSize: 11 }}>
                {saved === null ? 'Salvando…' : saved ? 'No ranking' : 'Salvo neste aparelho'}
              </span>
            </div>
            <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
              <button className="btn ink" onClick={next} autoFocus>Nova questão&nbsp;↗</button>
              <button className="btn" onClick={() => go('trilha')}>Trilha</button>
              <button className="btn" style={{ marginLeft: 'auto' }} onClick={share}>Compartilhar</button>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
