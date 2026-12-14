import { useEffect, useState } from 'react';
import { fastLeaderboard, leaderboard, type FastRow, type Row } from '../game/api';
import { Header, type Screen } from '../ui/common';

export default function Ranking({ go, name }: { go: (s: Screen) => void; name: string }) {
  const [rows, setRows] = useState<Row[] | null | undefined>(undefined);
  const [fast, setFast] = useState<FastRow[] | null | undefined>(undefined);
  useEffect(() => { leaderboard().then(setRows); fastLeaderboard().then(setFast); }, []);
  const empty = (v: unknown[] | null | undefined) =>
    v === undefined ? 'Carregando…' : v === null ? 'Sem conexão com o ranking agora.' : v.length === 0 ? 'Ninguém jogou esta semana ainda. Seja o primeiro.' : null;
  return (
    <div className="page enter">
      <Header go={go} active="ranking" />
      <main className="wrap">
        <div className="idx">03 — Ranking da semana</div>
        <h1 className="d" style={{ fontSize: 'clamp(56px, 7vw, 96px)', margin: '18px 0 28px' }}>Quem tem o olho</h1>
        <div className="trilha">
          <section>
            <table className="rank">
              <thead><tr><th style={{ width: 50 }}>#</th><th>Nome</th><th>Pontos</th><th>Questões</th><th>Melhor</th></tr></thead>
              <tbody>
                {rows?.map((r, i) => (
                  <tr key={i} style={r.name === name ? { background: 'rgba(255,0,60,.06)' } : undefined}>
                    <td className="n">{String(i + 1).padStart(2, '0')}</td>
                    <td style={{ fontWeight: 700, fontSize: 18 }}>{r.name}</td>
                    <td className="n">{r.total}</td><td className="n">{r.plays}</td><td className="n">{r.best}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {empty(rows) && <p className="mute">{empty(rows)}</p>}
          </section>
          <aside className="panel" style={{ padding: 24, alignSelf: 'start' }}>
            <div className="holo" style={{ top: '-60%', right: '-50%', width: '140%', height: '180%' }} />
            <div style={{ position: 'relative' }}>
              <div className="m" style={{ marginBottom: 12 }}>Fast edit · mais rápidos (nota 85+)</div>
              <table className="rank">
                <tbody>
                  {fast?.map((r, i) => (
                    <tr key={i}><td className="n" style={{ width: 40 }}>{String(i + 1).padStart(2, '0')}</td><td style={{ fontWeight: 700 }}>{r.name}</td><td className="n">{(r.best_ms / 1000).toFixed(1)}s</td></tr>
                  ))}
                </tbody>
              </table>
              {empty(fast) && <p className="mute">{empty(fast)}</p>}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
