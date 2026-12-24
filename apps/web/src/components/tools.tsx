'use client';
import { SLOW } from '@bm/viewer/constants';
import { FLOWS, flowKinds } from '@bm/viewer/flow-style';
import { MATERIAL_PATTERN, MATERIAL_TINT } from '@bm/viewer/layout';
import { CUT_RANGE, LOOKS, PAINTS, REDLINE, WHEELS, type Cut, type PaintId, type WheelId } from '@bm/viewer/state';
import { EngineSound } from '@bm/viewer/sound';
import Link from 'next/link';
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { fill, m } from '@/i18n';
import { SaveView } from './member-client';
import { useWorkbench, type Quality } from './workbench';

function Pop({ label, children, align = 'left', down = false }: { label: string; children: ReactNode; align?: 'left' | 'right'; down?: boolean }) {
  const [open, setOpen] = useState<{ left: number; bottom?: number; top?: number } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(null); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(null); btn.current?.focus(); } };
    addEventListener('pointerdown', away); addEventListener('keydown', key);
    return () => { removeEventListener('pointerdown', away); removeEventListener('keydown', key); };
  }, [open]);
  return (
    <div ref={box}>
      <button ref={btn} type="button" className="tool" aria-expanded={!!open} onClick={() => {
        const r = btn.current!.getBoundingClientRect();
        setOpen(open ? null : { left: Math.max(10, Math.min(innerWidth - 310, align === 'right' ? r.right - 300 : r.left)), ...(down ? { top: r.bottom + 10 } : { bottom: innerHeight - r.top + 14 }) });
      }}>{label}</button>
      {open && <div className="pop !fixed w-[300px]" style={open}>{children}</div>}
    </div>
  );
}
const Row = ({ label, children }: { label: string; children: ReactNode }) => <div className="flex min-h-11 items-center justify-between gap-3"><span className="text-[0.93rem] text-soft">{label}</span><div className="flex items-center gap-1.5">{children}</div></div>;
const Toggle = ({ on, set, children }: { on: boolean; set: (v: boolean) => void; children: ReactNode }) => <button type="button" className="tool" aria-pressed={on} onClick={() => set(!on)}>{children}</button>;

export function FlowMark({ kind }: { kind: keyof typeof FLOWS }) {
  const f = FLOWS[kind];
  const c = `#${f.color.toString(16).padStart(6, '0')}`;
  const one = { ball: (x: number) => <circle key={x} cx={x} cy="7" r="3" />, dash: (x: number) => <rect key={x} x={x - 5} y="5" width="10" height="4" rx="2" />, cone: (x: number) => <path key={x} d={`M${x - 3} 2.5 L${x + 4} 7 L${x - 3} 11.5Z`} />, cube: (x: number) => <rect key={x} x={x - 3} y="4" width="6" height="6" />, ring: (x: number) => <circle key={x} cx={x} cy="7" r="3" fill="none" stroke={c} strokeWidth="1.8" /> }[f.shape];
  return <svg className="legend-mark" viewBox="0 0 34 14" fill={c} aria-hidden="true">{(f.shape === 'dash' ? [8, 26] : [6, 17, 28]).map(one)}</svg>;
}

/** What the colours and patterns mean, whenever colours are on screen. */
export function Legend({ style }: { style: CSSProperties }) {
  const { view: v, release, quality } = useWorkbench();
  if (quality === 'still') return null;
  const flows = v.explode < 0.04 ? flowKinds(v, release) : [];
  const mats = v.look === 'structure' ? [...new Set(release.parts.flatMap((p) => p.materials?.map((x) => x.name) ?? []))] : [];
  if (!flows.length && !mats.length) return null;
  const css = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  return (
    <div className="legend" style={style}>
      {mats.length > 0 && <><p className="sr-only">{m.legendMaterial}</p><ul>{mats.map((x) => <li key={x}><span className="legend-mark" style={{ background: MATERIAL_PATTERN[x] === 1 ? `repeating-linear-gradient(45deg, ${css(MATERIAL_TINT[x])} 0 5px, #0006 5px 7px), ${css(MATERIAL_TINT[x])}` : MATERIAL_PATTERN[x] === 2 ? `repeating-linear-gradient(0deg, ${css(MATERIAL_TINT[x])} 0 4px, #0006 4px 6px), ${css(MATERIAL_TINT[x])}` : `repeating-conic-gradient(${css(MATERIAL_TINT[x])} 0 25%, #333 0 50%) 0 0 / 8px 8px` }} />{x[0]!.toUpperCase() + x.slice(1)}</li>)}<li><span className="legend-mark" style={{ background: '#4a4d4e' }} />{m.unknownMaterial}</li></ul></>}
      {flows.length > 0 && <><p className="sr-only">{m.legendFlow}</p><ul>{flows.map((k) => <li key={k}><FlowMark kind={k} />{FLOWS[k].name}</li>)}</ul></>}
    </div>
  );
}

export function Settings() {
  const { send, stage, quality, setQuality, units, setUnits, measured, member } = useWorkbench();
  const [copied, setCopied] = useState(false);
  return (
    <Pop label={m.settings} align="right" down>
      <Row label="Turn and zoom">
        {([['←', 'Turn left', -0.35, 0, 1], ['→', 'Turn right', 0.35, 0, 1], ['↑', 'Look from higher', 0, -0.2, 1], ['↓', 'Look from lower', 0, 0.2, 1], ['+', 'Closer', 0, 0, 0.8], ['−', 'Further away', 0, 0, 1.25]] as const).map(([t, l, a, b, z]) => <button key={l} type="button" className="tool !min-w-8 !px-1.5 justify-center" aria-label={l} onClick={() => { if (!stage) return; stage.rig.turn(a, b); stage.rig.zoom(z); stage.wake(); send({ type: 'SET', patch: { cam: structuredClone(stage.rig.goal) } }); }}>{t}</button>)}
      </Row>
      <Row label={m.units}><button type="button" className="tool" aria-pressed={units === 'metric'} onClick={() => setUnits('metric')}>{m.metric}</button><button type="button" className="tool" aria-pressed={units === 'imperial'} onClick={() => setUnits('imperial')}>{m.imperial}</button></Row>
      <Row label={m.quality}><select aria-label={m.quality} className="field !min-h-9 !w-auto !py-0" value={quality} onChange={(e) => setQuality(e.target.value as Quality)}>{(['auto', 'ultra', 'high', 'medium', 'low', 'still'] as const).map((q) => <option key={q} value={q}>{m[q]}</option>)}</select></Row>
      {quality === 'auto' && measured && <p className="text-right text-xs text-faint">Measured on this device: {measured}</p>}
      <button type="button" className="btn mt-3 w-full" onClick={() => { void navigator.clipboard.writeText(location.href).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1800); }); }}>{copied ? m.copied : m.share}</button>
      {member && <SaveView />}
    </Pop>
  );
}

export function Tools({ style, narrow }: { style: CSSProperties; narrow: boolean }) {
  const { view: v, send, names, setNames, stage, quality, setQuality, release } = useWorkbench();
  const id = useId();
  const sound = useRef<EngineSound | null>(null);
  const [loud, setLoud] = useState(false);
  useEffect(() => { if (loud && v.run) sound.current?.set(v.rpm, v.throttle); }, [loud, v.run, v.rpm, v.throttle]);
  useEffect(() => { if (!v.run) { sound.current?.stop(); sound.current = null; } }, [v.run]);
  useEffect(() => () => sound.current?.stop(), []);
  const whole = v.explode === 0 && !v.cut && !v.run && v.look === 'studio' && !v.sys && !v.bonnet && !v.doors && !v.boot && !v.cam && !v.hide.length && !v.act;
  const engine = v.sys === 'engine' || v.sys === 'air-exhaust' || v.sys === 'drivetrain' || (!v.sys && v.look !== 'studio');
  const flows = !!v.sys && !!release.systems.find((s) => s.slug === v.sys)?.flows.length;
  // the side nearest to the visitor is the one that goes
  const facing = (axis: Cut['axis'], at: number) => { const p = stage?.rig.camera.position; return !!p && (axis === 'y' ? false : p[axis] < at); };
  const place = (axis: Cut['axis']) => { const at = axis === 'y' ? 0.55 : axis === 'x' ? (v.sys === 'engine' ? 0.127 : 1.4) : 0; return { axis, at, flip: facing(axis, at) }; };
  const setCut = (c: Partial<Cut> | null) => send({ type: 'CUT', cut: c && { axis: 'z', at: 0, flip: false, ...v.cut, ...c } });
  if (quality === 'still') return (
    <section className="tools" style={style} aria-label={m.look}><div className="rail px-4"><span className="text-sm text-soft">{m.stillNote}</span><button type="button" className="tool tool-go" onClick={() => setQuality('auto')}>{m.turnOn}</button></div></section>
  );
  const range = v.cut ? CUT_RANGE[v.cut.axis] : null;
  return (
    <section className="tools" style={{ ...style, flexWrap: narrow ? 'nowrap' : 'wrap' }} aria-label={m.look}>
      {!narrow && (v.run || v.cut) && <div className="basis-full" />}
      {v.run && (
        <div className="rail" style={narrow ? undefined : { order: -1 }}>
          <label className="rule" htmlFor={`${id}r`}>{m.rpm}<input id={`${id}r`} type="range" className="!w-28" min={700} max={REDLINE} step={100} value={v.rpm} onChange={(e) => send({ type: 'SET', patch: { rpm: +e.target.value } })} /><output className="w-[4.6rem] text-warm">{v.rpm.toLocaleString('en-GB')} rpm</output></label>
          <label className="rule" htmlFor={`${id}t`}>{m.throttle}<input id={`${id}t`} type="range" className="!w-20" min={0} max={1} step={0.05} value={v.throttle} onChange={(e) => send({ type: 'SET', patch: { throttle: +e.target.value } })} /><output className="w-10 text-warm">{Math.round(v.throttle * 100)}%</output></label>
          <label className="rule" htmlFor={`${id}g`}>{m.gear}<select id={`${id}g`} className="field !min-h-9 !w-auto !py-0" value={v.gear} onChange={(e) => send({ type: 'SET', patch: { gear: +e.target.value } })}>{[0, 1, 2, 3, 4, 5, 6, 7, 8].map((g) => <option key={g} value={g}>{g || m.neutral}</option>)}</select></label>
          <Toggle on={loud} set={(on) => { setLoud(on); if (on) { sound.current = new EngineSound(); sound.current.start(); sound.current.set(v.rpm, v.throttle); } else { sound.current?.stop(); sound.current = null; } }}><span title={m.soundNote}>{m.sound}</span></Toggle>
          <span className="pr-2 text-xs text-faint">{fill(m.slow, { n: SLOW })}</span>
        </div>
      )}
      {v.cut && range && (
        <div className="rail" style={narrow ? undefined : { order: -1 }}>
          {(['z', 'x', 'y'] as const).map((a) => <button key={a} type="button" className="tool" aria-pressed={v.cut!.axis === a} onClick={() => setCut(place(a))}>{m.axis[a]}</button>)}
          <label className="rule" htmlFor={`${id}c`}><span className="sr-only">{m.cutPlace}</span><input id={`${id}c`} type="range" className="!w-32" min={v.sys === 'engine' && v.cut.axis === 'x' ? -0.4 : range[0]} max={v.sys === 'engine' && v.cut.axis === 'x' ? 0.6 : range[1]} step={0.005} value={v.cut.at} onChange={(e) => setCut({ at: +e.target.value })} /></label>
          <button type="button" className="tool" onClick={() => setCut({ flip: !v.cut!.flip })}>{m.flip}</button>
        </div>
      )}
      {!narrow && (v.run || v.cut) && <div className="basis-full" style={{ order: -1 }} />}
      <div className="rail">
        {LOOKS.map((l) => <button key={l} type="button" className="tool" aria-pressed={v.look === l} onClick={() => send({ type: 'LOOK', look: l })}>{m[l]}</button>)}
        <span className="sep" />
        <label className="rule" htmlFor={`${id}x`}>{m.explode}<input id={`${id}x`} type="range" className={narrow ? '!w-28' : '!w-36'} min={0} max={1} step={0.01} value={v.explode} aria-valuetext={`${Math.round(v.explode * 100)}%`} onChange={(e) => send({ type: 'EXPLODE', value: +e.target.value })} /></label>
        <span className="sep" />
        <Toggle on={!!v.cut} set={(on) => setCut(on ? place('z') : null)}>{m.cut}</Toggle>
        {flows && !v.run && <Toggle on={v.flow} set={(flow) => send({ type: 'SET', patch: { flow } })}>{m.flow}</Toggle>}
        <Toggle on={names} set={setNames}>{m.names}</Toggle>
        {engine && <button type="button" className="tool tool-go" onClick={() => send({ type: 'RUN', on: !v.run })}>{v.run ? m.stop : m.start}</button>}
        {!v.sys && (
          <Pop label={`${m.paint}, ${m.doors.toLowerCase()}`}>
            <div role="radiogroup" aria-label={m.paint} className="mb-2 flex gap-3">{(Object.keys(PAINTS) as PaintId[]).map((p) => <button key={p} type="button" role="radio" aria-checked={v.paint === p} aria-label={PAINTS[p].name} title={PAINTS[p].name} className="swatch" style={{ background: `#${PAINTS[p].color.toString(16).padStart(6, '0')}` }} onClick={() => send({ type: 'SET', patch: { paint: p } })} />)}</div>
            <p className="mb-2 text-sm text-soft">{PAINTS[v.paint].name}</p>
            <Row label={m.wheels}><select aria-label={m.wheels} className="field !min-h-9 !w-auto !py-0" value={v.wheels} onChange={(e) => send({ type: 'SET', patch: { wheels: e.target.value as WheelId } })}>{(Object.keys(WHEELS) as WheelId[]).map((w) => <option key={w} value={w}>{WHEELS[w].name}</option>)}</select></Row>
            <div className="flex flex-wrap gap-1">
              <Toggle on={v.bonnet} set={(bonnet) => send({ type: 'SET', patch: { bonnet, cam: null } })}>Bonnet</Toggle>
              <Toggle on={v.doors} set={(doors) => send({ type: 'SET', patch: { doors } })}>{m.doors}</Toggle>
              <Toggle on={v.boot} set={(boot) => send({ type: 'SET', patch: { boot, cam: null } })}>{m.boot}</Toggle>
              <Toggle on={v.lights} set={(lights) => send({ type: 'SET', patch: { lights } })}>{m.lights}</Toggle>
              <Toggle on={v.xdrive} set={(xdrive) => send({ type: 'SET', patch: { xdrive } })}>{m.xdrive}</Toggle>
            </div>
          </Pop>
        )}
      {!whole && <><span className="sep" /><Link href="/m4" className="tool tool-go" onClick={() => send({ type: 'WHOLE' })}>{m.together}</Link></>}
      </div>
    </section>
  );
}
