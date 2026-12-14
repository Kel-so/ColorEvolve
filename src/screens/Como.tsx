import { PHASES } from '../game/questions';
import { Header, type Screen } from '../ui/common';

export default function Como({ go }: { go: (s: Screen) => void }) {
  const blocks: [string, string][] = [
    ['Questões que não se repetem', 'Cada questão nasce de um número que o servidor entrega uma única vez. Esse número sorteia a foto, o problema de cor e o tamanho do erro. Ninguém recebe a mesma questão duas vezes.'],
    ['A nota é a cor de verdade', 'Sua imagem é comparada pixel a pixel com o alvo no espaço Lab (ΔE), separado por sombras, médios e altas. A nota por scope mostra onde estava o erro.'],
    ['Modos', 'Fácil mostra só as ferramentas da fase, o tracejado do alvo e uma leitura ao vivo. Médio libera tudo que você já aprendeu e dá 2 dicas. Difícil tira o tracejado e a barra de "perto do alvo". Fast edit é um ajuste só, contra o relógio.'],
    ['Seu olho', 'O radar acompanha 5 habilidades. As próximas questões puxam para o ponto mais fraco. A cada 3 questões aparece um desafio de leitura: só olhar o scope e dizer que imagem o gerou.'],
  ];
  return (
    <div className="page enter">
      <Header go={go} active="como" />
      <main className="wrap">
        <div className="idx">04 — Como funciona</div>
        <h1 className="d" style={{ fontSize: 'clamp(56px, 7vw, 96px)', margin: '18px 0 28px' }}>Treino de color, fase a fase</h1>
        <div className="steps" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '28px 0' }}>
          {blocks.map(([a, b], i) => (
            <div key={a}><div className="m mute" style={{ fontSize: 11, marginBottom: 10 }}>0{i + 1} — {a}</div><p>{b}</p></div>
          ))}
        </div>
        <div className="idx" style={{ marginTop: 40 }}>As fases</div>
        {PHASES.map((p) => (
          <div key={p.n} style={{ display: 'grid', gridTemplateColumns: '56px 220px 1fr', gap: 16, padding: '16px 0', borderBottom: '1px solid var(--hair)' }}>
            <span className="m">0{p.n}</span>
            <span style={{ fontWeight: 700, fontSize: 20, fontStretch: '115%' }}>{p.name}</span>
            <span style={{ fontSize: 15, lineHeight: 1.45 }} dangerouslySetInnerHTML={{ __html: p.scopeTip }} />
          </div>
        ))}
        <p className="mute" style={{ fontSize: 13, marginTop: 28 }}>
          Fotos de exemplo: Unsplash (via Picsum). Projeto sem fins comerciais. Não é afiliado à Blackmagic Design.
        </p>
        <button className="btn ink" onClick={() => go('trilha')}>Ir para a trilha&nbsp;↗</button>
      </main>
    </div>
  );
}
