'use client';
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <><h1>This page did not load</h1><p className="mt-3">Something went wrong on our side. Your place in the car is kept.</p><p className="mt-5"><button type="button" className="btn btn-main" onClick={reset}>Try again</button></p></>;
}
