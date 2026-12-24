import g from './geometry.json' with { type: 'json' };

/**
 * A four-stroke straight-six driven by one number: the crankshaft angle in degrees.
 * Everything here is a pure function of that angle. Lengths are metres.
 */
export const GEOMETRY = g;
export const CYLINDERS = [1, 2, 3, 4, 5, 6] as const;
export type Cylinder = (typeof CYLINDERS)[number];
export type Stroke = 'power' | 'exhaust' | 'intake' | 'compression';
export type Side = 'in' | 'ex';

const RAD = Math.PI / 180;
const R = g.stroke / 2;
export const mod = (a: number, n: number) => ((a % n) + n) % n;
const at = <T>(a: readonly T[], c: Cylinder): T => a[c - 1] as T;

/** 0 to 720, where 0 is this cylinder's firing top dead centre. */
export const cycleAngle = (deg: number, c: Cylinder) => mod(deg - at(g.fireAt, c), 720);

export function strokeOf(deg: number, c: Cylinder): Stroke {
  const a = cycleAngle(deg, c);
  return a < 180 ? 'power' : a < 360 ? 'exhaust' : a < 540 ? 'intake' : 'compression';
}

/** Height of the piston pin above the crankshaft axis: exact slider-crank geometry. */
export function pinHeight(deg: number, c: Cylinder) {
  const a = (deg - at(g.phase, c)) * RAD;
  const s = R * Math.sin(a);
  return R * Math.cos(a) + Math.sqrt(g.rod * g.rod - s * s);
}

/** Tilt of the connecting rod in radians. */
export const rodAngle = (deg: number, c: Cylinder) => Math.asin((R * Math.sin((deg - at(g.phase, c)) * RAD)) / g.rod);

/** Crank pin centre, [up, sideways], relative to the crankshaft axis. */
export function crankPin(deg: number, c: Cylinder): [number, number] {
  const a = (deg - at(g.phase, c)) * RAD;
  return [R * Math.cos(a), R * Math.sin(a)];
}

export const crownHeight = (deg: number, c: Cylinder) => pinHeight(deg, c) + g.compressionHeight;

/** Valve opening in metres. A smooth teaching profile, not a measured cam. */
export function valveLift(side: Side, deg: number, c: Cylinder, liftScale = 1) {
  const [dur, peak] = side === 'in' ? [g.intakeDuration, g.intakePeak] : [g.exhaustDuration, g.exhaustPeak];
  const d = mod(cycleAngle(deg, c) - peak + 360, 720) - 360;
  if (Math.abs(d) >= dur / 2) return 0;
  return g.lift * liftScale * Math.cos((Math.PI * d) / dur) ** 2;
}

/** Smallest gap between a valve head and the piston crown. */
export function valveClearance(side: Side, deg: number, c: Cylinder) {
  const a = g.valveAngle * RAD;
  const r = side === 'in' ? 0.0162 : 0.014;
  const closed = g.deck + g.roof - g.valveY * Math.tan(a) - r * Math.sin(a);
  return closed - valveLift(side, deg, c) * Math.cos(a) - crownHeight(deg, c);
}

/** Gap between the lowest point of the piston skirt and the counterweights. */
export const skirtClearance = (deg: number, c: Cylinder) => pinHeight(deg, c) - 0.022 - 0.0725;

/** 0 to 1: how strongly each event is happening now. */
export function events(deg: number, c: Cylinder) {
  const a = cycleAngle(deg, c);
  const pulse = (from: number, len: number) => {
    const d = mod(a - from, 720);
    return d < len ? Math.sin((Math.PI * d) / len) : 0;
  };
  const spark = mod(a + 12, 720) < 14 ? 1 : 0;
  return {
    intake: valveLift('in', deg, c) / g.lift,
    exhaust: valveLift('ex', deg, c) / g.lift,
    injection: pulse(420, 90),
    spark,
    // light and pressure from burning, fading as the piston falls
    burn: a < 90 ? Math.exp(-a / 26) : 0,
  };
}

/** Volume above the piston relative to the volume at bottom dead centre. */
export function relativeVolume(deg: number, c: Cylinder, compression = 9.3) {
  const swept = 1 - (pinHeight(deg, c) - (g.rod - R)) / g.stroke;
  const clear = 1 / (compression - 1);
  return (swept + clear) / (1 + clear);
}

export const firingFrequency = (rpm: number) => (rpm / 60) * 3;

export function firingOrder(from = 0): Cylinder[] {
  return [...CYLINDERS].sort((a, b) => mod(at(g.fireAt, a) - from, 720) - mod(at(g.fireAt, b) - from, 720));
}

export const CAM = (() => {
  const a = g.valveAngle * RAD;
  const y = g.valveY + g.camDistance * Math.sin(a);
  const z = g.crankZ + g.deck + g.roof - g.valveY * Math.tan(a) + g.camDistance * Math.cos(a);
  return { offset: y, height: z };
})();

export type Circle = { x: number; y: number; r: number };
export type Point = { x: number; y: number; angle: number };

/** A closed belt pulled tight around circles, sampled by distance along it. */
export function beltPath(circles: Circle[]): { length: number; at: (s: number) => Point } {
  const pts: [number, number][] = [];
  for (const c of circles) for (let i = 0; i < 180; i++) pts.push([c.x + c.r * Math.cos(i * 2 * RAD), c.y + c.r * Math.sin(i * 2 * RAD)]);
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (list: [number, number][]) => {
    const h: [number, number][] = [];
    for (const p of list) {
      while (h.length > 1) {
        const [a, b] = [h[h.length - 2]!, h[h.length - 1]!];
        if ((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]) > 0) break;
        h.pop();
      }
      h.push(p);
    }
    h.pop();
    return h;
  };
  const hull = [...half(pts), ...half([...pts].reverse())];
  const d = [0];
  hull.forEach((p, i) => {
    const q = hull[(i + 1) % hull.length]!;
    d.push(d[i]! + Math.hypot(q[0] - p[0], q[1] - p[1]));
  });
  const length = d[hull.length]!;
  const raw = (s: number): Point => {
    const t = mod(s, length);
    let lo = 0;
    let hi = hull.length;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (d[m]! <= t) lo = m;
      else hi = m;
    }
    const a = hull[lo]!;
    const b = hull[(lo + 1) % hull.length]!;
    const k = (t - d[lo]!) / (d[lo + 1]! - d[lo]! || 1);
    return { x: a[0] + (b[0] - a[0]) * k, y: a[1] + (b[1] - a[1]) * k, angle: Math.atan2(b[1] - a[1], b[0] - a[0]) };
  };
  return { length, at: raw };
}

/** Eight-speed ratios from the published specification sheet. */
export const GEARS = [5.0, 3.2, 2.143, 1.72, 1.313, 1.0, 0.823, 0.64] as const;
export const FINAL_DRIVE = 3.154;
/** Turns of the output shaft and wheels for one turn of the crankshaft. */
export function drivelineRatios(gear: number) {
  const r = GEARS[Math.min(8, Math.max(1, Math.round(gear))) - 1]!;
  return { output: 1 / r, wheel: 1 / (r * FINAL_DRIVE) };
}
