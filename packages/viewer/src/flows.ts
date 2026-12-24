import flowData from '@bm/content/flows' with { type: 'json' };
import { CYLINDERS, GEOMETRY as G, beltPath, CAM, crownHeight, cycleAngle, events, strokeOf } from '@bm/engine-sim';
import * as THREE from 'three/webgpu';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { FLOWS, type FlowKind } from './flow-style.ts';

type Line = { kind: FlowKind; cyl: number | null; curve: THREE.CatmullRomCurve3; r: number; length: number; count: number };
type Shape = (typeof FLOWS)[FlowKind]['shape'];
const UP = new THREE.Vector3(0, 1, 0);
const WARM = new THREE.Color();

export class FlowLayer {
  readonly group = new THREE.Group();
  readonly gas: THREE.InstancedMesh;
  readonly sparks: THREE.InstancedMesh;
  readonly chain: THREE.InstancedMesh;
  private lines: Line[];
  private beads = new Map<Shape, THREE.InstancedMesh>();
  private tubes = new Map<FlowKind, THREE.Mesh>();
  private phase = 0;
  private belt = beltPath([{ x: 0, y: G.crankZ, r: G.crankSprocket }, { x: CAM.offset, y: CAM.height, r: G.crankSprocket * 2 }, { x: -CAM.offset, y: CAM.height, r: G.crankSprocket * 2 }]);
  private links: number;

  constructor() {
    this.lines = (flowData as unknown as { kind: FlowKind; r: number; cyl: number | null; pts: [number, number, number][] }[]).map((f) => {
      const curve = new THREE.CatmullRomCurve3(f.pts.map((p) => new THREE.Vector3(...p)));
      const length = curve.getLength();
      return { kind: f.kind, cyl: f.cyl, curve, r: f.r, length, count: Math.min(60, Math.max(3, Math.round(length / (f.kind === 'aero' ? 0.24 : 0.062)))) };
    });
    const shapes: Record<Shape, THREE.BufferGeometry> = {
      ball: new THREE.SphereGeometry(0.5, 10, 8), dash: new THREE.CapsuleGeometry(0.24, 1.5, 4, 8), cone: new THREE.ConeGeometry(0.5, 1.15, 10), cube: new THREE.BoxGeometry(0.75, 0.75, 0.75), ring: new THREE.TorusGeometry(0.42, 0.16, 6, 14).rotateX(Math.PI / 2),
    };
    for (const [shape, g] of Object.entries(shapes) as [Shape, THREE.BufferGeometry][]) {
      const n = this.lines.filter((l) => FLOWS[l.kind].shape === shape).reduce((s, l) => s + l.count, 0);
      const m = new THREE.InstancedMesh(g, new THREE.MeshBasicNodeMaterial(), Math.max(1, n));
      m.frustumCulled = false;
      m.setColorAt(0, WARM);
      this.beads.set(shape, m);
      this.group.add(m);
    }
    for (const kind of Object.keys(FLOWS) as FlowKind[]) {
      const g = mergeGeometries(this.lines.filter((l) => l.kind === kind).map((l) => new THREE.TubeGeometry(l.curve, Math.max(12, Math.round(l.length * 40)), kind === 'aero' ? 0.0022 : 0.0011, 5)));
      const m = new THREE.Mesh(g, new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(FLOWS[kind].color).multiplyScalar(0.3) }));
      m.visible = false;
      this.tubes.set(kind, m);
      this.group.add(m);
    }
    const inst = (g: THREE.BufferGeometry, mat: THREE.Material, n: number, order = 0) => {
      const m = new THREE.InstancedMesh(g, mat, n);
      m.frustumCulled = false;
      m.renderOrder = order;
      for (let i = 0; i < n; i++) m.setColorAt(i, WARM);
      this.group.add(m);
      return m;
    };
    this.gas = inst(new THREE.CylinderGeometry(G.bore / 2 - 0.001, G.bore / 2 - 0.001, 1, 40), new THREE.MeshBasicNodeMaterial({ transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide }), 6, 1);
    this.sparks = inst(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshBasicNodeMaterial(), 12);
    this.links = Math.round(this.belt.length / 0.0095 / 2) * 2;
    this.chain = inst(new THREE.BoxGeometry(0.0085, 0.0062, 0.007), new THREE.MeshStandardNodeMaterial({ metalness: 0.9, roughness: 0.38 }), this.links);
    for (let i = 0; i < this.links; i++) this.chain.setColorAt(i, new THREE.Color(i % 2 ? 0x8d8a84 : 0x4c4a47));
  }

  /** kinds: what to show. limit: hide everything outside this range of x, used when the engine stands alone. */
  update(kinds: FlowKind[], o: { dt: number; speed: number; deg: number; engineRuns: boolean; limit: number[]; gas: number; chain: { on: boolean; x: number; y: number }; paused: boolean }) {
    this.phase += o.dt * o.speed;
    const on = new Set(kinds);
    const [m, q, p, t, s, c] = [new THREE.Matrix4(), new THREE.Quaternion(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Color()];
    const at = new Map<Shape, number>();
    for (const l of this.lines) {
      const f = FLOWS[l.kind];
      if (!on.has(l.kind)) continue;
      const mesh = this.beads.get(f.shape)!;
      let i = at.get(f.shape) ?? 0;
      const ev = l.cyl && o.engineRuns ? events(o.deg, l.cyl as 1) : null;
      const gate = ev ? 0.35 + 0.75 * (l.kind === 'exhaust' ? ev.exhaust : l.kind === 'fuel' ? ev.injection : ev.intake) : 0.9;
      const size = l.kind === 'aero' ? 0.017 : Math.min(0.016, l.r * 0.8);
      c.setHex(f.color);
      for (let k = 0; k < l.count; k++, i++) {
        const uu = (((k / l.count + (this.phase * 0.11) / l.length) % 1) + 1) % 1;
        l.curve.getPoint(uu, p);
        l.curve.getTangent(uu, t);
        const ends = Math.min(1, Math.min(uu, 1 - uu) * 14);
        q.setFromUnitVectors(UP, t);
        s.setScalar(p.x > o.limit[1]! || p.x < o.limit[0]! ? 0 : size * gate * ends);
        mesh.setMatrixAt(i, m.compose(p, q, s));
        mesh.setColorAt(i, c);
      }
      at.set(f.shape, i);
    }
    for (const [shape, mesh] of this.beads) {
      mesh.count = at.get(shape) ?? 0;
      mesh.visible = mesh.count > 0;
      if (mesh.visible) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }
    }
    for (const [k, mesh] of this.tubes) mesh.visible = on.has(k) && o.limit[1]! > 5;

    this.gas.visible = this.sparks.visible = o.gas > 0.01;
    if (this.gas.visible) {
      const top = G.crankZ + G.deck + 0.012;
      CYLINDERS.forEach((n, i) => {
        const y = G.crankZ + crownHeight(o.deg, n);
        const x = G.cyl1X + G.pitch * i;
        const h = Math.max(0.002, top - y);
        this.gas.setMatrixAt(i, m.compose(p.set(x, y + h / 2, 0), q.identity(), s.set(1, h, 1)));
        const st = strokeOf(o.deg, n);
        const e = events(o.deg, n);
        if (st === 'intake') c.setHex(0x3f7f9a); else if (st === 'compression') c.setHex(0x55808a).lerp(WARM.setHex(0xb08a55), (cycleAngle(o.deg, n) - 540) / 180); else if (st === 'power') c.setHex(0x9a4a22).lerp(WARM.setRGB(4, 2.1, 0.7), e.burn); else c.setHex(0x7d3a2b);
        this.gas.setColorAt(i, c);
        const sp = o.engineRuns ? e.spark : 0;
        this.sparks.setMatrixAt(i, m.compose(p.set(x, top + 0.004, 0), q.identity(), s.setScalar(sp ? 0.006 : 0)));
        this.sparks.setColorAt(i, c.setRGB(5, 5, 6));
        this.sparks.setMatrixAt(i + 6, m.compose(p.set(x, top - 0.012, 0.018), q.identity(), s.setScalar(o.engineRuns ? 0.011 * e.injection : 0)));
        this.sparks.setColorAt(i + 6, c.setHex(FLOWS.fuel.color));
      });
      for (const x of [this.gas, this.sparks]) { x.instanceMatrix.needsUpdate = true; x.instanceColor!.needsUpdate = true; }
    }
    this.chain.visible = o.chain.on;
    if (o.chain.on) {
      const run = (o.deg / 360) * 2 * Math.PI * G.crankSprocket;
      const x = G.cyl1X + G.pitch * 5 + 0.062 + 0.014 + o.chain.x;
      const X = new THREE.Vector3(1, 0, 0);
      const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, 1));
      for (let i = 0; i < this.links; i++) {
        const b = this.belt.at((i / this.links) * this.belt.length - run);
        // the belt lies in the y-z plane: its x is z here, its y is height
        q.setFromAxisAngle(X, -b.angle).multiply(turn);
        this.chain.setMatrixAt(i, m.compose(p.set(x, b.y + o.chain.y, b.x), q, s.set(1, 1, i % 2 ? 1 : 0.6)));
      }
      this.chain.instanceMatrix.needsUpdate = true;
    }
  }
  dispose() {
    this.group.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
  }
}
