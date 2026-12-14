import { useEffect, useMemo, useRef, useState } from 'react';
import { applyChain, type Grade } from '../engine/grade';
import type { Plates } from '../engine/image';
import { compare, type Report } from '../engine/metrics';
import type { Sample } from '../engine/scopes';
import type { Question, ScopeKind, Tool } from '../game/questions';
import { emptyNode, nodeToGrade, Slider, Wheel, type NodeState, type WheelName } from '../ui/controls';
import { Header, ScopeCanvas, View, Wipe, type Screen } from '../ui/common';

const SCOPE_ORDER: ScopeKind[] = ['histogram', 'waveform', 'parade', 'vectorscope'];
const SCOPE_NAME: Record<ScopeKind, string> = { histogram: 'Histograma', waveform: 'Waveform', parade: 'Parade', vectorscope: 'Vectorscope' };

function run(src: Sample, damage: Grade, nodes: NodeState[]): Sample {
  const out = new Uint8ClampedArray(src.data.length);
  applyChain([damage, ...nodes.map(nodeToGrade)], src.data, out);
  return { w: src.w, h: src.h, data: out };
}

export interface SalaResult { report: Report; result: Plates; ms: number; hintsUsed: number }

export default function Sala({ q, source, before, target, go, finish }: {
  q: Question; source: Plates; before: Plates; target: Plates; go: (s: Screen) => void; finish: (r: SalaResult) => void;
}) {
  const fast = q.mode === 'fast';
  const nodeNames = q.phase.n === 5 ? ['Exposição', 'Balanço', 'Look'] : [q.phase.title];
  const [nodes, setNodes] = useState<NodeState[]>(() => [emptyNode(nodeNames[0])]);
  const [active, setActive] = useState(0);
  const unlockedScopes = SCOPE_ORDER.filter((_, i) => i < Math.max(q.phase.n, 1) || q.phase.n === 5);
  const [scope, setScope] = useState<ScopeKind>(q.phase.scope === 'todos' ? 'parade' : q.phase.scope);
  const [view, setView] = useState<{ view: Sample; scope: Sample; score: Sample } | null>(null);
  const [report, setReport] = useState<Report | null>(null);
  const [compareOn, setCompareOn] = useState(false);
  const [hintsLeft, setHintsLeft] = useState(q.hints ? 99 : q.mode === 'dificil' ? 0 : 2);
  const [hint, setHint] = useState<string | null>(null);
  const t0 = useRef(performance.now());
  const [now, setNow] = useState(0);
  const done = useRef(false);

  // Re-render the graded image whenever the nodes change (throttled to one frame).
  useEffect(() => {
    let id = requestAnimationFrame(() => {
      const v = { view: run(source.view, q.damage, nodes), scope: run(source.scope, q.damage, nodes), score: run(source.score, q.damage, nodes) };
      setView(v);
      setReport(compare(v.score, target.score));
      id = 0;
    });
    return () => { if (id) cancelAnimationFrame(id); };
  }, [nodes, source, q, target]);

  useEffect(() => {
    const id = setInterval(() => setNow(performance.now() - t0.current), 250);
    return () => clearInterval(id);
  }, []);

  const submit = () => {
    if (done.current || !view) return;
    done.current = true;
    finish({ report: compare(view.score, target.score), result: view, ms: performance.now() - t0.current, hintsUsed: q.hints ? 0 : 2 - hintsLeft });
  };

  // Fast edit: time runs out.
  useEffect(() => {
    if (q.timeLimit && now / 1000 >= q.timeLimit) submit();
  });

  const has = (t: Tool) => q.tools.includes(t);
  const node = nodes[active];
  const patch = (p: Partial<NodeState>) => setNodes((ns) => ns.map((n, i) => (i === active ? { ...n, ...p } : n)));
  const setWheel = (w: WheelName, s: NodeState['wheels'][WheelName]) => patch({ wheels: { ...node.wheels, [w]: s } });

  // Which control the guided mode points at.
  const focusTool = useMemo(() => {
    if (!q.hints) return null;
    if (q.phase.n === 3) return 'gain';
    if (q.phase.n === 1) return 'gainM';
    return null;
  }, [q]);

  const mmss = (ms: number) => {
    const s = Math.floor(ms / 1000);
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  };
  const closeness = report ? report.score : 0;
  const ghost = q.ghost ? target.scope : null;
  const liveHint = q.hints && report && report.hints[0];

  const sliders: { t: Tool; label: string; key: 'contrast' | 'sat' | 'temp' | 'tint'; min: number; max: number; n: number }[] = [
    { t: 'contrast', label: 'Contraste', key: 'contrast', min: 0.5, max: 1.8, n: 1 },
    { t: 'sat', label: 'Saturação', key: 'sat', min: 0, max: 2.2, n: 1 },
    { t: 'temp', label: 'Temp', key: 'temp', min: -1, max: 1, n: 0 },
    { t: 'tint', label: 'Tint', key: 'tint', min: -1, max: 1, n: 0 },
  ];
  const fastWheel = fast && q.fast?.tool === 'gainM';

  return (
    <div className="page dark" style={{ height: '100vh', minHeight: 640 }}>
      <Header go={go} right={<>
        <span className="m mute" aria-label="Tempo">{q.timeLimit ? `${Math.max(0, q.timeLimit - Math.floor(now / 1000))}s` : mmss(now)}</span>
        {q.meter && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="m" style={{ fontSize: 11 }}>{closeness >= 90 ? 'No alvo' : closeness >= 70 ? 'Perto do alvo' : 'Longe do alvo'}</span>
            <div className="meter" role="meter" aria-label="Perto do alvo" aria-valuenow={closeness} aria-valuemin={0} aria-valuemax={100}>
              <i style={{ width: `${closeness}%` }} />
            </div>
          </div>
        )}
        {!q.hints && hintsLeft > 0 && (
          <button className="btn sm" onClick={() => { setHintsLeft((h) => h - 1); setHint(report?.hints[0] ?? 'Está quase lá. Compare as altas no scope.'); }}>
            Dica ({hintsLeft})
          </button>
        )}
        <button className="btn sm light" onClick={submit}>Enviar</button>
      </>}>
        <span className="m mute" style={{ fontSize: 12 }}>
          0{q.phase.n} {q.phase.name} · {fast ? q.fast!.label : q.look ? q.look.name : q.phase.title} · #{q.id}
        </span>
      </Header>
      <main className="sala">
        <section className="viewer" aria-label="Viewer">
          <div className="m" style={{ display: 'flex', gap: 14, fontSize: 11, flexWrap: 'wrap' }}>
            <span>Viewer</span><span className="mute">Rec.709 · 960×540</span>
            <span style={{ marginLeft: 'auto' }} className="mute">{nodes.length > 1 ? `Nó 0${active + 1} ativo` : ''}</span>
            <button className="btn sm" style={{ height: 26, fontSize: 10 }} aria-pressed={compareOn} onClick={() => setCompareOn((c) => !c)}>
              {compareOn ? 'Fechar comparação' : 'Comparar com a referência'}
            </button>
          </div>
          <div className="stage">
            <div className="frame">
              {compareOn
                ? <Wipe left={view?.view ?? null} right={target.view} leftLabel="Você" rightLabel="Referência" style={{ position: 'absolute', inset: 0 }} />
                : <>
                  <View sample={view?.view ?? before.view} label="" style={{ position: 'absolute', inset: 0 }} />
                  <View sample={target.view} label="Referência" className="pip" />
                </>}
            </div>
          </div>
        </section>

        <aside className="scopes" aria-label="Scopes">
          <div className="tabs" role="group" aria-label="Escolher scope">
            {SCOPE_ORDER.map((k) => (
              <button key={k} aria-pressed={scope === k} disabled={!unlockedScopes.includes(k)} onClick={() => setScope(k)}
                title={unlockedScopes.includes(k) ? undefined : 'Libera numa fase seguinte'}>
                {SCOPE_NAME[k]}
              </button>
            ))}
          </div>
          <ScopeCanvas kind={scope} sample={view?.scope ?? before.scope} ghost={ghost} height={scope === 'vectorscope' ? 260 : 210} />
          {q.ghost && <span className="m mute" style={{ fontSize: 10 }}>Tracejado = alvo</span>}
          {liveHint && <p className="hint"><b>Leitura:</b> {liveHint}</p>}
          {hint && <p className="hint"><b>Dica:</b> {hint}</p>}
          {q.hints && <p className="hint" dangerouslySetInnerHTML={{ __html: q.phase.scopeTip }} />}
        </aside>

        <section className="controls" aria-label="Ferramentas">
          {fast && !fastWheel ? (
            <div style={{ flex: 1, maxWidth: 640, display: 'grid', gap: 12 }}>
              <span className="m mute" style={{ fontSize: 11 }}>Único ajuste desta rodada</span>
              {sliders.filter((s) => s.t === q.fast!.tool).map((s) => (
                <Slider key={s.key} big label={s.label} value={node[s.key]} min={s.min} max={s.max} neutral={s.n} enabled onChange={(v) => patch({ [s.key]: v })} />
              ))}
              <span className="hint">Duplo clique volta ao neutro.</span>
            </div>
          ) : (
            <>
              {(['lift', 'gamma', 'gain', 'offset'] as WheelName[]).map((w) => (
                <Wheel key={w} name={w} state={node.wheels[w]}
                  puck={!fast && has(w as Tool)} master={has((w + 'M') as Tool)}
                  highlight={focusTool === w || focusTool === w + 'M'}
                  onChange={(s) => setWheel(w, s)} />
              ))}
              {!fast && (
                <div className="sliders">
                  {sliders.map((s) => (
                    <Slider key={s.key} label={s.label} value={node[s.key]} min={s.min} max={s.max} neutral={s.n}
                      enabled={has(s.t)} onChange={(v) => patch({ [s.key]: v })} />
                  ))}
                </div>
              )}
            </>
          )}
        </section>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }} aria-label="Nós">
          <span className="m" style={{ fontSize: 11 }}>Nós</span>
          <div className="nodes">
            {nodes.map((n, i) => (
              <span key={i} style={{ display: 'contents' }}>
                {i > 0 && <span className="mute">→</span>}
                <button className={'node' + (i === active ? ' on' : '')} onClick={() => setActive(i)} aria-pressed={i === active}>
                  <span className="m mute" style={{ fontSize: 10 }}>0{i + 1}</span>
                  <span className="m" style={{ fontSize: 10 }}>{n.label}</span>
                </button>
              </span>
            ))}
            {!fast && nodes.length < 3 && (
              <>
                <span className="mute">→</span>
                <button className="node add" aria-label="Adicionar nó" onClick={() => {
                  setNodes((ns) => [...ns, emptyNode(nodeNames[ns.length] ?? `Nó ${ns.length + 1}`)]);
                  setActive(nodes.length);
                }}><span className="m mute" style={{ fontSize: 16 }}>+</span></button>
              </>
            )}
          </div>
          <span className="hint" style={{ fontSize: 13 }}>
            {fast ? 'Enviar antes do tempo acabar vale mais no ranking.' : 'Duplo clique numa roda zera o ajuste. Shift deixa o movimento fino.'}
          </span>
          <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setNodes((ns) => ns.map((n, i) => (i === active ? emptyNode(n.label) : n)))}>
            Zerar nó
          </button>
        </section>
      </main>
    </div>
  );
}
