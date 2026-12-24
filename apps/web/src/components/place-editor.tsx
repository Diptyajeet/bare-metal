'use client';
import dynamic from 'next/dynamic';
import { useEffect, useMemo, useState } from 'react';
import type { Manifest } from '@bm/content';
import manifestJson from '@bm/content/manifest';
import type { Part, Release, Vec3 } from '@bm/shared';
import type { Stage } from '@bm/viewer';
import { DEFAULT_VIEW, type View } from '@bm/viewer/state';
import { savePlacement } from '@/server/actions/studio';
import { Say } from './form';
import { useAction } from './use-action';

const Viewer = dynamic(() => import('@bm/viewer').then((v) => v.Viewer), { ssr: false });
const manifest = manifestJson as Manifest;
const NONE = () => {};
const INSETS = { left: 0, right: 0, top: 0, bottom: 0 };
const AXES = [['Back and front', 0], ['Up and down', 1], ['Left and right', 2]] as const;

/** Links model objects to a part, and sets where its name goes, how the camera sees it and where it flies. */
export function PlaceEditor({ release, part }: { release: Release; part: Part }) {
  const save = useAction(savePlacement);
  const [nodes, setNodes] = useState(part.nodes);
  const [explode, setExplode] = useState<Vec3>(part.explode);
  const [label, setLabel] = useState<Vec3 | null>(part.label ?? null);
  const [cam, setCam] = useState(part.view ?? null);
  const [apart, setApart] = useState(0);
  const [whole, setWhole] = useState(false);
  const [linking, setLinking] = useState(false);
  const [stage, setStage] = useState<Stage | null>(null);
  const [last, setLast] = useState<string | null>(null);
  const middle = useMemo<Vec3>(() => { const m = manifest.nodes[nodes[0] ?? '']; return m ? [0, 1, 2].map((k) => Math.round((m.min[k]! + m.max[k]!) * 500) / 1000) as Vec3 : [1.4, 0.7, 0]; }, [nodes]);
  const edited = useMemo<Release>(() => ({ ...release, parts: release.parts.map((p) => p.slug === part.slug ? { ...p, nodes, explode, label: label ?? undefined, view: cam ?? undefined } : { ...p, nodes: p.nodes.filter((n) => !nodes.includes(n)) }) }), [release, part.slug, nodes, explode, label, cam]);
  useEffect(() => { stage?.setRelease(edited); }, [stage, edited]);
  const view = useMemo<View>(() => ({ ...DEFAULT_VIEW, sys: whole ? null : part.system, part: part.slug, look: 'xray', explode: apart }), [whole, part, apart]);
  const toggle = (n: string) => setNodes((l) => (l.includes(n) ? l.filter((x) => x !== n) : [...l, n]));
  const dirty = JSON.stringify([nodes, explode, label, cam]) !== JSON.stringify([part.nodes, part.explode, part.label ?? null, part.view ?? null]);
  const sliders = (value: Vec3, set: (v: Vec3) => void, lo: number, hi: number, what: string) => AXES.map(([name, k]) => (
    <label key={name} className="grid grid-cols-[8rem_1fr_4.5rem] items-center gap-3 text-sm">{name}<input type="range" min={lo} max={hi} step={0.01} value={value[k]} aria-label={`${what}: ${name}`} onChange={(e) => set(value.map((x, i) => (i === k ? +e.target.value : x)) as Vec3)} /><span className="text-right text-soft">{value[k].toFixed(2)} m</span></label>
  ));
  return (
    <div className="space-y-6">
      <div className="relative h-[420px] overflow-hidden border border-line" data-testid="editor">
        <Viewer release={release} manifest={manifest} base={process.env.NEXT_PUBLIC_ASSET_BASE || '/packages'} view={view} tier="medium" reduced insets={INSETS} names opening={false}
          onReady={(x) => { setStage(x); (window as unknown as { stage: Stage }).stage = x; }} onTier={NONE} onHover={NONE} onCamera={NONE} onProgress={NONE} onError={NONE} onSettled={NONE}
          onTap={(h) => { if (!h.node) return; setLast(h.node); if (linking) toggle(h.node); }} />
        <div className="absolute left-3 top-3 flex gap-2"><button type="button" className="btn bg-ink/80" aria-pressed={whole} onClick={() => setWhole(!whole)}>{whole ? 'Show its system' : 'Show the whole car'}</button></div>
        {last && <p className="absolute bottom-2 left-3 text-sm text-soft">Clicked: <span className="font-mono">{last}</span>, now part of {edited.parts.find((p) => p.nodes.includes(last))?.name ?? 'nothing'}</p>}
      </div>
      <fieldset><legend className="narrow mb-2">Model objects</legend>
        <p className="mb-2 text-sm text-soft">Everything listed here lights up when a visitor opens this part.</p>
        <ul className="flex flex-wrap gap-2">{nodes.map((n) => <li key={n} className="flex items-center gap-1 border border-line pl-2 font-mono text-sm">{n}<button type="button" className="min-h-8 min-w-8" aria-label={`Unlink ${n}`} onClick={() => toggle(n)}>×</button></li>)}{!nodes.length && <li className="text-bad">None. A part without an object cannot be published.</li>}</ul>
        <div className="mt-3 flex flex-wrap items-center gap-3"><button type="button" className="btn" aria-pressed={linking} onClick={() => setLinking(!linking)}>{linking ? 'Stop linking' : 'Link by clicking the model'}</button>
          <label className="text-sm">or by name <select className="field !inline-block !w-auto" value="" onChange={(e) => e.target.value && toggle(e.target.value)}><option value="">Choose</option>{Object.keys(manifest.nodes).filter((n) => !nodes.includes(n)).sort().map((n) => <option key={n}>{n}</option>)}</select></label></div>
      </fieldset>
      <fieldset className="space-y-1"><legend className="narrow mb-1">Movement when taken apart</legend>{sliders(explode, setExplode, -2, 2, 'Movement')}<label className="grid grid-cols-[8rem_1fr_4.5rem] items-center gap-3 text-sm text-mark">Try it<input type="range" min={0} max={1} step={0.01} value={apart} aria-label="Try the movement" onChange={(e) => setApart(+e.target.value)} /><span className="text-right">{Math.round(apart * 100)}%</span></label></fieldset>
      <fieldset className="space-y-1"><legend className="narrow mb-1">Name in the picture</legend>{label ? <>{sliders(label, setLabel, -1.2, 4.2, 'Name')}<button type="button" className="btn mt-2" onClick={() => setLabel(null)}>Back to the middle of the part</button></> : <div className="flex items-center gap-3 text-sm text-soft">In the middle of the part.<button type="button" className="btn" onClick={() => setLabel(middle)}>Move it</button></div>}</fieldset>
      <fieldset><legend className="narrow mb-1">Camera</legend><div className="flex flex-wrap items-center gap-3 text-sm text-soft"><button type="button" className="btn" disabled={!stage} onClick={() => { const c = stage?.cameraFor(part.slug); if (c) setCam(c); }}>Use the camera as it is now</button>{cam ? `Direction ${cam.dir.map((x) => x.toFixed(2)).join(', ')}. Distance ${cam.zoom} times the part.` : 'The usual view of this system.'}</div></fieldset>
      <div className="flex items-center gap-3"><button type="button" className="btn btn-main" disabled={!dirty || save.busy} onClick={() => save.go({ slug: part.slug, nodes, explode, view: cam, label })}>Save placement as draft</button><Say error={save.error} ok={save.saved ? 'Saved as draft' : null} /></div>
    </div>
  );
}
