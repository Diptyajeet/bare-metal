import type { Release } from '@bm/shared';
import { parts } from './parts.ts';
import { facts, notPublished, sources } from './sources.ts';
import { systems } from './systems.ts';
import { tours } from './tours.ts';

/** The content this repository ships with. The database starts from this seed. */
export const seed: Release = {
  car: { slug: 'm4', name: 'M4 Competition Coupé', short: 'M4', code: 'G82', variant: 'Rear-wheel drive, 2021' },
  systems, parts, facts, sources, tours,
};
export { notPublished };
export { search, SYNONYM_GROUPS, type Hit } from './search.ts';
export { validateRelease, type Manifest } from './validate.ts';
