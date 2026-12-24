import { assign, setup } from 'xstate';

export const LOOKS = ['studio', 'xray', 'structure'] as const;
export const PAINTS = {
  graphite: { name: 'Graphite grey', color: 0x3b3e40, flake: 0.5 },
  bone: { name: 'Bone white', color: 0xcfcabf, flake: 0.15 },
  moss: { name: 'Moss green', color: 0x2d3a26, flake: 0.6 },
  ochre: { name: 'Ochre', color: 0xb27a1e, flake: 0.35 },
  brick: { name: 'Brick red', color: 0x7d2416, flake: 0.45 },
  slate: { name: 'Slate blue', color: 0x2f4a5c, flake: 0.6 },
} as const;
export const WHEELS = {
  dark: { name: 'Dark graphite', color: 0x1c1d1e, rough: 0.38 },
  silver: { name: 'Bright silver', color: 0xaeb0b0, rough: 0.28 },
  bronze: { name: 'Satin bronze', color: 0x6d5234, rough: 0.42 },
} as const;
export const ACTS = ['steer', 'bounce', 'brake', 'trace', 'flaps'] as const;
export type Look = (typeof LOOKS)[number];
export type Act = (typeof ACTS)[number];
export type PaintId = keyof typeof PAINTS;
export type WheelId = keyof typeof WHEELS;
export type Cut = { axis: 'x' | 'y' | 'z'; at: number; flip: boolean };
export type Cam = { target: [number, number, number]; theta: number; phi: number; radius: number };

/** Everything a shared link restores. Plain data only. */
export type View = {
  look: Look;
  /** 0 is assembled, 1 is fully apart. */
  explode: number;
  cut: Cut | null;
  sys: string | null;
  part: string | null;
  hide: string[];
  flow: boolean;
  run: boolean;
  rpm: number;
  throttle: number;
  gear: number;
  /** Crank angle, kept only while the engine is stopped. */
  deg: number;
  act: Act | null;
  bonnet: boolean;
  doors: boolean;
  boot: boolean;
  lights: boolean;
  paint: PaintId;
  wheels: WheelId;
  xdrive: boolean;
  cam: Cam | null;
};

export const DEFAULT_VIEW: View = {
  look: 'studio', explode: 0, cut: null, sys: null, part: null, hide: [], flow: false, run: false, rpm: 1500, throttle: 0.4, gear: 0, deg: 40, act: null,
  bonnet: false, doors: false, boot: false, lights: false, paint: 'ochre', wheels: 'dark', xdrive: false, cam: null,
};
export const CUT_RANGE = { x: [-0.85, 3.95], y: [0.05, 1.4], z: [-0.95, 0.95] } as const;
export const REDLINE = 7200;

const round = (v: number, d: number) => Math.round(v * 10 ** d) / 10 ** d + 0;
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const BOOLS = ['flow', 'run', 'bonnet', 'doors', 'boot', 'lights', 'xdrive'] as const;
const NUMS = { explode: ['x', 0, 1, 3], rpm: ['rpm', 700, REDLINE, 0], throttle: ['thr', 0, 1, 2], gear: ['gear', 0, 8, 0], deg: ['deg', 0, 720, 0] } as const;

/** Brings any value into the range a link can carry, so that saving and loading agree exactly. */
export function normalise(v: View): View {
  const n = { ...v };
  for (const [k, [, lo, hi, d]] of Object.entries(NUMS) as [keyof typeof NUMS, (typeof NUMS)[keyof typeof NUMS]][]) n[k] = round(clamp(Number.isFinite(v[k]) ? v[k] : DEFAULT_VIEW[k], lo, hi), d);
  if (n.run) n.deg = DEFAULT_VIEW.deg;
  if (n.cut) n.cut = { axis: n.cut.axis, at: round(clamp(n.cut.at, CUT_RANGE[n.cut.axis][0], CUT_RANGE[n.cut.axis][1]), 3), flip: n.cut.flip };
  n.hide = [...new Set(n.hide)].filter((s) => SLUG.test(s)).sort().slice(0, 40);
  if (n.cam) n.cam = { target: n.cam.target.map((x) => round(clamp(x, -8, 8), 3)) as Cam['target'], theta: round(n.cam.theta, 3), phi: round(clamp(n.cam.phi, 0.05, 3), 3), radius: round(clamp(n.cam.radius, 0.05, 17), 3) };
  return n;
}

/** Only what differs from the defaults goes into the address. */
export function toQuery(view: View, withPath = true): string {
  const v = normalise(view);
  const q: string[] = [];
  const put = (k: string, s: string | number) => q.push(`${k}=${s}`);
  if (withPath && v.sys) put('sys', v.sys);
  if (withPath && v.part) put('part', v.part);
  if (v.look !== 'studio') put('look', v.look);
  for (const k of Object.keys(NUMS) as (keyof typeof NUMS)[]) if (v[k] !== DEFAULT_VIEW[k]) put(NUMS[k][0], v[k]);
  if (v.cut) put('cut', `${v.cut.flip ? '-' : ''}${v.cut.axis}${v.cut.at}`);
  for (const k of BOOLS) if (v[k]) put(k, 1);
  if (v.act) put('act', v.act);
  if (v.hide.length) put('hide', v.hide.join('.'));
  if (v.paint !== DEFAULT_VIEW.paint) put('paint', v.paint);
  if (v.wheels !== DEFAULT_VIEW.wheels) put('wheels', v.wheels);
  if (v.cam) put('cam', [...v.cam.target, v.cam.theta, v.cam.phi, v.cam.radius].join('_'));
  return q.join('&');
}

/** Never throws: anything unknown or out of range is ignored or clamped. */
export function fromQuery(query: string | URLSearchParams, base: View = DEFAULT_VIEW): View {
  const q = typeof query === 'string' ? new URLSearchParams(query) : query;
  const v: View = { ...base };
  const slug = (k: string) => { const s = q.get(k); return s && SLUG.test(s) ? s : null; };
  v.sys = slug('sys') ?? base.sys;
  v.part = slug('part') ?? base.part;
  const one = <T extends string>(k: string, all: readonly T[], d: T) => (all.includes(q.get(k) as T) ? (q.get(k) as T) : d);
  v.look = one('look', LOOKS, base.look);
  v.paint = one('paint', Object.keys(PAINTS) as PaintId[], base.paint);
  v.wheels = one('wheels', Object.keys(WHEELS) as WheelId[], base.wheels);
  const act = q.get('act');
  if (act && ACTS.includes(act as Act)) v.act = act as Act;
  for (const k of Object.keys(NUMS) as (keyof typeof NUMS)[]) {
    const s = q.get(NUMS[k][0]);
    if (s !== null && s !== '' && Number.isFinite(+s)) v[k] = +s;
  }
  for (const k of BOOLS) if (q.has(k)) v[k] = q.get(k) === '1';
  const c = /^(-?)([xyz])(-?\d+(?:\.\d+)?)$/.exec(q.get('cut') ?? '');
  if (c) v.cut = { axis: c[2] as Cut['axis'], at: +c[3]!, flip: c[1] === '-' };
  if (q.has('hide')) v.hide = q.get('hide')!.split('.');
  const cam = q.get('cam')?.split('_').map(Number);
  if (cam?.length === 6 && cam.every(Number.isFinite)) v.cam = { target: [cam[0]!, cam[1]!, cam[2]!], theta: cam[3]!, phi: cam[4]!, radius: cam[5]! };
  return normalise(v);
}

export type ViewEvent =
  | { type: 'LOAD'; view: View }
  | { type: 'LOOK'; look: Look }
  | { type: 'EXPLODE'; value: number }
  | { type: 'CUT'; cut: Cut | null }
  | { type: 'OPEN'; sys: string | null; part: string | null; run?: boolean }
  | { type: 'RUN'; on: boolean }
  | { type: 'SET'; patch: Partial<Pick<View, 'rpm' | 'throttle' | 'gear' | 'deg' | 'flow' | 'act' | 'bonnet' | 'doors' | 'boot' | 'lights' | 'paint' | 'wheels' | 'xdrive' | 'cam'>> }
  | { type: 'HIDE'; part: string; hidden: boolean }
  | { type: 'WHOLE' }
  | { type: 'REVEALED' };

const FLOWING = new Set(['cooling', 'air-exhaust', 'aero']);

/** The rules for how modes combine. Pure, so it can be tested without a screen. */
export function reduce(v: View, e: ViewEvent): View {
  switch (e.type) {
    case 'LOAD': return normalise(e.view);
    case 'LOOK': return { ...v, look: e.look };
    case 'EXPLODE': return { ...v, explode: clamp(e.value, 0, 1), cam: null };
    case 'CUT': return { ...v, cut: e.cut };
    case 'OPEN': {
      if (e.sys === v.sys) return { ...v, part: e.part, act: null, cam: null, hide: e.part ? v.hide.filter((h) => h !== e.part) : v.hide };
      return { ...v, sys: e.sys, part: e.part, hide: [], act: null, cut: null, cam: null, run: v.run && !!e.sys, flow: !!e.sys && FLOWING.has(e.sys), explode: e.sys ? v.explode : 0 };
    }
    // Starting the engine opens it, so there is something to see.
    case 'RUN': return { ...v, run: e.on, flow: e.on || (!!v.sys && FLOWING.has(v.sys)), cut: e.on && v.sys === 'engine' && !v.cut ? { axis: 'z', at: 0, flip: false } : v.cut };
    case 'SET': return { ...v, ...e.patch };
    case 'HIDE': return { ...v, hide: e.hidden ? [...v.hide, e.part] : v.hide.filter((h) => h !== e.part) };
    case 'WHOLE': return { ...DEFAULT_VIEW, sys: null, part: null, paint: v.paint, wheels: v.wheels, xdrive: v.xdrive, lights: v.lights };
    case 'REVEALED': return v;
  }
}

/** Opening, then exploring. Every change is allowed at any moment: movement always starts from where things are now. */
export const viewerMachine = setup({
  types: { context: {} as { view: View }, events: {} as ViewEvent, input: {} as { view: View; opening: boolean } },
  actions: { apply: assign(({ context, event }) => ({ view: reduce(context.view, event) })) },
  guards: { skipOpening: ({ context }) => context.view.sys !== null },
}).createMachine({
  id: 'viewer',
  context: ({ input }) => ({ view: normalise(input.view) }),
  initial: 'opening',
  states: {
    opening: { always: { guard: 'skipOpening', target: 'exploring' }, on: { REVEALED: 'exploring', '*': { target: 'exploring', actions: 'apply' } } },
    exploring: { on: { '*': { actions: 'apply' } } },
  },
});
