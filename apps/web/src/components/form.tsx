'use client';
import { useId, type ComponentProps, type ReactNode } from 'react';

export function Field({ label, hint, area, ...p }: { label: string; hint?: ReactNode; area?: boolean } & ComponentProps<'input'> & { rows?: number }) {
  const id = useId();
  const common = { id, className: 'field', 'aria-describedby': hint ? `${id}-h` : undefined };
  return (
    <div>
      <label htmlFor={id} className="mb-1 block text-sm text-soft">{label}</label>
      {area ? <textarea {...(p as unknown as ComponentProps<'textarea'>)} rows={p.rows ?? 4} {...common} /> : <input {...p} {...common} />}
      {hint && <p id={`${id}-h`} className="mt-1 text-xs text-faint">{hint}</p>}
    </div>
  );
}
export function Say({ error, ok }: { error?: string | null; ok?: string | null }) {
  return <p role="status" className={`min-h-6 text-sm ${error ? 'text-bad' : 'text-good'}`}>{error ? `Not done: ${error}` : ok}</p>;
}
