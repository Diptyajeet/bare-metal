import Link from 'next/link';
import { IntroHint } from '@/components/intro-hint';
import { getRelease } from '@/server/release';

export default async function Home() {
  const { car } = await getRelease();
  return (
    <>
      <h1>{car.name}</h1>
      <p className="mt-3 max-w-[27rem] text-[1.05rem] text-soft">Open it, take it apart and see how each piece works. <IntroHint /></p>
      <div className="mt-5 flex flex-wrap gap-2.5">
        <Link href="/m4/engine" className="btn btn-main">Open the bonnet</Link>
        <Link href="/m4/tours" className="btn bg-ink/60">Take a tour</Link>
      </div>
    </>
  );
}
