'use client';
import { search, type Hit } from '@bm/content/search';
import { useRouter } from 'next/navigation';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { m } from '@/i18n';
import { useWorkbench } from './workbench';

const href = (h: Hit, sysOf: (p: string) => string | undefined) => h.kind === 'system' ? `/m4/${h.slug}` : h.kind === 'tour' ? `/m4/tours/${h.slug}` : sysOf(h.slug) ? `/m4/${sysOf(h.slug)}/${h.slug}` : `/m4/parts#${h.slug}`;
const KIND = { part: 'Part', system: 'System', tour: 'Tour', fact: 'Fact' } as const;

export function SearchBox() {
  const { release, highlight } = useWorkbench();
  const router = useRouter();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const late = useDeferredValue(q);
  const hits = useMemo(() => search(release, late, 9), [release, late]);
  const sysOf = (p: string) => release.parts.find((x) => x.slug === p)?.system;
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test((e.target as HTMLElement).tagName)) { e.preventDefault(); input.current?.focus(); } };
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    addEventListener('keydown', key); addEventListener('pointerdown', away);
    return () => { removeEventListener('keydown', key); removeEventListener('pointerdown', away); };
  }, []);
  const go = (h: Hit) => { setOpen(false); setQ(''); highlight(null); input.current?.blur(); router.push(href(h, sysOf)); };
  const show = open && q.trim().length > 0;
  return (
    <div ref={box} className="relative">
      <form action="/search" role="search" onSubmit={(e) => { /* the list can be a letter behind a fast typist */ const h = (late === q ? hits : search(release, q, 9))[at]; if (h) { e.preventDefault(); go(h); } }}>
        <label htmlFor={id} className="sr-only">{m.search}</label>
        <input ref={input} id={id} name="q" type="search" autoComplete="off" placeholder={m.search} className="field !min-h-[38px] w-[7.6rem] !bg-ink/80 text-[0.93rem] sm:w-56"
          role="combobox" aria-expanded={show} aria-controls={`${id}-list`} aria-activedescendant={show && hits[at] ? `${id}-${at}` : undefined}
          value={q} onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setAt(0); setOpen(true); }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(hits.length - 1, a + 1)); }
            else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(0, a - 1)); }
            else if (e.key === 'Escape') { setOpen(false); }
          }} />
      </form>
      {show && (
        <ul id={`${id}-list`} role="listbox" aria-label={m.search} className="pop right-0 top-11 max-h-[70dvh] w-[min(24rem,92vw)] overflow-y-auto !p-1.5">
          {hits.map((h, i) => (
            <li key={`${h.kind}${h.slug}${h.title}`} id={`${id}-${i}`} role="option" aria-selected={i === at} className={`cursor-pointer rounded-sm px-3 py-2 ${i === at ? 'bg-[#2c2c2d]' : ''}`}
              onPointerEnter={() => { setAt(i); if (h.kind === 'part') highlight(h.slug); }} onPointerLeave={() => highlight(null)} onClick={() => go(h)}>
              <span className="flex justify-between gap-3"><span className="narrow">{h.title}</span><span className="text-xs text-faint">{KIND[h.kind]}</span></span>
              <span className="line-clamp-1 text-sm text-soft">{h.detail}</span>
            </li>
          ))}
          {!hits.length && late === q && <li className="px-3 py-3 text-soft">Nothing matches “{q}”. Try a shorter word, or open <a href="/m4/parts">all parts</a>.</li>}
        </ul>
      )}
    </div>
  );
}
