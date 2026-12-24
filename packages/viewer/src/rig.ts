import type { Vec3 } from '@bm/shared';
import * as THREE from 'three/webgpu';
import type { Cam } from './state.ts';

const damp = (a: number, b: number, k: number, dt: number) => b + (a - b) * Math.exp(-k * dt);
export const FOV = 26;
export type Insets = { left: number; right: number; top: number; bottom: number };

/** Orbit camera. Goals can change at any moment: it always eases from where it is now. */
export class Rig {
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 0.03, 60);
  now: Cam = { target: [1.43, 0.55, 0], theta: 0, phi: 1.4, radius: 9 };
  goal: Cam = structuredClone(this.now);
  insets: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private shown: Insets = { left: 0, right: 0, top: 0, bottom: 0 };
  private size = { w: 1, h: 1 };
  private pointers = new Map<number, { x: number; y: number }>();
  private spread = 0;
  private speed = 3.2;
  private moved = 0;
  private downAt = 0;
  private button = 0;
  private off: (() => void)[] = [];
  held = false;
  onWake = () => {};
  onUser = (_c: Cam) => {};
  onTap = (_x: number, _y: number, _touch: boolean) => {};
  onHover = (_x: number, _y: number) => {};
  onLeave = () => {};

  attach(el: HTMLElement) {
    const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions) => { el.addEventListener(t, f, o); this.off.push(() => el.removeEventListener(t, f, o)); };
    const pos = (e: PointerEvent) => { const r = el.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
    on('pointerdown', (e) => {
      if (e.button === 1) return;
      el.setPointerCapture(e.pointerId);
      this.pointers.set(e.pointerId, pos(e));
      this.button = e.button || (e.shiftKey ? 2 : 0);
      if (this.pointers.size === 1) { this.moved = 0; this.downAt = e.timeStamp; }
      this.spread = 0;
      this.held = true;
    });
    on('pointermove', (e) => {
      const p = pos(e);
      const last = this.pointers.get(e.pointerId);
      if (!last) { if (e.pointerType === 'mouse') this.onHover(p.x, p.y); return; }
      const [dx, dy] = [p.x - last.x, p.y - last.y];
      this.moved += Math.abs(dx) + Math.abs(dy);
      this.pointers.set(e.pointerId, p);
      if (this.moved < 6) return;
      this.speed = 14;
      if (this.pointers.size === 2) {
        const [a, b] = [...this.pointers.values()] as [{ x: number; y: number }, { x: number; y: number }];
        const d = Math.hypot(a.x - b.x, a.y - b.y);
        if (this.spread) this.zoom(this.spread / d);
        this.spread = d;
        this.pan(dx / 2, dy / 2);
      } else if (this.button === 2) this.pan(dx, dy);
      else this.turn(-dx * 0.0052, -dy * 0.0042);
      this.onWake();
    });
    const up = (e: PointerEvent) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      if (this.pointers.size) return;
      this.held = false;
      if (this.moved >= 6) this.onUser(structuredClone(this.goal));
      else if (e.type === 'pointerup' && e.timeStamp - this.downAt < 700 && this.button === 0) this.onTap(p.x, p.y, e.pointerType !== 'mouse');
    };
    on('pointerup', up);
    on('pointercancel', up);
    on('pointerleave', () => this.onLeave());
    on('contextmenu', (e) => e.preventDefault());
    let settle = 0;
    on('wheel', (e) => {
      e.preventDefault();
      this.speed = 11;
      this.zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY * (e.deltaMode ? 16 : 1))) * 0.0022));
      this.onWake();
      clearTimeout(settle);
      settle = window.setTimeout(() => this.onUser(structuredClone(this.goal)), 250);
    }, { passive: false });
    this.off.push(() => clearTimeout(settle));
    el.style.touchAction = 'none';
  }
  turn(dTheta: number, dPhi: number) {
    this.goal.theta += dTheta;
    this.goal.phi = Math.min(2.6, Math.max(0.12, this.goal.phi + dPhi));
  }
  zoom(k: number) { this.goal.radius = Math.min(17, Math.max(0.09, this.goal.radius * k)); }
  private pan(dx: number, dy: number) {
    const k = (2 * this.goal.radius * Math.tan((FOV * Math.PI) / 360)) / this.size.h;
    const [right, up] = [new THREE.Vector3(), new THREE.Vector3()];
    this.camera.matrixWorld.extractBasis(right, up, new THREE.Vector3());
    for (let i = 0; i < 3; i++) this.goal.target[i] = Math.max(-6, Math.min(8, this.goal.target[i]! + (-dx * right.getComponent(i) + dy * up.getComponent(i)) * k));
  }

  /** Free screen area, as a share of the smaller field of view. */
  private fitRadius(r: number) {
    const w = Math.max(80, this.size.w - this.insets.left - this.insets.right);
    const h = Math.max(80, this.size.h - this.insets.top - this.insets.bottom);
    const t = Math.tan((FOV * Math.PI) / 360) / this.size.h;
    return r / Math.sin(Math.atan(t * Math.min(w, h)));
  }
  /** Frames a box from a direction, or from the present direction. Uses the box itself, so long shapes fill the view. */
  frame(b: { min: Vec3; max: Vec3 }, dir: Vec3 | null, zoom = 1, speed = 3.2) {
    const c = b.min.map((v, i) => (v + b.max[i]!) / 2) as Vec3;
    const half = b.min.map((v, i) => (b.max[i]! - v) / 2) as Vec3;
    let { theta, phi } = this.goal;
    if (dir) {
      const l = Math.hypot(...dir);
      phi = Math.acos(dir[1] / l);
      const t = Math.atan2(dir[0], dir[2]);
      // the short way round
      theta += Math.atan2(Math.sin(t - theta), Math.cos(t - theta));
    }
    const w = Math.max(80, this.size.w - this.insets.left - this.insets.right);
    const h = Math.max(80, this.size.h - this.insets.top - this.insets.bottom);
    const tan = Math.tan((FOV * Math.PI) / 360) / (this.size.h / 2);
    const [st, ct, sp, cp] = [Math.sin(theta), Math.cos(theta), Math.sin(phi), Math.cos(phi)];
    const [ax, ay, az] = [[ct, 0, -st], [-st * cp, sp, -ct * cp], [st * sp, cp, ct * sp]] as const;
    const ext = (a: readonly number[]) => Math.abs(a[0]! * half[0]) + Math.abs(a[1]! * half[1]) + Math.abs(a[2]! * half[2]);
    const radius = Math.max(ext(ax) / (tan * (w / 2)), ext(ay) / (tan * (h / 2))) + ext(az) * 0.55;
    this.goal = { target: c, theta, phi, radius: Math.min(17, Math.max(0.12, radius * 0.92 * zoom, this.fitRadius(0.012))) };
    this.speed = speed;
  }
  goTo(c: Cam, speed = 3.2) { this.goal = structuredClone(c); this.speed = speed; }
  resize(w: number, h: number) { this.size = { w, h }; }

  /** Returns true while still moving. */
  update(dt: number, instant: boolean) {
    const k = instant ? 1e6 : this.speed;
    const [n, g] = [this.now, this.goal];
    let left = 0;
    for (let i = 0; i < 3; i++) { n.target[i] = damp(n.target[i]!, g.target[i]!, k, dt); left += Math.abs(n.target[i]! - g.target[i]!) / g.radius; }
    n.theta = damp(n.theta, g.theta, k, dt);
    n.phi = damp(n.phi, g.phi, k, dt);
    n.radius = Math.exp(damp(Math.log(n.radius), Math.log(g.radius), k, dt));
    left += Math.abs(n.theta - g.theta) + Math.abs(n.phi - g.phi) + Math.abs(n.radius / g.radius - 1);
    for (const s of ['left', 'right', 'top', 'bottom'] as const) { this.shown[s] = damp(this.shown[s], this.insets[s], instant ? 1e6 : 6, dt); left += Math.abs(this.shown[s] - this.insets[s]) / 900; }
    const sp = Math.sin(n.phi);
    const y = n.target[1] + n.radius * Math.cos(n.phi);
    this.camera.position.set(n.target[0] + n.radius * sp * Math.sin(n.theta), y, n.target[2] + n.radius * sp * Math.cos(n.theta));
    this.camera.lookAt(...n.target);
    this.camera.near = Math.max(0.01, n.radius * 0.04);
    this.camera.far = n.radius + 24;
    const { w, h } = this.size;
    this.camera.aspect = w / h;
    this.camera.setViewOffset(w, h, (this.shown.right - this.shown.left) / 2, (this.shown.bottom - this.shown.top) / 2, w, h);
    this.camera.updateMatrixWorld();
    return left > 0.0006 || this.held;
  }
  dispose() { this.off.forEach((f) => f()); this.off = []; }
}
