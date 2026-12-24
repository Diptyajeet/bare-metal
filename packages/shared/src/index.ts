import { z } from 'zod';

/** The working name lives here and nowhere else. */
export const BRAND = 'Bare Metal';
export const NOTICE =
  'Independent educational project. Not affiliated with, sponsored by or approved by BMW AG. BMW and M model names are trademarks of BMW AG.';
export const ILLUSTRATIVE = 'Illustrative shape. Position and proportions simplified.';

export const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(60);
export const vec3 = z.tuple([z.number(), z.number(), z.number()]);
export type Vec3 = z.infer<typeof vec3>;

export const sourceSchema = z.object({
  id: slug,
  title: z.string().min(3),
  publisher: z.string().min(2),
  official: z.boolean(),
  url: z.url({ protocol: /^https$/ }),
  published: z.string(),
  checked: z.iso.date(),
});
export type Source = z.infer<typeof sourceSchema>;

export const factSchema = z.object({
  id: slug,
  part: slug,
  label: z.string().min(2),
  value: z.string().min(1),
  /** Present when the number can be converted. */
  si: z.object({ n: z.array(z.number()).min(1).max(2), unit: z.enum(['mm', 'bar', 'Nm', 'PS', 'kg', 'l', 'cm3', 'kmh', 'mch']) }).optional(),
  variant: z.string(),
  market: z.string(),
  year: z.string(),
  sources: z.array(slug).min(1),
  note: z.string().optional(),
});
export type Fact = z.infer<typeof factSchema>;

export const GEOMETRY_LABEL = {
  illustrative: ILLUSTRATIVE,
  published: 'Made from published dimensions. Remaining shape is illustrative.',
  licensed: 'Licensed model.',
} as const;

export const partSchema = z.object({
  slug,
  name: z.string().min(2),
  system: slug,
  parent: slug.optional(),
  nodes: z.array(z.string().regex(/^[a-z][a-z0-9_]*$/)),
  what: z.string().min(10),
  does: z.string().min(10),
  simple: z.string().min(40),
  engineer: z.string().min(40),
  why: z.object({ text: z.string(), source: slug }).optional(),
  links: z.array(slug),
  synonyms: z.array(z.string()),
  /** Direction and distance in metres along which the part leaves its parent. */
  explode: vec3,
  /** Where the name is written, when the middle of the part is a bad place. Metres, assembled car. */
  label: vec3.optional(),
  /** Camera direction from the part, and distance as a multiple of its size. */
  view: z.object({ dir: vec3, zoom: z.number().positive() }).optional(),
  geometry: z.enum(['illustrative', 'published', 'licensed']),
  variant: z.enum(['xdrive']).optional(),
  materials: z.array(z.object({ name: z.enum(['aluminium', 'steel', 'carbon', 'iron', 'ceramic']), source: slug })).optional(),
  oldSlugs: z.array(slug).optional(),
});
export type Part = z.infer<typeof partSchema>;

export const systemSchema = z.object({ slug, name: z.string(), summary: z.string(), packages: z.array(z.string()), flows: z.array(z.string()), explode: vec3 });
export type System = z.infer<typeof systemSchema>;

export const tourStepSchema = z.object({ part: slug.optional(), title: z.string(), text: z.string(), state: z.string() });
export const tourSchema = z.object({ slug, name: z.string(), summary: z.string(), steps: z.array(tourStepSchema).min(2) });
export type Tour = z.infer<typeof tourSchema>;

export const releaseSchema = z.object({
  car: z.object({ slug, name: z.string(), short: z.string(), code: z.string(), variant: z.string() }),
  systems: z.array(systemSchema),
  parts: z.array(partSchema),
  facts: z.array(factSchema),
  sources: z.array(sourceSchema),
  tours: z.array(tourSchema),
});
export type Release = z.infer<typeof releaseSchema>;

const IMPERIAL = {
  mm: ['in', 1 / 25.4, 2], bar: ['psi', 14.5038, 0], Nm: ['lb-ft', 0.737562, 0], PS: ['hp', 0.98632, 0], kg: ['lb', 2.20462, 0],
  l: ['US gal', 0.264172, 1], cm3: ['cu in', 0.0610237, 0], kmh: ['mph', 0.621371, 0], mch: ['ft', 3.28084, 0],
} as const;

/** Converted text, or the original when nothing sensible exists. */
export function formatFact(f: Pick<Fact, 'value' | 'si'>, units: 'metric' | 'imperial'): string {
  if (units === 'metric' || !f.si) return f.value;
  const [unit, k, d] = IMPERIAL[f.si.unit];
  const s = f.si.n.map((n) => (n * k).toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }));
  return `${s.join(f.si.unit === 'mm' ? ' × ' : ' to ')} ${unit}`;
}
