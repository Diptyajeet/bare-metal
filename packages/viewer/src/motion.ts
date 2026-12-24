import { CAM, CYLINDERS, GEOMETRY as G, drivelineRatios, pinHeight, rodAngle, valveLift, type Cylinder, type Side } from '@bm/engine-sim';
import type { Slot } from './layout.ts';

/** Row-major 3x4 affine matrix. */
export type Affine = Float64Array;
export const identity = (m: Affine) => { m.fill(0); m[0] = m[5] = m[10] = 1; return m; };
export function rotate(m: Affine, axis: 0 | 1 | 2, a: number, p: readonly number[]) {
  const c = Math.cos(a), s = Math.sin(a), [u, v] = axis === 0 ? [1, 2] : axis === 1 ? [2, 0] : [0, 1];
  identity(m);
  m[u! * 4 + u!] = c; m[u! * 4 + v!] = -s; m[v! * 4 + u!] = s; m[v! * 4 + v!] = c;
  for (let r = 0; r < 3; r++) m[r * 4 + 3] = p[r]! - (m[r * 4]! * p[0]! + m[r * 4 + 1]! * p[1]! + m[r * 4 + 2]! * p[2]!);
  return m;
}
/** Applies n after m. */
export function after(m: Affine, n: Affine) {
  const o = new Float64Array(12);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) o[r * 4 + c] = n[r * 4]! * m[c]! + n[r * 4 + 1]! * m[4 + c]! + n[r * 4 + 2]! * m[8 + c]! + (c === 3 ? n[r * 4 + 3]! : 0);
  m.set(o);
  return m;
}

/** What the moving parts need to know this frame. Angles in degrees, movements in metres. */
export type Pose = { deg: number; output: number; wheel: number; turbo: number; fan: number; throttle: number; liftScale: number; bonnet: number; doors: number; boot: number; steer: number; bounceF: number; bounceR: number; clamp: number; flap: number };
export const REST: Pose = { deg: 0, output: 0, wheel: 0, turbo: 0, fan: 0, throttle: 0, liftScale: 1, bonnet: 0, doors: 0, boot: 0, steer: 0, bounceF: 0, bounceR: 0, clamp: 0, flap: 0 };

const RAD = Math.PI / 180;
const A = G.valveAngle * RAD;
const cyl = (i: number, per = 1) => CYLINDERS[Math.floor(i / per)] as Cylinder;
type Mover = (m: Affine, p: Pose, s: Slot) => void;
const tmp = identity(new Float64Array(12));
const move = (m: Affine, x: number, y: number, z: number) => { m[3]! += x; m[7]! += y; m[11]! += z; };

const spinX = (deg: (p: Pose) => number): Mover => (m, p, s) => rotate(m, 0, deg(p) * RAD, s.pivot);
const spinZ = (deg: (p: Pose) => number): Mover => (m, p, s) => rotate(m, 2, deg(p) * RAD, s.pivot);
const crank: Mover = (m, p) => rotate(m, 0, p.deg * RAD, [0, G.crankZ, 0]);
const camOf = (sg: 1 | -1): Mover => (m, p) => rotate(m, 0, (p.deg / 2) * RAD, [0, CAM.height, sg * CAM.offset]);
const valve = (side: Side): Mover => (m, p, s) => {
  const l = valveLift(side, p.deg, cyl(s.index, 2), side === 'in' ? p.liftScale : 1);
  move(m, 0, -l * Math.cos(A), (side === 'in' ? -1 : 1) * l * Math.sin(A));
};
const spring = (side: Side): Mover => (m, p, s) => {
  const l = valveLift(side, p.deg, cyl(s.index, 2), side === 'in' ? p.liftScale : 1);
  const a = [Math.cos(A), (side === 'in' ? 1 : -1) * Math.sin(A)];
  const k = -l / G.spring;
  // squeeze along the valve axis, holding the lower end still
  m[5] = 1 + k * a[0]! * a[0]!; m[6] = k * a[0]! * a[1]!; m[9] = m[6]!; m[10] = 1 + k * a[1]! * a[1]!;
  m[7] = s.pivot[1] - (m[5]! * s.pivot[1] + m[6]! * s.pivot[2]);
  m[11] = s.pivot[2] - (m[9]! * s.pivot[1] + m[10]! * s.pivot[2]);
};
const follower = (side: Side): Mover => (m, p, s) => rotate(m, 0, ((side === 'in' ? -1 : 1) * valveLift(side, p.deg, cyl(s.index, 2), side === 'in' ? p.liftScale : 1)) / 0.03, s.pivot);

/** Planet sets obey sun + k*ring = (1 + k)*carrier, where k is the ratio of ring to sun teeth. */
const K = 60 / 30;
const ringSpeed = (p: Pose) => ((1 + K) * p.output - p.deg) / K;

const corner = (front: boolean): Mover => (m, p, s) => {
  if (front && p.steer) rotate(m, 1, p.steer * 26 * RAD, [0.0, 0.34, s.side * 0.735]);
  move(m, 0, (front ? p.bounceF : p.bounceR) * s.side, 0);
};
const turning = (front: boolean): Mover => (m, p, s) => { rotate(m, 2, -p.wheel * RAD, s.pivot); corner(front)(tmpClear(), p, s); after(m, tmp); };
const tmpClear = () => identity(tmp);
/** An arm: fixed at its inner end, following the wheel at its outer end. */
const arm = (front: boolean): Mover => (m, p, s) => {
  const zi = s.side > 0 ? s.min[2] : s.max[2];
  const zo = s.side > 0 ? s.max[2] : s.min[2];
  const k = ((front ? p.bounceF : p.bounceR) * s.side) / (zo - zi);
  m[6] = k; m[7] = -k * zi;
};
/** Spring or damper: fixed at the top, following the wheel at the bottom. */
const strut = (front: boolean): Mover => (m, p, s) => {
  const d = (front ? p.bounceF : p.bounceR) * s.side * 0.9;
  const h = s.max[1] - s.min[1];
  m[5] = 1 - d / h; m[7] = (d / h) * s.max[1];
};
const caliper = (front: boolean): Mover => (m, p, s) => corner(front)(m, p, s);
const pads = (front: boolean): Mover => (m, p, s) => {
  const c = s.pivot[2];
  m[10] = 1 - p.clamp * 0.045; m[11] = c - m[10]! * c;
  corner(front)(tmpClear(), p, s); after(m, tmp);
};
const bar = (front: boolean): Mover => (m, p) => { m[6] = (front ? p.bounceF : p.bounceR) / 0.65; };

const MOVERS: Record<string, Mover> = {
  crankshaft: crank, vibration_damper: crank, flywheel: crank, torque_converter: crank, gearbox_shaft: crank, water_pump_impeller: spinX((p) => p.deg * 1.4),
  piston: (m, p, s) => move(m, 0, pinHeight(p.deg, cyl(s.index)) - pinHeight(0, cyl(s.index)), 0),
  conrod: (m, p, s) => {
    const c = cyl(s.index);
    const y0 = G.crankZ + pinHeight(0, c);
    rotate(m, 0, rodAngle(0, c) - rodAngle(p.deg, c), [0, y0, 0]);
    move(m, 0, pinHeight(p.deg, c) - pinHeight(0, c), 0);
  },
  camshaft_in: camOf(1), vanos_in: camOf(1), camshaft_ex: camOf(-1), vanos_ex: camOf(-1),
  valve_in: valve('in'), valve_ex: valve('ex'), spring_in: spring('in'), spring_ex: spring('ex'), follower_in: follower('in'), follower_ex: follower('ex'),
  eccentric_shaft: spinX((p) => (p.liftScale - 1) * 110),
  throttle_plate: spinZ((p) => p.throttle * 78),
  turbo_f_rotor: spinX((p) => p.turbo), turbo_r_rotor: spinX((p) => p.turbo),
  fan: spinX((p) => p.fan),
  driveshaft: spinX((p) => p.output), pinion: spinX((p) => p.output),
  ring_gear: spinZ((p) => -p.wheel), diff_bevels: spinZ((p) => -p.wheel),
  half_shaft_rear_l: turning(false), half_shaft_rear_r: turning(false),
  exhaust_flaps: spinZ((p) => p.flap * 80),
  bonnet: (m, p) => rotate(m, 2, -p.bonnet * 54 * RAD, [0.62, 0.93, 0]),
  boot_lid: (m, p) => rotate(m, 2, p.boot * 62 * RAD, [3.22, 1.0, 0]),
  steering_rack: (m, p) => move(m, 0, 0, p.steer * 0.045), tie_rods: (m, p) => { move(m, 0, 0, p.steer * 0.045); m[6]! += p.bounceF / 0.72; },
  front_anti_roll_bar: bar(true), rear_anti_roll_bar: bar(false),
};
for (let i = 1; i <= 4; i++) {
  MOVERS[`gearset_sun_${i}`] = spinX((p) => p.deg);
  MOVERS[`gearset_carrier_${i}`] = spinX((p) => p.output);
  MOVERS[`gearset_ring_${i}`] = spinX(ringSpeed);
}
for (const s of ['l', 'r'] as const) {
  const sg = s === 'l' ? 1 : -1;
  for (const n of [`door_${s}`, `door_glass_${s}`, `door_handle_${s}`, `mirror_cap_${s}`, `mirror_arm_${s}`]) MOVERS[n] = (m, p) => rotate(m, 1, sg * p.doors * 62 * RAD, [0.6, 0.6, sg * 0.86]);
  for (const [f, w] of [[true, 'front'], [false, 'rear']] as const) {
    MOVERS[`brake_disc_${w}_${s}`] = turning(f);
    MOVERS[`hub_${w}_${s}`] = turning(f);
    MOVERS[`${w}_knuckle_${s}`] = corner(f);
    MOVERS[`brake_caliper_${w}_${s}`] = caliper(f);
    MOVERS[`brake_pads_${w}_${s}`] = pads(f);
    MOVERS[`${w}_spring_${s}`] = strut(f);
    MOVERS[`${w}_damper_${s}`] = strut(f);
    MOVERS[`wheel_${w[0]}${s}`] = turning(f);
    MOVERS[`tyre_${w[0]}${s}`] = turning(f);
  }
  MOVERS[`front_wishbone_${s}`] = arm(true);
  MOVERS[`front_torque_arm_${s}`] = arm(true);
  for (const n of ['camber_link', 'lower_arm', 'tension_link', 'guide_link', 'toe_link']) MOVERS[`rear_${n}_${s}`] = arm(false);
}
export const moves = (node: string) => node in MOVERS;

/** Writes where this object is, before any exploded offset. */
export function poseSlot(m: Affine, slot: Slot, pose: Pose) {
  identity(m);
  MOVERS[slot.node]?.(m, pose, slot);
  return m;
}
export const wheelDegrees = (crankDeg: number, gear: number) => (gear ? crankDeg * drivelineRatios(gear).wheel : 0);
export const outputDegrees = (crankDeg: number, gear: number) => (gear ? crankDeg * drivelineRatios(gear).output : 0);
