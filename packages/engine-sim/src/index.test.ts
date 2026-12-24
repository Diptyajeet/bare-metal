import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { beltPath, CYLINDERS, crankPin, cycleAngle, drivelineRatios, events, firingFrequency, firingOrder, GEOMETRY, pinHeight, relativeVolume, rodAngle, skirtClearance, strokeOf, valveClearance, valveLift, type Cylinder } from './index.ts';

const angle = fc.double({ min: -7200, max: 7200, noNaN: true });
const cyl = fc.constantFrom(...CYLINDERS);

describe('piston and crank', () => {
  it('moves by exactly the stroke', () => {
    for (const c of CYLINDERS) {
      const h = Array.from({ length: 720 }, (_, d) => pinHeight(d, c));
      expect(Math.max(...h) - Math.min(...h)).toBeCloseTo(GEOMETRY.stroke, 9);
    }
  });
  it('keeps the rod the same length at every angle', () => {
    fc.assert(fc.property(angle, cyl, (d, c) => {
      const [up, side] = crankPin(d, c);
      expect(Math.hypot(pinHeight(d, c) - up, side)).toBeCloseTo(GEOMETRY.rod, 9);
      expect(GEOMETRY.rod * Math.sin(rodAngle(d, c))).toBeCloseTo(side, 9);
    }));
  });
  it('never lets a piston touch a valve or the crankshaft', () => {
    fc.assert(fc.property(angle, cyl, (d, c) => {
      expect(valveClearance('in', d, c)).toBeGreaterThan(0.001);
      expect(valveClearance('ex', d, c)).toBeGreaterThan(0.001);
      expect(skirtClearance(d, c)).toBeGreaterThan(0.001);
    }), { numRuns: 5000 });
  });
});

describe('four-stroke cycle', () => {
  it('fires 1-5-3-6-2-4 and covers each cylinder once in 720 degrees', () => {
    const seen: Cylinder[] = [];
    for (let d = 0; d < 720; d++) for (const c of CYLINDERS) if (cycleAngle(d, c) === 0) seen.push(c);
    expect(seen).toEqual([1, 5, 3, 6, 2, 4]);
    expect(firingOrder()).toEqual([1, 5, 3, 6, 2, 4]);
  });
  it('has a cylinder at top dead centre each time one fires', () => {
    for (const c of CYLINDERS) {
      const d = GEOMETRY.fireAt[c - 1]!;
      expect(pinHeight(d, c)).toBeCloseTo(GEOMETRY.stroke / 2 + GEOMETRY.rod, 9);
    }
  });
  it('repeats every 720 degrees', () => {
    fc.assert(fc.property(fc.integer({ min: 0, max: 719 }), fc.integer({ min: -9, max: 9 }), cyl, (d, k, c) => {
      expect(strokeOf(d + 720 * k, c)).toBe(strokeOf(d, c));
      expect(valveLift('in', d + 720 * k, c)).toBeCloseTo(valveLift('in', d, c), 9);
    }));
  });
  it('keeps both valves shut while the mixture burns', () => {
    for (const c of CYLINDERS) for (let a = 0; a < 90; a++) {
      const e = events(GEOMETRY.fireAt[c - 1]! + a, c);
      expect(e.intake + e.exhaust).toBe(0);
    }
  });
  it('compresses to the published ratio', () => {
    expect(relativeVolume(180, 1) / relativeVolume(0, 1)).toBeCloseTo(9.3, 6);
  });
});

describe('drive', () => {
  it('fires three times per turn', () => expect(firingFrequency(6000)).toBe(300));
  it('wraps a belt around two equal circles', () => {
    const b = beltPath([{ x: 0, y: 0, r: 1 }, { x: 4, y: 0, r: 1 }]);
    expect(b.length).toBeCloseTo(8 + 2 * Math.PI, 2);
    const p = b.at(b.length * 3.25);
    const q = b.at(b.length * 0.25);
    expect(p.x).toBeCloseTo(q.x, 6);
  });
  it('turns the wheels more slowly than the crankshaft in every gear', () => {
    for (let i = 1; i <= 8; i++) expect(drivelineRatios(i).wheel).toBeLessThan(1);
  });
});
