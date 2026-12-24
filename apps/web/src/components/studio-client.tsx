'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Fact, Part, Source } from '@bm/shared';
import * as s from '@/server/actions/studio';
import type { ReviewState, Role } from '@/server/db/schema';
import { Field, Say } from './form';
import { useAction } from './use-action';

const val = (f: FormData, k: string) => String(f.get(k) ?? '');
const STATE_NAME: Record<ReviewState, string> = { draft: 'Draft', review: 'Waiting for review', approved: 'Approved' };

export function Review({ kind, id, state, canApprove }: { kind: 'part' | 'fact'; id: string; state: ReviewState; canApprove: boolean }) {
  const a = useAction(s.setReviewState);
  const to = (x: ReviewState, label: string, main = false) => <button type="button" className={`btn ${main ? 'btn-main' : ''}`} disabled={a.busy} onClick={() => a.go({ kind, id, to: x })}>{label}</button>;
  return (
    <div className="flex flex-wrap items-center gap-2"><span className={`mr-1 text-sm ${state === 'approved' ? 'text-good' : 'text-mark'}`}>{STATE_NAME[state]}</span>
      {state === 'draft' && to('review', 'Ask for review')}{state !== 'approved' && canApprove && to('approved', 'Approve', true)}{state === 'review' && to('draft', 'Send back')}{a.error && <Say error={a.error} />}</div>
  );
}
export function PartText({ part, sources }: { part: Part; sources: Source[] }) {
  const a = useAction(s.savePartText);
  return (
    <form className="space-y-4" onChange={a.clear} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); a.go({ slug: part.slug, name: val(f, 'name'), what: val(f, 'what'), does: val(f, 'does'), simple: val(f, 'simple'), engineer: val(f, 'engineer'), whyText: val(f, 'whyText'), whySource: val(f, 'whySource'), synonyms: val(f, 'synonyms'), links: val(f, 'links') }); }}>
      <Field label="Name" name="name" defaultValue={part.name} required />
      <Field area rows={2} label="What it is" name="what" defaultValue={part.what} required />
      <Field area rows={2} label="What it does" name="does" defaultValue={part.does} required />
      <Field area rows={5} label="How it works, simple" name="simple" defaultValue={part.simple} required minLength={40} />
      <Field area rows={6} label="How it works, engineer" name="engineer" defaultValue={part.engineer} required minLength={40} />
      <Field area rows={3} label="Why it is built this way" hint="Only with a source that says so." name="whyText" defaultValue={part.why?.text} />
      <label className="block text-sm text-soft">Source for the reason<select name="whySource" className="field mt-1 text-base text-warm" defaultValue={part.why?.source ?? ''}><option value="">None</option>{sources.map((x) => <option key={x.id} value={x.id}>{x.title}</option>)}</select></label>
      <Field label="Other names, separated by commas" name="synonyms" defaultValue={part.synonyms.join(', ')} />
      <Field label="Connected parts, separated by commas" hint="Use the short names from the address, such as turbo-front." name="links" defaultValue={part.links.join(', ')} />
      <div className="flex items-center gap-3"><button type="submit" className="btn btn-main" disabled={a.busy}>Save as draft</button><Say error={a.error} ok={a.saved ? 'Saved as draft' : null} /></div>
    </form>
  );
}
const UNITS = [['', 'No conversion'], ['mm', 'Millimetres'], ['bar', 'Bar'], ['Nm', 'Newton metres'], ['PS', 'PS'], ['kg', 'Kilograms'], ['l', 'Litres'], ['cm3', 'Cubic centimetres'], ['kmh', 'km/h'], ['mch', 'Metres']] as const;
export function FactForm({ part, fact, sources, onDone }: { part: string; fact?: Fact; sources: Source[]; onDone?: () => void }) {
  const a = useAction(s.saveFact);
  return (
    <form className="grid gap-4 border-l border-line pl-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); a.go({ id: fact?.id ?? '', part, label: val(f, 'label'), value: val(f, 'value'), unit: val(f, 'unit') as '', number: val(f, 'number'), variant: val(f, 'variant'), market: val(f, 'market'), year: val(f, 'year'), note: val(f, 'note'), sources: f.getAll('sources').map(String) }, () => { if (!fact) form.reset(); onDone?.(); }); }}>
      <Field label="What is measured" name="label" defaultValue={fact?.label} required minLength={2} />
      <Field label="Value as the source writes it" name="value" defaultValue={fact?.value} required />
      <label className="block text-sm text-soft">Unit<select name="unit" className="field mt-1 text-base text-warm" defaultValue={fact?.si?.unit ?? ''}>{UNITS.map(([v, n]) => <option key={v} value={v}>{n}</option>)}</select></label>
      <Field label="Plain number" hint="For two numbers write 84 x 90." name="number" defaultValue={fact?.si?.n.join(' x ')} />
      <Field label="Version" name="variant" defaultValue={fact?.variant} required /><Field label="Market" name="market" defaultValue={fact?.market} required />
      <Field label="Year" name="year" defaultValue={fact?.year} required /><Field label="Remark" name="note" defaultValue={fact?.note} />
      <fieldset className="max-h-48 overflow-y-auto sm:col-span-2"><legend className="mb-1 text-sm text-soft">Sources: one official, or two independent ones</legend>{sources.map((x) => <label key={x.id} className="flex min-h-8 items-start gap-2 py-0.5 text-sm"><input type="checkbox" name="sources" value={x.id} defaultChecked={fact?.sources.includes(x.id)} className="mt-1" />{x.title} <span className="text-faint">({x.publisher}{x.official ? ', official' : ''})</span></label>)}</fieldset>
      <div className="flex items-center gap-3 sm:col-span-2"><button type="submit" className="btn btn-main" disabled={a.busy}>{fact ? 'Save as draft' : 'Add fact'}</button><Say error={a.error} ok={a.saved ? 'Saved as draft' : null} /></div>
    </form>
  );
}
export function FactRow({ fact, sources, state, canApprove }: { fact: Fact; sources: Source[]; state: ReviewState; canApprove: boolean }) {
  const [open, setOpen] = useState(false);
  const del = useAction(s.removeFact);
  return (
    <li className="space-y-3 border-t border-line py-3">
      <div className="flex flex-wrap items-center gap-3"><span className="min-w-48 flex-1"><span className="text-soft">{fact.label}:</span> {fact.value}<span className="block text-xs text-faint">{fact.variant}, {fact.market}, {fact.year}. {fact.sources.length} source{fact.sources.length > 1 ? 's' : ''}</span></span><Review kind="fact" id={fact.id} state={state} canApprove={canApprove} />
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>Edit</button>{canApprove && <button type="button" className="btn btn-bad" disabled={del.busy} aria-label={`Remove fact ${fact.label}`} onClick={() => { if (confirm(`Remove “${fact.label}: ${fact.value}”?`)) del.go({ id: fact.id }); }}>Remove</button>}</div>
      {del.error && <Say error={del.error} />}{open && <FactForm part={fact.part} fact={fact} sources={sources} onDone={() => setOpen(false)} />}
    </li>
  );
}
export function SourceForm() {
  const a = useAction(s.addSource);
  return (
    <form className="grid gap-4 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); const form = e.currentTarget; const f = new FormData(form); a.go({ id: val(f, 'id'), title: val(f, 'title'), publisher: val(f, 'publisher'), url: val(f, 'url'), published: val(f, 'published'), checked: val(f, 'checked'), official: f.has('official') }, () => form.reset()); }}>
      <Field label="Title" name="title" required minLength={3} /><Field label="Publisher" name="publisher" required minLength={2} /><Field label="Address" name="url" type="url" placeholder="https://" required /><Field label="Short name" name="id" pattern="[a-z0-9]+(-[a-z0-9]+)*" hint="Small letters and hyphens." required />
      <Field label="Published" name="published" placeholder="September 2020" required /><Field label="Date you checked it" name="checked" type="date" required />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="official" />This is from the maker</label>
      <div className="flex items-center gap-3 sm:col-span-2"><button type="submit" className="btn btn-main" disabled={a.busy}>Add source</button><Say error={a.error} ok={a.saved ? 'Added' : null} /></div>
    </form>
  );
}
export function PublishForm({ blocked }: { blocked: boolean }) {
  const a = useAction(s.publishRelease);
  const [held, setHeld] = useState<string[] | null>(null);
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); a.go({ note: val(new FormData(e.currentTarget), 'note') }, (d) => setHeld(d.held)); }}>
      <Field label="What changed?" name="note" required minLength={3} maxLength={300} />
      <div className="flex items-center gap-3"><button type="submit" className="btn btn-main" disabled={a.busy || blocked}>{a.busy ? 'Publishing' : 'Publish'}</button><Say error={a.error} ok={a.saved ? `Published.${held?.length ? ` ${held.length} unapproved change${held.length > 1 ? 's' : ''} left out.` : ''}` : null} /></div>
    </form>
  );
}
export function Rollback({ id }: { id: number }) {
  const a = useAction(s.rollbackRelease);
  return <><button type="button" className="btn" disabled={a.busy} aria-label={`Go back to release ${id}`} onClick={() => a.go({ id })}>Go back to this one</button>{a.error && <Say error={a.error} />}</>;
}
export function PreviewLink() {
  const a = useAction(s.previewLink as (x: undefined) => ReturnType<typeof s.previewLink>);
  const [url, setUrl] = useState<string | null>(null);
  return <div className="space-y-2"><button type="button" className="btn" disabled={a.busy} onClick={() => a.go(undefined, (d) => setUrl(new URL(d, location.origin).href))}>Make a preview link</button>{url && <p className="text-sm"><a href={url} className="break-all">{url}</a><span className="block text-faint">Works for 24 hours, for anyone who has it.</span></p>}{a.error && <Say error={a.error} />}</div>;
}
export function Decide({ id }: { id: string }) {
  const a = useAction(s.decideCorrection);
  const [reply, setReply] = useState('');
  return <div className="mt-3 space-y-2"><Field label="Answer to the sender" value={reply} maxLength={1000} onChange={(e) => setReply(e.target.value)} /><div className="flex gap-2"><button type="button" className="btn btn-main" disabled={a.busy} onClick={() => a.go({ id, accept: true, reply })}>Accept</button><button type="button" className="btn" disabled={a.busy} onClick={() => a.go({ id, accept: false, reply })}>Decline</button></div>{a.error && <Say error={a.error} />}</div>;
}
export function RoleSelect({ id, name, role }: { id: string; name: string; role: Role }) {
  const a = useAction(s.setRole);
  return <><select aria-label={`Role of ${name}`} className="field !w-auto" defaultValue={role} disabled={a.busy} onChange={(e) => a.go({ id, role: e.target.value as Role })}><option value="member">Member</option><option value="editor">Editor</option><option value="reviewer">Reviewer</option><option value="owner">Owner</option></select><Say error={a.error} ok={a.saved ? 'Changed' : null} /></>;
}
export function Upload() {
  const router = useRouter();
  const [say, setSay] = useState<{ error?: string; ok?: string }>({});
  const [busy, setBusy] = useState(false);
  const send = async (file: File) => {
    setBusy(true); setSay({});
    try {
      const a = await s.startUpload({ name: file.name, bytes: file.size });
      if (!a.ok) { setSay({ error: a.error }); return; }
      const r = await fetch(a.data.url, { method: 'PUT', body: file });
      if (!r.ok) { setSay({ error: 'the file was not accepted.' }); return; }
      const b = await s.finishUpload({ key: a.data.key });
      setSay(b.ok ? { ok: 'Uploaded and checked. See the result in the list.' } : { error: b.error });
      router.refresh();
    } catch { setSay({ error: 'no connection.' }); } finally { setBusy(false); }
  };
  return <form onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget).get('file'); if (f instanceof File && f.size) void send(f); }} className="space-y-3"><Field label="GLB file, up to 40 MB" name="file" type="file" accept=".glb" required /><button type="submit" className="btn btn-main" disabled={busy}>{busy ? 'Uploading' : 'Upload and check'}</button><Say {...say} /></form>;
}
