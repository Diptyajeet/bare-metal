'use client';
export default function GlobalError({ reset }: { reset: () => void }) {
  return <html lang="en"><body style={{ background: '#0c0c0d', color: '#ede8dd', fontFamily: 'system-ui', padding: '4rem 1.5rem' }}><h1>The page did not load</h1><p>Something went wrong on our side.</p><button type="button" onClick={reset} style={{ font: 'inherit', padding: '0.6rem 1rem' }}>Try again</button></body></html>;
}
