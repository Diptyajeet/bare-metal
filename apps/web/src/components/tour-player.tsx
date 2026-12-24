'use client';
import type { Tour } from '@bm/shared';
import { DEFAULT_VIEW, fromQuery } from '@bm/viewer/state';
import gsap from 'gsap';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { useMedia, useWorkbench } from './workbench';

/** Steps through a tour. The camera and mode of each step come from its content, not from code. */
export function TourPlayer({ tour, names }: { tour: Tour; names: Record<string, string> }) {
  const { view, send, release, quality } = useWorkbench();
  const router = useRouter();
  const params = useSearchParams();
  const n = Math.min(tour.steps.length, Math.max(1, Number(params.get('step')) || 1)) - 1;
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const list = useRef<HTMLOListElement>(null);
  const keep = useRef(view);
  useEffect(() => { keep.current = view; });
  const step = tour.steps[n]!;
  useEffect(() => {
    const base = { ...DEFAULT_VIEW, paint: keep.current.paint, wheels: keep.current.wheels };
    const part = step.part && release.parts.find((p) => p.slug === step.part) ? step.part : null;
    send({ type: 'LOAD', view: fromQuery(step.state, { ...base, part }) });
  }, [step, send, release]);
  useEffect(() => {
    const el = list.current?.children[n] as HTMLElement | undefined;
    if (!el) return;
    el.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
    const t = gsap.timeline().fromTo(el.querySelectorAll('[data-in]'), { opacity: 0, y: reduced ? 0 : 10 }, { opacity: 1, y: 0, duration: reduced ? 0.01 : 0.55, stagger: 0.09, ease: 'power2.out' });
    return () => { t.progress(1).kill(); };
  }, [n, reduced]);
  const go = (i: number) => router.replace(`?step=${i + 1}`, { scroll: false });
  return (
    <>
      <ol ref={list} className="mt-6">
        {tour.steps.map((s, i) => (
          <li key={i} className={`border-l-2 py-2 pl-4 ${i === n ? 'border-warm' : 'border-line'}`} aria-current={i === n ? 'step' : undefined}>
            <button type="button" className="narrow min-h-9 text-left text-[1.05rem]" onClick={() => go(i)}>{s.title}</button>
            {i === n
              ? <div className="pb-2"><p data-in className="mt-1">{s.text}</p>{s.part && <p data-in className="mt-2 text-sm"><a href={`/m4/${release.parts.find((p) => p.slug === s.part)?.system}/${s.part}`}>Read about {names[s.part]?.toLowerCase()}</a></p>}</div>
              : quality === 'still' ? <p className="text-soft">{s.text}</p> : <p className="sr-only">{s.text}</p>}
          </li>
        ))}
      </ol>
      <div className="sticky bottom-0 -mx-7 mt-6 flex items-center gap-3 border-t border-line bg-[#141516] px-7 py-4 max-[820px]:-mx-[1.1rem] max-[820px]:px-[1.1rem]">
        <button type="button" className="btn" disabled={n === 0} onClick={() => go(n - 1)}>Back</button>
        <button type="button" className="btn btn-main" disabled={n === tour.steps.length - 1} onClick={() => go(n + 1)}>Next</button>
        <span className="ml-auto text-sm text-soft">{n + 1} of {tour.steps.length}</span>
      </div>
    </>
  );
}
