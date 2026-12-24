import type { Manifest } from '@bm/content';
import { firingFrequency } from '@bm/engine-sim';
import type { Release, Vec3 } from '@bm/shared';
import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { bloom } from 'three/addons/tsl/display/BloomNode.js';
import { ao } from 'three/addons/tsl/display/GTAONode.js';
import { SLOW } from './constants.ts';
import { FlowLayer } from './flows.ts';
import { flowKinds } from './flow-style.ts';
import { INTERNAL, boundsOf, buildSlots, createLayout, inFocus, neededPackages, type Slot, type Target } from './layout.ts';
import { COLS, StyleTable, createBackdrop, createEnvironment, createFloor, createMaterials, createUniforms } from './materials.ts';
import { buildMeshes, loadPackage, type Built } from './model.ts';
import { REST, outputDegrees, poseSlot, wheelDegrees, type Pose } from './motion.ts';
import { Rig, type Insets } from './rig.ts';
import { PAINTS, WHEELS, type Cam, type View } from './state.ts';

export type Tier = 'low' | 'medium' | 'high' | 'ultra';
export const TIERS: Record<Tier, { dpr: number; reflection: number; bloom: boolean; ao: boolean }> = {
  low: { dpr: 1, reflection: 0, bloom: false, ao: false },
  medium: { dpr: 1.25, reflection: 0.35, bloom: false, ao: false },
  high: { dpr: 1.75, reflection: 0.5, bloom: true, ao: true },
  ultra: { dpr: 2, reflection: 1, bloom: true, ao: true },
};

/** Where each system is best seen from. */
const SYSTEM_VIEW: Record<string, { dir: Vec3; zoom?: number }> = {
  engine: { dir: [-0.72, 0.42, -0.85] }, cooling: { dir: [-0.8, 0.55, 0.62] }, 'air-exhaust': { dir: [-0.35, 0.55, -0.85] }, drivetrain: { dir: [-0.45, 0.5, -0.85] },
  suspension: { dir: [-0.62, 0.42, -0.75] }, brakes: { dir: [-0.62, 0.3, -0.8] }, body: { dir: [-0.62, 0.3, -0.8] }, aero: { dir: [-0.75, 0.2, -0.6] }, electronics: { dir: [-0.4, 0.75, -0.75] }, cabin: { dir: [-0.5, 0.7, -0.7] },
};
const HOME: Cam = { target: [1.12, 0.66, 0], theta: -2.22, phi: 1.497, radius: 9.6 };
const ENGINE_RUN: Vec3 = [-0.42, 0.3, 0.9];

export type HitList = { parts: string[]; /** The thing touched lies at the front of the car. */ front: boolean; /** False when the finger only came near something. */ exact: boolean; /** The object in the model file. */ node: string | null; x: number; y: number; touch: boolean };
export type Callbacks = {
  onHover(part: string | null, x: number, y: number, front: boolean): void;
  onTap(hit: HitList): void;
  onCamera(cam: Cam): void;
  onProgress(done: number, total: number, first: boolean): void;
  onError(kind: 'load' | 'lost', message: string): void;
  onSettled(): void;
};
type Options = { release: Release; manifest: Manifest; base: string; renderer: THREE.WebGPURenderer; canvas: HTMLElement; labels: HTMLElement; tier: Tier; reduced: boolean; callbacks: Callbacks };

const ease = (a: number, b: number, k: number, dt: number) => (Math.abs(a - b) < 0.0004 ? b : b + (a - b) * Math.exp(-k * dt));

/** Owns the 3D scene. React tells it what the view should be; it moves there by itself. */
export class Stage {
  readonly scene = new THREE.Scene();
  readonly rig = new Rig();
  readonly u = createUniforms();
  readonly slots: Slot[];
  private pickScene = new THREE.Scene();
  private pickTarget = new THREE.RenderTarget(1, 1, { depthBuffer: true });
  private table: StyleTable;
  private mats: ReturnType<typeof createMaterials>;
  private layout: ReturnType<typeof createLayout>;
  private targets: Target[];
  private shown: Target[];
  private view: View;
  private built = new Map<string, Built>();
  private loading = new Map<string, Promise<void>>();
  private abort = new AbortController();
  private flows = new FlowLayer();
  private pose: Pose = { ...REST };
  private spinDeg = 40;
  private speed = 0;
  private wheelTurn = 0;
  private outTurn = 0;
  private clock = 0;
  private dirty = true;
  private pipeline: THREE.RenderPipeline | null = null;
  private aoAmount = (TSL as unknown as Record<string, (n: number) => { value: number }>)['uniform']!(1);
  private floor: THREE.Mesh | null = null;
  private hover: string | null = null;
  private hoverAt: { x: number; y: number } | null = null;
  private picking = false;
  private opening: { t: number } | null = null;
  private labelEls = new Map<string, HTMLElement>();
  private partNames: Map<string, string>;
  private tint = new THREE.Color();
  private disposed = false;
  private settled = false;
  private names = false;
  private size = { w: 1, h: 1 };
  private capSide = false;
  private ranges = new Map<string, [number, number]>();
  onWake = () => {};
  stats = { frames: 0 };
  /** Set while frames are being timed, so that no other frame gets in between. */
  measuring = false;

  constructor(private o: Options, view: View) {
    this.slots = buildSlots(o.release, o.manifest);
    this.layout = createLayout(o.release, this.slots);
    this.table = new StyleTable(this.slots.length);
    this.mats = createMaterials(this.table, this.u);
    this.view = view;
    this.targets = this.layout(view);
    this.shown = structuredClone(this.targets);
    this.slots.forEach((s, i) => { const r = this.ranges.get(s.pkg); if (r) r[1] = i + 1; else this.ranges.set(s.pkg, [i, i + 1]); });
    this.partNames = new Map(o.release.parts.map((p) => [p.slug, p.name]));
    this.scene.matrixAutoUpdate = false;
    this.scene.add(this.flows.group);
    (this.scene as unknown as { backgroundNode: unknown }).backgroundNode = createBackdrop(this.u);
    const pm = new THREE.PMREMGenerator(o.renderer);
    const env = createEnvironment();
    this.scene.environment = pm.fromScene(env, 0.012).texture;
    env.traverse((x) => { const m = x as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
    pm.dispose();
    this.setTier(o.tier);
    this.rig.attach(o.canvas);
    this.rig.onWake = () => this.wake();
    this.rig.onUser = (c) => { this.view = { ...this.view, cam: c }; o.callbacks.onCamera(c); };
    this.rig.onHover = (x, y) => { this.hoverAt = { x, y }; void this.pollHover(); };
    this.rig.onLeave = () => { this.hoverAt = null; this.setHover(null, 0, 0); };
    this.rig.onTap = (x, y, touch) => void this.tap(x, y, touch);
    this.rig.goTo(HOME);
    this.rig.now = structuredClone(HOME);
    this.apply(view, true);
  }

  /** Shows edited content at once, without loading anything again. Used by the content studio. */
  setRelease(r: Release) {
    this.o.release = r;
    const next = buildSlots(r, this.o.manifest);
    this.slots.forEach((s, i) => { s.part = next[i]!.part; s.system = next[i]!.system; });
    this.layout = createLayout(r, this.slots);
    this.targets = this.layout(this.view);
    this.partNames = new Map(r.parts.map((p) => [p.slug, p.name]));
    this.labelEls.forEach((e) => e.remove());
    this.labelEls.clear();
    this.wake();
  }

  wake() { this.dirty = true; this.settled = false; this.onWake(); }

  /** Moves everything towards a new view. Safe to call at any time, also halfway through a movement. */
  apply(view: View, first = false) {
    const old = this.view;
    this.view = view;
    this.targets = this.layout(view);
    const p = PAINTS[view.paint];
    (this.u.paint as unknown as { value: THREE.Color }).value.setHex(p.color);
    (this.u.flake as unknown as { value: number }).value = p.flake;
    if (!view.run) this.spinDeg = first || old.deg !== view.deg ? view.deg : this.spinDeg;
    this.aim(view, old, first);
    void this.ensure(neededPackages(view));
    this.wake();
  }
  private aim(v: View, old: View, first: boolean) {
    if (v.cam) { if (first || JSON.stringify(v.cam) !== JSON.stringify(old.cam)) this.rig.goTo(v.cam); return; }
    const placeChanged = first || v.sys !== old.sys || v.part !== old.part || v.run !== old.run || v.bonnet !== old.bonnet || v.boot !== old.boot || (old.cam && !v.cam);
    if (!placeChanged && v.explode === old.explode) return;
    const samePlace = !first && v.sys === old.sys && v.part === old.part && v.run === old.run;
    const speed = samePlace ? 6 : 3.0;
    // a running engine is shown whole, from its open side, also when one part of it is chosen
    const running = v.run && v.sys === 'engine';
    if (v.part && !running) {
      const p = this.o.release.parts.find((x) => x.slug === v.part);
      if (!p) return;
      const dir = (p.view?.dir ?? SYSTEM_VIEW[p.system]?.dir ?? [-0.6, 0.4, -0.8]) as Vec3;
      const b = boundsOf(this.slots, this.targets, (s) => s.part === p.slug && (s.side === 0 || s.side === Math.sign(dir[2])));
      if (b) this.rig.frame(b, samePlace ? null : dir, p.view?.zoom ?? 1.9, speed);
      return;
    }
    if (!v.sys) {
      if (v.explode > 0) { const b = boundsOf(this.slots, this.targets, (_, t) => t.solid + t.ghost > 0.3); if (b) this.rig.frame(b, samePlace && old.explode > 0 ? null : [-0.72, 0.42, -0.8], 0.9, speed); }
      else if (v.bonnet && !old.bonnet) this.rig.goTo({ target: [0.1, 0.75, 0], theta: -2.2, phi: 1.12, radius: 6.4 });
      else if (v.boot && !old.boot) this.rig.goTo({ target: [3.1, 0.7, 0], theta: 2.3, phi: 1.12, radius: 6 });
      else if (!samePlace || old.explode > 0 || old.cam) this.rig.goTo(HOME);
      return;
    }
    const whole = v.sys !== 'engine' && v.explode < 0.02;
    const b = boundsOf(this.slots, this.targets, (s, t) => inFocus(v.sys, s) && t.solid + t.ghost > 0.02 && (v.sys !== 'engine' || s.system === 'engine' || v.explode < 0.02));
    const open = v.cut?.axis === 'z' && v.cut.flip ? [ENGINE_RUN[0], ENGINE_RUN[1], -ENGINE_RUN[2]] as Vec3 : ENGINE_RUN;
    if (b) this.rig.frame(b, samePlace ? null : running ? open : SYSTEM_VIEW[v.sys]?.dir ?? null, running ? 0.95 : whole ? 1.12 : 1, speed);
  }

  /** The present camera, written the way a part stores it: a direction, and a distance as a multiple of the part's size. */
  cameraFor(part: string): { dir: Vec3; zoom: number } | null {
    const g = structuredClone(this.rig.goal);
    const dir: Vec3 = [Math.sin(g.phi) * Math.sin(g.theta), Math.cos(g.phi), Math.sin(g.phi) * Math.cos(g.theta)];
    const b = boundsOf(this.slots, this.targets, (s) => s.part === part && (s.side === 0 || s.side === Math.sign(dir[2])));
    if (!b) return null;
    this.rig.frame(b, null, 1);
    const one = this.rig.goal.radius;
    this.rig.goal = g;
    const round = (v: number, d: number) => Math.round(v * d) / d + 0;
    return { dir: dir.map((x) => round(x, 1000)) as Vec3, zoom: round(Math.min(12, Math.max(0.3, g.radius / one)), 100) };
  }

  private async ensure(pkgs: string[]) {
    const missing = pkgs.filter((p) => !this.built.has(p));
    if (!missing.length) return;
    const first = this.built.size === 0;
    // the body comes first, so there is something to see as early as possible
    const queue = first ? [['body'], missing.filter((p) => p !== 'body')] : [missing];
    let done = 0;
    this.o.callbacks.onProgress(0, missing.length, first);
    for (const group of queue) await Promise.all(group.map((p) => this.load(p).then(() => { if (!this.disposed) this.o.callbacks.onProgress(++done, missing.length, first); })));
  }
  private load(pkg: string) {
    let job = this.loading.get(pkg);
    if (job) return job;
    const info = this.o.manifest.packages[pkg]!;
    job = loadPackage(`${this.o.base}/${info.file}`, pkg, this.slots, this.abort.signal).then((model) => {
      if (this.disposed) { model.geometries.forEach((g) => g.geometry.dispose()); return; }
      const b = buildMeshes(pkg, model, this.mats);
      this.built.set(pkg, b);
      this.scene.add(...b.solid, ...b.ghost);
      this.pickScene.add(...b.pick);
      this.slots.forEach((s, i) => { if (s.pkg === pkg) { this.shown[i]!.solid = 0; this.shown[i]!.ghost = 0; } });
      this.wake();
    }).catch((e: unknown) => {
      this.loading.delete(pkg);
      if (!this.disposed) this.o.callbacks.onError('load', e instanceof Error ? e.message : String(e));
    });
    this.loading.set(pkg, job);
    return job;
  }
  /** Loads the rest quietly once the first view is ready. */
  preload() { return this.ensure(Object.keys(this.o.manifest.packages)); }
  retry() { void this.ensure(neededPackages(this.view)); }

  startOpening() {
    this.opening = { t: 0 };
    this.set('base', 0.0);
    this.rig.now = { target: [1.1, 0.55, 0], theta: -2.05, phi: 1.5, radius: 9.6 };
    this.rig.goTo(HOME, 0.75);
    this.wake();
  }
  skipOpening() { if (this.opening) { this.opening = null; this.rig.goTo(this.view.cam ?? HOME); this.wake(); } }
  get isOpening() { return !!this.opening; }

  setTier(tier: Tier) {
    const q = TIERS[tier];
    this.o.tier = tier;
    this.pipeline?.dispose();
    this.pipeline = null;
    if (this.floor) { this.scene.remove(this.floor); this.floor.geometry.dispose(); (this.floor.material as THREE.Material).dispose(); this.floor.userData['mirror']?.removeFromParent(); (this.floor.userData['node'] as { dispose?: () => void } | undefined)?.dispose?.(); }
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const T = TSL as Record<string, any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let mirror: any = null;
    if (q.reflection) {
      mirror = T['reflector']({ resolutionScale: q.reflection, generateMipmaps: false });
      mirror.target.rotateX(-Math.PI / 2);
      this.scene.add(mirror.target);
    }
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), createFloor(this.u, mirror));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.renderOrder = -1;
    this.floor.userData['mirror'] = mirror?.target;
    this.floor.userData['node'] = mirror;
    this.scene.add(this.floor);
    if (q.bloom || q.ao) {
      const cam = this.rig.camera;
      this.pipeline = new THREE.RenderPipeline(this.o.renderer);
      const main = T['pass'](this.scene, cam, { samples: 4 });
      if (q.ao) {
        const pre = T['pass'](this.scene, cam);
        pre.transparent = false;
        pre.setMRT(T['mrt']({ output: T['normalView'] }));
        const occ = ao(pre.getTextureNode('depth'), pre.getTextureNode(), cam);
        occ.radius.value = 0.09;
        occ.resolutionScale = 0.5;
        main.contextNode = T['builtinAOContext'](T['mix'](1, occ.getTextureNode().sample(T['screenUV']).r, this.aoAmount));
      }
      const c = main.getTextureNode();
      this.pipeline.outputNode = q.bloom ? c.add(bloom(c, 0.12, 0.35, 1.1)) : c;
    }
    this.wake();
  }
  get tier() { return this.o.tier; }
  setReduced(r: boolean) { this.o.reduced = r; }
  setInsets(i: Insets) {
    if (JSON.stringify(i) === JSON.stringify(this.rig.insets)) return;
    this.rig.insets = i;
    if (!this.view.cam && (this.view.sys || this.view.part)) this.aim({ ...this.view }, { ...this.view, run: !this.view.run }, false);
    this.wake();
  }
  setNames(on: boolean) { this.names = on; this.wake(); }
  resize(w: number, h: number) {
    const was = this.size;
    this.size = { w, h };
    this.rig.resize(w, h);
    const portrait = w / h < 0.9;
    HOME.radius = portrait ? 15.5 : w / h < 1.4 ? 11.2 : 9.6;
    HOME.theta = portrait ? -1.98 : -2.22;
    HOME.target = portrait ? [1.2, 1.0, 0] : [1.12, 0.66, 0];
    if (was.w === 1) { this.rig.now = structuredClone(this.view.cam ?? HOME); }
    if (!this.view.cam) this.aim(this.view, { ...this.view, run: !this.view.run }, false);
    this.wake();
  }

  private set(k: 'base' | 'band' | 'floor' | 'shadow' | 'lights' | 'cutOn', v: number) { (this.u[k] as unknown as { value: number }).value = v; }
  private get(k: 'base' | 'floor' | 'shadow' | 'lights') { return (this.u[k] as unknown as { value: number }).value; }

  /** Advances everything by dt seconds and draws. Returns true if another frame is needed. */
  frame(dtRaw: number): boolean {
    const dt = Math.min(0.05, dtRaw);
    const v = this.view;
    const still = this.o.reduced;
    let busy = this.rig.update(dt, still);

    // opening: a band of light crosses the car, then the lights come up
    if (this.opening) {
      if (this.built.has('body')) this.opening.t += dt;
      const t = this.opening.t;
      const k = Math.min(1, t / 2.6);
      (this.u.band as unknown as { value: number }).value = -1.6 + 6.6 * (k * k * (3 - 2 * k));
      this.set('base', Math.pow(Math.min(1, Math.max(0, (t - 1.55) / 2.1)), 2));
      if (t > 3.9) { this.opening = null; }
      busy = true;
    } else {
      const b = ease(this.get('base'), 1, 3, dt);
      if (b !== this.get('base')) { this.set('base', b); busy = true; }
    }

    // engine and mechanisms
    const want = v.run ? (v.rpm * 6) / SLOW : 0;
    this.speed = still ? want : ease(this.speed, want, 2.2, dt);
    if (this.speed > 0.05) busy = true;
    this.clock += dt;
    this.spinDeg = (this.spinDeg + this.speed * dt) % 72000;
    const pose = this.pose;
    pose.deg = this.spinDeg;
    if (v.gear) { this.outTurn += outputDegrees(this.speed * dt, v.gear); this.wheelTurn += wheelDegrees(this.speed * dt, v.gear); }
    if (v.act === 'brake') { this.wheelTurn += dt * 260 * Math.max(0, Math.cos((this.clock % 4) * (Math.PI / 4))) ; }
    pose.output = this.outTurn; pose.wheel = this.wheelTurn;
    pose.turbo += this.speed * dt * (2.5 + 5 * v.throttle);
    pose.fan += dt * (v.sys === 'cooling' && v.flow ? 220 : this.speed * 0.4);
    if (v.sys === 'cooling' && v.flow) busy = true;
    const to = (k: keyof Pose, x: number, rate = 5) => { const n = still ? x : ease(pose[k], x, rate, dt); if (n !== pose[k]) { pose[k] = n; busy = true; } };
    to('throttle', v.run ? 0.35 + v.throttle * 0.65 : 0);
    to('liftScale', v.run ? 0.25 + 0.75 * v.throttle : 1);
    to('bonnet', (v.bonnet || (v.sys === 'engine' && v.explode < 0.02)) ? 1 : 0, 3.4);
    to('doors', v.doors ? 1 : 0, 3.4);
    to('boot', v.boot ? 1 : 0, 3.4);
    const wave = Math.sin(this.clock * 1.9);
    to('steer', v.act === 'steer' ? wave : 0, 8);
    to('bounceF', v.act === 'bounce' ? Math.sin(this.clock * 3.1) * 0.03 : 0, 12);
    to('bounceR', v.act === 'bounce' ? Math.sin(this.clock * 3.1 - 1.1) * 0.03 : 0, 12);
    to('clamp', v.act === 'brake' ? (this.clock % 4 < 2.2 ? 1 : 0) : 0, 9);
    to('flap', v.act === 'flaps' ? (wave > 0 ? 1 : 0) : 0, 5);
    if (v.act) busy = true;

    // how every object looks and where it stands
    const T = this.table.data;
    const m = new Float64Array(12);
    const wheelTint = this.tint.setHex(WHEELS[v.wheels].color);
    const [wr, wg, wb] = [wheelTint.r, wheelTint.g, wheelTint.b];
    const links = v.act === 'trace' && v.part ? [v.part, ...(this.o.release.parts.find((p) => p.slug === v.part)?.links ?? [])] : null;
    const lit = links ? links[Math.floor(this.clock / 0.9) % links.length] : null;
    const [kMove, kLook] = still ? [1e6, 1e6] : [4.2, 6.5];
    let ghosts = 0;
    let skin = 0;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i]!;
      const a = this.shown[i]!;
      const b = this.targets[i]!;
      for (let k = 0; k < 3; k++) { const n = ease(a.offset[k]!, b.offset[k]!, kMove, dt); if (n !== a.offset[k]) { a.offset[k] = n; busy = true; } }
      const glow = Math.max(b.glow * (links ? 0 : 0.55), s.part && s.part === this.hover ? 0.8 : 0, lit && s.part === lit ? 1.2 : 0);
      const solid = lit && s.part === lit ? 1 : b.solid;
      const dim = lit && s.part === lit ? 0 : b.dim;
      for (const [k, x] of [['solid', solid], ['ghost', b.ghost], ['dim', dim], ['glow', glow]] as const) { const n = ease(a[k], x, kLook, dt); if (n !== a[k]) { a[k] = n; busy = true; } }
      poseSlot(m, s, pose);
      const o = i * COLS * 4;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) T[o + r * 4 + c] = m[r * 4 + c]! + (c === 3 ? a.offset[r]! : 0);
      T[o + 12] = a.solid; T[o + 13] = a.ghost; T[o + 14] = a.dim; T[o + 15] = a.glow;
      const isWheel = s.node.startsWith('wheel_') && s.node.length === 8;
      if (b.tint !== null) { const c = this.tint.setHex(b.tint); T.set([c.r, c.g, c.b, 0.9], o + 16); }
      else if (isWheel) T.set([wr, wg, wb, 0.88], o + 16);
      else T.set([0, 0, 0, 0], o + 16);
      T[o + 20] = b.cut;
      T[o + 21] = b.pattern;
      if (a.ghost > 0.02) ghosts++;
      if (s.part === 'wheels' && s.node.startsWith('tyre')) skin = Math.max(skin, a.solid * (1 - Math.min(1, Math.abs(a.offset[2]!) * 4)));
    }
    this.table.texture.needsUpdate = true;

    // floor, contact shadow, lights
    const technical = v.look !== 'studio' || !!v.sys || v.explode > 0.02;
    for (const [k, x, r] of [['floor', technical ? 0 : 1, 3], ['shadow', skin, 8], ['lights', v.lights ? 1 : 0, 5]] as const) { const n = still ? x : ease(this.get(k), x, r, dt); if (n !== this.get(k)) { this.set(k, n); busy = true; } }
    const fl = this.get('floor');
    this.floor!.visible = fl > 0.004;
    this.aoAmount.value = ghosts > 12 ? 0 : 1;

    // cut plane, eased so that it slides in from outside
    const cutU = (this.u.cut as unknown as { value: THREE.Vector4 }).value;
    if (v.cut) {
      const sg = v.cut.flip ? -1 : 1;
      const n = v.cut.axis === 'x' ? [sg, 0, 0] : v.cut.axis === 'y' ? [0, sg, 0] : [0, 0, sg];
      const lift = v.cut.axis === 'y' && v.sys === 'engine' ? 0.22 : 0;
      const d = sg * (v.cut.at + lift);
      if (cutU.x !== n[0] || cutU.y !== n[1] || cutU.z !== n[2] || !this.capSide) cutU.set(n[0]!, n[1]!, n[2]!, d + 0.45);
      const w = still ? d : ease(cutU.w, d, 5, dt);
      if (w !== cutU.w) { cutU.w = w; busy = true; }
      this.setCaps(true);
    } else if (this.capSide) {
      const w = cutU.w + dt * 1.6;
      cutU.w = w;
      busy = true;
      if (still || w > 1.2) { this.setCaps(false); cutU.w = 99; }
    }

    // fluids
    const kinds = flowKinds(v, this.o.release);
    const eng = this.slots.findIndex((s) => s.node === 'block');
    const guide = this.slots.findIndex((s) => s.node === 'chain_guides');
    const offs = this.shown[eng]!.offset;
    this.flows.group.position.set(0, v.sys === 'engine' ? offs[1]! : 0, 0);
    const apart = v.explode > 0.04;
    this.flows.update(apart ? [] : kinds, {
      dt, speed: v.run ? 0.6 + (v.rpm / 3000) * (0.6 + v.throttle) : 1, deg: this.spinDeg, engineRuns: v.run, limit: v.sys === 'engine' ? [-0.42, 0.72] : [-9, 99],
      gas: v.sys === 'engine' && v.run && !apart ? 1 : 0, paused: false,
      chain: { on: this.built.has('engine') && this.shown[guide]!.solid > 0.5, x: this.shown[guide]!.offset[0], y: this.shown[guide]!.offset[1]! - this.flows.group.position.y },
    });
    if (kinds.length && !apart) busy = true;

    for (const [pkg, b] of this.built) {
      const r = this.ranges.get(pkg)!;
      let [solid, ghost] = [false, false];
      for (let i = r[0]; i < r[1]; i++) { if (this.shown[i]!.solid > 0.004) solid = true; if (this.shown[i]!.ghost > 0.004) ghost = true; }
      b.solid.forEach((x) => (x.visible = solid));
      b.ghost.forEach((x) => (x.visible = ghost));
    }
    this.updateLabels();
    this.o.renderer.info.reset();
    if (this.pipeline) this.pipeline.render();
    else this.o.renderer.render(this.scene, this.rig.camera);
    this.stats.frames++;
    const again = busy || this.dirty;
    this.dirty = false;
    if (!again && !this.settled) { this.settled = true; this.o.callbacks.onSettled(); if (this.built.size === Object.keys(this.o.manifest.packages).length) void this.warm(); }
    return again;
  }
  private setCaps(on: boolean) {
    if (this.capSide === on) return;
    this.capSide = on;
    this.set('cutOn', on ? 1 : 0);
    for (const k of ['tech', 'paint', 'carbon'] as const) { this.mats.solid[k].side = on ? THREE.DoubleSide : THREE.FrontSide; this.mats.solid[k].needsUpdate = true; }
  }

  private warmed = false;
  /** Prepares the shaders for cutting while nobody is waiting, one at a time. Otherwise the first cut would stop the page for a quarter of a second. */
  private async warm() {
    if (this.warmed) return;
    this.warmed = true;
    const idle = () => new Promise<void>((r) => { if (typeof requestIdleCallback === 'function') requestIdleCallback(() => r(), { timeout: 2000 }); else setTimeout(r, 200); });
    for (const k of ['tech', 'paint', 'carbon'] as const) {
      await idle();
      if (this.disposed || this.capSide) return;
      this.mats.solid[k].side = THREE.DoubleSide; this.mats.solid[k].needsUpdate = true;
      this.wake();
      await new Promise((r) => setTimeout(r, 60));
      if (this.disposed || this.capSide) return;
      this.mats.solid[k].side = THREE.FrontSide; this.mats.solid[k].needsUpdate = true;
    }
    this.wake();
  }

  /** Draws object numbers into a tiny image under the finger. Finds small parts without testing a million triangles. */
  private async pickAt(x: number, y: number, r: number): Promise<{ parts: string[]; exact: boolean; front: boolean; node: string | null }> {
    const k = r * 2 + 1;
    const cam = this.rig.camera.clone();
    const v = this.rig.camera.view!;
    cam.setViewOffset(v.fullWidth, v.fullHeight, v.offsetX + x - r, v.offsetY + y - r, k, k);
    const rend = this.o.renderer;
    this.pickTarget.setSize(k, k);
    for (const ghosts of [0, 1]) {
      this.mats.pickGhost.value = ghosts;
      const [tone, col] = [rend.toneMapping, new THREE.Color()];
      const alpha = rend.getClearAlpha();
      rend.getClearColor(col as never);
      rend.toneMapping = THREE.NoToneMapping;
      rend.setRenderTarget(this.pickTarget);
      rend.setClearColor(0x000000, 0);
      rend.render(this.pickScene, cam);
      rend.setRenderTarget(null);
      rend.setClearColor(col, alpha);
      rend.toneMapping = tone;
      const px = (await rend.readRenderTargetPixelsAsync(this.pickTarget, 0, 0, k, k)) as Uint8Array;
      const row = Math.round(px.length / k);
      const near = new Map<string, number>();
      let front = false;
      let node: string | null = null;
      let closest = 1e9;
      for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
        const at = j * row + i * 4;
        const id = px[at]! + px[at + 1]! * 256 - 1;
        const slot = id >= 0 ? this.slots[id] : undefined;
        if (!slot) continue;
        const part = slot.part;
        const d = Math.hypot(i - r, j - r);
        if (d < (near.get(part) ?? 1e9)) near.set(part, d);
        if (d < closest) { closest = d; node = slot.node; front = slot.max[0] < 0.75 && part !== 'wheels'; }
      }
      if (near.size) { const l = [...near].filter(([p]) => p).sort((a, b) => a[1] - b[1]); return { parts: l.map(([p]) => p), exact: (l[0]?.[1] ?? 0) < 3, front, node }; }
    }
    return { parts: [], exact: false, front: false, node: null };
  }
  private async pollHover() {
    if (this.picking || !this.hoverAt || this.rig.held || this.opening) return;
    this.picking = true;
    const { x, y } = this.hoverAt;
    try {
      const hit = await this.pickAt(x, y, 1);
      if (!this.disposed && !this.rig.held) this.setHover(hit.parts[0] ?? null, x, y, hit.front);
    } finally { this.picking = false; }
    if (this.hoverAt && (this.hoverAt.x !== x || this.hoverAt.y !== y)) setTimeout(() => void this.pollHover(), 40);
  }
  private setHover(part: string | null, x: number, y: number, front = false) {
    if (part !== this.hover) { this.hover = part; this.wake(); }
    this.o.canvas.style.cursor = part ? 'pointer' : 'grab';
    this.o.callbacks.onHover(part, x, y, front);
  }
  highlight(part: string | null) { if (this.hover !== part) { this.hover = part; this.wake(); } }
  private async tap(x: number, y: number, touch: boolean) {
    if (this.opening) { this.skipOpening(); return; }
    const hit = await this.pickAt(x, y, touch ? 14 : 2);
    if (!this.disposed) this.o.callbacks.onTap({ ...hit, x, y, touch });
  }

  /** Names beside the parts. Plain HTML, moved without React. */
  private updateLabels() {
    const v = this.view;
    const on = this.names && !this.opening;
    const list: { slug: string; x: number; y: number; rank: number }[] = [];
    if (on) {
      const best = new Map<string, { n: number; x: number; y: number; z: number; size: number }>();
      this.slots.forEach((s, i) => {
        const a = this.shown[i]!;
        if (!s.part || a.solid < 0.5 || (v.sys && !inFocus(v.sys, s)) || s.side < 0 || s.index > 0 || (INTERNAL.has(s.part) && !v.cut && v.explode < 0.25 && v.look !== 'xray')) return;
        const b = best.get(s.part) ?? { n: 0, x: 0, y: 0, z: 0, size: 0 };
        b.x += (s.min[0] + s.max[0]) / 2 + a.offset[0]; b.y += (s.min[1] + s.max[1]) / 2 + a.offset[1]!; b.z += (s.min[2] + s.max[2]) / 2 + a.offset[2]!;
        b.size = Math.max(b.size, s.max[0] - s.min[0] + s.max[1] - s.min[1]);
        b.n++;
        best.set(s.part, b);
      });
      for (const p of this.o.release.parts) { const b = p.label && best.get(p.slug); if (b) { b.n = 1; [b.x, b.y, b.z] = p.label!; } }
      const p = new THREE.Vector3();
      for (const [slug, b] of best) {
        p.set(b.x / b.n, b.y / b.n, b.z / b.n).project(this.rig.camera);
        if (p.z > 1) continue;
        list.push({ slug, x: (p.x * 0.5 + 0.5) * this.size.w, y: (0.5 - p.y * 0.5) * this.size.h, rank: (slug === v.part ? 100 : 0) + b.size });
      }
      list.sort((a, b) => b.rank - a.rank);
    }
    // with one part chosen, only its connections are named: its own name stands beside the picture already
    const chosen = v.part ? this.o.release.parts.find((p) => p.slug === v.part) : undefined;
    if (chosen) { const keep = new Set(chosen.links); for (let i = list.length; i--;) if (!keep.has(list[i]!.slug)) list.splice(i, 1); }
    const placed: { x: number; y: number; w: number }[] = [];
    const max = this.size.w < 700 ? 6 : 16;
    const ins = this.rig.insets;
    const used = new Set<string>();
    for (const l of list) {
      if (placed.length >= max) break;
      const name = this.partNames.get(l.slug)!;
      const w = name.length * 7.2 + 26;
      if (l.x < ins.left + 8 || l.x + w > this.size.w - ins.right - 8 || l.y < ins.top + 14 || l.y > this.size.h - ins.bottom - 20) continue;
      if (placed.some((q) => Math.abs(q.y - l.y) < 24 && l.x < q.x + q.w && q.x < l.x + w)) continue;
      placed.push({ x: l.x, y: l.y, w });
      used.add(l.slug);
      let el = this.labelEls.get(l.slug);
      if (!el) {
        el = document.createElement('span');
        el.className = 'part-label';
        el.textContent = name;
        this.o.labels.append(el);
        this.labelEls.set(l.slug, el);
      }
      el.dataset['on'] = '1';
      el.style.transform = `translate(${l.x.toFixed(1)}px, ${l.y.toFixed(1)}px)`;
    }
    for (const [s, el] of this.labelEls) if (!used.has(s)) delete el.dataset['on'];
  }

  /** Live numbers for the instrument readout and the tests. */
  read() {
    const i = this.o.renderer.info;
    return { deg: this.spinDeg % 720, crankSpeed: this.speed, firing: firingFrequency(this.view.rpm), calls: i.render.drawCalls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures, loaded: [...this.built.keys()], settled: this.settled, opening: !!this.opening, cam: this.rig.now, tier: this.o.tier };
  }
  /** Distance of every object from its assembled place. Used to check "put it back together". */
  offsets() { return Math.max(...this.shown.map((s) => Math.hypot(...s.offset))); }

  dispose() {
    this.disposed = true;
    this.abort.abort();
    this.rig.dispose();
    this.pipeline?.dispose();
    this.built.forEach((b) => b.dispose());
    this.flows.dispose();
    this.mats.dispose();
    this.table.texture.dispose();
    this.pickTarget.dispose();
    this.scene.environment?.dispose();
    this.floor?.geometry.dispose();
    (this.floor?.material as THREE.Material | undefined)?.dispose();
    this.labelEls.forEach((e) => e.remove());
  }
}
