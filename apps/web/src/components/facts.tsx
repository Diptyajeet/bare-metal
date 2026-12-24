import type { Fact, Release } from '@bm/shared';
import { notPublished } from '@bm/content/facts-gaps';
import { FactValue } from './part-client';

const day = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function Facts({ release, part, extra = [] }: { release: Release; part: string; extra?: string[] }) {
  const facts = release.facts.filter((f) => f.part === part);
  const gaps = notPublished[part] ?? [];
  const ids = [...new Set([...facts.flatMap((f) => f.sources), ...extra])];
  const sources = ids.map((id) => release.sources.find((s) => s.id === id)).filter((s) => !!s);
  const num = (id: string) => ids.indexOf(id) + 1;
  // the same value said by two sources is one row; different values are shown side by side with their versions
  const shown = (f: Fact) => [f.variant, f.market, f.year].filter(Boolean).join(', ');
  return (
    <>
      {facts.length + gaps.length > 0 && (
        <section aria-labelledby="facts">
          <h2 id="facts" className="mb-2">Facts</h2>
          <table className="facts"><tbody>
            {facts.map((f) => (
              <tr key={f.id}><th scope="row">{f.label}</th><td><span className="text-warm"><FactValue fact={{ value: f.value, si: f.si }} /></span>{f.sources.map((s) => <sup key={s} className="ml-1 text-faint"><a href={`#source-${num(s)}`} className="no-underline" aria-label={`Source ${num(s)}`}>{num(s)}</a></sup>)}
                <span className="block text-[0.8rem] text-faint">{shown(f)}{f.note ? `. ${f.note}` : ''}</span></td></tr>
            ))}
            {gaps.map((g) => <tr key={g}><th scope="row">{g}</th><td className="text-faint">Not published</td></tr>)}
          </tbody></table>
        </section>
      )}
      {sources.length > 0 && (
        <section aria-labelledby="sources">
          <h2 id="sources" className="mb-2">Sources</h2>
          <ol className="space-y-2 text-sm text-soft">
            {sources.map((s, i) => <li key={s.id} id={`source-${i + 1}`} className="flex gap-2"><span>{i + 1}.</span><span><a href={s.url} rel="noreferrer" target="_blank">{s.title}</a>. {s.publisher}, {s.published}. Checked on {day(s.checked)}.</span></li>)}
          </ol>
        </section>
      )}
    </>
  );
}
