import { useEffect, useState } from 'react';
import { gradePlates, plates, type Plates } from '../engine/image';
import { neutral } from '../engine/grade';
import { Header, ScopeCanvas, Wipe, type Screen } from '../ui/common';

const COLD = (() => { const g = neutral(); g.gain = [0.86, 1.0, 1.16]; g.offset = [-0.01, 0.005, 0.02]; g.sat = 0.9; return g; })();

export default function Entrada({ name, onStart, go }: { name: string; onStart: (name: string) => void; go: (s: Screen) => void }) {
  const [value, setValue] = useState(name);
  const [p, setP] = useState<{ ok: Plates; bad: Plates } | null>(null);
  useEffect(() => {
    plates('/img/p65.jpg').then((src) => setP({ ok: src, bad: gradePlates(src, [COLD]) }));
  }, []);
  return (
    <div className="page enter">
      <div className="holo" style={{ left: -260, top: 120, width: 900, height: 900, opacity: 0.5 }} />
      <Header go={go} right={<button className="btn ink sm" onClick={() => onStart(value)}>Entrar</button>} />
      <main className="wrap">
        <div className="hero">
          <section style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            <p className="m" style={{ margin: 0 }}>Treino de color — DaVinci Resolve / grátis</p>
            <h1 className="d">Aprenda color grading jogando</h1>
            <p style={{ margin: 0, fontSize: 19, lineHeight: 1.45, maxWidth: 470 }}>
              Cada questão é uma imagem inédita com um problema de cor. Você corrige com as ferramentas do Resolve e aprende a ler os scopes no caminho.
            </p>
            <form className="namebox" style={{ marginTop: 6 }} onSubmit={(e) => { e.preventDefault(); onStart(value); }}>
              <label htmlFor="nome" style={{ position: 'absolute', left: -9999 }}>Seu nome</label>
              <input id="nome" placeholder="Seu nome (opcional)" maxLength={32} value={value} onChange={(e) => setValue(e.target.value)} autoComplete="nickname" />
              <button className="btn ink" type="submit">Começar&nbsp;↗</button>
            </form>
            <p style={{ margin: 0, fontSize: 14 }} className="mute">Sem senha. O nome só aparece no ranking.</p>
          </section>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
            <div style={{ position: 'relative', aspectRatio: '16/9', boxShadow: '0 0 0 1px rgba(10,10,10,.1),0 18px 50px rgba(10,10,10,.28),0 2px 8px rgba(10,10,10,.18)' }}>
              <Wipe left={p?.ok.view ?? null} right={p?.bad.view ?? null} leftLabel="Sua imagem" rightLabel="Como veio" auto style={{ position: 'absolute', inset: 0 }} />
              <div style={{ position: 'absolute', right: 16, top: 16, width: '34%', border: '1.5px solid #fff', boxShadow: '0 8px 24px #0006', pointerEvents: 'none' }}>
                <ScopeCanvas kind="parade" sample={p?.bad.scope ?? null} ghost={p?.ok.scope} width={300} height={130} />
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
              <span className="m mute" style={{ fontSize: 11 }}>Arraste a linha para comparar</span>
              <span className="m" style={{ fontSize: 11 }}>Parade · tracejado = alvo</span>
            </div>
          </section>
        </div>
        <ul className="facts m">
          <li><b className="x">∞</b>questões, nenhuma repetida</li>
          <li><b className="x">05</b>scopes para dominar</li>
          <li><b className="x">04</b>modos de jogo</li>
          <li><b className="x">ΔE</b>nota pela cor de verdade</li>
        </ul>
      </main>
    </div>
  );
}
