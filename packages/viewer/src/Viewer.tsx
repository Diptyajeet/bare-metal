'use client';
import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber';
import type { Manifest } from '@bm/content';
import type { Release } from '@bm/shared';
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import * as THREE from 'three/webgpu';
import type { Insets } from './rig.ts';
import { Stage, TIERS, type Callbacks, type Tier } from './stage.ts';
import type { View } from './state.ts';

export type ViewerProps = Callbacks & {
  release: Release;
  manifest: Manifest;
  base: string;
  view: View;
  tier: Tier | 'auto';
  reduced: boolean;
  insets: Insets;
  names: boolean;
  opening: boolean;
  onReady(stage: Stage): void;
  onTier(t: Tier, ms: number): void;
};

/** Times a few complete frames, waiting for the GPU each time, and picks the best level that leaves room to spare. */
async function measure(stage: Stage, r: THREE.WebGPURenderer, frames = 9): Promise<{ tier: Tier; ms: number }> {
  const device = (r.backend as unknown as { device?: { queue: { onSubmittedWorkDone(): Promise<void> } } }).device;
  const gl = (r.backend as unknown as { gl?: WebGL2RenderingContext }).gl;
  const done = async () => {
    if (device) return device.queue.onSubmittedWorkDone();
    // reading one pixel forces WebGL to finish
    if (gl) gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
  };
  const times: number[] = [];
  stage.measuring = true;
  for (let i = 0; i < frames; i++) {
    // three.js draws its passes once per screen refresh, so a second frame within the same one would measure nothing
    await new Promise((r) => requestAnimationFrame(r));
    const t = performance.now();
    stage.frame(0.0001);
    await done();
    times.push(performance.now() - t);
  }
  stage.measuring = false;
  stage.wake();
  const ms = times.slice(3).sort((a, b) => a - b)[3] ?? 0;
  return { ms, tier: ms < 3 ? 'ultra' : ms < 6.5 ? 'high' : ms < 17 ? 'medium' : 'low' };
}

/** Tells when the graphics driver was reset, with either way of drawing. */
function watchLoss(r: THREE.WebGPURenderer, lost: () => void) {
  r.onDeviceLost = lost;
  r.domElement.addEventListener('webglcontextlost', lost);
  return () => { r.domElement.removeEventListener('webglcontextlost', lost); };
}

function Scene(p: ViewerProps & { labels: RefObject<HTMLDivElement | null> }) {
  const { gl, size, setDpr } = useThree();
  const stage = useRef<Stage | null>(null);
  const live = useRef(p);
  useLayoutEffect(() => { live.current = p; });

  useLayoutEffect(() => {
    const renderer = gl as unknown as THREE.WebGPURenderer;
    let latest: [number, number, boolean] = [0, 1, true];
    const cb: Callbacks = {
      onHover: (...a) => live.current.onHover(...a), onTap: (...a) => live.current.onTap(...a), onCamera: (...a) => live.current.onCamera(...a),
      onError: (...a) => live.current.onError(...a), onSettled: () => live.current.onSettled(),
      onProgress: (done, total, first) => {
        latest = [done, total, first];
        // the stage reports its first progress while it is still being made
        if (done === 0 || s.ready) { live.current.onProgress(...latest); return; }
        if (done !== 1) return;
        // the still picture stays until the shaders are built, so that they do not hold up the first clicks
        void (async () => {
          if (live.current.tier === 'auto') {
            const { tier, ms } = await measure(s, renderer);
            if (stage.current === s && live.current.tier === 'auto') {
              s.setTier(tier);
              setDpr(Math.min(window.devicePixelRatio, TIERS[tier].dpr));
              live.current.onTier(tier, ms);
            }
          }
          if (stage.current === s) await measure(s, renderer, 2);
          if (stage.current !== s) return;
          s.ready = true;
          live.current.onProgress(...latest);
        })();
      },
    };
    const { release, manifest, base, view, tier, reduced, labels, opening } = live.current;
    const start: Tier = tier === 'auto' ? 'medium' : tier;
    const s = new Stage({ release, manifest, base, renderer, canvas: renderer.domElement, labels: labels.current!, tier: start, reduced, callbacks: cb }, view);
    stage.current = s;
    s.onWake = () => invalidate();
    setDpr(Math.min(window.devicePixelRatio, TIERS[start].dpr));
    if (opening && !reduced) s.startOpening();
    live.current.onReady(s);
    const unwatch = watchLoss(renderer, () => live.current.onError('lost', 'The graphics driver was reset.'));
    const vis = () => { if (!document.hidden) s.wake(); };
    document.addEventListener('visibilitychange', vis);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      unwatch();
      s.dispose();
      stage.current = null;
    };
  }, [gl, setDpr]);

  useLayoutEffect(() => { stage.current?.resize(size.width, size.height); }, [size.width, size.height]);
  // a new way of drawing can need a new shader: let the pressed button appear first, then do the work
  const last = useRef(p.view);
  useEffect(() => {
    const heavy = last.current.look !== p.view.look || !last.current.cut !== !p.view.cut || last.current.sys !== p.view.sys || last.current.run !== p.view.run;
    if (!heavy) { last.current = p.view; stage.current?.apply(p.view); return; }
    let later: ReturnType<typeof setTimeout> | undefined;
    const id = requestAnimationFrame(() => { later = setTimeout(() => { last.current = live.current.view; stage.current?.apply(live.current.view); }); });
    return () => { cancelAnimationFrame(id); clearTimeout(later); };
  }, [p.view]);
  useEffect(() => { stage.current?.setInsets(p.insets); }, [p.insets]);
  useEffect(() => { stage.current?.setNames(p.names); }, [p.names]);
  useEffect(() => { stage.current?.setReduced(p.reduced); }, [p.reduced]);
  useEffect(() => {
    if (p.tier === 'auto' || !stage.current || stage.current.tier === p.tier) return;
    stage.current.setTier(p.tier);
    setDpr(Math.min(window.devicePixelRatio, TIERS[p.tier].dpr));
  }, [p.tier, setDpr]);

  // Slow frames lower the sharpness first, which nobody notices during movement.
  const slow = useRef({ sum: 0, n: 0, scale: 1 });
  useFrame((_, dt) => {
    const s = stage.current;
    if (!s || document.hidden || s.measuring) return;
    const again = s.frame(dt);
    const w = slow.current;
    if (again && dt < 0.2) {
      w.sum += dt; w.n++;
      if (w.n === 45) {
        const avg = w.sum / w.n;
        const max = Math.min(window.devicePixelRatio, TIERS[s.tier].dpr);
        const next = avg > 1 / 42 ? Math.max(0.6, w.scale - 0.15) : avg < 1 / 57 ? Math.min(1, w.scale + 0.05) : w.scale;
        if (next !== w.scale) { w.scale = next; setDpr(max * next); }
        w.sum = 0; w.n = 0;
      }
    }
    if (again) invalidate();
  }, 1);
  return null;
}

/** The whole 3D view. Give it a View and it goes there. */
export function Viewer(p: ViewerProps) {
  const labels = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  return (
    <div className="viewer" aria-hidden="true">
      <Canvas
        frameloop="demand"
        flat
        gl={async (props) => {
          const forceWebGL = new URLSearchParams(location.search).has('webgl');
          const r = new THREE.WebGPURenderer({ canvas: props.canvas as HTMLCanvasElement, antialias: true, forceWebGL, powerPreference: 'high-performance' });
          try { await r.init(); } catch (e) { setFailed(true); p.onError('lost', String(e)); throw e; }
          r.toneMapping = THREE.AgXToneMapping;
          r.toneMappingExposure = 1.15;
          r.info.autoReset = false;
          return r as never;
        }}
      >
        <Scene {...p} labels={labels} />
      </Canvas>
      <div ref={labels} className="part-labels" />
    </div>
  );
}
