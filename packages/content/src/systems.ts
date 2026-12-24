import type { System } from '@bm/shared';

export const systems: System[] = [
  { slug: 'engine', name: 'Engine', summary: 'Six cylinders in a line turn fuel and air into rotation, 24 valves let each cylinder breathe, and two turbochargers push in far more air than the pistons could draw by themselves.', packages: ['engine'], flows: ['intake', 'charge_hot', 'charge', 'exhaust', 'fuel', 'oil', 'coolant'], explode: [-0.35, 1.05, 0] },
  { slug: 'cooling', name: 'Cooling', summary: 'Two separate water circuits, plus oil and transmission coolers, carry away the heat that did not become motion.', packages: ['cooling', 'engine'], flows: ['coolant', 'coolant_lt'], explode: [-1.35, 0.1, 0] },
  { slug: 'air-exhaust', name: 'Intake and exhaust', summary: 'The route of the air: in through the nose, through filters, turbochargers and cooler to the cylinders, then out through catalysts and silencer.', packages: ['engine', 'exhaust'], flows: ['intake', 'charge_hot', 'charge', 'exhaust'], explode: [0.25, -0.42, 0] },
  { slug: 'drivetrain', name: 'Drivetrain', summary: 'The gearbox, driveshaft and differential match the engine’s speed to the road and share the drive between the rear wheels.', packages: ['drivetrain'], flows: [], explode: [0.2, -0.2, 0] },
  { slug: 'suspension', name: 'Suspension and steering', summary: 'Arms hold each wheel at the right angle, springs carry the car, dampers calm the movement and the rack turns the front wheels.', packages: ['suspension', 'body'], flows: [], explode: [0, 0, 0] },
  { slug: 'brakes', name: 'Brakes', summary: 'Pads squeeze steel discs and turn the car’s motion into heat. An electric actuator makes the pressure.', packages: ['brakes'], flows: [], explode: [0, 0, 0] },
  { slug: 'body', name: 'Body and structure', summary: 'A stiff shell protects the people inside and gives the suspension something firm to work against. The panels around it shape the car.', packages: ['body', 'structure'], flows: [], explode: [0, 0, 0] },
  { slug: 'aero', name: 'Aerodynamics', summary: 'Openings, edges and the flat floor guide air to where it cools or steadies the car.', packages: ['body', 'structure'], flows: ['aero'], explode: [0, 0, 0] },
  { slug: 'electronics', name: 'Electronics', summary: 'Control units read sensors, talk over shared networks and command almost everything on the car.', packages: ['electronics'], flows: [], explode: [0, 0.75, 0] },
  { slug: 'cabin', name: 'Cabin', summary: 'Seats, wheel, displays and safety equipment: where the driver meets the machine.', packages: ['cabin'], flows: [], explode: [0.35, 0.95, 0] },
];
