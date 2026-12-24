import type { Metadata } from 'next';
import { ILLUSTRATIVE, NOTICE } from '@bm/shared';

export const metadata: Metadata = { title: 'About' };
export default function About() {
  return (
    <>
      <h1>About this project</h1>
      <p>This is a place to learn how a performance car works, by opening it. You can look at every system on its own, take it apart, cut it open and watch it run.</p>
      <p>{NOTICE}</p>
      <h2>The shapes</h2>
      <p>The car on the screen is an original design made for this project. It is not a copy of the real body. Inner parts carry this label: “{ILLUSTRATIVE}” They show what a part does and roughly where it sits. Do not use them for repairs or measurements.</p>
      <h2>The facts</h2>
      <p>Every number has a source and the date we checked it. Where the maker has not published a value, the page says “Not published”. Where sources give different values, you see each one with its version, market and year.</p>
      <h2>The movement</h2>
      <p>Pistons, crankshaft and valves move with the real timing of a six-cylinder engine, 60 times slower. The stroke, bore and firing order come from sources. The length of the connecting rod and the exact valve timing are not published, so those are reasonable stand-ins. Colours and speeds of the flows are there to explain, not to measure.</p>
      <h2>The sound</h2>
      <p>The engine sound is made by your browser from the engine speed. It is not a recording of a car.</p>
    </>
  );
}
