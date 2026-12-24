'use client';
import Link from 'next/link';
import { useState } from 'react';
import { removeItem, saveNote, savePart, saveView, suggestCorrection } from '@/server/actions/member';
import { toQuery } from '@bm/viewer/state';
import { usePathname } from 'next/navigation';
import { Field, Say } from './form';
import { useAction } from './use-action';
import { useWorkbench } from './workbench';

export function PartTools({ part, saved, note }: { part: string; saved: boolean; note: string }) {
  const add = useAction(savePart);
  const keep = useAction(saveNote);
  const send = useAction(suggestCorrection);
  const [text, setText] = useState(note);
  const [open, setOpen] = useState(false);
  const has = saved || add.saved;
  return (
    <div className="mt-5 space-y-5">
      <div className="flex flex-wrap items-center gap-2.5">
        {has ? <Link href="/garage" className="btn">In your garage</Link> : <button type="button" className="btn" disabled={add.busy} onClick={() => add.go({ part })}>Save to garage</button>}
        <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>Suggest a correction</button>
      </div>
      {add.error && <Say error={add.error} />}
      {open && (send.saved ? <p role="status" className="text-good">Thank you. An editor will check it, and you can follow it in your account.</p> : (
        <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); send.go({ part, text: String(f.get('text')), url: String(f.get('url')) }); }}>
          <Field area label="What is wrong, and what is right?" name="text" required minLength={10} maxLength={2000} />
          <Field label="Link to a source" name="url" type="url" placeholder="https://" required hint="We only change facts that a source confirms." />
          <button type="submit" className="btn btn-main" disabled={send.busy}>Send</button><Say error={send.error} />
        </form>))}
      <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); keep.go({ part, text }); }}>
        <Field area label="Your private note" hint="Only you can read this." rows={3} maxLength={4000} value={text} onChange={(e) => { setText(e.target.value); keep.clear(); }} />
        <div className="flex items-center gap-3"><button type="submit" className="btn" disabled={keep.busy || (text === note && !keep.error)}>Save note</button><Say error={keep.error} ok={keep.saved ? 'Saved' : null} /></div>
      </form>
    </div>
  );
}
/** Saves the car exactly as it stands on the screen. */
export function SaveView() {
  const { view, release } = useWorkbench();
  const path = usePathname();
  const a = useAction(saveView);
  return (
    <form className="mt-4 space-y-2 border-t border-line pt-3" onSubmit={(e) => { e.preventDefault(); a.go({ name: String(new FormData(e.currentTarget).get('name')), path: /^\/m4(\/[a-z0-9-]+){0,2}$/.test(path) && !/parts|tours/.test(path) ? path : '/m4', query: toQuery(view) }); }}>
      <Field label="Save this view to your garage" name="name" defaultValue={`My ${release.car.short}`} maxLength={80} required />
      <button type="submit" className="btn w-full" disabled={a.busy}>Save view</button>
      <Say error={a.error} ok={a.saved ? 'Saved' : null} />
    </form>
  );
}
export function RemoveItem({ id, name }: { id: string; name: string }) {
  const a = useAction(removeItem);
  return <><button type="button" className="btn" disabled={a.busy} aria-label={`Remove ${name}`} onClick={() => a.go({ id })}>Remove</button>{a.error && <Say error={a.error} />}</>;
}
