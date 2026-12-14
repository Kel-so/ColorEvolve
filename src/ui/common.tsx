import { useEffect, useRef, useState } from 'react';
import { paint } from '../engine/image';
import { drawScope, type Sample } from '../engine/scopes';
import type { ScopeKind, Skill } from '../game/questions';
import { SKILL_NAMES } from '../game/profile';

export type Screen = 'entrada' | 'trilha' | 'briefing' | 'sala' | 'resultado' | 'leitura' | 'ranking' | 'como';

export function Header(props: {
  go: (s: Screen) => void; active?: Screen; right?: React.ReactNode; dark?: boolean; children?: React.ReactNode;
}) {
  const items: [Screen, string][] = [['trilha', 'Trilha'], ['ranking', 'Ranking'], ['como', 'Como funciona']];
  return (
    <header className="top">
      <button className="brand" onClick={() => props.go('trilha')} aria-label="Color Evolve, ir para a trilha">
        <span className="rec" />COLOR EVOLVE
      </button>
      {props.children ?? (
        <nav className="nav" aria-label="Principal">
          {items.map(([s, l]) => (
            <button key={s} aria-current={props.active === s ? 'page' : undefined} onClick={() => props.go(s)}>{l}</button>
          ))}
        </nav>
      )}
      <div className="right">{props.right}</div>
    </header>
  );
}

/** Paints a Sample into a canvas that fills its parent. */
export function View({ sample, filter, className, style, label }: {
  sample: Sample | null; filter?: string; className?: string; style?: React.CSSProperties; label?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { if (sample && ref.current) paint(ref.current, sample); }, [sample]);
  return (
    <div className={'mon ' + (className ?? '')} style={style}>
      <canvas ref={ref} role="img" aria-label={label ?? 'Imagem'} style={{ filter }} />
      <div className="sh" />
      {label && <span className="lb">{label}</span>}
    </div>
  );
}

/** Before/after split. `left` is shown on the left of the bar. Drag to move, or auto-animate. */
export function Wipe({ left, right, leftLabel, rightLabel, auto, style }: {
  left: Sample | null; right: Sample | null; leftLabel: string; rightLabel: string; auto?: boolean; style?: React.CSSProperties;
}) {
  const a = useRef<HTMLCanvasElement>(null);
  const b = useRef<HTMLCanvasElement>(null);
  const [pos, setPos] = useState(50);
  const [dragged, setDragged] = useState(false);
  useEffect(() => { if (left && a.current) paint(a.current, left); }, [left]);
  useEffect(() => { if (right && b.current) paint(b.current, right); }, [right]);
  const move = (e: React.PointerEvent) => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setPos(Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100)));
    setDragged(true);
  };
  const animated = auto && !dragged;
  return (
    <div
      className={'wipe' + (animated ? ' auto' : '')}
      style={style}
      role="slider"
      aria-label="Comparar antes e depois"
      aria-valuenow={Math.round(pos)} aria-valuemin={0} aria-valuemax={100}
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') { setDragged(true); setPos((p) => Math.max(0, p - 5)); }
        if (e.key === 'ArrowRight') { setDragged(true); setPos((p) => Math.min(100, p + 5)); }
      }}
      onPointerDown={(e) => { (e.currentTarget as Element).setPointerCapture(e.pointerId); move(e); }}
      onPointerMove={(e) => { if (e.buttons) move(e); }}
    >
      <canvas ref={a} />
      <canvas ref={b} className="top-layer" style={animated ? undefined : { clipPath: `inset(0 0 0 ${pos}%)` }} />
      <div className="bar" style={animated ? undefined : { left: `${pos}%` }} />
      <div className="mon" style={{ position: 'absolute', inset: 0, background: 'none', pointerEvents: 'none' }}><div className="sh" /></div>
      <span className="m" style={{ position: 'absolute', left: 12, bottom: 10, color: '#fff', fontSize: 11, textShadow: '0 1px 3px #000' }}>{leftLabel}</span>
      <span className="m" style={{ position: 'absolute', right: 12, bottom: 10, color: '#fff', fontSize: 11, textShadow: '0 1px 3px #000' }}>{rightLabel}</span>
    </div>
  );
}

export function ScopeCanvas({ kind, sample, ghost, height = 200, width = 360 }: {
  kind: ScopeKind; sample: Sample | null; ghost?: Sample | null; height?: number; width?: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c || !sample) return;
    const ctx = c.getContext('2d', { willReadFrequently: true })!;
    drawScope(kind, ctx, sample, ghost);
  }, [kind, sample, ghost]);
  const names: Record<ScopeKind, string> = { histogram: 'Histograma', waveform: 'Waveform', parade: 'Parade RGB', vectorscope: 'Vectorscope' };
  return (
    <canvas
      ref={ref}
      width={kind === 'vectorscope' ? height : width}
      height={height}
      role="img"
      aria-label={names[kind] + (ghost ? ', com o alvo tracejado' : '')}
      style={{ width: kind === 'vectorscope' ? height : '100%', maxWidth: '100%', aspectRatio: kind === 'vectorscope' ? '1' : `${width}/${height}`, background: '#141415', alignSelf: 'center' }}
    />
  );
}

export function Radar({ skills, size = 230 }: { skills: Record<Skill, number>; size?: number }) {
  const order: Skill[] = ['balanco', 'exposicao', 'contraste', 'saturacao', 'leitura'];
  const pt = (i: number, v: number) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 5;
    return [100 + Math.cos(a) * 80 * v, 95 + Math.sin(a) * 80 * v];
  };
  const poly = (v: (i: number) => number) => order.map((_, i) => pt(i, v(i)).join(',')).join(' ');
  const weak = order.slice().sort((a, b) => skills[a] - skills[b])[0];
  return (
    <svg viewBox="-80 -14 360 214" style={{ width: '100%', height: size, position: 'relative' }} role="img"
      aria-label={'Radar: ' + order.map((s) => `${SKILL_NAMES[s]} ${skills[s]}`).join(', ')}>
      <defs>
        <linearGradient id="iriR" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#b8f6ff" /><stop offset=".35" stopColor="#d7c2ff" /><stop offset=".65" stopColor="#ffc4ec" /><stop offset="1" stopColor="#fff3b0" />
        </linearGradient>
      </defs>
      <polygon points={poly(() => 1)} fill="none" stroke="#0a0a0a" strokeWidth="1.5" />
      <polygon points={poly(() => 0.5)} fill="none" stroke="rgba(10,10,10,.25)" />
      <polygon points={poly((i) => Math.max(0.06, skills[order[i]] / 100))} fill="url(#iriR)" stroke="#0a0a0a" strokeWidth="1.5" style={{ transition: 'all .6s' }} />
      {order.map((s, i) => {
        const [x, y] = pt(i, 1.14);
        const anchor = Math.abs(x - 100) < 5 ? 'middle' : x > 100 ? 'start' : 'end';
        return (
          <text key={s} x={x} y={y + 4} textAnchor={anchor} fontSize="11" fill={s === weak ? '#ff003c' : '#0a0a0a'} fontFamily="JetBrains Mono">
            {SKILL_NAMES[s].toUpperCase().replace(' DE SCOPE', '')} {skills[s]}
          </text>
        );
      })}
    </svg>
  );
}

export function Toast({ children }: { children: React.ReactNode }) {
  return <div className="toast" role="status"><span className="rec" />{children}</div>;
}
