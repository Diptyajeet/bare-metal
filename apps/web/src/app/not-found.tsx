import Link from 'next/link';

export default function NotFound() {
  return <main className="prose-page"><h1>There is nothing at this address</h1><p>It may be old or mistyped.</p><p><Link href="/m4" className="btn btn-main">Go to the car</Link></p></main>;
}
