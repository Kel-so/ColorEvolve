import { useRef } from 'react';
import { neutral, puckToRGB, type Grade, type RGB } from '../engine/grade';

export interface WheelState { x: number; y: number; m: number }
export type WheelName = 'lift' | 'gamma' | 'gain' | 'offset';
export interface NodeState {
  label: string;
  wheels: Record<WheelName, WheelState>;
  contrast: number;
  sat: number;
  temp: number;
  tint: number;
}

const W0: WheelState = { x: 0, y: 0, m: 0 };
export const emptyNode = (label: string): NodeState => ({
  label,
  wheels: { lift: { ...W0 }, gamma: { ...W0 }, gain: { ...W0 }, offset: { ...W0 } },
  contrast: 1, sat: 1, temp: 0, tint: 0,
});

// How strong each wheel is (puck at the rim, master ring at the end).
export const RANGES: Record<WheelName, { puck: number; master: number; base: number }> = {
  lift: { puck: 0.15, master: 0.2, base: 0 },
  gamma: { puck: 0.3, master: 0.5, base: 0 },
  gain: { puck: 0.35, master: 0.9, base: 1 },
  offset: { puck: 0.12, master: 0.2, base: 0 },
};

function wheelRGB(name: WheelName, w: WheelState): RGB {
  const r = RANGES[name];
  const p = puckToRGB(w.x, w.y, r.puck);
  return [r.base + p[0] + w.m * r.master, r.base + p[1] + w.m * r.master, r.base + p[2] + w.m * r.master];
}

export function nodeToGrade(n: NodeState): Grade {
  const g = neutral();
  g.lift = wheelRGB('lift', n.wheels.lift);
  g.gamma = wheelRGB('gamma', n.wheels.gamma);
  g.gain = wheelRGB('gain', n.wheels.gain);
  g.offset = wheelRGB('offset', n.wheels.offset);
  g.contrast = n.contrast;
  g.sat = n.sat;
  g.temp = n.temp;
  g.tint = n.tint;
  return g;
}

const fmt = (v: number) => v.toFixed(2);

export function readout(name: WheelName, w: WheelState) {
  const v = wheelRGB(name, w);
  const y = 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
  return `Y ${fmt(y)} R ${fmt(v[0])} G ${fmt(v[1])} B ${fmt(v[2])}`;
}

const WHEEL_LABEL: Record<WheelName, string> = { lift: 'Lift', gamma: 'Gamma', gain: 'Gain', offset: 'Offset' };

export function Wheel(props: {
  name: WheelName; state: WheelState; puck: boolean; master: boolean; onChange: (w: WheelState) => void; highlight?: boolean;
}) {
  const { name, state, puck, master, onChange } = props;
  const ref = useRef<HTMLDivElement>(null);
  const size = 112, R = size / 2 - 8;
  const move = (e: React.PointerEvent) => {
    const el = ref.current!;
    const b = el.getBoundingClientRect();
    let x = (e.clientX - b.left - b.width / 2) / R;
    let y = -(e.clientY - b.top - b.height / 2) / R;
    const fine = e.shiftKey ? 0.25 : 1;
    if (fine !== 1) { x = state.x + (x - state.x) * fine; y = state.y + (y - state.y) * fine; }
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    onChange({ ...state, x, y });
  };
  const ringStart = useRef<{ x: number; m: number } | null>(null);
  const ringMove = (e: React.PointerEvent) => {
    if (!ringStart.current) return;
    const k = e.shiftKey ? 600 : 160;
    const m = Math.max(-1, Math.min(1, ringStart.current.m + (e.clientX - ringStart.current.x) / k));
    onChange({ ...state, m });
  };
  const key = (e: React.KeyboardEvent) => {
    const s = e.shiftKey ? 0.01 : 0.05;
    const d: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, s], ArrowDown: [0, -s] };
    if (d[e.key]) { e.preventDefault(); onChange({ ...state, x: state.x + d[e.key][0], y: state.y + d[e.key][1] }); }
  };
  return (
    <div className={'wheel' + (!puck && !master ? ' off' : '')}>
      <div
        ref={ref}
        role="slider"
        aria-label={`Roda ${WHEEL_LABEL[name]}`}
        aria-valuetext={readout(name, state)}
        tabIndex={puck ? 0 : -1}
        onKeyDown={key}
        onDoubleClick={() => onChange({ x: 0, y: 0, m: 0 })}
        onPointerDown={(e) => { if (!puck) return; (e.target as Element).setPointerCapture(e.pointerId); move(e); }}
        onPointerMove={(e) => { if (puck && e.buttons) move(e); }}
        style={{
          position: 'relative', width: size, height: size, borderRadius: '50%', cursor: puck ? 'grab' : 'default',
          opacity: puck ? 1 : 0.35, touchAction: 'none',
          background: 'radial-gradient(closest-side, #2a2a2c 78%, transparent 80%), conic-gradient(from -13deg, #ff3b4e, #d36bff 42deg, #4c8dff 116deg, #3fe0e0 180deg, #3fdc7a 222deg, #ffd23b 296deg, #ff3b4e 360deg)',
          boxShadow: props.highlight ? '0 0 0 2px #fff, 0 0 0 5px #ff003c' : 'inset 0 0 0 1px #ffffff22',
        }}
      >
        <div style={{ position: 'absolute', left: '50%', top: 8, bottom: 8, width: 1, background: '#ffffff1a' }} />
        <div style={{ position: 'absolute', top: '50%', left: 8, right: 8, height: 1, background: '#ffffff1a' }} />
        <div style={{
          position: 'absolute', width: 14, height: 14, borderRadius: '50%', border: '2px solid #f2f2f0', boxSizing: 'border-box',
          left: size / 2 + state.x * R - 7, top: size / 2 - state.y * R - 7, pointerEvents: 'none',
        }} />
      </div>
      <div
        className={'ring' + (master ? '' : ' off')}
        role="slider"
        aria-label={`${WHEEL_LABEL[name]} master`}
        aria-valuemin={-1} aria-valuemax={1} aria-valuenow={Number(state.m.toFixed(2))}
        tabIndex={master ? 0 : -1}
        onKeyDown={(e) => {
          const s = e.shiftKey ? 0.005 : 0.02;
          if (e.key === 'ArrowLeft') onChange({ ...state, m: Math.max(-1, state.m - s) });
          if (e.key === 'ArrowRight') onChange({ ...state, m: Math.min(1, state.m + s) });
        }}
        onDoubleClick={() => onChange({ ...state, m: 0 })}
        onPointerDown={(e) => { (e.target as Element).setPointerCapture(e.pointerId); ringStart.current = { x: e.clientX, m: state.m }; }}
        onPointerMove={ringMove}
        onPointerUp={() => { ringStart.current = null; }}
      >
        <i style={{ left: `calc(${(state.m + 1) * 50}% - 1.5px)` }} />
      </div>
      <span className="m" style={{ fontSize: 11 }}>{WHEEL_LABEL[name]}</span>
      <span className="read">{puck || master ? readout(name, state).replace(/^Y \S+ /, '') : 'travado'}</span>
    </div>
  );
}

export function Slider(props: {
  label: string; value: number; min: number; max: number; step?: number; neutral: number; enabled: boolean; onChange: (v: number) => void; big?: boolean;
}) {
  return (
    <label className={'slider' + (props.enabled ? '' : ' off')} style={props.big ? { gridTemplateColumns: '140px 1fr 60px' } : undefined}>
      <span className="m" style={{ fontSize: props.big ? 13 : 11 }}>{props.label}</span>
      <input
        type="range" min={props.min} max={props.max} step={props.step ?? 0.01} value={props.value}
        disabled={!props.enabled}
        onChange={(e) => props.onChange(Number(e.target.value))}
        onDoubleClick={() => props.onChange(props.neutral)}
      />
      <span className="read" style={{ textAlign: 'right' }}>{props.value.toFixed(2)}</span>
    </label>
  );
}
