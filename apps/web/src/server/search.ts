import { SYNONYM_GROUPS } from '@bm/content/search';
import { sql } from 'drizzle-orm';
import type { Db } from './db';

export type Found = { kind: 'part' | 'system' | 'tour' | 'fact'; slug: string; title: string; detail: string };
/** Optional: turns text into numbers so that meaning can be compared. Without one, search uses words and spelling only. */
export interface Embedder { nearest(db: Db, release: number, query: string, limit: number): Promise<Found[]> }

/** Joins several ranked lists. A result that is near the top of more than one list wins. */
export function fuse<T>(lists: T[][], key: (x: T) => string, limit: number, k = 60): T[] {
  const score = new Map<string, { x: T; s: number }>();
  for (const list of lists) list.forEach((x, i) => { const e = score.get(key(x)) ?? { x, s: 0 }; e.s += 1 / (k + i + 1); score.set(key(x), e); });
  return [...score.values()].sort((a, b) => b.s - a.s).slice(0, limit).map((e) => e.x);
}

export async function searchRelease(db: Db, release: number, q: string, limit = 25, embedder?: Embedder): Promise<Found[]> {
  const query = q.trim().toLowerCase().slice(0, 100);
  if (!query) return [];
  const same = new Set([query]);
  for (const g of SYNONYM_GROUPS) if (g.includes(query)) g.forEach((w) => same.add(w));
  const words = [...same].map((w) => `"${w.replace(/"/g, '')}"`).join(' or ');
  const doc = sql`to_tsvector('english', title || ' ' || words || ' ' || body)`;
  const run = async (s: ReturnType<typeof sql>) => { const r = (await db.execute(s)) as unknown as { rows?: Found[] } & Found[]; return Array.from(r.rows ?? r) as Found[]; };
  const [text, spelling, meaning] = await Promise.all([
    run(sql`select kind, slug, title, detail from search_doc, websearch_to_tsquery('english', ${words}) tq where release = ${release} and ${doc} @@ tq
      order by ts_rank(setweight(to_tsvector('english', title), 'A') || setweight(to_tsvector('english', words), 'B') || setweight(to_tsvector('english', body), 'D'), tq) desc, title limit 40`),
    run(sql`select kind, slug, title, detail from search_doc where release = ${release} and (word_similarity(${query}, title) > 0.45 or word_similarity(${query}, words) > 0.6)
      order by greatest(word_similarity(${query}, title), word_similarity(${query}, words) * 0.9) desc, title limit 40`),
    embedder?.nearest(db, release, query, 40) ?? [],
  ]);
  return fuse([text, spelling, meaning], (x) => `${x.kind}:${x.slug}:${x.title}`, limit);
}
