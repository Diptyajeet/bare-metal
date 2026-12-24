'use client';
import { formatFact, type Fact } from '@bm/shared';
import { fromQuery, type View } from '@bm/viewer/state';
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { remember, useWorkbench } from './workbench';

export function FactValue({ fact }: { fact: Pick<Fact, 'value' | 'si'> }) {
  return <>{formatFact(fact, useWorkbench().units)}</>;
}

/** Both texts are in the page. The switch only decides which one is shown. */
export function Levels({ simple, engineer, first }: { simple: ReactNode; engineer: ReactNode; first: 'simple' | 'engineer' }) {
  const [level, set] = useState(first);
  const tab = (id: 'simple' | 'engineer', label: string) => (
    <button type="button" role="tab" id={`tab-${id}`} aria-selected={level === id} aria-controls={`level-${id}`} tabIndex={level === id ? 0 : -1}
      className={`min-h-10 border-b-2 px-0 text-[0.95rem] ${level === id ? 'border-warm text-warm' : 'border-transparent text-soft hover:text-warm'}`}
      onClick={() => { set(id); remember('level', id); }}
      onKeyDown={(e) => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { const n = id === 'simple' ? 'engineer' : 'simple'; set(n); remember('level', n); document.getElementById(`tab-${n}`)?.focus(); } }}>{label}</button>
  );
  return (
    <>
      <div role="tablist" aria-label="Reading level" className="mb-3 flex gap-5 border-b border-line">{tab('simple', 'Simple')}{tab('engineer', 'Engineer')}</div>
      <div role="tabpanel" id="level-simple" aria-labelledby="tab-simple" hidden={level !== 'simple'}>{simple}</div>
      <div role="tabpanel" id="level-engineer" aria-labelledby="tab-engineer" hidden={level !== 'engineer'}>{engineer}</div>
    </>
  );
}

const active = (v: View, q: string) => { const w = fromQuery(q, v); return JSON.stringify({ ...w, sys: v.sys, cam: null }) === JSON.stringify({ ...v, cam: null }); };
/** Plays the short animation that belongs to a part, and stops it again. */
export function PlayButton({ query, label, stopLabel }: { query: string; label: string; stopLabel: string }) {
  const { view, send, quality } = useWorkbench();
  if (quality === 'still') return null;
  const on = active(view, query);
  return (
    <button type="button" className="btn mt-4" aria-pressed={on} onClick={() => send({ type: 'LOAD', view: on ? { ...view, run: false, act: null, flow: false, cut: null, hide: [], gear: 0 } : fromQuery(query, { ...view, cam: null }) })}>
      <svg width="11" height="12" viewBox="0 0 11 12" fill="currentColor" aria-hidden="true">{on ? <path d="M0 0h4v12H0zM7 0h4v12H7z" /> : <path d="M0 0l11 6-11 6z" />}</svg>
      {on ? stopLabel : label}
    </button>
  );
}

export function PartLink({ slug, system, children, className }: { slug: string; system: string; children: ReactNode; className?: string }) {
  const { highlight } = useWorkbench();
  return <Link href={`/m4/${system}/${slug}`} className={className} onPointerEnter={() => highlight(slug)} onPointerLeave={() => highlight(null)} onFocus={() => highlight(slug)} onBlur={() => highlight(null)}>{children}</Link>;
}

export function StartButton() {
  const { view, send, quality } = useWorkbench();
  if (quality === 'still') return null;
  return <button type="button" className={`btn ${view.run ? '' : 'btn-main'}`} onClick={() => send({ type: 'RUN', on: !view.run })}>{view.run ? 'Stop the engine' : 'Start the engine'}</button>;
}
export function ApartButton() {
  const { view, send, quality } = useWorkbench();
  if (quality === 'still') return null;
  const apart = view.explode > 0.5;
  return <button type="button" className="btn" onClick={() => send({ type: 'EXPLODE', value: apart ? 0 : 1 })}>{apart ? 'Put it back together' : 'Take it apart'}</button>;
}
