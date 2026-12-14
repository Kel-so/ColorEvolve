import type { Plates } from '../engine/image';
import type { Question } from '../game/questions';
import { Header, View, type Screen } from '../ui/common';

const MODE: Record<string, string> = { facil: 'Fácil', medio: 'Médio', dificil: 'Difícil', fast: 'Fast edit' };
const TOOL: Record<string, string> = {
  lift: 'roda Lift', gamma: 'roda Gamma', gain: 'roda Gain', offset: 'roda Offset',
  liftM: 'Lift master', gammaM: 'Gamma master', gainM: 'Gain master', offsetM: 'Offset master',
  contrast: 'Contraste', sat: 'Saturação', temp: 'Temperatura', tint: 'Tint',
};

export default function Briefing({ q, before, target, go, begin }: {
  q: Question; before: Plates | null; target: Plates | null; go: (s: Screen) => void; begin: () => void;
}) {
  const tools = q.tools.map((t) => TOOL[t]);
  const toolText = q.mode === 'facil'
    ? <>Use <b>{tools.join(', ')}</b>. As outras ferramentas ficam travadas nesta fase.</>
    : <>Todas as ferramentas que você já liberou: {tools.length} no total.</>;
  const steps: [string, React.ReactNode][] = [
    ['Objetivo', q.look ? <>Recriar o look <b>{q.look.name}</b> da referência.</> : q.phase.goal],
    ['Ferramentas', toolText],
    ['Scope', <span dangerouslySetInnerHTML={{ __html: q.ghost ? q.phase.scopeTip : q.phase.scopeTip + ' <b>Sem tracejado neste modo.</b>' }} />],
    ['Dica', q.hints ? q.phase.tip : q.mode === 'dificil' ? 'Sem dicas. Confie nos scopes.' : 'Você tem 2 dicas na sala, se precisar.'],
  ];
  return (
    <div className="page enter">
      <div className="holo" style={{ right: -300, top: -320, width: 900, height: 800, opacity: 0.55 }} />
      <Header go={go} active="trilha" />
      <main className="wrap" style={{ display: 'flex', flexDirection: 'column', gap: 22, paddingTop: 32 }}>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 40, flexWrap: 'wrap' }}>
          <div>
            <div className="m" style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="rec" />Fase 0{q.phase.n} — {q.phase.name} / {MODE[q.mode]}
            </div>
            <h1 className="d" style={{ fontSize: 'clamp(56px, 7vw, 104px)' }}>{q.look ? q.look.name : q.phase.title}</h1>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div className="m mute" style={{ fontSize: 11 }}>Questão</div>
            <div className="x" style={{ fontSize: 30 }}>#{q.id}</div>
            <div className="m mute" style={{ fontSize: 11, marginTop: 4 }}>Inédita · nunca vai se repetir</div>
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
          <View sample={before?.view ?? null} label="Como está" style={{ aspectRatio: '16/9', boxShadow: '0 12px 34px rgba(10,10,10,.25)' }} />
          <View sample={target?.view ?? null} label="Onde chegar" style={{ aspectRatio: '16/9', boxShadow: '0 12px 34px rgba(10,10,10,.25)' }} />
        </div>
        <div className="steps">
          {steps.map(([a, b], i) => (
            <div key={a}>
              <div className="m mute" style={{ fontSize: 11, marginBottom: 10 }}>0{i + 1} — {a}</div>
              <p>{b}</p>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
          <button className="btn ink" onClick={begin} disabled={!before} autoFocus>Começar&nbsp;↗</button>
          <button className="btn" onClick={() => go('trilha')}>Voltar à trilha</button>
          <span className="m mute" style={{ marginLeft: 'auto', fontSize: 11 }}>Sem limite de tempo</span>
        </div>
      </main>
    </div>
  );
}
