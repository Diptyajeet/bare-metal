import { formatFact } from '@bm/shared';
import { describe, expect, it } from 'vitest';
import manifest from './generated/manifest.json' with { type: 'json' };
import { search, seed, validateRelease } from './index.ts';

const titles = (q: string) => search(seed, q).map((h) => h.slug);
describe('published content', () => {
  it('passes every publishing rule', () => expect(validateRelease(seed, manifest)).toEqual([]));
  it('catches a fact without a source, a missing object and a missing description', () => {
    const bad = structuredClone(seed);
    bad.facts[0]!.sources = [];
    expect(validateRelease(bad, manifest).length).toBeGreaterThan(0);
    const b2 = structuredClone(seed);
    b2.parts[0]!.nodes = ['nothing_here'];
    expect(validateRelease(b2, manifest).join()).toContain('does not exist');
    const b3 = structuredClone(seed);
    b3.parts[0]!.simple = '';
    expect(validateRelease(b3, manifest).length).toBeGreaterThan(0);
  });
});
describe('search', () => {
  it('treats turbo, turbocharger and forced induction as the same idea', () => {
    for (const q of ['turbo', 'turbocharger', 'forced induction']) expect(titles(q).slice(0, 2).sort()).toEqual(['turbo-front', 'turbo-rear']);
  });
  it('understands American words and small typing mistakes', () => {
    expect(titles('hood')[0]).toBe('bonnet');
    expect(titles('crankshaf')[0]).toBe('crankshaft');
    expect(titles('cranckshaft')[0]).toBe('crankshaft');
    expect(titles('muffler')).toContain('silencer');
  });
  it('returns nothing for nonsense', () => expect(titles('zzqqxx')).toEqual([]));
});
describe('units', () => {
  it('converts numbers and leaves words alone', () => {
    expect(formatFact({ value: '380 mm', si: { n: [380], unit: 'mm' } }, 'imperial')).toBe('14.96 in');
    expect(formatFact({ value: 'Forged' }, 'imperial')).toBe('Forged');
  });
});
