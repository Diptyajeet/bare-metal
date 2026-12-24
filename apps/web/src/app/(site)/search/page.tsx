import type { Metadata } from 'next';
import Link from 'next/link';
import { getDb } from '@/server/db';
import { getReleaseInfo } from '@/server/release';
import { searchRelease } from '@/server/search';

export const metadata: Metadata = { title: 'Search' };
export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.slice(0, 100) ?? '';
  const { id, snapshot, preview } = await getReleaseInfo();
  const hits = q && !preview ? await searchRelease(await getDb(), id, q) : [];
  const href = (h: (typeof hits)[number]) => { const p = snapshot.parts.find((x) => x.slug === h.slug); return h.kind === 'system' ? `/m4/${h.slug}` : h.kind === 'tour' ? `/m4/tours/${h.slug}` : p ? `/m4/${p.system}/${p.slug}` : '/m4/parts#car'; };
  return (
    <>
      <h1>Search</h1>
      <form role="search" className="flex gap-2"><label htmlFor="q" className="sr-only">Search parts, systems, tours and facts</label><input id="q" name="q" type="search" defaultValue={q} className="field" placeholder="Turbo, brake, 510 PS" /><button type="submit" className="btn btn-main">Search</button></form>
      {q && <p role="status" className="text-soft">{hits.length ? `${hits.length} results for “${q}”` : <>Nothing matches “{q}”. Try a shorter word, or open <Link href="/m4/parts">all parts</Link>.</>}</p>}
      <ul>{hits.map((h) => <li key={h.kind + h.slug + h.title} className="border-t border-line py-3"><Link href={href(h)} className="narrow text-lg">{h.title}</Link><p className="text-sm text-soft">{h.detail}</p></li>)}</ul>
    </>
  );
}
