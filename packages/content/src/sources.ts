import type { Fact, Source } from '@bm/shared';

const checked = '2026-12-24';
export const sources: Source[] = [
  { id: 'spec-2021', title: 'BMW M4 Coupé and M4 Competition Coupé: Specifications', publisher: 'BMW Group PressClub', official: true, published: '2021-03', checked,
    url: 'https://newsroom.bmwgroup.com/global/download/c00bf26d-c491-4a48-911d-4fc630781caa/20260722141117367-481.pdf' },
  { id: 'press-2020', title: 'The new BMW M3 Sedan and the new BMW M4 Coupé: Long Version', publisher: 'BMW Group PressClub', official: true, published: '2020-09', checked,
    url: 'https://newsroom.bmwgroup.com/global/download/6cb7f92b-6dff-476d-b3ca-04a16e9cfac0/20260722141117700-360.pdf' },
  { id: 'm-engine-2021', title: 'BMW M3 and M4: Engine Details', publisher: 'BMW M GmbH', official: true, published: '2021-02-04', checked,
    url: 'https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m3-m4-motordetails.html' },
];

type Extra = Partial<Pick<Fact, 'si' | 'note' | 'variant' | 'market' | 'year'>>;
const make = (src: string, year: string, market: string) => (part: string, id: string, label: string, value: string, x: Extra = {}): Fact => ({
  id, part, label, value, variant: 'M4 Competition Coupé, rear-wheel drive', market, year, sources: [src], ...x,
});
const spec = make('spec-2021', '2021', 'ACEA markets (Europe)');
const press = make('press-2020', '2020', 'Europe, launch model');
const talk = make('m-engine-2021', '2021', 'Global');
const n = (unit: NonNullable<Fact['si']>['unit'], ...v: number[]) => ({ si: { n: v, unit } });

export const facts: Fact[] = [
  spec('car', 'length', 'Length', '4,794 mm', n('mm', 4794)),
  spec('car', 'width', 'Width', '1,887 mm', n('mm', 1887)),
  spec('car', 'height', 'Height', '1,393 mm', n('mm', 1393)),
  spec('car', 'wheelbase', 'Wheelbase', '2,857 mm', n('mm', 2857)),
  spec('car', 'weight-din', 'Unladen weight (DIN)', '1,725 kg', n('kg', 1725)),
  spec('car', 'zero-hundred', '0 to 100 km/h', '3.9 s'),
  spec('car', 'top-speed', 'Top speed', '250 km/h, limited', { ...n('kmh', 250), note: '290 km/h with the optional M Driver’s Package.' }),
  press('car', 'zero-two-hundred', '0 to 200 km/h', '12.5 s'),

  spec('engine', 'engine-layout', 'Layout', 'Straight-six, 4 valves per cylinder'),
  spec('engine', 'displacement', 'Displacement', '2,993 cm³', n('cm3', 2993)),
  spec('engine', 'bore-stroke', 'Bore and stroke', '84.0 × 90.0 mm', n('mm', 84, 90)),
  spec('engine', 'compression', 'Compression ratio', '9.3 : 1'),
  spec('engine', 'power', 'Maximum power', '375 kW / 510 PS at 6,250 rpm', { note: 'From 2024 the all-wheel-drive car was raised to 530 PS. This page describes the 2021 rear-wheel-drive car.' }),
  spec('engine', 'torque', 'Maximum torque', '650 Nm from 2,750 to 5,500 rpm', { si: { n: [650], unit: 'Nm' }, note: 'Held across this whole range. No curve is published, so none is drawn.' }),
  press('engine', 'redline', 'Maximum engine speed', '7,200 rpm'),
  spec('engine', 'fuel-grade', 'Fuel', 'RON 98 (minimum RON 91)'),
  talk('engine', 'same-hardware', 'M4 and M4 Competition engines', 'Same hardware', { variant: 'M4 and M4 Competition' }),

  press('engine-block', 'block-build', 'Construction', 'Closed deck, without separate cylinder sleeves'),
  press('bore-coating', 'bore-coat', 'Cylinder wall', 'Wire-arc sprayed iron coating'),
  talk('crankshaft', 'crank-made', 'Manufacture', 'Forged, with drive pinions forged in one piece', { note: 'The interview says the pinions drive the oil pump and the camshaft chain.' }),
  talk('crankshaft', 'crank-weight', 'Weight', 'Almost 2 kg lighter than the S55 crankshaft (about 21 kg)', { note: 'BMW gives a comparison, not an exact weight for the S58.' }),
  talk('main-bearings', 'bearing-type', 'Type', 'Plain (slide) bearings'),
  talk('conrods', 'rod-made', 'Manufacture', 'Forged, with a cracked big end'),
  talk('conrods', 'rod-clearance', 'Bearing clearance', 'About 30 to 70 micrometres'),
  talk('pistons', 'piston-made', 'Manufacture', 'Forged'),
  press('cylinder-head', 'head-core', 'Casting', 'Cast around a 3D-printed core', { note: 'The core is printed. The head itself is a casting.' }),
  spec('valves', 'valve-count', 'Valves', '4 per cylinder, 24 in total'),
  talk('camshafts', 'cam-made', 'Manufacture', 'Forged'),
  spec('vanos', 'double-vanos', 'System', 'Double-VANOS, on both camshafts'),
  spec('valvetronic', 'valvetronic-name', 'System', 'VALVETRONIC, fully variable'),
  spec('injectors', 'injection-pressure', 'Maximum injection pressure', '350 bar', n('bar', 350)),
  spec('turbo-front', 'turbo-type', 'Type', 'Mono-scroll, one of two'),
  press('turbo-front', 'turbo-f-cyl', 'Supplies', 'Cylinders 1 to 3'),
  press('turbo-rear', 'turbo-r-cyl', 'Supplies', 'Cylinders 4 to 6'),
  talk('turbo-front', 'boost', 'Boost pressure', '1.7 bar above the surrounding air', { ...n('bar', 1.7) }),
  talk('turbo-rear', 'boost-r', 'Boost pressure', '1.7 bar above the surrounding air', { ...n('bar', 1.7) }),
  press('wastegates', 'wastegate-control', 'Control', 'Electronic'),
  press('charge-cooler', 'charge-cooler-type', 'Type', 'Indirect: air cooled by water in its own low-temperature circuit'),
  press('sump', 'sump-build', 'Construction', 'Two separate chambers with an integrated suction channel'),
  spec('sump', 'oil-change', 'Oil change volume', '7.0 litres', n('l', 7)),
  press('oil-pump', 'oil-pump-type', 'Control', 'Map-controlled, with an additional suction stage'),
  talk('oil-pickups', 'pickup-material', 'Suction pipe material', 'Plastic'),
  talk('acoustic-cover', 'cover-material', 'Purpose stated by BMW', 'Acoustic absorber, and appearance'),

  press('radiator-main', 'radiators', 'High-temperature circuit', 'One main radiator and two remote radiators'),
  press('water-pump', 'pump-type', 'Drive', 'Mechanical'),
  press('electric-water-pump', 'afterrun', 'After switching off', 'Keeps cooling the turbochargers for a time'),
  press('transmission-cooler', 'trans-cooler', 'Fitted to', 'Competition models'),

  press('silencer', 'tailpipes', 'Tailpipes', 'Four, 100 mm in diameter', n('mm', 100)),
  press('exhaust-flaps', 'flap-control', 'Control', 'Electric, fully adjustable'),
  press('particulate-filters', 'gpf', 'Purpose', 'Reduces emissions; the car meets Euro 6d'),
  press('exhaust-pipes', 'dual-branch', 'Layout', 'Dual-branch system'),

  spec('gearbox', 'gearbox-type', 'Type', 'Eight-speed M Steptronic with Drivelogic'),
  spec('gearsets', 'ratios', 'Gear ratios, 1st to 8th', '5.000, 3.200, 2.143, 1.720, 1.313, 1.000, 0.823, 0.640'),
  spec('gearsets', 'reverse', 'Reverse ratio', '3.478'),
  spec('final-drive', 'final-ratio', 'Final drive ratio', '3.154'),
  press('torque-converter', 'lockup', 'Lock-up clutch', 'Fully engaged as soon as the car has pulled away'),
  press('m-differential', 'diff-action', 'Action', 'Splits drive between the two rear wheels as needed'),
  press('transfer-case', 'transfer-type', 'Type', 'Electronically controlled multi-plate clutch', { variant: 'M4 Competition Coupé with M xDrive', year: '2021' }),
  press('transfer-case', 'xdrive-modes', 'Modes', '4WD, 4WD Sport and 2WD', { variant: 'M4 Competition Coupé with M xDrive', year: '2021' }),

  spec('front-axle', 'front-axle-type', 'Type', 'Double-joint spring strut axle in aluminium'),
  spec('front-axle', 'track-front', 'Track, front', '1,617 mm', n('mm', 1617)),
  spec('rear-axle', 'rear-axle-type', 'Type', 'Five-link axle in aluminium and steel'),
  spec('rear-axle', 'track-rear', 'Track, rear', '1,605 mm', n('mm', 1605)),
  press('dampers', 'damper-type', 'Control', 'Electromagnetic valves, separately for each wheel, within milliseconds'),
  press('dampers', 'damper-modes', 'Modes', 'Comfort, Sport and Sport Plus'),
  press('front-knuckle', 'knuckle-made', 'Manufacture', 'Forged'),
  spec('steering', 'steering-type', 'Type', 'Electric rack-and-pinion with variable ratio'),
  spec('steering', 'steering-ratio', 'Overall ratio', '15.0 : 1'),
  spec('steering', 'turning-circle', 'Turning circle', '12.2 m', n('mch', 12.2)),
  spec('wheels', 'tyre-front', 'Tyres, front', '275/40 ZR18'),
  spec('wheels', 'tyre-rear', 'Tyres, rear', '285/35 ZR19'),
  spec('wheels', 'rims', 'Wheels, front and rear', '9.5J × 18 and 10.5J × 19'),
  press('wheels', 'wheel-made', 'Manufacture', 'Forged light alloy'),

  press('front-discs', 'disc-front', 'Diameter, standard brakes', '380 mm', n('mm', 380)),
  press('front-discs', 'disc-front-ccb', 'Diameter, optional carbon ceramic', '400 mm', n('mm', 400)),
  press('rear-discs', 'disc-rear', 'Diameter, standard brakes', '370 mm', n('mm', 370)),
  press('rear-discs', 'disc-rear-ccb', 'Diameter, optional carbon ceramic', '380 mm', n('mm', 380)),
  spec('front-calipers', 'caliper-front', 'Type', 'Six-piston, fixed'),
  spec('rear-calipers', 'caliper-rear', 'Type', 'Single-piston, floating'),
  press('brake-unit', 'brake-unit-type', 'Actuation', 'Electric actuator; two pedal-feel settings'),

  press('roof', 'roof-material', 'Material', 'Carbon-fibre-reinforced plastic'),
  press('strut-braces', 'brace-links', 'Connects', 'Strut towers to each other, to the nose and to the bulkhead'),
  press('front-subframe', 'subframe-material', 'Material', 'Aluminium'),
  press('shear-panel', 'shear-material', 'Material', 'One-piece aluminium'),
  press('rear-subframe', 'rear-subframe-mount', 'Mounting', 'Rigidly connected to the body'),
  spec('fuel-tank', 'tank', 'Capacity', '59 litres', n('l', 59)),
  spec('underbody', 'ground-clearance', 'Ground clearance', '120 mm', n('mm', 120)),
  spec('spoiler', 'drag', 'Drag', '0.34 × 2.29 m² (drag coefficient × frontal area)'),

  spec('battery', 'battery-cap', 'Capacity', '70 Ah'),
  spec('battery', 'battery-place', 'Position', 'Luggage compartment'),
  spec('battery', 'battery-type', 'Type', 'Lithium-ion'),
  press('engine-control', 'slip-control', 'Wheel slip control', 'Acts up to 10 times more often than before'),
  press('radar', 'fcw', 'Standard assistance', 'Front Collision Warning with brake intervention'),
  press('ultrasonic', 'pdc', 'Standard assistance', 'Park Distance Control, front and rear'),

  press('displays', 'cluster-size', 'Instrument cluster', '12.3 inches'),
  press('displays', 'display-size', 'Control display', '10.25 inches'),
  press('front-seats', 'bucket-saving', 'Optional carbon bucket seats', '9.6 kg lighter', n('kg', 9.6)),
  press('m-controls', 'setup-params', 'Setup menu', 'Up to seven drivetrain and chassis settings', { note: 'Seven applies across the model range. A rear-wheel-drive automatic has fewer.' }),
  spec('airbags', 'airbag-list', 'Fitted', 'Front, side and head airbags'),
  spec('belts', 'belt-features', 'Front belts', 'Belt stopper, tensioner and force limiter'),
];

/** Questions people ask that BMW's documents above do not answer. Shown as "Not published". */
export const notPublished: Record<string, string[]> = {
  conrods: ['Rod length'], camshafts: ['Valve timing and lift'], 'turbo-front': ['Wheel sizes', 'Maximum shaft speed'], 'turbo-rear': ['Wheel sizes', 'Maximum shaft speed'],
  'cylinder-head': ['Valve diameters'], dampers: ['Damping forces'], springs: ['Spring rates'], 'charge-cooler': ['Core size'], frame: ['Steel grades by panel'], 'engine-block': ['Alloy'],
};
