import { useEffect, useMemo, useRef, useState } from 'react';
import { neutral, type Grade } from '../engine/grade';
import { gradePlates, plates, type Plates } from '../engine/image';
import { IMAGES, mix32, mulberry32, type ScopeKind } from '../game/questions';
import { Header, ScopeCanvas, View, type Screen } from '../ui/common';

interface Opt { name: string; grade: Grade; why: string }

function options(scope: ScopeKind, r: () => number): Opt[] {
  const k = 0.7 + r() * 0.5;
  const warm = neutral(); warm.gain = [1 + 0.14 * k, 1, 1 - 0.16 * k];
  const cold = neutral(); cold.gain = [1 - 0.15 * k, 1, 1 + 0.15 * k];
  const flat = neutral(); flat.contrast = 0.6; flat.lift = [0.04, 0.04, 0.04]; flat.sat = 0.6;
  const punchy = neutral(); punchy.contrast = 1.45; punchy.sat = 1.5;
  const dark = neutral(); dark.gain = [0.6, 0.6, 0.6];
  const green = neutral(); green.gamma = [-0.05, 0.12, -0.05];
  if (scope === 'histogram' || scope === 'waveform') return [
    { name: 'Escura', grade: dark, why: 'Tudo está espremido embaixo: as altas nem chegam na metade do scope.' },
    { name: 'Lavada', grade: flat, why: 'Sem pretos e sem brancos: o traço fica todo no meio, sem contraste.' },
    { name: 'Contrastada', grade: punchy, why: 'O traço se espalha do chão ao teto, com pretos e brancos cortando.' },
  ];
  if (scope === 'vectorscope') return [
    { name: 'Saturada', grade: punchy, why: 'A nuvem vai longe do centro: muita saturação.' },
    { name: 'Lavada', grade: flat, why: 'A nuvem fica colada no centro: quase sem saturação.' },
    { name: 'Verde', grade: green, why: 'A nuvem tomba para o lado do G (verde), fora da linha de pele.' },
  ];
  return [
    { name: 'Quente', grade: warm, why: 'O vermelho está mais alto que o azul: a imagem puxa para o quente.' },
    { name: 'Fria', grade: cold, why: 'O azul está mais alto que o vermelho em toda a imagem: ela puxa para o frio.' },
    { name: 'Lavada', grade: flat, why: 'Os três canais ficam espremidos no meio, na mesma altura.' },
  ];
}

export default function Leitura({ seed, scope, go, finish }: {
  seed: number; scope: ScopeKind; go: (s: Screen) => void; finish: (score: number, ms: number) => void;
}) {
  const r = useMemo(() => mulberry32(mix32(seed) ^ 0x51ed), [seed]);
  const setup = useMemo(() => {
    const image = IMAGES[Math.floor(r() * IMAGES.length)];
    const opts = options(scope, r);
    for (let i = opts.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [opts[i], opts[j]] = [opts[j], opts[i]]; }
    return { image, opts, answer: Math.floor(r() * 3) };
  }, [r, scope]);
  const [p, setP] = useState<Plates[] | null>(null);
  const [pick, setPick] = useState<number | null>(null);
  const [left, setLeft] = useState(15);
  const t0 = useRef(performance.now());

  useEffect(() => {
    plates(setup.image.src).then((src) => setP(setup.opts.map((o) => gradePlates(src, [o.grade]))));
  }, [setup]);
  useEffect(() => {
    if (!p || pick !== null) return;
    t0.current = performance.now();
    const id = setInterval(() => {
      const l = 15 - (performance.now() - t0.current) / 1000;
      setLeft(l);
      if (l <= 0) { setPick(-1); clearInterval(id); }
    }, 100);
    return () => clearInterval(id);
  }, [p, pick]);

  const right = pick === setup.answer;
  const names: Record<ScopeKind, string> = { histogram: 'histograma', waveform: 'waveform', parade: 'parade', vectorscope: 'vectorscope' };

  return (
    <div className="page enter">
      <Header go={go} active="trilha" right={<span className="m">Desafio de leitura</span>} />
      <div className="tick" aria-hidden><i style={{ width: `${Math.max(0, left / 15) * 100}%` }} /></div>
      <main className="wrap">
        <div className="res" style={{ gridTemplateColumns: 'minmax(0, 480px) minmax(0, 1fr)' }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div className="m" style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span className="rec" />Desafio rápido — 15s</div>
            <h1 className="d" style={{ fontSize: 'clamp(56px, 6.5vw, 92px)' }}>Qual imagem gerou este {names[scope]}?</h1>
            <div style={{ boxShadow: '0 12px 34px rgba(10,10,10,.25)' }}>
              <ScopeCanvas kind={scope} sample={p ? p[setup.answer].scope : null} width={480} height={220} />
            </div>
            <span className="m mute" style={{ fontSize: 11 }}>Sem mexer em nada. Só ler.</span>
          </section>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 26, minWidth: 0 }}>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 16 }}>
              {setup.opts.map((o, i) => {
                const cls = pick === null ? '' : i === setup.answer ? ' right' : i === pick ? ' wrong' : '';
                return (
                  <button key={i} className={'opt' + cls} disabled={pick !== null} onClick={() => setPick(i)} aria-label={`Opção ${'ABC'[i]}: ${o.name}`}>
                    <div style={{ position: 'relative' }}>
                      <View sample={p ? p[i].view : null} />
                      <span className="x" style={{ position: 'absolute', left: 12, top: 10, color: '#fff', fontSize: 34, textShadow: '0 2px 8px #0008' }}>{'ABC'[i]}</span>
                    </div>
                    <span className="m">{o.name}</span>
                  </button>
                );
              })}
            </div>
            {pick !== null && (
              <div className="panel" style={{ padding: '24px 26px' }}>
                <div className="holo" style={{ right: -200, top: -260, width: 700, height: 600 }} />
                <div style={{ position: 'relative', display: 'flex', alignItems: 'baseline', gap: 16 }}>
                  <span className="x" style={{ fontSize: 52 }}>{right ? 'Certo!' : pick === -1 ? 'Tempo!' : 'Não foi.'}</span>
                  <span className="m">{right ? '+100 XP' : `Era a ${'ABC'[setup.answer]}`}</span>
                </div>
                <p style={{ position: 'relative', margin: '10px 0 0', fontSize: 18, lineHeight: 1.45, maxWidth: 640 }}>{setup.opts[setup.answer].why}</p>
                <div style={{ position: 'relative', marginTop: 18 }}>
                  <button className="btn ink" autoFocus onClick={() => finish(right ? 100 : 0, performance.now() - t0.current)}>Continuar&nbsp;↗</button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
