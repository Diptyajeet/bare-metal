import type { Release } from '@bm/shared';

/** Words that mean the same thing to different people. */
export const SYNONYM_GROUPS = [
  ['turbo', 'turbocharger', 'forced induction', 'supercharging', 'boost'],
  ['bonnet', 'hood'], ['boot', 'trunk'], ['wing', 'fender'], ['tyre', 'tire'], ['damper', 'shock absorber', 'shock'],
  ['gearbox', 'transmission'], ['petrol', 'gasoline', 'gas', 'fuel'], ['windscreen', 'windshield'], ['silencer', 'muffler'],
  ['anti-roll bar', 'sway bar', 'stabiliser'], ['intercooler', 'charge air cooler', 'charge cooler'], ['disc', 'rotor'], ['differential', 'diff'],
  ['exhaust manifold', 'header'], ['catalyst', 'catalytic converter', 'cat'], ['ecu', 'control unit', 'computer'], ['aluminium', 'aluminum'],
];
export type Hit = { kind: 'part' | 'system' | 'tour' | 'fact'; slug: string; title: string; detail: string; score: number };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const grams = (s: string) => {
  const t = `  ${s} `;
  return new Set(Array.from({ length: Math.max(0, t.length - 2) }, (_, i) => t.slice(i, i + 3)));
};
function similar(a: string, b: string) {
  const [x, y] = [grams(a), grams(b)];
  let n = 0;
  for (const g of x) if (y.has(g)) n++;
  return n / (x.size + y.size - n || 1);
}

/** Works in the browser and offline. The server adds Postgres full-text search on top. */
export function search(r: Pick<Release, 'parts' | 'systems' | 'tours' | 'facts'>, query: string, limit = 12): Hit[] {
  const q = norm(query);
  if (!q) return [];
  const terms = new Set([q]);
  for (const g of SYNONYM_GROUPS) if (g.some((w) => norm(w) === q || (q.length > 3 && norm(w).startsWith(q)))) g.forEach((w) => terms.add(norm(w)));
  const rate = (title: string, extra: string[], body: string) => {
    let best = 0;
    for (const t of terms) {
      const w = t === q ? 1 : 0.8;
      const n = norm(title);
      if (n === t) best = Math.max(best, 100 * w);
      else if (n.startsWith(t)) best = Math.max(best, 80 * w);
      else if (` ${n}`.includes(` ${t}`)) best = Math.max(best, 70 * w);
      if (extra.some((e) => norm(e) === t)) best = Math.max(best, 66 * w);
      else if (extra.some((e) => ` ${norm(e)}`.includes(` ${t}`))) best = Math.max(best, 52 * w);
      if (t.length > 2 && ` ${norm(body)} `.includes(` ${t}`)) best = Math.max(best, 26 * w);
    }
    if (best < 40 && q.length > 3) {
      const s = Math.max(...[title, ...extra].flatMap((x) => [similar(q, norm(x)), ...norm(x).split(' ').map((w) => similar(q, w))]));
      if (s > 0.34) best = Math.max(best, 48 * s);
    }
    return best;
  };
  const names = new Map(r.parts.map((p) => [p.slug, p.name]));
  const hits: Hit[] = [
    ...r.systems.map((s) => ({ kind: 'system' as const, slug: s.slug, title: s.name, detail: s.summary, score: rate(s.name, [], s.summary) * 1.02 })),
    ...r.parts.map((p) => ({ kind: 'part' as const, slug: p.slug, title: p.name, detail: p.what, score: rate(p.name, p.synonyms, `${p.what} ${p.does}`) })),
    ...r.tours.map((t) => ({ kind: 'tour' as const, slug: t.slug, title: t.name, detail: t.summary, score: rate(t.name, [], t.summary) * 0.9 })),
    ...r.facts.map((f) => ({ kind: 'fact' as const, slug: f.part, title: `${f.label}: ${f.value}`, detail: names.get(f.part) ?? 'The whole car', score: rate(f.label, [], f.value) * 0.85 })),
  ];
  return hits.filter((h) => h.score > 10).sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}
