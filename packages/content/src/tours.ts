import type { Tour } from '@bm/shared';

export const tours: Tour[] = [
  { slug: 'follow-the-air', name: 'Follow the air', summary: 'From the nose of the car to the tailpipes in eight stops.', steps: [
    { part: 'grilles', title: 'In through the nose', text: 'Moving air presses against the front of the car. Part of it cools the radiators, and part of it goes to the engine.', state: 'look=xray&flow=1' },
    { part: 'air-filter', title: 'Cleaned', text: 'Folded paper takes out the dust. From here on, the air must stay clean.', state: 'sys=engine&flow=1' },
    { part: 'turbo-front', title: 'Squeezed', text: 'A wheel spun by exhaust gas drives a second wheel. It pushes the air together, up to 1.7 bar above the air outside.', state: 'sys=engine&flow=1&run=1' },
    { part: 'charge-cooler', title: 'Cooled again', text: 'Squeezing made the air hot. Water takes that heat away, and now more oxygen fits into the same space.', state: 'sys=engine&flow=1&run=1' },
    { part: 'valves', title: 'Into the cylinder', text: 'Two intake valves open and air rushes in. Fuel is sprayed in, the valves shut, and the piston squeezes the mixture.', state: 'sys=engine&flow=1&run=1&cut=-z0' },
    { part: 'exhaust-manifolds', title: 'Out, still useful', text: 'After burning, the gas still holds plenty of energy. It goes straight to the turbochargers that squeeze the next breath of air.', state: 'sys=engine&flow=1&run=1' },
    { part: 'catalysts', title: 'Made less harmful', text: 'Coated channels change poisonous gases into mostly carbon dioxide, water and nitrogen.', state: 'sys=air-exhaust&flow=1&run=1' },
    { part: 'silencer', title: 'Out at the back', text: 'The silencer softens the sound, and the gas leaves through four tailpipes. A full trip takes a fraction of a second.', state: 'look=xray&flow=1&run=1' } ] },
  { slug: 'fuel-to-motion', name: 'From fuel to motion', summary: 'How a drop of petrol becomes a turning wheel.', steps: [
    { part: 'fuel-tank', title: 'Stored energy', text: 'Petrol waits in a tank under the rear seats. A pump sends it forward.', state: 'look=xray&flow=1' },
    { part: 'injectors', title: 'A fine mist', text: 'At up to 350 bar, the injector sprays fuel straight into the cylinder.', state: 'sys=engine&flow=1&run=1' },
    { part: 'spark-plugs', title: 'The spark', text: 'A spark lights the mixture just before the piston reaches the top.', state: 'sys=engine&run=1&cut=-z0' },
    { part: 'pistons', title: 'The push', text: 'Hot gas expands and drives the piston down 90 mm. This is the only stroke of the four that makes power.', state: 'sys=engine&run=1&cut=-z0' },
    { part: 'crankshaft', title: 'Into rotation', text: 'Six pistons push in turn: 1, 5, 3, 6, 2, 4. The crankshaft joins them into one smooth rotation.', state: 'sys=engine&run=1&cut=-z0' },
    { part: 'gearsets', title: 'The right gear', text: 'Gears trade speed for force. First gear multiplies the engine’s torque five times.', state: 'sys=drivetrain&run=1&gear=1&hide=gearbox' },
    { part: 'm-differential', title: 'Left and right', text: 'The differential shares the drive between the rear wheels and lets the outer one turn faster in a corner.', state: 'sys=drivetrain&run=1&gear=3&hide=final-drive' },
    { part: 'wheels', title: 'To the road', text: 'The tyres push the road backwards, and the car goes forwards.', state: 'look=xray&run=1&gear=2' } ] },
  { slug: 'how-it-corners', name: 'How it corners', summary: 'What each part does between turning the wheel and leaving the bend.', steps: [
    { part: 'steering-wheel', title: 'You turn the wheel', text: 'A sensor feels your effort, and the electric motor adds its help.', state: 'look=xray&act=steer' },
    { part: 'steering', title: 'The rack moves', text: 'A small gear slides a toothed bar. The front wheels turn.', state: 'sys=suspension&act=steer' },
    { part: 'front-axle', title: 'The tyres are held square', text: 'Cornering pushes hard on the wheels. The arms keep them at the angle where the tyre grips best.', state: 'sys=suspension' },
    { part: 'anti-roll-bars', title: 'The body leans less', text: 'The bars twist and resist the lean.', state: 'sys=suspension&act=bounce' },
    { part: 'dampers', title: 'The movement is calmed', text: 'Each damper changes its force within milliseconds.', state: 'sys=suspension&act=bounce' },
    { part: 'm-differential', title: 'Power out of the bend', text: 'As you accelerate, the clutch closes and sends more drive to the wheel that can use it.', state: 'sys=drivetrain&run=1&gear=2&hide=final-drive' } ] },
  { slug: 'how-it-stops', name: 'How it stops', summary: 'From the pedal to the heat in the discs.', steps: [
    { part: 'pedals', title: 'You press the pedal', text: 'Sensors measure how far and how fast you press.', state: 'look=xray' },
    { part: 'brake-unit', title: 'A motor makes the pressure', text: 'An electric actuator pushes the fluid. It is faster than your foot alone.', state: 'sys=brakes' },
    { part: 'brake-lines', title: 'Pressure travels', text: 'Fluid carries the pressure to all four wheels almost at once.', state: 'sys=brakes' },
    { part: 'front-calipers', title: 'The pads close', text: 'Six pistons squeeze each front disc evenly.', state: 'sys=brakes&act=brake' },
    { part: 'front-discs', title: 'Motion becomes heat', text: 'The discs take in the car’s energy as heat, and air flowing through them carries it away.', state: 'sys=brakes&act=brake' },
    { part: 'stability-control', title: 'No wheel may lock', text: 'Sensors at each wheel watch for slip. If one wheel begins to lock, its pressure drops for a moment.', state: 'look=xray&act=brake' } ] },
];
