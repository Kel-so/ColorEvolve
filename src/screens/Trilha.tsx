import { PHASES, type Mode } from '../game/questions';
import { currentPhase, isUnlocked, level, streak, SKILL_NAMES, weakest, type Profile } from '../game/profile';
import { Header, Radar, type Screen } from '../ui/common';

export default function Trilha({ profile, go, start, phase, setPhase }: {
  profile: Profile; go: (s: Screen) => void; start: (mode: Mode) => void; phase: number; setPhase: (n: number) => void;
}) {
  const cur = currentPhase(profile);
  const lv = level(profile.xp);
  const w = weakest(profile);
  const hardOpen = isUnlocked(profile, 4);
  const st = streak(profile);
  const status = (i: number) => {
    const n = i + 1;
    if (profile.progress[i] >= 100) return 'Concluído';
    if (!isUnlocked(profile, n)) return 'Bloqueado';
    return n === cur ? 'Em andamento' : 'Liberado';
  };
  return (
    <div className="page enter">
      <Header go={go} active="trilha" right={<>
        <span className="m">{profile.name || 'Visitante'}</span>
        {st > 0 && <span className="m mute">{st} {st === 1 ? 'dia' : 'dias'} seguidos</span>}
      </>} />
      <main className="wrap" style={{ paddingTop: 32 }}>
        <div className="trilha">
          <section>
            <div className="idx">01 — Sua trilha</div>
            <h1 className="d" style={{ fontSize: 68, margin: '18px 0 20px' }}>Trilha dos scopes</h1>
            <div style={{ borderTop: '1.5px solid #0a0a0a' }}>
              {PHASES.map((p, i) => {
                const open = isUnlocked(profile, p.n);
                const on = p.n === phase;
                const pr = profile.progress[i];
                return (
                  <button key={p.n} className={'phase-row' + (on ? ' on' : '')} disabled={!open} onClick={() => setPhase(p.n)}
                    aria-pressed={on} aria-label={`Fase ${p.n}, ${p.name}, ${status(i)}, ${pr}%`}>
                    <span className="m">0{p.n}</span>
                    <span className="pname">{p.name}</span>
                    <span className="m">{open ? `${pr}%` : ''}</span>
                    <span className="m" style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8 }}>
                      {on && <span className="rec" />}{on ? 'Selecionada' : status(i)}
                    </span>
                    {open && pr > 0 && <span className="prog" style={{ width: `${pr}%` }} />}
                  </button>
                );
              })}
            </div>
            <p className="mute" style={{ fontSize: 14, marginTop: 14 }}>
              Escolha a fase e depois o modo. Cada fase libera um scope novo quando chega a 100%.
            </p>
          </section>
          <aside className="panel" style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 6, alignSelf: 'start' }}>
            <div className="holo" style={{ top: '-60%', right: '-50%', width: '140%', height: '180%' }} />
            <div style={{ position: 'relative', display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <span className="m">Seu olho</span>
              <span className="x" style={{ fontSize: 44 }}>NV {String(lv).padStart(2, '0')}</span>
            </div>
            <div style={{ position: 'relative', height: 3, background: 'rgba(10,10,10,.14)' }}>
              <div style={{ width: `${(profile.xp % 1000) / 10}%`, height: '100%', background: '#0a0a0a' }} />
            </div>
            <div className="m mute" style={{ position: 'relative', fontSize: 11 }}>{profile.xp % 1000} / 1000 XP</div>
            <Radar skills={profile.skills} />
            <p style={{ position: 'relative', margin: 0, fontSize: 16, lineHeight: 1.45 }}>
              Ponto fraco: <b>{SKILL_NAMES[w].toLowerCase()}</b>. As próximas questões vão puxar para ele.
            </p>
          </aside>
        </div>
        <div className="idx" style={{ marginTop: 28 }}>02 — Modos · fase {String(phase).padStart(2, '0')} {PHASES[phase - 1].name}</div>
        <div className="modes">
          <ModeTile img="/img/p64.jpg" title="Fácil ↗" sub="Guiado, ferramenta por ferramenta" onClick={() => start('facil')} />
          <ModeTile img="/img/p342.jpg" title="Médio ↗" sub="Livre, com objetivo" onClick={() => start('medio')} />
          <ModeTile img="/img/p177.jpg" title={hardOpen ? 'Difícil ↗' : 'Difícil'} sub={hardOpen ? 'Só o alvo. Sem tracejado' : 'Libera na fase 04'} disabled={!hardOpen} onClick={() => start('dificil')} />
          <ModeTile img="/img/p195.jpg" title="Fast edit ↗" sub="Um ajuste, contra o relógio" onClick={() => start('fast')} />
        </div>
      </main>
    </div>
  );
}

function ModeTile({ img, title, sub, onClick, disabled }: { img: string; title: string; sub: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button className="mode" onClick={onClick} disabled={disabled}>
      <img src={img} alt="" />
      <div className="ov" />
      <span className="s">{sub}</span>
      <span className="t">{title}</span>
    </button>
  );
}
