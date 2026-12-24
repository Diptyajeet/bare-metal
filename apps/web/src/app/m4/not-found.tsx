import Link from 'next/link';

export default function NotFound() {
  return <><h1>This part is not here</h1><p className="mt-3">The address may be old or mistyped.</p><p className="mt-5 flex gap-3"><Link className="btn btn-main" href="/m4/parts">See all parts</Link></p></>;
}
