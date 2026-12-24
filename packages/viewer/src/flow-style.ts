import type { Release } from '@bm/shared';
import type { View } from './state.ts';

/** One colour for each fluid, always shown with its name and its own shape. */
export const FLOWS = {
  intake: { name: 'Fresh air', color: 0x9fd0e6, shape: 'ball', pattern: 'round dots' },
  charge_hot: { name: 'Compressed air, hot', color: 0xf0a24a, shape: 'dash', pattern: 'long dashes' },
  charge: { name: 'Compressed air, cooled', color: 0x55b7b0, shape: 'dash', pattern: 'long dashes' },
  exhaust: { name: 'Exhaust gas', color: 0xd9583b, shape: 'cone', pattern: 'arrowheads' },
  fuel: { name: 'Petrol', color: 0xe9cf52, shape: 'cube', pattern: 'squares' },
  oil: { name: 'Oil', color: 0xb98336, shape: 'ring', pattern: 'rings' },
  coolant: { name: 'Hot coolant circuit', color: 0x68b06a, shape: 'ring', pattern: 'rings' },
  coolant_lt: { name: 'Low-temperature circuit', color: 0x6f9fd8, shape: 'ball', pattern: 'round dots' },
  aero: { name: 'Air around the car', color: 0xdcdad2, shape: 'dash', pattern: 'long dashes' },
} as const;
export type FlowKind = keyof typeof FLOWS;
const FUEL_PARTS = new Set(['fuel-tank', 'fuel-rail', 'injectors']);

export function flowKinds(v: View, release: Pick<Release, 'systems'>): FlowKind[] {
  if (!v.flow && !v.run) return [];
  const own = v.part && FUEL_PARTS.has(v.part) ? ['fuel'] : (release.systems.find((s) => s.slug === v.sys)?.flows ?? ['intake', 'charge_hot', 'charge', 'exhaust']);
  return own as FlowKind[];
}
