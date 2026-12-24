import type { Part } from '@bm/shared';

const has = (set: string, slug: string) => set.split(' ').includes(slug);
/** The short animation for each part, as a view the 3D scene already understands. */
export function demoFor(p: Part): { query: string; label: string } {
  const side = (p.view?.dir[2] ?? -1) < 0 ? '-z0' : 'z0';
  if (has('crankshaft main-bearings conrods pistons bore-coating engine-block head-gasket cylinder-head valves camshafts followers injectors spark-plugs oil-pump oil-pickups sump valvetronic vibration-damper flywheel', p.slug)) return { query: `run=1&cut=${side}`, label: 'Run it in slow motion' };
  if (p.system === 'engine' || p.slug === 'exhaust-manifolds' || p.slug === 'catalysts') return { query: 'run=1', label: 'Run it in slow motion' };
  if (p.slug === 'exhaust-flaps') return { query: 'act=flaps', label: 'Open and close them' };
  if (p.system === 'air-exhaust' || p.system === 'aero') return { query: 'flow=1', label: 'Show the air moving' };
  if (p.system === 'cooling') return { query: 'flow=1', label: 'Show the coolant moving' };
  if (has('transfer-case xdrive-front', p.slug)) return { query: 'run=1&gear=2&xdrive=1', label: 'Drive in second gear' };
  if (p.system === 'drivetrain') return { query: 'run=1&gear=2', label: 'Drive in second gear' };
  if (p.system === 'suspension') return p.slug === 'steering' ? { query: 'act=steer', label: 'Turn the wheels' } : { query: 'act=bounce', label: 'Drive over a bump' };
  if (p.system === 'brakes') return { query: 'act=brake', label: 'Press the brake' };
  if (p.slug === 'doors') return { query: 'doors=1', label: 'Open the doors' };
  if (p.slug === 'fuel-tank') return { query: 'flow=1', label: 'Show the fuel moving' };
  if (has('headlamps taillamps', p.slug)) return { query: 'lights=1', label: 'Switch the lights on' };
  if (has('steering-wheel', p.slug)) return { query: 'act=steer', label: 'Turn the wheels' };
  return { query: 'act=trace', label: 'Show what it works with' };
}
