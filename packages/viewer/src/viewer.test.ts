import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { createActor } from 'xstate';
import { seed, type Manifest } from '@bm/content';
import manifestJson from '@bm/content/manifest' with { type: 'json' };
import { buildSlots, createLayout, inFocus } from './layout.ts';
import { REST, identity, poseSlot } from './motion.ts';
import { ACTS, DEFAULT_VIEW, LOOKS, PAINTS, WHEELS, fromQuery, normalise, reduce, toQuery, viewerMachine, type View, type ViewEvent } from './state.ts';

const manifest = manifestJson as Manifest;
const slots = buildSlots(seed, manifest);
const layout = createLayout(seed, slots);
const num = (min: number, max: number) => fc.double({ min, max, noNaN: true });
const partArb = fc.constantFrom(...seed.parts.map((p) => p.slug));
const sysArb = fc.constantFrom(...seed.systems.map((s) => s.slug));
const viewArb: fc.Arbitrary<View> = fc.record({
  look: fc.constantFrom(...LOOKS), explode: num(0, 1), sys: fc.option(sysArb), part: fc.option(partArb), hide: fc.array(partArb, { maxLength: 5 }),
  cut: fc.option(fc.record({ axis: fc.constantFrom('x', 'y', 'z'), at: num(-2, 5), flip: fc.boolean() })),
  flow: fc.boolean(), run: fc.boolean(), rpm: num(0, 9000), throttle: num(-1, 2), gear: num(0, 9), deg: num(0, 720), act: fc.option(fc.constantFrom(...ACTS)),
  bonnet: fc.boolean(), doors: fc.boolean(), boot: fc.boolean(), lights: fc.boolean(), xdrive: fc.boolean(),
  paint: fc.constantFrom(...(Object.keys(PAINTS) as View['paint'][])), wheels: fc.constantFrom(...(Object.keys(WHEELS) as View['wheels'][])),
  cam: fc.option(fc.record({ target: fc.tuple(num(-9, 9), num(-9, 9), num(-9, 9)), theta: num(-7, 7), phi: num(0, 3.2), radius: num(0, 20) })),
}) as fc.Arbitrary<View>;

describe('links', () => {
  it('restore exactly the same view', () => fc.assert(fc.property(viewArb, (v) => { expect(fromQuery(toQuery(v))).toEqual(normalise(v)); })));
  it('never fail on nonsense', () => fc.assert(fc.property(fc.string(), (s) => { const v = fromQuery(s); expect(normalise(v)).toEqual(v); })));
  it('stay short for the default view', () => expect(toQuery(DEFAULT_VIEW)).toBe(''));
});

describe('exploded view', () => {
  it('at 0, returns every object to its exact place', () => fc.assert(fc.property(viewArb, (v) => {
    for (const [i, t] of layout({ ...v, explode: 0 }).entries()) expect(t.offset).toEqual([0, v.sys === 'engine' && slots[i]!.pkg === 'engine' ? 0.22 : 0, 0]);
  }), { numRuns: 30 }));
  it('moves every part of the opened engine away from its neighbours', () => {
    const t = layout({ ...DEFAULT_VIEW, sys: 'engine', explode: 1 });
    const spots = new Set(slots.map((s, i) => [s, t[i]!] as const).filter(([s]) => s.system === 'engine').map(([s, x]) => `${s.part}`.concat(x.offset.map((o) => o.toFixed(2)).join())));
    expect(spots.size).toBeGreaterThan(20);
  });
});

describe('moving parts', () => {
  it('sit exactly where the model has them when everything rests', () => {
    const m = identity(new Float64Array(12));
    const id = identity(new Float64Array(12));
    // valves are modelled shut, and at 0 degrees some of them are open
    for (const s of slots) if (!/^(valve|spring|follower)_(in|ex)$/.test(s.node)) poseSlot(m, s, REST).forEach((x, i) => expect(Math.abs(x - id[i]!), s.node).toBeLessThan(1e-9));
  });
  it('return to the same place after one full cycle', () => fc.assert(fc.property(num(0, 720), (deg) => {
    const [a, b] = [new Float64Array(12), new Float64Array(12)];
    for (const s of slots.filter((x) => x.pkg === 'engine' && !x.node.includes('rotor') && x.node !== 'water_pump_impeller')) {
      poseSlot(a, s, { ...REST, deg }); poseSlot(b, s, { ...REST, deg: deg + 720 });
      a.forEach((x, i) => expect(x).toBeCloseTo(b[i]!, 8));
    }
  }), { numRuns: 20 }));
});

describe('modes', () => {
  it('any order of events leaves a valid view', () => {
    const ev: fc.Arbitrary<ViewEvent> = fc.oneof(
      fc.constantFrom<ViewEvent>({ type: 'WHOLE' }, { type: 'RUN', on: true }, { type: 'RUN', on: false }, { type: 'CUT', cut: null }, { type: 'REVEALED' }),
      fc.record({ type: fc.constant('EXPLODE' as const), value: num(-1, 2) }), fc.record({ type: fc.constant('LOOK' as const), look: fc.constantFrom(...LOOKS) }),
      fc.record({ type: fc.constant('OPEN' as const), sys: fc.option(sysArb), part: fc.option(partArb) }));
    fc.assert(fc.property(fc.array(ev, { maxLength: 25 }), (list) => {
      const v = list.reduce(reduce, DEFAULT_VIEW);
      expect(v.explode).toBeGreaterThanOrEqual(0);
      expect(v.explode).toBeLessThanOrEqual(1);
      expect(reduce(v, { type: 'WHOLE' })).toEqual(DEFAULT_VIEW);
    }));
  });
  it('starting the engine opens it', () => {
    const v = reduce(reduce(DEFAULT_VIEW, { type: 'OPEN', sys: 'engine', part: null }), { type: 'RUN', on: true });
    expect(v.cut).toEqual({ axis: 'z', at: 0, flip: false });
    expect(v.flow).toBe(true);
  });
  it('the opening can be interrupted by any action', () => {
    const a = createActor(viewerMachine, { input: { view: DEFAULT_VIEW, opening: true } }).start();
    expect(a.getSnapshot().value).toBe('opening');
    a.send({ type: 'LOOK', look: 'xray' });
    expect(a.getSnapshot().value).toBe('exploring');
    expect(a.getSnapshot().context.view.look).toBe('xray');
  });
  it('keeps the chosen part solid in every mode', () => {
    for (const p of seed.parts) for (const look of LOOKS) {
      const t = layout({ ...DEFAULT_VIEW, sys: p.system, part: p.slug, look, run: true, flow: true });
      slots.forEach((s, i) => { if (s.part === p.slug) expect(t[i]!.solid, p.slug).toBe(1); });
      expect(slots.some((s) => s.part === p.slug && inFocus(p.system, s))).toBe(true);
    }
  });
});
