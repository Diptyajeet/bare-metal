'use client';
import { useMachine } from '@xstate/react';
import { animate } from 'motion';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from 'react';
import type { Manifest } from '@bm/content';
import manifestJson from '@bm/content/manifest';
import type { HitList, Insets, Stage, Tier } from '@bm/viewer';
import { DEFAULT_VIEW, fromQuery, toQuery, viewerMachine, type View, type ViewEvent } from '@bm/viewer/state';
import { BRAND, NOTICE, type Release } from '@bm/shared';
import { fill, m } from '@/i18n';
import { SearchBox } from './search-box';
import { Legend, Settings, Tools } from './tools';

const Viewer = dynamic(() => import('@bm/viewer').then((v) => v.Viewer), { ssr: false });
const manifest = manifestJson as Manifest;
const BASE = process.env.NEXT_PUBLIC_ASSET_BASE || '/packages';

export type Quality = Tier | 'auto' | 'still';
export type Units = 'metric' | 'imperial';
type Ctx = {
  release: Release; view: View; send: (e: ViewEvent) => void; units: Units; setUnits: (u: Units) => void; quality: Quality; setQuality: (q: Quality) => void;
  names: boolean; setNames: (on: boolean) => void; stage: Stage | null; highlight: (part: string | null) => void; sys: string | null; part: string | null; measured: string | null; member: boolean;
};
const WorkbenchContext = createContext<Ctx | null>(null);
export function useWorkbench() {
  const c = use(WorkbenchContext);
  if (!c) throw new Error('useWorkbench needs a Workbench around it');
  return c;
}

const subscribe = (q: string) => (f: () => void) => { const l = matchMedia(q); l.addEventListener('change', f); return () => l.removeEventListener('change', f); };
export const useMedia = (q: string, server = false) => useSyncExternalStore(useMemo(() => subscribe(q), [q]), () => matchMedia(q).matches, () => server);
const NARROW = '(max-width: 820px), (max-height: 520px) and (max-width: 960px)';
const online = (f: () => void) => { addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; };
export const remember = (k: string, v: string) => { document.cookie = `${k}=${v}; path=/; max-age=31536000; samesite=lax`; };

const place = (path: string) => { const [, , sys, part] = path.split('/'); return !sys || sys === 'parts' || sys === 'tours' || sys === 'legal' ? { sys: null, part: null } : { sys, part: part ?? null }; };

export function Workbench({ release, children, account, member, preview, units: firstUnits, quality: firstQuality }: { release: Release; children: ReactNode; account: ReactNode; member: boolean; preview: boolean; units: Units; quality: Quality }) {
  const path = usePathname();
  const router = useRouter();
  const at = useMemo(() => place(path), [path]);
  const reduced = useMedia('(prefers-reduced-motion: reduce)');
  const narrow = useMedia(NARROW);
  const isOnline = useSyncExternalStore(online, () => navigator.onLine, () => true);
  const [units, setUnitsState] = useState(firstUnits);
  const [quality, setQualityState] = useState<Quality>(firstQuality);
  const [state, send] = useMachine(viewerMachine, { input: { view: { ...DEFAULT_VIEW, ...at }, opening: true } });
  const view = state.context.view;
  const [boot, setBoot] = useState<{ opening: boolean } | null>(null);
  const [stage, setStage] = useState<Stage | null>(null);
  const [opening, setOpening] = useState(false);
  const [names, setNames] = useState<boolean | null>(null);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<'load' | 'lost' | null>(null);
  const [run, setRun] = useState(0);
  const [hover, setHover] = useState<{ part: string; x: number; y: number; front: boolean } | null>(null);
  const [choice, setChoice] = useState<{ parts: string[]; x: number; y: number } | null>(null);
  const [drawn, setDrawn] = useState(false);
  const [measured, setMeasured] = useState<string | null>(null);
  const [sheet, setSheet] = useState(0.5);
  const popped = useRef(false);
  const byslug = useMemo(() => new Map(release.parts.map((p) => [p.slug, p])), [release]);
  const hasPanel = path.split('/').length > 2;
  const showNames = names ?? ((!!view.sys && !view.part && !view.run) || view.explode > 0.2);

  // The first view comes from the address. 3D starts after the text is on screen.
  useEffect(() => {
    const v = fromQuery(location.search, { ...DEFAULT_VIEW, ...place(location.pathname) });
    send({ type: 'LOAD', view: v });
    const seen = sessionStorage.getItem('opened');
    const plain = toQuery(v) === '' && !matchMedia('(prefers-reduced-motion: reduce)').matches && !seen;
    if (!plain) send({ type: 'REVEALED' });
    const go = () => { setBoot({ opening: plain }); setOpening(plain); };
    const id = requestAnimationFrame(() => setTimeout(go, 60));
    const pop = () => { popped.current = true; };
    addEventListener('popstate', pop);
    return () => { cancelAnimationFrame(id); removeEventListener('popstate', pop); };
  }, [send]);

  const lastPath = useRef(path);
  useEffect(() => {
    if (lastPath.current === path) return;
    lastPath.current = path;
    setChoice(null);
    const p = place(path);
    if (popped.current) { popped.current = false; send({ type: 'LOAD', view: fromQuery(location.search, { ...DEFAULT_VIEW, paint: view.paint, wheels: view.wheels, ...p }) }); return; }
    // intake parts stay in the engine view when you come from there
    const keep = p.part && view.sys === 'engine' && byslug.get(p.part)?.nodes.some((n) => manifest.nodes[n]?.pkg === 'engine');
    send({ type: 'OPEN', sys: keep ? 'engine' : p.sys, part: p.part });
  }, [path, send, view.sys, view.paint, view.wheels, byslug]);

  // Writing the address while another page is on its way would make Next.js drop that page.
  const leaving = useRef(0);
  useEffect(() => { leaving.current = 0; }, [path]);
  useEffect(() => {
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest('a');
      if (a && !e.button && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey && !a.target && a.origin === location.origin && a.pathname !== location.pathname) leaving.current = Date.now();
    };
    document.addEventListener('click', click, true);
    return () => document.removeEventListener('click', click, true);
  }, []);

  // The address always describes what is on screen.
  useEffect(() => {
    if (!boot) return;
    const t = setTimeout(() => {
      const p = place(location.pathname);
      if (location.pathname !== path || Date.now() - leaving.current < 15000) return;
      const q = [view.sys !== p.sys && view.sys ? `sys=${view.sys}` : '', toQuery(view, false), new URLSearchParams(location.search).has('step') ? `step=${new URLSearchParams(location.search).get('step')}` : ''].filter(Boolean).join('&');
      const next = q ? `?${q}` : '';
      if (next !== location.search) history.replaceState(null, '', location.pathname + next);
    }, 350);
    return () => clearTimeout(t);
  }, [view, boot, path]);

  const endOpening = useCallback(() => {
    sessionStorage.setItem('opened', '1');
    setOpening(false);
    send({ type: 'REVEALED' });
  }, [send]);
  useEffect(() => {
    if (!opening || !stage) return;
    const t = setInterval(() => { if (!stage.isOpening) endOpening(); }, 200);
    return () => clearInterval(t);
  }, [opening, stage, endOpening]);

  const closed = !view.sys && view.explode === 0 && view.look === 'studio' && !view.cut;
  const openPart = useCallback((slug: string, front = false) => {
    const p = byslug.get(slug);
    if (!p) return;
    setChoice(null);
    leaving.current = Date.now();
    // touching the front of the assembled car opens it
    if (front && closed) { router.push('/m4/engine'); return; }
    router.push(`/m4/${p.system}/${p.slug}`);
  }, [byslug, router, closed]);

  const [armed, setArmed] = useState<{ part: string; front: boolean } | null>(null);
  const onTap = (h: HitList) => {
    if (!h.parts.length) { setChoice(null); setArmed(null); stage?.highlight(null); setHover(null); return; }
    if (h.touch && !h.exact && h.parts.length > 1) { setChoice({ parts: h.parts.slice(0, 5), x: h.x, y: h.y }); return; }
    const p = h.parts[0]!;
    // fingers cannot hover: the first touch names the part, the second opens it
    if (h.touch && armed?.part !== p) { setArmed({ part: p, front: h.front }); stage?.highlight(p); setHover({ part: p, x: h.x, y: h.y - 34, front: h.front }); return; }
    setArmed(null); setHover(null);
    openPart(p, h.front);
  };

  const [size, setSize] = useState({ w: 1440, h: 900 });
  useEffect(() => { const f = () => setSize({ w: innerWidth, h: innerHeight }); f(); addEventListener('resize', f); return () => removeEventListener('resize', f); }, []);
  const insets = useMemo<Insets>(() => narrow
    ? { left: 0, right: 0, top: 92, bottom: hasPanel ? Math.round(size.h * Math.min(0.6, sheet)) + 60 : 150 }
    : { left: 200, right: hasPanel ? (size.w <= 1240 ? 370 : 420) : 0, top: 64, bottom: 88 + (view.run && view.cut && size.w < 1700 ? 108 : view.run || view.cut ? 54 : 0) }, [narrow, hasPanel, size, sheet, view.run, view.cut]);

  const setUnits = (u: Units) => { setUnitsState(u); remember('units', u); };
  const setQuality = (q: Quality) => { setQualityState(q); remember('quality', q); };
  const highlight = useCallback((p: string | null) => stage?.highlight(p), [stage]);
  const ctx: Ctx = { release, view, send, units, setUnits, quality, setQuality, names: showNames, setNames, stage, highlight, sys: at.sys, part: at.part, measured, member };
  const is3D = quality !== 'still';
  const still = `/stills/${at.sys ?? 'home'}.jpg`;

  return (
    <WorkbenchContext value={ctx}>
      <a href="#text" className="btn btn-main fixed left-3 top-3 z-50 -translate-y-20 focus:translate-y-0">{m.skip}</a>
      <div className="bench" data-ready={drawn || undefined} data-tier={quality}>
        {(!is3D || (at.sys && !drawn)) && (
          // A plain image element: it must appear before any script runs.
          <picture key={still}><source media="(max-width: 820px)" srcSet={still.replace('.jpg', '-phone.jpg')} /><img src={still} alt="" className="poster" fetchPriority="high" /></picture>
        )}
        {is3D && boot && (
          <Viewer key={run} release={release} manifest={manifest} base={BASE} view={view} tier={quality} reduced={reduced} insets={insets} names={showNames} opening={boot.opening && run === 0}
            onReady={(s) => { setStage(s); (window as unknown as { stage: Stage }).stage = s; }}
            onTier={(t, ms) => setMeasured(`${m[t]} (${ms.toFixed(1)} ms)`)}
            onHover={(part, x, y, front) => { if (!armed) setHover(part ? { part, x, y, front } : null); }}
            onTap={onTap}
            onCamera={(cam) => send({ type: 'SET', patch: { cam } })}
            onProgress={(done, total) => { setProgress(done < total ? { done, total } : null); if (done > 0) setDrawn(true); }}
            onError={(k) => setError(k)}
            onSettled={() => { void stage?.preload(); }} />
        )}
        <div className="pointer-events-none absolute inset-0" style={{ background: 'radial-gradient(120% 90% at 50% 45%, transparent 62%, #0009)' }} />

        <header className="topbar">
          <Link href="/m4" className="brand" onClick={() => send({ type: 'WHOLE' })}>{BRAND}</Link>
          {!narrow && <Crumbs release={release} path={path} />}
          <div className="ml-auto flex items-center gap-2">
            <SearchBox />
            <Settings />
            {account}
          </div>
        </header>

        <nav className={`sys-list ${hasPanel ? '' : 'sys-home'}`} aria-label={m.systems}>
          <ul>
            {release.systems.map((s) => (
              <li key={s.slug}><Link href={`/m4/${s.slug}`} aria-current={at.sys === s.slug ? 'page' : undefined}>{s.name}</Link></li>
            ))}
            <li><Link href="/m4/parts" aria-current={path === '/m4/parts' ? 'page' : undefined}>{m.allParts}</Link></li>
            <li><Link href="/m4/tours" aria-current={path.startsWith('/m4/tours') ? 'page' : undefined}>{m.tours}</Link></li>
          </ul>
        </nav>

        {hasPanel
          ? <Panel narrow={narrow} height={size.h} onSheet={setSheet} path={path}>{narrow && <Crumbs release={release} path={path} />}{children}</Panel>
          : <main id="text" className="intro" style={{ transition: 'opacity .4s', opacity: view.explode > 0 || view.look !== 'studio' || view.cut || view.bonnet || view.doors || view.boot || view.cam ? 0 : 1, visibility: view.explode > 0 ? 'hidden' : undefined }}>{children}</main>}

        {!(at.sys && !at.part && view.look !== 'structure') && <Legend style={narrow ? { top: 96, left: 14 } : { top: 72, left: 225 }} />}
        <Tools style={narrow ? { right: 0, bottom: hasPanel ? Math.round(size.h * Math.min(0.6, sheet)) : 0 } : { right: hasPanel ? insets.right : 0 }} narrow={narrow} />
        <footer className="notice" style={{ left: '1.25rem', bottom: '0.15rem', right: insets.right + 20 }}>{NOTICE} <Link href="/about">About</Link></footer>

        {hover && !choice && (
          <div className="hover-name" style={{ transform: `translate(${Math.min(hover.x + 16, size.w - 230)}px, ${Math.max(60, hover.y - 38)}px)`, pointerEvents: armed ? 'auto' : 'none', zIndex: 26 }}>
            {hover.front && closed && !armed ? m.openBonnet : byslug.get(hover.part)?.name}
            {armed && <button type="button" className="ml-3 min-h-9 underline" onClick={() => { const p = armed; setArmed(null); setHover(null); openPart(p.part, p.front); }}>{armed.front && closed ? m.openBonnet : m.details}</button>}
          </div>
        )}
        {choice && (
          <div className="pop" role="dialog" aria-label={m.which} style={{ left: Math.min(choice.x, size.w - 250), top: Math.min(choice.y, size.h - 280) }}>
            <p className="mb-1 text-sm text-soft">{m.which}</p>
            <ul>{choice.parts.map((p) => <li key={p}><button type="button" className="min-h-11 w-full text-left" onClick={() => openPart(p)}>{byslug.get(p)?.name}</button></li>)}</ul>
          </div>
        )}
        {opening && <button type="button" className="btn absolute right-5 bottom-24 z-30 bg-ink/70" onClick={() => { stage?.skipOpening(); endOpening(); }}>{m.skipOpening}</button>}
        {preview && <p className="absolute left-1/2 top-2 z-40 -translate-x-1/2 rounded-sm bg-mark px-3 py-1.5 text-sm text-ink">Preview with drafts. <a href="/api/preview?token=off">End preview</a></p>}
        <div role="status" className="absolute left-1/2 top-16 z-30 -translate-x-1/2 text-sm">
          {!isOnline && <p className="rounded bg-plate px-3 py-2">{m.offline}</p>}
          {error === 'load' && isOnline && <p className="flex items-center gap-3 rounded bg-plate px-3 py-2">{m.loadFailed}<button type="button" className="btn" onClick={() => { setError(null); stage?.retry(); }}>{m.retry}</button></p>}
          {error === 'lost' && <p className="flex items-center gap-3 rounded bg-plate px-3 py-2">{m.lost}<button type="button" className="btn" onClick={() => { setError(null); setStage(null); setRun((n) => n + 1); }}>{m.restart}</button></p>}
          {progress && !error && !opening && <p className="text-soft" style={{ textShadow: '0 0 6px #000' }}>{fill(m.loading, progress)}</p>}
        </div>
      </div>
    </WorkbenchContext>
  );
}

function Crumbs({ release, path }: { release: Release; path: string }) {
  const { sys, part } = place(path);
  const p = release.parts.find((x) => x.slug === part);
  const parent = p?.parent ? release.parts.find((x) => x.slug === p.parent) : null;
  const list: [string, string][] = [[release.car.short, '/m4']];
  if (sys) list.push([release.systems.find((s) => s.slug === sys)?.name ?? sys, `/m4/${sys}`]);
  if (parent) list.push([parent.name, `/m4/${parent.system}/${parent.slug}`]);
  if (p) list.push([p.name, `/m4/${p.system}/${p.slug}`]);
  if (path.startsWith('/m4/tours')) list.push([m.tours, '/m4/tours']);
  if (path === '/m4/parts') list.push([m.allParts, path]);
  if (list.length < 2) return null;
  return (
    <nav aria-label="Breadcrumb" className="min-w-0"><ol className="crumbs">
      {list.map(([name, href], i) => <li key={href}>{i === list.length - 1 ? <span aria-current="page">{name}</span> : <Link href={href}>{name}</Link>}</li>)}
    </ol></nav>
  );
}

/** Side panel on a wide screen, draggable sheet on a phone. */
function Panel({ narrow, height, onSheet, path, children }: { narrow: boolean; height: number; onSheet: (share: number) => void; path: string; children: ReactNode }) {
  const el = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const y = useRef(0);
  const full = height * 0.92;
  const stops = useMemo(() => [0, full - height * 0.46, full - 116], [full, height]);
  const [stop, setStop] = useState(1);
  const put = useCallback((v: number) => { y.current = v; el.current?.style.setProperty('--sheet', `${v}px`); }, []);
  const go = useCallback((i: number) => {
    setStop(i);
    onSheet((full - stops[i]!) / height);
    animate(y.current, stops[i]!, { type: 'spring', stiffness: 420, damping: 42, onUpdate: put });
  }, [stops, full, height, onSheet, put]);
  useLayoutEffect(() => { if (narrow) { put(stops[1]!); onSheet((full - stops[1]!) / height); } }, [narrow, stops, full, height, onSheet, put]);
  useEffect(() => { body.current?.scrollTo(0, 0); }, [path]);
  const drag = useRef<{ from: number; at: number; t: number; v: number; moved: boolean } | null>(null);
  return (
    <div ref={el} className="panel" style={{ '--sheet': '46dvh' } as CSSProperties}>
      <button type="button" className="handle" aria-label={m.sheet} aria-expanded={stop === 0}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { from: y.current, at: e.clientY, t: e.timeStamp, v: 0, moved: false }; }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const n = Math.min(stops[2]!, Math.max(0, d.from + e.clientY - d.at)); d.v = (n - y.current) / Math.max(1, e.timeStamp - d.t); d.t = e.timeStamp; if (Math.abs(e.clientY - d.at) > 5) d.moved = true; put(n); }}
        onPointerUp={() => { const d = drag.current; drag.current = null; if (!d?.moved) return; const aim = y.current + d.v * 180; go(stops.reduce((b, s, i) => (Math.abs(s - aim) < Math.abs(stops[b]! - aim) ? i : b), 0)); }}
        onClick={(e) => { if (e.detail === 0 || !drag.current) { if (Math.abs(y.current - stops[stop]!) < 6) go(stop === 1 ? 0 : 1); } }} />
      <div ref={body} className="panel-body" tabIndex={-1}><main id="text">{children}</main></div>
    </div>
  );
}
