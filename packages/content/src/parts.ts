import type { Part, Vec3 } from '@bm/shared';

type Opt = Partial<Pick<Part, 'parent' | 'why' | 'view' | 'geometry' | 'variant' | 'materials' | 'oldSlugs'>>;
let system = '';
const parts: Part[] = [];
/** name, nodes, what, does, simple, engineer, explode, links, synonyms */
function p(slug: string, name: string, nodes: string, what: string, does: string, simple: string, engineer: string, explode: Vec3, links: string, synonyms: string, o: Opt = {}) {
  parts.push({ slug, name, system, nodes: nodes.split(' ').filter(Boolean), what, does, simple, engineer, explode, links: links.split(' ').filter(Boolean), synonyms: synonyms.split(',').map((s) => s.trim()).filter(Boolean), geometry: 'illustrative', ...o });
}
const lr = (s: string) => s.split(' ').flatMap((n) => [`${n}_l`, `${n}_r`]).join(' ');
const v = (dir: Vec3, zoom = 2.4) => ({ dir, zoom });
const P20 = 'press-2020';
const S21 = 'spec-2021';
const alu = (source = P20) => [{ name: 'aluminium' as const, source }];

/* ------------------------------------------------------------------ engine */
system = 'engine';
p('engine-block', 'Engine block', 'block', 'The aluminium casting that holds the six cylinders and the crankshaft.', 'Keeps every moving part in line while the pressure of burning tries to push it apart.',
  'Think of it as the engine’s skeleton. Six round holes guide the pistons, and the space below them holds the crankshaft. Channels inside carry oil and water.',
  'Peak pressure pushes the head up and the main bearings down, so the block works in tension. A closed deck joins the cylinder walls to the outer wall at the top, which stops the bores moving under pressure. That costs some coolant area near the gasket and gives stiffness in return.',
  [0, 0, 0], 'bore-coating crankshaft cylinder-head sump', 'crankcase, cylinder block, closed deck', { view: v([-0.5, 0.35, -0.8]), why: { text: 'BMW says the closed deck makes the crankcase very rigid, which allows high combustion pressure and so more output.', source: P20 }, geometry: 'published' });
p('bore-coating', 'Cylinder wall coating', 'bore_coating', 'A thin iron layer on the inside of each cylinder.', 'Gives the piston rings a hard, slippery surface to slide on.',
  'Aluminium alone is too soft for pistons to rub against thousands of times a minute. A thin skin of iron is sprayed on as tiny molten drops, then smoothed.',
  'In wire-arc spraying, an electric arc melts iron wire and gas drives the droplets onto a roughened bore. After honing, small pores hold oil. With no thick iron sleeve in the way, heat reaches the coolant sooner.',
  [0, 0.16, 0], 'engine-block pistons', 'liner, sleeve, wire arc, bore', { parent: 'engine-block', why: { text: 'BMW says the coating reduces both friction and weight.', source: P20 }, geometry: 'published' });
p('crankshaft', 'Crankshaft', 'crankshaft', 'The heavy shaft that turns the pistons’ up-and-down movement into rotation.', 'Collects the push of all six pistons and sends it to the gearbox.',
  'It works like the pedals of a bicycle. Each piston pushes on an offset part of the shaft, and the shaft turns. The big rounded weights balance the pistons.',
  'Three pairs of crank pins sit 120 degrees apart, so two pistons always move together and the main forces cancel. This is why a straight-six runs smoothly without balance shafts. Between firings the shaft twists slightly, and the damper on its nose absorbs that vibration.',
  [0, -0.24, 0], 'conrods main-bearings vibration-damper flywheel', 'crank, shaft', { view: v([-0.7, 0.35, -0.75], 1.7), geometry: 'published' });
p('main-bearings', 'Main bearings', 'main_bearings', 'Seven supports that carry the crankshaft.', 'Let the crankshaft turn on a film of oil instead of metal.',
  'The shaft never really touches its supports while the engine runs. Oil is squeezed into the narrow gap and lifts the shaft, like a tyre floating on a wet road.',
  'These are plain hydrodynamic bearings. Rotation drags oil into a wedge whose pressure rises well above the supply pressure. Wear mostly happens at start-up, before the film has formed.',
  [0, -0.34, 0], 'crankshaft oil-pump', 'bearing shell, journal, caps', { parent: 'crankshaft' });
p('conrods', 'Connecting rods', 'conrod', 'The links between the pistons and the crankshaft.', 'Pass the push of each piston to the crankshaft.',
  'The small end swings on the piston and the big end goes round with the crankshaft. Each rod is pushed hard when fuel burns and pulled hard when the piston changes direction at the top.',
  'Gas load compresses the rod and inertia stretches it, with the tension rising with the square of engine speed. In a cracked big end, the finished rod is broken in one controlled snap, so the two rough faces fit back together in only one way.',
  [0, -0.10, 0], 'pistons crankshaft', 'con rod, connecting rod', { why: { text: 'BMW says the cracked surface gives a perfect match between the two halves.', source: 'm-engine-2021' }, view: v([-0.7, 0.2, -0.8], 1.7) });
p('pistons', 'Pistons', 'piston', 'Six sliding plugs that take the force of the burning mixture.', 'Draw in air, squeeze it, take the push from burning, and clear out the exhaust.',
  'Each piston travels 90 mm down and 90 mm up on every turn of the engine. Three rings around it seal in the gas and scrape oil from the wall.',
  'The upper two rings seal, and the third controls oil. Gas pressure behind the top ring presses it against the wall, so sealing improves with load. Shallow pockets in the crown give the valves room near top dead centre.',
  [0, 0.10, 0], 'conrods valves bore-coating', 'piston rings, crown', { view: v([-0.7, 0.4, -0.7], 1.7), geometry: 'published', why: { text: 'BMW says forged pistons are lighter than cast ones for the same strength.', source: 'm-engine-2021' } });
p('vibration-damper', 'Vibration damper', 'vibration_damper', 'A two-part wheel on the front of the crankshaft.', 'Calms the tiny twisting movements of the crankshaft and drives the belt.',
  'Every firing gives the crankshaft a small twist. The damper’s outer ring lags slightly behind and soaks up the movement.',
  'An inertia ring joined through a tuned elastic element moves out of phase with the shaft’s torsional resonance and turns that energy into heat. Long six-cylinder cranks need this more than short four-cylinder ones.',
  [-0.24, -0.24, 0], 'crankshaft belt-drive', 'harmonic balancer, pulley');
p('flywheel', 'Drive plate', 'flywheel', 'The toothed disc on the back of the crankshaft.', 'Joins the engine to the torque converter and gives the starter something to turn.',
  'The small starter motor pushes on the teeth around the edge to start the engine. After that, the disc simply passes the drive to the gearbox.',
  'An automatic uses a thin plate instead of a heavy flywheel because the torque converter already supplies inertia. The plate also flexes a little as the converter swells under pressure.',
  [0.26, -0.24, 0], 'crankshaft torque-converter', 'flexplate, ring gear, starter');
p('head-gasket', 'Head gasket', 'head_gasket', 'The thin seal between block and head.', 'Keeps burning gas, water and oil apart.',
  'It is only about as thick as a few sheets of card, but it seals very high pressure next to water and oil passages.',
  'Multi-layer steel gaskets use embossed beads that act as springs. As pressure lifts the head by a few micrometres, the beads follow and hold the seal.',
  [0, 0.27, 0], 'engine-block cylinder-head', 'seal', { parent: 'cylinder-head' });
p('cylinder-head', 'Cylinder head', 'cylinder_head', 'The casting that closes the top of the cylinders.', 'Holds valves, camshafts, plugs and injectors, and carries air in and exhaust out.',
  'The engine breathes through this part. On one side air comes in, and on the other side hot gas leaves. Water flows around the hottest places.',
  'Exhaust ports, spark plug and injector all crowd the chamber roof, so coolant must pass through very narrow spaces. A printed sand core can form passages that a normal tool could not release.',
  [0, 0.38, 0], 'valves camshafts spark-plugs injectors', 'head, 3D printed core, ports', { why: { text: 'BMW says the 3D-printed core cut weight and let the coolant ducts be routed for better temperature control.', source: P20 }, view: v([-0.55, 0.5, -0.75]) });
p('valves', 'Valves and springs', 'valve_in valve_ex spring_in spring_ex', 'Twenty-four small doors, two in and two out for each cylinder.', 'Open to let gas through and shut tightly while it burns.',
  'The camshaft pushes a valve open and a spring pulls it closed. At full engine speed, this happens 60 times every second for each valve.',
  'Four valves give more opening area than two large ones and leave the centre free for the spark plug. The spring must keep the valve following the cam: too weak and the valve floats at high speed, too strong and friction rises.',
  [0, 0.30, 0], 'camshafts cylinder-head valvetronic', 'intake valve, exhaust valve, valve spring', { view: v([-0.6, 0.15, -0.85], 1.7) });
p('camshafts', 'Camshafts', 'camshaft_in camshaft_ex', 'Two shafts with egg-shaped lobes, one for intake and one for exhaust.', 'Open each valve at the right moment.',
  'Each lobe is a bump that pushes a valve open as it comes round. The camshafts turn at half the speed of the crankshaft, because a full cycle takes two turns.',
  'The lobe shape sets how far and how fast the valve moves. The ramps at each side take up clearance gently, and the acceleration of the profile sets the load on the spring.',
  [0, 0.56, 0], 'valves vanos valvetronic timing-drive followers', 'cam, cams, DOHC, lobes', { view: v([-0.6, 0.45, -0.75], 1.7) });
p('followers', 'Roller followers', 'follower_in follower_ex', 'Small levers between the cams and the valves.', 'Carry the cam’s push to the valve with a roller instead of a sliding surface.',
  'A small wheel on each lever rolls along the cam. Rolling wastes much less energy than rubbing.',
  'The lever pivots on a hydraulic element that takes up clearance, so valve gaps need no adjustment. The lever ratio also allows more valve movement than the cam lift alone.',
  [0, 0.45, 0], 'camshafts valves', 'rocker, finger follower, lash', { parent: 'camshafts' });
p('vanos', 'Variable cam timing (VANOS)', 'vanos_in vanos_ex', 'An adjuster on the end of each camshaft.', 'Turns the camshafts slightly while the engine runs, so valves open earlier or later.',
  'The best moment to open a valve is different at low and high speed. This unit twists the camshaft a few degrees in its drive wheel to suit.',
  'Oil pressure on either side of a vane rotor turns the camshaft relative to its sprocket. More overlap at medium speed helps clear the cylinder and builds boost sooner. Less overlap keeps idle steady.',
  [0.20, 0.56, 0], 'camshafts timing-drive', 'variable valve timing, phaser, double vanos, VVT');
p('valvetronic', 'Variable valve lift (VALVETRONIC)', 'eccentric_shaft valvetronic_levers valvetronic_motor', 'A motor-driven shaft and levers above the intake valves.', 'Changes how far the intake valves open, to control the amount of air.',
  'Most petrol engines limit air with a flap in the pipe, which makes the engine suck against a closed door. Here the valves themselves open a little or a lot.',
  'An eccentric shaft moves the pivot of an intermediate lever and changes the lever’s effective ratio. The intake pipe stays close to surrounding pressure at part load, which cuts pumping loss.',
  [0, 0.68, 0.10], 'camshafts valves throttle', 'variable valve lift, eccentric shaft');
p('timing-drive', 'Timing drive', 'chain_guides', 'The chain that links the crankshaft to the camshafts.', 'Keeps valves and pistons in step.',
  'If the camshafts slipped, valves could open at the wrong time and meet a piston. A steel chain on toothed wheels keeps them locked together.',
  'The cam sprockets have twice as many teeth as the crank sprocket, which gives the 2:1 ratio. A tensioner takes up slack on the side that is not pulling, and guides damp chain vibration. The position at the rear is illustrative.',
  [0.32, 0.12, 0], 'camshafts crankshaft vanos', 'timing chain, tensioner');
p('injectors', 'Fuel injectors', 'injector', 'Six valves that spray petrol straight into the cylinders.', 'Measure the fuel and break it into a fine mist.',
  'The finer the mist, the better it mixes with air and the cleaner it burns. Each spray lasts only a few thousandths of a second.',
  'Higher pressure gives smaller droplets and lets the same fuel enter in less time. Evaporating inside the cylinder, the fuel also cools the charge, which reduces the risk of knock.',
  [0, 0.10, 0.30], 'fuel-rail cylinder-head', 'direct injection, injector, GDI', { why: { text: 'BMW says 350 bar allows shorter injection times, fine atomisation and lower emissions.', source: P20 } });
p('fuel-rail', 'Fuel rail and high-pressure pump', 'fuel_rail fuel_pump_hp', 'A strong pipe that stores petrol at high pressure, and the pump that fills it.', 'Keeps fuel ready for all six injectors at the same pressure.',
  'A small pump driven by the engine squeezes fuel into the pipe. The pipe acts as a store, so each injector always has enough.',
  'A cam-driven plunger pump raises tank supply pressure to injection pressure. A valve on the inlet controls how much of each stroke is delivered. The rail’s volume smooths the pulses.',
  [0, 0.14, 0.44], 'injectors fuel-tank', 'high pressure pump, HPFP');
p('spark-plugs', 'Spark plugs and coils', 'spark_plug ignition_coil', 'Six plugs that make a spark, each with its own coil.', 'Light the mixture at exactly the right moment.',
  'The coil turns battery voltage into a very high voltage. The spark jumps a tiny gap and starts a flame that spreads through the cylinder.',
  'The spark comes before top dead centre so that pressure peaks shortly after it. Boost makes the mixture denser and harder to ionise, so a turbo engine needs more voltage. The control unit delays the spark when it hears knock.',
  [0, 0.82, 0], 'cylinder-head engine-control', 'ignition, coil, plug, spark');
p('turbo-front', 'Front turbocharger', 'turbo_f_turbine_housing turbo_f_compressor_housing turbo_f_bearing_housing turbo_f_rotor', 'A small fan driven by exhaust gas, feeding cylinders 1 to 3.', 'Squeezes extra air into the engine using energy that would leave through the exhaust.',
  'Hot exhaust spins a wheel on one side. A shaft joins it to a second wheel, which pumps fresh air towards the cylinders. More air means more fuel can burn, so the engine makes more power.',
  'The turbine takes work from hot, fast gas, and the shaft drives a centrifugal compressor. Feeding each turbo from three cylinders spaced 240 degrees apart keeps their exhaust pulses from disturbing each other. A small rotor has less inertia, so it responds sooner.',
  [0, 0, -0.50], 'turbo-rear wastegates exhaust-manifolds charge-cooler', 'turbo, turbocharger, forced induction, boost, compressor, turbine', { view: v([-0.75, 0.35, -0.75], 2.5), oldSlugs: ['turbocharger-front'] });
p('turbo-rear', 'Rear turbocharger', 'turbo_r_turbine_housing turbo_r_compressor_housing turbo_r_bearing_housing turbo_r_rotor', 'The second turbocharger, feeding cylinders 4 to 6.', 'Does the same job as the front unit for the other three cylinders.',
  'Two small turbochargers speed up more quickly than one large one. Each looks after half of the engine.',
  'The cylinder groups follow the firing order 1-5-3-6-2-4, which alternates between front and rear groups. Each turbine therefore receives an evenly spaced pulse every 240 degrees.',
  [0.12, 0, -0.50], 'turbo-front wastegates exhaust-manifolds charge-cooler', 'turbo, turbocharger, forced induction, boost', { view: v([0.7, 0.35, -0.8], 2.5) });
p('wastegates', 'Wastegates', 'turbo_f_wastegate turbo_r_wastegate', 'A valve on each turbocharger that lets exhaust go past the turbine.', 'Limits boost by letting some gas take a shortcut.',
  'Without a limit, the turbo would spin faster and faster and push in too much air. An electric motor opens a small door to keep the pressure where it should be.',
  'Closing the gate quickly sends all gas through the turbine and builds boost. Opening it wide lowers back pressure and, after a cold start, sends hot gas straight to the catalyst.',
  [0, -0.10, -0.62], 'turbo-front turbo-rear catalysts', 'boost control, bypass', { why: { text: 'BMW says the fast electronic control sharpens response, and the wide opening helps the catalysts close to the engine.', source: P20 } });
p('oil-pump', 'Oil pump', 'oil_pump', 'The pump that moves oil around the engine.', 'Sends oil to bearings, camshafts, turbochargers and pistons.',
  'Oil keeps metal parts from touching and carries heat away. The pump changes its output to match what the engine needs.',
  'A map-controlled pump varies its displacement, so it does not waste power pushing unwanted oil past a relief valve. The extra suction stage collects oil from the far chamber of the sump in hard cornering or braking.',
  [0.05, -0.40, 0], 'oil-pickups sump oil-filter', 'lubrication, oil pressure', { why: { text: 'BMW says the second suction stage keeps the supply reliable under extreme sideways and lengthways acceleration.', source: P20 } });
p('oil-pickups', 'Oil pick-ups', 'oil_pickups', 'Two pipes that reach into the oil.', 'Draw oil from both chambers of the sump.',
  'In a fast corner, oil runs to one side, like water in a tray. Two pipes in different places mean one can always find oil.',
  'Drawing in air would collapse the oil film in the bearings within moments. Placing inlets in both chambers covers the range of surface angles caused by track driving.',
  [0, -0.48, 0], 'oil-pump sump', 'suction pipe, strainer', { parent: 'sump' });
p('sump', 'Sump', 'sump', 'The tray under the engine that stores its oil.', 'Collects oil that drains down, ready to be pumped round again.',
  'It has a deep part and a shallow part, so the engine can sit low in the car and still hold enough oil.',
  'Dividing the sump limits how far oil can surge. The shape must also clear the front axle and steering, which is why the two chambers differ in depth.',
  [0, -0.60, 0], 'oil-pump oil-pickups', 'oil pan', { view: v([-0.6, 0.5, -0.8]), why: { text: 'BMW says the two-chamber sump was designed for the demands of track driving and to save weight.', source: P20 } });
p('oil-filter', 'Oil filter', 'oil_filter', 'A housing with a paper filter inside.', 'Catches dirt and tiny metal particles before they reach the bearings.',
  'All the oil passes through folded paper. The folds give a large area in a small space.',
  'A bypass valve opens if the filter blocks or the oil is very cold, because unfiltered oil is better than none.',
  [-0.05, -0.05, 0.36], 'oil-pump oil-cooler', 'filter housing');
p('water-pump', 'Water pump', 'water_pump water_pump_impeller', 'A belt-driven pump for the main cooling circuit.', 'Pushes coolant through the block, head and radiators.',
  'A small wheel with curved blades throws water outwards and makes it flow. The faster the engine turns, the more water moves.',
  'A centrifugal pump’s flow rises with speed and its power with roughly the cube of speed. Driving it from the crankshaft ties cooling to the engine’s work rate.',
  [-0.30, 0.02, 0.10], 'radiator-main electric-water-pump belt-drive', 'coolant pump');
p('electric-water-pump', 'Electric water pump', 'electric_water_pump', 'A small extra pump with its own motor.', 'Keeps water flowing to the turbochargers after you switch off.',
  'After a hard drive the turbos are still very hot. This pump runs on for a while so that oil inside them does not bake.',
  'Heat soaks from the turbine housing into the bearing housing when gas flow stops. Continued coolant flow keeps the bearing below the temperature at which oil turns to carbon.',
  [0.12, -0.08, 0.34], 'turbo-front water-pump', 'after-run pump');
p('belt-drive', 'Belt drive', 'drive_belt belt_tensioner alternator ac_compressor', 'A ribbed belt with the generator and air-conditioning compressor.', 'Uses some of the engine’s rotation to make electricity and cool air.',
  'One belt runs around several wheels. A spring-loaded wheel keeps it tight.',
  'Rib flanks wedge into the pulley grooves, so a narrow belt can carry high load. The tensioner damps the speed changes that come from each firing.',
  [-0.40, -0.10, 0], 'vibration-damper water-pump', 'alternator, generator, air conditioning, serpentine belt');
p('cam-cover', 'Cylinder head cover', 'cam_cover', 'The lid over the camshafts.', 'Keeps oil in and dirt out.',
  'Oil splashes around under this cover all the time. The cap on top is where new oil goes in.',
  'The cover usually also separates oil mist from gas that leaks past the piston rings, so the gas can be burned instead of released.',
  [0, 0.95, 0], 'camshafts spark-plugs', 'valve cover, rocker cover');
p('acoustic-cover', 'Engine cover', 'acoustic_cover', 'The plastic panel you see when you open the bonnet.', 'Quietens the engine and tidies its appearance.',
  'Most of what looks like the engine is this cover. It soaks up the ticking of the injectors and valves. The shape here is our own design.',
  'High-pressure injectors make sharp noise at high frequency. A decoupled cover with foam beneath absorbs it close to the source.',
  [0, 1.15, 0], 'cam-cover', 'plastic cover, beauty cover');
p('engine-mounts', 'Engine mounts', 'engine_mounts', 'Two arms and cushions that hold the engine.', 'Carry the engine’s weight and keep its vibration out of the cabin.',
  'Rubber cushions let the engine move a little. Too soft and it rocks; too hard and you feel every vibration.',
  'Mounts need to be stiff for large, slow movements and soft for small, fast ones. Many use fluid passing between chambers to combine both.',
  [0, -0.36, 0], 'engine-block front-subframe', 'motor mount');

/* ----------------------------------------------------------------- cooling */
system = 'cooling';
p('radiator-main', 'Main radiator', 'radiator_ht', 'The largest radiator, for the engine’s hot circuit.', 'Passes heat from the coolant to the air.',
  'Hot water runs through many thin, flat tubes. Air rushing through the fins between them carries the heat away.',
  'Heat flow depends on area and temperature difference. The hot circuit runs well above air temperature, so it can sit behind the cooler low-temperature radiator and still work well.',
  [-0.18, 0, 0], 'radiator-low-temp radiators-side fan water-pump', 'high temperature radiator, coolant', { view: v([-0.85, 0.35, -0.5]) });
p('radiator-low-temp', 'Low-temperature radiator', 'radiator_lt', 'The front radiator, for the circuit that cools the intake air.', 'Cools the water that then cools the compressed air.',
  'Air that is squeezed gets hot, and hot air holds less oxygen. This radiator stands first in line so it gets the coldest air.',
  'The charge-air circuit needs water close to outside temperature. Putting its radiator ahead of the hot one gives it the largest possible temperature difference.',
  [-0.42, 0, 0], 'charge-cooler radiator-main', 'low temperature circuit, LT', { view: v([-0.85, 0.35, -0.5]) });
p('radiators-side', 'Remote radiators', lr('radiator_side'), 'Two small radiators ahead of the front wheels.', 'Add cooling area where there is free space.',
  'The nose has no room for one bigger radiator, so two extra ones hide in the corners.',
  'They work in parallel with the main radiator in the hot circuit. Their outlet air leaves into the wheel arches, where pressure is low.',
  [-0.10, 0, 0], 'radiator-main air-curtains', 'auxiliary radiator, wheel arch radiator');
p('fan', 'Radiator fan', 'fan fan_shroud', 'A large electric fan behind the radiators.', 'Pulls air through when the car is slow or standing still.',
  'At speed, the wind does the work. In traffic there is no wind, so the fan makes some.',
  'The shroud makes the fan draw through the whole core instead of only the circle in front of its blades. Uneven blade spacing would spread the tone and make it less noticeable.',
  [0.16, 0, 0], 'radiator-main', 'electric fan, shroud');
p('oil-cooler', 'Engine oil cooler', 'oil_cooler', 'A flat radiator low in the nose, for engine oil.', 'Keeps oil thick enough to protect the bearings.',
  'Oil gets thinner as it heats up. On a race track it could become too thin without its own cooler.',
  'Oil removes heat from pistons, bearings and turbochargers, where water cannot reach. Oil film thickness depends on viscosity, which falls sharply with temperature.',
  [-0.18, -0.24, 0], 'oil-filter radiator-main transmission-cooler', 'oil radiator');
p('transmission-cooler', 'Transmission oil cooler', 'transmission_cooler', 'A small separate cooler for the automatic gearbox.', 'Stops the gearbox fluid from overheating.',
  'The gearbox makes its own heat, mainly when pulling away and changing gear. The Competition model has a cooler just for it.',
  'The torque converter slips when starting and turns that lost power into heat in the fluid. Clutch packs add more in each shift.',
  [-0.36, -0.24, 0], 'gearbox oil-cooler', 'gearbox cooler, ATF');
p('coolant-hoses', 'Coolant hoses', 'coolant_hoses_ht coolant_hoses_lt', 'The pipes that join engine, radiators and charge cooler.', 'Carry coolant round its two circuits.',
  'There are two loops: a hot one for the engine and a cooler one for the intake air.',
  'Splitting the circuits lets each run at its best temperature: warm enough to keep oil thin in the engine, and as cold as possible for the charge air. Routing is simplified here.',
  [0, 0.30, 0], 'radiator-main radiator-low-temp charge-cooler', 'pipes, circuit');
p('expansion-tank', 'Expansion tank', 'expansion_tank', 'A clear tank for spare coolant.', 'Gives the water room to expand and lets air bubbles escape.',
  'Water takes up more space when hot. Never open this cap while the engine is hot: the system is under pressure.',
  'Pressure raises the boiling point, so the coolant can run hotter without steam forming at the hottest spots. The cap’s valve sets that pressure.',
  [0, 0.42, 0], 'coolant-hoses', 'coolant reservoir, header tank');

/* -------------------------------------------------------------- air, exhaust */
system = 'air-exhaust';
p('air-filter', 'Air filter', 'air_filter air_filter_box', 'A box with a folded paper filter.', 'Cleans the air before it reaches the turbochargers.',
  'A grain of sand would damage a compressor wheel. The folded paper stops dust and lets air through easily.',
  'Pleats give a large area, so air moves slowly through the paper and pressure loss stays small. Any loss here is multiplied by the compressor’s pressure ratio.',
  [-0.25, 0.42, -0.25], 'intake-pipes turbo-front', 'airbox, intake', { view: v([-0.7, 0.6, -0.6]) });
p('intake-pipes', 'Intake pipes', 'intake_pipes', 'Pipes from the filter to the two turbochargers.', 'Bring clean air to each compressor.',
  'Each turbo has its own pipe, so the two do not compete for air.',
  'Smooth bends and generous cross-sections reduce pressure loss and give the compressor even flow, which widens its stable range.',
  [-0.10, 0.36, -0.42], 'air-filter turbo-front turbo-rear', 'dual-flow intake', { why: { text: 'BMW says the flow-optimised dual-flow intake reduces pressure losses.', source: P20 } });
p('charge-pipes', 'Charge air pipes', 'charge_pipes', 'Pipes that carry the compressed air.', 'Take hot, squeezed air to the cooler and cool air to the engine.',
  'The air in here is under pressure, so the pipes must be strong and tightly sealed.',
  'Their volume must be filled before pressure rises at the valves. Short pipes therefore help the engine respond.',
  [-0.05, 0.50, -0.12], 'charge-cooler turbo-front throttle', 'boost pipe, intercooler pipe');
p('charge-cooler', 'Charge air cooler', 'charge_cooler', 'A cooler that uses water to chill the compressed air.', 'Makes the air denser and safer to burn.',
  'Squeezing air heats it, just like a bicycle pump. Cooling it again fits more oxygen into each cylinder.',
  'Water carries much more heat than air for its volume, so an air-to-water core can be small and close to the engine. Cooler air also resists knock, which allows earlier ignition.',
  [-0.42, 0.42, 0], 'radiator-low-temp charge-pipes intake-manifold', 'intercooler, air to water, charge cooling', { view: v([-0.75, 0.5, 0.6]) });
p('throttle', 'Throttle valve', 'throttle_body throttle_plate', 'A round flap at the entrance to the intake manifold.', 'Can close off the air to the engine.',
  'In normal driving the valves control the air, so this flap often stays wide open. It helps when starting, stopping and in some special situations.',
  'With variable valve lift, the throttle mainly provides a small vacuum for tank ventilation, a quick torque cut and a backup if the lift system fails.',
  [-0.22, 0.10, 0.36], 'valvetronic intake-manifold', 'throttle body, butterfly');
p('intake-manifold', 'Intake manifold', 'intake_manifold', 'A chamber with six short pipes.', 'Shares the cool, compressed air between the cylinders.',
  'Air waits in the large chamber, and each cylinder takes what it needs through its own pipe.',
  'The chamber must be large enough that one cylinder’s intake stroke does not starve the next. Short runners suit a turbo engine, where boost matters more than tuned pressure waves.',
  [0, 0.10, 0.48], 'throttle cylinder-head', 'plenum, runner, inlet manifold', { view: v([-0.6, 0.4, 0.8]) });
p('exhaust-manifolds', 'Exhaust manifolds', 'exhaust_manifold_f exhaust_manifold_r', 'Two sets of three pipes from the cylinder head to the turbochargers.', 'Collect exhaust from each group of three cylinders.',
  'The gas here is hot enough to make metal glow. The short pipes keep that heat and speed for the turbocharger.',
  'Cylinders in one group fire 240 degrees apart, so one cylinder’s exhaust pulse does not push back into another that is still emptying. Small volume keeps the pulse energy for the turbine.',
  [0, 0.12, -0.28], 'turbo-front turbo-rear cylinder-head', 'header, exhaust header');
p('catalysts', 'Catalytic converters', 'catalyst_f catalyst_r', 'Two cleaners fitted close to the turbochargers.', 'Turn harmful gases into less harmful ones.',
  'Inside is a block with thousands of thin channels coated with precious metal. The coating speeds up the chemistry without being used up.',
  'A three-way catalyst oxidises carbon monoxide and hydrocarbons and reduces nitrogen oxides at once. This needs a precise air-fuel ratio and a temperature of several hundred degrees, so it sits close to the engine.',
  [0.10, -0.22, -0.66], 'wastegates front-pipes particulate-filters', 'cat, catalytic converter, emissions');
p('front-pipes', 'Front pipes', 'front_pipes', 'Two pipes from the catalysts to the floor.', 'Take cleaned gas back under the car.',
  'They bend tightly around the engine, gearbox and axle to reach the middle of the floor.',
  'Flexible sections normally let the engine rock without cracking the pipes. The route shown here is simplified.',
  [0, -0.16, 0], 'catalysts particulate-filters', 'downpipe');
p('particulate-filters', 'Particulate filters', 'particulate_filters', 'Two filters that catch fine soot.', 'Trap tiny particles and later burn them off.',
  'Direct injection can leave very fine soot. The walls of this filter are full of tiny holes that let gas through and stop the soot.',
  'Neighbouring channels are plugged at opposite ends, which forces gas through the porous wall. When the driver lifts off, oxygen in the exhaust burns away the stored soot.',
  [0, -0.24, 0], 'catalysts exhaust-pipes', 'GPF, OPF, petrol particulate filter');
p('exhaust-pipes', 'Exhaust pipes', 'exhaust_pipes', 'Two pipes that run to the back of the car.', 'Carry gas to the silencer with little resistance.',
  'Large, smooth pipes make it easier for the engine to push gas out. A small link between them evens out the pressure.',
  'Lower back pressure means a lower pressure at the turbine outlet and so more work from the turbine. The cross-link mixes pulses from the two cylinder groups and changes the sound.',
  [0, -0.20, 0], 'particulate-filters silencer', 'mid pipe, dual-branch', { why: { text: 'BMW says the pipe routing and large cross-sections reduce back pressure.', source: P20 } });
p('silencer', 'Rear silencer', 'silencer tail_pipes', 'The large metal box and four tailpipes at the back.', 'Makes the exhaust quieter and shapes its sound.',
  'Inside, sound waves bounce between chambers and partly cancel each other. The four pipes you see at the back start here.',
  'Chambers and perforated tubes reflect low frequencies, and packing absorbs high ones. The volume sets how low a note can be damped.',
  [0.42, -0.10, 0], 'exhaust-flaps exhaust-pipes', 'muffler, tailpipe, exhaust tips', { view: v([0.8, 0.4, -0.6]) });
p('exhaust-flaps', 'Exhaust flaps', 'exhaust_flaps', 'Two valves in the tailpipes.', 'Open for more sound and less resistance, close for quiet.',
  'The driver can make the car louder or quieter with a button. Small motors turn the flaps.',
  'Closing a flap sends gas along a longer route with more damping. Electric control allows any position between open and closed.',
  [0.52, 0.14, 0], 'silencer m-controls', 'valved exhaust', { why: { text: 'BMW says the flaps hold back intrusive frequencies for comfort.', source: P20 } });

/* --------------------------------------------------------------- drivetrain */
system = 'drivetrain';
p('torque-converter', 'Torque converter', 'torque_converter', 'A fluid coupling between engine and gearbox.', 'Lets the engine turn while the car stands still.',
  'Imagine two fans facing each other in oil. One spins and the oil pushes the other round. Once moving, a clutch locks them together so nothing is lost.',
  'A stator between pump and turbine redirects the returning oil and multiplies torque when the speeds differ. The lock-up clutch then joins the two sides, ending slip and heat.',
  [-0.34, 0, 0], 'flywheel gearbox', 'converter, lock-up clutch', { why: { text: 'BMW says the developed converter reduces irregular rotation and gives a direct connection to the engine.', source: P20 } });
p('gearbox', 'Gearbox case', 'gearbox_case', 'The housing of the eight-speed automatic transmission.', 'Holds the gears, clutches and their control unit.',
  'An engine only works well in a certain speed range. The gearbox lets it stay there while the car goes slowly or fast.',
  'The case carries the reaction torque of the braked gear elements. Ribs keep it stiff, because bending would misalign the gears and make them noisy.',
  [0, 0.42, 0], 'gearsets gearbox-clutches mechatronics torque-converter', 'transmission, automatic, steptronic', { view: v([-0.5, 0.5, -0.8]) });
p('gearsets', 'Planetary gearsets', [1, 2, 3, 4].flatMap((i) => [`gearset_ring_${i}`, `gearset_sun_${i}`, `gearset_carrier_${i}`]).join(' ') + ' gearbox_shaft', 'Four sets of gears that fit inside each other.', 'Create the different gear ratios.',
  'Small “planet” gears roll between a “sun” in the middle and a ring outside. Hold one part still and the others turn at a new speed. Four sets combine to give eight gears.',
  'Each set links three speeds with one equation. Clutches and brakes choose which elements are held or joined, so ratios change without sliding gears. The arrangement here shows the principle, not the exact internal connections.',
  [0, 0, 0], 'gearbox-clutches gearbox driveshaft', 'planetary, epicyclic, ratios, sun gear', { view: v([-0.5, 0.4, -0.85], 2) });
p('gearbox-clutches', 'Shift clutches', 'gearbox_clutches', 'Stacks of thin plates between the gearsets.', 'Grip or let go to choose a gear.',
  'Oil pressure squeezes a stack of plates together, and they turn as one. One stack lets go exactly as another grips, so drive never stops.',
  'Overlapping shifts hand torque from one pack to the next without interruption. Many thin plates multiply the friction area while keeping the diameter small.',
  [0, -0.26, 0], 'gearsets mechatronics', 'multi-plate, clutch pack');
p('mechatronics', 'Shift control unit', 'mechatronics', 'The gearbox’s own computer and valves.', 'Decides when to change gear and steers oil to the right clutch.',
  'It looks at speed, pedal and driving mode, then opens tiny valves. You can also ask for a gear with the paddles behind the wheel.',
  'Solenoid valves turn current into clutch pressure. The unit learns the filling time of each clutch, so shifts stay smooth as parts wear.',
  [0, -0.42, 0], 'gearbox-clutches gear-selector', 'valve body, TCU, drivelogic');
p('driveshaft', 'Driveshaft', 'driveshaft', 'A long tube from the gearbox to the rear axle.', 'Carries the turning force to the back of the car.',
  'It spins in a tunnel under the cabin. That is why there is a raised section between the seats.',
  'Bending resonance limits a long shaft’s speed, so it must be light and stiff. Flexible joints at the ends allow for engine and axle movement.',
  [0, -0.22, 0], 'gearbox final-drive', 'propshaft, prop shaft, cardan');
p('final-drive', 'Final drive', 'diff_case ring_gear pinion', 'The gears at the rear axle.', 'Turn the drive through 90 degrees and slow it once more.',
  'A small gear turns a big one. The wheels turn more slowly than the driveshaft, but with more force.',
  'Hypoid teeth slide as well as roll, which is quiet and strong but needs special oil. The final ratio scales every gear, trading acceleration for engine speed on the motorway.',
  [0.30, 0.34, 0], 'm-differential driveshaft half-shafts', 'crown wheel, axle ratio, differential case', { view: v([-0.7, 0.5, -0.7]) });
p('m-differential', 'Active M Differential', 'diff_bevels diff_clutch diff_motor', 'A differential with a clutch controlled by a computer.', 'Lets the rear wheels turn at different speeds, or ties them together for grip.',
  'In a corner, the outer wheel travels further than the inner one, so they need different speeds. On a slippery surface the clutch closes, and both wheels push together.',
  'An open differential limits drive to twice what the wheel with less grip can hold. A motor closes the multi-plate clutch to move torque to the slower wheel, before slip appears if the control unit expects it.',
  [0.30, 0.02, 0], 'final-drive half-shafts stability-control', 'LSD, limited slip, diff, locking differential', { view: v([-0.6, 0.5, -0.8]) });
p('half-shafts', 'Rear half shafts', lr('half_shaft_rear'), 'Two short shafts from the differential to the rear wheels.', 'Turn the wheels while they move up and down.',
  'Special joints under the rubber boots let the shaft bend and still turn smoothly.',
  'Constant-velocity joints keep output speed equal to input speed at any angle. The inner joint also slides, because the distance to the wheel changes as the suspension moves.',
  [0.28, -0.12, 0], 'm-differential rear-axle', 'axle shaft, CV joint, driveshaft');
p('transfer-case', 'xDrive transfer case', 'xdrive_transfer_case', 'An extra unit behind the gearbox on all-wheel-drive cars.', 'Sends part of the drive to the front wheels when needed.',
  'Normally all the drive goes to the rear. If the rear wheels come close to slipping, a clutch closes and the front wheels help.',
  'The multi-plate clutch varies front torque continuously. Slip control inside the unit reacts to small speed differences without waiting for the central controller.',
  [0.05, 0.24, 0.30], 'xdrive-front m-differential', 'all-wheel drive, AWD, 4WD, xDrive', { variant: 'xdrive', why: { text: 'BMW says the system keeps a rear bias and brings in the front wheels only when the rear ones reach their limit.', source: P20 } });
p('xdrive-front', 'xDrive front axle drive', 'xdrive_front_shaft xdrive_front_diff xdrive_half_shafts', 'A shaft, small differential and half shafts for the front wheels.', 'Bring drive forward on all-wheel-drive cars.',
  'These parts are not on the rear-wheel-drive car. They run beside the engine to reach the front wheels.',
  'The front differential is small because it rarely carries full torque. One half shaft has to pass the engine’s sump, which shapes both parts.',
  [-0.15, -0.16, 0.10], 'transfer-case front-axle', 'front differential, AWD', { variant: 'xdrive' });

/* --------------------------------------------------------------- suspension */
system = 'suspension';
p('front-axle', 'Front suspension arms', lr('front_wishbone front_torque_arm'), 'Two aluminium arms at the bottom of each front wheel.', 'Hold the wheel in place while it moves up and down.',
  'Using two separate joints instead of one places the steering point closer to the wheel. The steering then feels calmer and more exact.',
  'With two ball joints the steering axis is virtual: it passes through the point where the arm lines meet. This allows a small scrub radius with room for large brakes.',
  [-0.05, -0.30, 0], 'front-knuckle front-subframe dampers steering', 'control arm, wishbone, double joint, spring strut', { materials: alu(S21), view: v([-0.7, 0.45, -0.7], 1.6) });
p('front-knuckle', 'Front wheel carriers', lr('front_knuckle hub_front'), 'The parts each front wheel is fixed to.', 'Join wheel, brake, spring strut and arms.',
  'Everything at the corner of the car meets here. When you steer, this whole part turns.',
  'It must be light, because it is not carried by the springs, and stiff, because any flex changes the wheel’s angle in a corner. The wheel bearing inside takes the full cornering load.',
  [-0.05, -0.08, 0], 'front-axle dampers front-discs steering', 'upright, swivel bearing, hub, wheel bearing');
p('dampers', 'Adaptive dampers', lr('front_damper rear_damper'), 'Four oil-filled tubes, one at each wheel.', 'Stop the car bouncing after a bump.',
  'A spring alone would keep bouncing. In a damper, a piston pushes oil through small valves and turns the movement into heat. Here the valves change all the time.',
  'Damping force depends on speed and valve opening. Electromagnetic valves alter that curve within milliseconds, using body, wheel and steering sensors. This eases the usual choice between comfort and control.',
  [0, 0.36, 0], 'springs damper-control front-knuckle', 'shock absorber, shock, adaptive suspension, strut', { view: v([-0.7, 0.4, -0.7], 1.5) });
p('springs', 'Springs', lr('front_spring rear_spring'), 'Four steel coils that carry the car.', 'Let each wheel move over bumps without lifting the body.',
  'They store energy when squeezed and give it back. The blue colour here is only to make them easy to see.',
  'Stiffness and mass set the natural frequency of the body. Stiffer springs reduce roll and pitch, but pass more of the road to the cabin. At the rear, spring and damper stand apart.',
  [0, 0.52, 0], 'dampers anti-roll-bars', 'coil spring');
p('anti-roll-bars', 'Anti-roll bars', 'front_anti_roll_bar rear_anti_roll_bar', 'A bent steel bar across each axle.', 'Reduce how much the car leans in corners.',
  'When the car leans, one end of the bar goes up and the other goes down. The bar resists the twist and keeps the car flatter.',
  'The bar adds roll stiffness without stiffening both-wheel bumps. The front-to-rear share decides how load moves between outer tyres, and so whether the car tends to understeer or oversteer.',
  [0, -0.18, 0], 'springs front-axle rear-axle', 'stabiliser, sway bar, ARB');
p('front-subframe', 'Front subframe', 'front_subframe', 'A strong frame under the engine.', 'Holds the front arms, the steering and the engine.',
  'It is bolted to the body, and everything at the front axle is fixed to it.',
  'It keeps the pick-up points in place under cornering loads. Stiffness here is felt directly as steering precision.',
  [0, -0.42, 0], 'shear-panel front-axle engine-mounts', 'axle carrier, cradle', { materials: alu(), view: v([-0.6, 0.6, -0.6]) });
p('shear-panel', 'Shear panel', 'shear_panel', 'A flat aluminium plate under the front subframe.', 'Stops the front of the car from twisting.',
  'A picture frame without a back is easy to push out of shape. Add a flat sheet and it becomes rigid. This plate does that for the front of the car.',
  'A thin plate is very stiff in its own plane. It closes the open subframe into a box and joins it to the sills.',
  [0, -0.56, 0], 'front-subframe strut-braces', 'brace, underbody plate', { materials: alu(), view: v([-0.6, 0.7, -0.6]), why: { text: 'BMW says the one-piece panel with integrated sill braces gives the subframe extra rigidity.', source: P20 } });
p('steering', 'Steering', 'steering_rack tie_rods steering_column', 'A toothed bar with an electric motor, joined to the steering wheel.', 'Turns the front wheels when you turn the steering wheel.',
  'The wheel turns a small gear, which slides the bar to the left or right. A motor helps, more at parking speed and less on the motorway.',
  'Tooth spacing changes along the rack: calm around the centre and quicker towards full lock. A torque sensor measures the driver’s effort, and the motor adds assistance according to speed and mode.',
  [-0.30, 0.16, 0], 'front-knuckle steering-wheel', 'rack, EPS, power steering, servotronic, tie rod', { why: { text: 'BMW says closer teeth towards full lock mean smaller steering inputs on winding roads and when parking.', source: P20 }, view: v([-0.7, 0.6, -0.5]) });
p('rear-axle', 'Rear suspension links', lr('rear_camber_link rear_lower_arm rear_tension_link rear_guide_link rear_toe_link'), 'Five separate arms at each rear wheel.', 'Hold the wheel at the best angle as the car moves.',
  'Each arm stops the wheel moving in one direction. Together they leave only the movement you want: up and down.',
  'Five links remove five of a rigid body’s six degrees of freedom. The engineer can then choose camber and toe change separately, for example adding a little toe-in under braking for stability.',
  [0.08, -0.30, 0], 'rear-subframe rear-knuckle dampers', 'multi-link, five-link, control arm', { view: v([0.7, 0.45, -0.7], 1.6), geometry: 'illustrative' });
p('rear-knuckle', 'Rear wheel carriers', lr('rear_knuckle hub_rear'), 'The parts each rear wheel is fixed to.', 'Join wheel, brake, links and half shaft.',
  'The half shaft passes through the middle and turns the wheel. The five links hold the outside.',
  'The carrier takes driving, braking and cornering forces together. BMW developed new wheel carriers for these models to keep handling precise.',
  [0.08, -0.08, 0], 'rear-axle half-shafts rear-discs', 'upright, hub');
p('rear-subframe', 'Rear subframe', 'rear_subframe', 'A steel frame that carries the differential and rear links.', 'Joins the rear axle to the body.',
  'Most cars have rubber between this frame and the body. Here it is bolted directly, so less movement gets lost.',
  'Rubber mounts filter noise, but they also let the axle steer slightly under load. A rigid joint removes that delay and makes responses more direct.',
  [0.05, -0.44, 0], 'final-drive rear-axle', 'axle carrier, cradle', { view: v([0.6, 0.6, -0.6]) });
p('wheels', 'Wheels and tyres', 'wheel_fl wheel_fr wheel_rl wheel_rr tyre_fl tyre_fr tyre_rl tyre_rr', 'Four forged wheels, larger at the back, with wide tyres.', 'Turn every force of the car into grip on the road.',
  'All driving, braking and steering goes through four patches of rubber, each about the size of a hand. The spoke design here is our own.',
  'Wider rear tyres carry the driving force as well as cornering load. A tyre’s side force grows with slip angle up to a peak, then falls, and that peak is the limit of the car.',
  [0, 0, 0], 'front-discs front-knuckle rear-knuckle', 'rims, tires, alloy wheels, tyre', { geometry: 'published', view: v([-0.55, 0.12, -0.9], 1.35), why: { text: 'BMW says larger wheels and tyres at the rear pass cornering forces to the road more effectively.', source: P20 } });

/* ------------------------------------------------------------------- brakes */
system = 'brakes';
p('front-discs', 'Front brake discs', lr('brake_disc_front'), 'Two large, ventilated discs behind the front wheels.', 'Slow the car by turning motion into heat.',
  'Braking pushes the car’s weight forward, so the front brakes work hardest. Air flows between the two faces of each disc and carries heat away.',
  'Curved vanes pump air from the centre outwards. A larger radius gives more braking torque for the same clamping force, and more mass stores more heat before temperature rises.',
  [0, 0.02, 0], 'front-calipers brake-ducts front-knuckle', 'rotor, brake disc, ventilated disc, carbon ceramic', { geometry: 'published', view: v([-0.55, 0.2, -0.9], 1.4) });
p('front-calipers', 'Front brake calipers', lr('brake_caliper_front brake_pads_front'), 'Fixed clamps with six pistons each.', 'Press the pads against the disc from both sides.',
  'Oil pressure pushes three small pistons on each side. Many small pistons press the long pad evenly.',
  'A fixed caliper does not slide, so it stays stiff and gives a firm pedal. Pistons grow in size along the pad to balance wear, because its leading edge would otherwise bite harder.',
  [-0.22, 0, 0], 'front-discs brake-unit', 'caliper, brake pads, six-piston');
p('rear-discs', 'Rear brake discs', lr('brake_disc_rear'), 'Two ventilated discs behind the rear wheels.', 'Slow the rear wheels and steady the car.',
  'They do less work than the front ones, but too much force here would make the car spin. Electronics keep the balance.',
  'As load moves forward, rear grip falls. The control system limits rear pressure so that the front wheels reach their limit first, which keeps the car stable.',
  [0, 0.02, 0], 'rear-calipers rear-knuckle', 'rotor, brake disc', { geometry: 'published', view: v([0.55, 0.2, -0.9], 1.4) });
p('rear-calipers', 'Rear brake calipers', lr('brake_caliper_rear brake_pads_rear'), 'Sliding clamps with one piston each.', 'Squeeze the rear discs and hold the parked car.',
  'One piston pushes a pad, and the whole clamp slides across to pull in the other pad. The parking brake is built in.',
  'A floating caliper is narrow and light and makes room for a parking brake actuator. Its slide pins must stay clean, or the pads wear unevenly.',
  [0.22, 0, 0], 'rear-discs brake-unit', 'caliper, parking brake, brake pads');
p('brake-unit', 'Integrated brake unit', 'brake_unit', 'One box that replaces the brake booster and the stability pump.', 'Builds brake pressure with an electric motor.',
  'When you press the pedal, sensors measure what you want and a motor makes the pressure. This is quicker than older systems, and the pedal feel can be changed.',
  'Pedal and wheel pressure are separated in normal use, and a simulator gives the pedal its feel. If power fails, valves connect the pedal directly to the brakes. ABS and stability control use the same motor and valves.',
  [0.10, 0.42, 0.10], 'brake-lines stability-control pedals', 'brake by wire, booster, ABS, DSC', { why: { text: 'BMW says pressure builds more dynamically, and the pedal stays consistent in the wet, in hard cornering and when the brakes are hot.', source: P20 } });
p('brake-lines', 'Brake lines', 'brake_lines', 'Thin steel pipes to all four wheels.', 'Carry pressure from the brake unit to the calipers.',
  'Liquid cannot be squeezed, so pressure arrives at every wheel almost at once. Old brake fluid holds water, which can boil, so it must be changed.',
  'Two hydraulic circuits mean one leak cannot disable all brakes. Boiling water vapour can be compressed, which is why hot, old fluid gives a soft pedal.',
  [0, -0.16, 0], 'brake-unit front-calipers rear-calipers', 'brake fluid, hydraulic');

/* --------------------------------------------------------------------- body */
system = 'body';
p('frame', 'Body shell', 'floor sills pillar_frame bulkhead', 'The strong frame around the people.', 'Keeps its shape in a crash and stays stiff on the road.',
  'It works like a cage. Soft zones at each end crush to absorb a crash, while this middle part should not.',
  'Closed box sections in sills, pillars and roof rails carry load around the door openings. A stiffer shell lets springs and dampers do their work without the body acting as another spring. The sections here are simplified.',
  [0, 0, 0], 'body-rails doors strut-braces crash-structure', 'chassis, monocoque, safety cell, pillars', { view: v([-0.6, 0.55, -0.75], 1.4) });
p('body-rails', 'Rails and strut towers', 'body_rails', 'Long beams at the front and back, with mounts for the suspension.', 'Carry engine and suspension loads into the shell.',
  'The two front towers hold the tops of the suspension. The long beams guide crash forces around the cabin.',
  'In a frontal impact the rails fold in a planned order, and the load divides into sill, tunnel and bulkhead. In daily use they take spring and damper forces.',
  [-0.05, 0.10, 0], 'frame strut-braces crash-structure', 'longitudinal, frame rail, shock tower');
p('strut-braces', 'Engine bay braces', 'strut_braces', 'Aluminium struts across the front of the car.', 'Tie the suspension mounts together.',
  'In a corner the wheels push on one tower more than the other. The braces share the force, so the front stays square and the steering feels sharp.',
  'Triangles only stretch or squash; they do not bend. Joining towers, nose and bulkhead into triangles greatly raises stiffness for little weight.',
  [0, 0.62, 0], 'body-rails shear-panel front-subframe', 'strut brace, tower brace', { view: v([-0.6, 0.7, -0.6]) });
p('crash-structure', 'Crash beams', 'crash_front crash_rear', 'Beams behind the front and rear bumpers.', 'Take the first hit and absorb energy.',
  'Short boxes behind each beam are made to fold like a paper lantern. In a small accident only these need replacing.',
  'Crash boxes collapse progressively at nearly constant force, which absorbs the most energy over a short distance. The beam spreads an off-centre hit to both rails.',
  [-0.16, -0.05, 0], 'body-rails bumpers', 'bumper beam, crash box, crumple zone');
p('bonnet', 'Bonnet', 'bonnet', 'The large panel over the engine.', 'Covers the engine and opens for access.',
  'Behind its smooth skin is a frame that keeps it stiff but lets it give way if a person is struck.',
  'The gap between bonnet and engine is safety space for pedestrian head impact. Its shape also guides air up and over the windscreen.',
  [-0.25, 0.95, 0], 'wings engine-block', 'hood', { view: v([-0.7, 0.6, -0.5]) });
p('wings', 'Front wings', lr('wing wing_vent'), 'The panels around the front wheels.', 'Cover the wheels and let air out behind them.',
  'The wide shape makes room for the wide tyres. The opening behind the wheel is a real detail of this design.',
  'Rotating wheels pump air into the arches and raise pressure. Letting some of it out behind the wheel can lower lift.',
  [-0.30, 0.14, 0], 'bonnet wheels air-curtains', 'fender, front quarter');
p('doors', 'Doors', lr('door door_glass door_handle mirror_cap mirror_arm') + ' door_beams', 'Two long doors with side glass and mirrors.', 'Let people in and protect them from the side.',
  'Steel beams inside help in a side crash. The side windows have no frame around them.',
  'A long coupé door is heavy and acts on its hinges like a lever. The impact beams pass side loads to the pillars before the door reaches the seat.',
  [0, 0.05, 0], 'frame belts', 'door, side window, mirror', { view: v([-0.25, 0.2, -0.95], 1.4) });
p('roof', 'Carbon roof', 'roof roof_fins', 'A roof panel made of carbon-fibre-reinforced plastic.', 'Saves weight at the highest point of the car.',
  'Thin carbon threads are set in hard plastic. The panel is light and stiff, and saving weight high up helps the car change direction.',
  'Mass above the centre of gravity adds most to roll, so weight saved in the roof counts more than weight saved in the floor. Two raised fins guide air towards the spoiler.',
  [0.05, 0.80, 0], 'glass frame spoiler', 'CFRP, carbon fibre, roof panel', { materials: [{ name: 'carbon', source: P20 }], view: v([-0.4, 0.85, -0.5], 1.5), why: { text: 'BMW says the lightweight roof lowers the centre of gravity and improves agility, and the fins optimise airflow.', source: P20 } });
p('glass', 'Pillars and glass', 'pillars windscreen rear_glass ' + lr('quarter_glass b_pillar') + ' wipers cowl', 'The windows and the panels that frame them.', 'Give a clear view and add stiffness.',
  'The windscreen is two sheets of glass with plastic between them, so it cracks but stays in place.',
  'Glued glass carries shear and stiffens the shell. The laminate also keeps a passenger airbag in position as it opens.',
  [0.05, 0.62, 0], 'roof frame', 'windscreen, windshield, window, wiper');
p('rear-panels', 'Rear panels and boot lid', lr('quarter') + ' boot_lid wheel_liners', 'The rear sides and the lid of the luggage space.', 'Cover the rear wheels and close the boot.',
  'The rear sides swell outwards over the wide rear wheels.',
  'The rear side panel is part of the shell and is normally welded, so repairs are harder than for bolted front wings.',
  [0.40, 0.14, 0], 'frame spoiler wheels', 'trunk, quarter panel, tailgate');
p('bumpers', 'Bumper covers', 'bumper_front bumper_rear ' + lr('rear_vent'), 'The flexible skins at each end of the car.', 'Shape the front and back and hide the crash beams.',
  'They are plastic and only cover the beams behind. The design here is original and does not copy BMW’s front.',
  'Covers carry sensors, openings and mounting points. Radar must see through its section, so paint and thickness matter there.',
  [-0.62, 0, 0], 'crash-structure grilles headlamps', 'apron, fascia');
p('headlamps', 'Headlamps', lr('headlamp_cover headlamp_bowl headlamp_drl headlamp_projector'), 'LED lamps in an original design.', 'Light the road and make the car visible.',
  'Many small LEDs give bright white light and use little power. Bars of light mark the car in daytime.',
  'Lenses form a sharp cut-off below the eyes of oncoming drivers. The LEDs are efficient, but their chips must be cooled from behind.',
  [-0.75, 0.06, 0], 'bumpers camera', 'headlight, LED, DRL, lights');
p('taillamps', 'Rear lamps', lr('taillamp_cover taillamp_bowl taillamp_guide'), 'LED lamps at the back, in an original design.', 'Show others where you are and when you brake.',
  'LEDs light up faster than old bulbs. At motorway speed this gives the driver behind a few more metres to react.',
  'Light guides spread the light of a few LEDs along a line. Braking light must be clearly brighter than tail light under the rules of each market.',
  [0.70, 0.10, 0], 'bumpers', 'tail light, brake light');
p('fuel-tank', 'Fuel tank', 'fuel_tank fuel_line', 'A plastic tank under the rear seats.', 'Stores petrol in a protected place.',
  'It sits ahead of the rear axle, where a crash is least likely to reach it. A pump inside sends fuel forward.',
  'The saddle shape leaves room for driveshaft and exhaust. Its two halves need a jet pump to move fuel across to the main pump.',
  [0.05, -0.36, 0], 'fuel-rail', 'petrol tank, gas tank');

/* --------------------------------------------------------------------- aero */
system = 'aero';
p('grilles', 'Front intakes', 'grille_main grille_upper grille_bars', 'The large openings in the nose.', 'Let cooling air reach the radiators.',
  'A powerful engine makes a lot of heat, and that needs a lot of air. The openings are large for this reason, not only for looks.',
  'Air slows ahead of the core and its pressure rises, which drives flow through the fins. Any air that leaks around the core cools nothing and adds drag.',
  [-0.90, 0, 0], 'radiator-low-temp bumpers', 'grille, kidney, air intake', { view: v([-0.95, 0.15, -0.35]) });
p('air-curtains', 'Air curtains', lr('grille_side') + ' air_curtain_vanes', 'Narrow vertical openings at the corners of the nose.', 'Send a sheet of fast air past the front wheels.',
  'Spinning wheels stir up the air. A thin, quick stream across them keeps the messy air close to the car.',
  'The jet attaches to the outer face of the wheel and narrows the wake. Less disturbed flow along the side means less drag.',
  [-0.90, -0.02, 0], 'wheels brake-ducts grilles', 'aero curtain, vent');
p('brake-ducts', 'Brake air ducts', 'brake_ducts', 'Channels from the nose to the front brakes.', 'Cool the brakes with outside air.',
  'After several hard stops, brakes can get too hot to work well. A steady stream of air keeps them ready.',
  'Air is delivered near the centre of the disc, where the vanes draw it in. Friction falls when pads pass their working temperature, which drivers call fade.',
  [-0.40, -0.12, 0], 'front-discs air-curtains', 'brake cooling', { why: { text: 'BMW says the inner section of each side intake feeds the brake ducts, and the outer section feeds the remote radiators.', source: P20 } });
p('splitter', 'Front splitter', 'splitter', 'A flat lip at the bottom of the nose.', 'Holds back air so that less goes under the car.',
  'Slow air above the lip presses down, and fast air below sucks down. Both help the front tyres grip.',
  'High pressure ahead of the bumper acts on the upper surface while flow accelerates beneath. Its effect depends on ride height, so it works together with the suspension.',
  [-0.95, -0.12, 0], 'underbody spoiler', 'lip, front lip');
p('underbody', 'Underbody panels', 'underbody ' + lr('sill'), 'Smooth covers below the car, and the side skirts.', 'Let air pass under the car without getting caught.',
  'The underside of a normal car is full of pipes and edges. Flat panels cover them, so the car slips through the air more easily.',
  'Faster flow under a smooth floor lowers pressure and reduces lift. The side skirts limit how much high-pressure air leaks in from the sides.',
  [0, -0.50, 0], 'splitter diffuser', 'undertray, flat floor, side skirt, sill', { view: v([-0.5, 0.6, -0.8], 1.3) });
p('diffuser', 'Rear diffuser', 'diffuser diffuser_fins', 'A rising section with fins under the back.', 'Slows the air from under the car and helps pull the rear down.',
  'Air comes out from under the car quickly. The widening space slows it gently, which draws more air through below.',
  'Expanding flow recovers pressure at the exit, which lowers pressure at the entrance. Too steep an angle makes the flow separate; the fins help it stay attached.',
  [0.85, -0.10, 0], 'underbody spoiler silencer', 'venturi, fins', { view: v([0.95, 0.12, -0.35]) });
p('spoiler', 'Boot spoiler', 'spoiler', 'A small carbon-look lip on the boot lid.', 'Reduces lift at the rear axle.',
  'Air flowing down the back would lift the car slightly. The lip makes it leave cleanly and presses the rear down.',
  'It raises pressure on the boot lid ahead of it and fixes the point of separation. The wake becomes more stable, so the car does too.',
  [0.60, 0.42, 0], 'roof diffuser', 'wing, lip, rear spoiler');

/* ------------------------------------------------------------- electronics */
system = 'electronics';
p('engine-control', 'Engine control unit', 'ecu_engine', 'The computer that runs the engine.', 'Decides fuel, spark, boost and valve movement many times a second.',
  'It reads dozens of sensors and works out what to do before each cylinder fires.',
  'Its main variable is torque: it turns the pedal position into a torque target, then into air, fuel and ignition commands. Tyre slip control runs here too, close to the actuators, so it can react faster.',
  [0, 0, 0], 'spark-plugs injectors stability-control wiring', 'ECU, DME, engine computer', { why: { text: 'BMW says moving slip control into the engine management lets it act up to ten times more often.', source: P20 } });
p('gateway', 'Central gateway', 'ecu_gateway', 'The computer that joins the car’s networks.', 'Passes messages between control units and keeps strangers out.',
  'Different groups of computers speak at different speeds. This unit translates and checks each message.',
  'Drivetrain, chassis, body and media networks are separated for timing and security. The gateway filters traffic and handles diagnosis and remote updates.',
  [0, 0, 0], 'wiring engine-control', 'network, CAN, bus, body controller');
p('stability-control', 'Wheel speed sensors', 'wheel_speed_sensors', 'A small sensor at each wheel.', 'Tell the car how fast every wheel is turning.',
  'If one wheel suddenly slows down, it is about to lock. If one speeds up, it is slipping. The car can react before you notice.',
  'A magnetic ring in the wheel bearing passes the sensor and makes pulses. ABS, traction control, the differential and the tyre pressure warning all use this signal.',
  [0, 0, 0], 'brake-unit m-differential engine-control', 'ABS sensor, DSC, traction control, ESP');
p('damper-control', 'Damper control unit', 'ecu_damper', 'The computer for the adaptive suspension.', 'Sets each damper for the road and driving style.',
  'It watches how the body moves and adjusts all four dampers separately.',
  'A model of the body estimates heave, pitch and roll speeds from its sensors. The controller stiffens a damper only when that slows the body, and softens it when it would shake it.',
  [0, 0, 0], 'dampers gateway', 'suspension controller');
p('airbag-control', 'Airbag control unit', 'ecu_airbag', 'A protected computer in the middle of the car.', 'Detects a crash and fires the right airbags and belts.',
  'It decides within a few hundredths of a second. It keeps its own small store of electricity in case the battery is cut off.',
  'Acceleration sensors here and at the edges must agree before anything fires, which prevents false triggers. The unit also unlocks doors and cuts off the fuel pump.',
  [0, 0, 0], 'airbags belts', 'crash sensor, SRS');
p('camera', 'Windscreen camera', 'camera_front', 'A camera behind the mirror.', 'Sees lanes, signs, cars and people.',
  'Software looks for shapes it has learned. It can warn you when you leave your lane or show the speed limit.',
  'Cameras are good at classifying objects but weaker at measuring distance and speed, so their data is combined with radar. The number of lenses depends on the options fitted; the shape here is illustrative.',
  [0, 0.10, 0], 'radar gateway', 'driver assistance, ADAS, lane assist');
p('radar', 'Radar sensors', 'radar_sensors', 'Sensors that measure distance with radio waves.', 'Find other cars, also in fog and darkness.',
  'They send out a signal and listen for the echo. The front one looks ahead, and the rear ones watch the blind spots.',
  'The delay gives distance, and the Doppler shift gives relative speed directly. Which sensors a car has depends on market and options; this layout is illustrative.',
  [0, 0, 0], 'camera ultrasonic', 'driver assistance, cruise control, blind spot');
p('ultrasonic', 'Parking sensors', 'ultrasonic_sensors', 'Small round sensors in the bumpers.', 'Measure the last few metres when you park.',
  'They work like a bat: a high sound goes out, and the time of its echo shows how far away something is.',
  'Several sensors listen to each other’s echoes, which allows a position to be calculated. Sound absorption in air limits their range to a few metres.',
  [0, 0, 0], 'radar bumpers', 'PDC, park distance control');
p('battery', 'Battery', 'battery', 'A 12-volt lithium-ion battery in the luggage compartment.', 'Starts the engine and supplies power when it is off.',
  'It is placed at the back to balance the heavy engine in front.',
  'Lithium-ion cells accept charge quickly, which suits recovering energy during braking. They also weigh less than lead for the same usable capacity.',
  [0, 0, 0], 'wiring belt-drive', 'lithium-ion, 12V');
p('wiring', 'Wiring harness', 'wiring_harness', 'The main bundles of cables.', 'Carry power and messages through the whole car.',
  'If you laid all the cables in a car end to end, they would reach a very long way. Only the main routes are shown.',
  'Shared data buses replaced one wire per signal. Thick cables between battery and engine bay carry the starting current. The routes and colour here are illustrative.',
  [0, 0, 0], 'gateway battery engine-control', 'cables, loom, network');

/* ------------------------------------------------------------------- cabin */
system = 'cabin';
p('front-seats', 'Front seats', 'seat_front_l seat_front_r', 'Two sports seats with high sides.', 'Hold the driver still in corners.',
  'If your body slides, you hold on to the steering wheel. Firm sides keep you in place, so your hands are free to steer. The shape here is our own.',
  'A low seat puts the driver near the car’s roll centre, where its movements are easier to feel. The frame must also carry belt loads in a crash.',
  [0, 0.10, 0], 'belts airbags', 'sport seat, bucket seat', { view: v([-0.75, 0.35, -0.65]) });
p('rear-seats', 'Rear seats', 'seat_rear', 'Two separate seats in the back.', 'Carry two more people.',
  'A coupé has less room in the back, so there are two shaped seats and not a bench for three.',
  'The sloping roof line limits headroom, so the seat is low and reclined. The fuel tank is below it.',
  [0.16, 0.10, 0], 'front-seats fuel-tank', 'back seat');
p('steering-wheel', 'Steering wheel', 'steering_wheel', 'The wheel with shift paddles and two red buttons.', 'Steers the car and puts key controls under your thumbs.',
  'The paddles change gear. The two red buttons call up the driver’s own saved settings.',
  'Rim size sets the lever arm on the steering’s torque sensor. A thick rim eases grip pressure but hides fine vibration.',
  [0.12, 0.26, 0], 'steering m-controls gear-selector', 'paddles, M buttons');
p('displays', 'Displays', 'instrument_display control_display', 'Two screens in front of the driver.', 'Show speed, engine data, maps and settings.',
  'The one behind the wheel is for driving. The one in the middle is for everything else.',
  'Safety-critical signs such as warning lamps are drawn by a separate, monitored channel. The rest can then use rich graphics without that risk.',
  [0.06, 0.34, 0], 'm-controls dashboard', 'screen, cluster, iDrive, infotainment');
p('dashboard', 'Dashboard', 'dashboard', 'The large panel under the windscreen.', 'Holds screens, vents and an airbag.',
  'Behind it are air ducts, a heater and a strong steel beam.',
  'The cross-car beam supports the steering column and stops it shaking on rough roads. The dark top surface limits reflections in the windscreen.',
  [-0.16, 0.20, 0], 'displays frame', 'instrument panel, vents');
p('centre-console', 'Centre console', 'centre_console', 'The raised section between the seats.', 'Puts controls and storage in easy reach.',
  'It covers the tunnel where the gearbox and driveshaft run.',
  'The tunnel is also a structural beam, so the console only covers it. Heat from exhaust and gearbox has to be kept out here.',
  [0, 0.16, 0], 'gear-selector m-controls driveshaft', 'console, armrest');
p('gear-selector', 'Gear selector', 'gear_selector', 'The lever for the automatic gearbox.', 'Chooses drive, reverse, park and shift style.',
  'It is only a switch. No rod joins it to the gearbox.',
  'Shift-by-wire frees the designer to place it anywhere and lets the car refuse unsafe requests. A switch in the lever selects one of three shift programmes.',
  [0, 0.40, 0], 'mechatronics steering-wheel', 'shifter, drivelogic, gear lever');
p('m-controls', 'Drive mode controls', 'drive_mode_controls', 'Buttons on the console for engine and chassis settings.', 'Change how the car responds.',
  'You can choose a calm car for the city and a sharp one for the track, and save your two favourites on the steering wheel.',
  'The settings change maps in software: pedal response, damper force, steering assistance, brake pedal feel and traction limits. The parts themselves stay the same.',
  [0, 0.32, 0], 'steering-wheel displays dampers', 'setup, M mode, sport, comfort');
p('pedals', 'Pedals', 'pedals', 'The accelerator and brake pedals.', 'Tell the car how fast you want to go.',
  'Both pedals are mainly sensors. The brake also has a direct backup connection.',
  'Two independent sensors per pedal check each other. If accelerator and brake are pressed together, the brake wins.',
  [-0.14, 0, 0], 'brake-unit engine-control', 'accelerator, throttle, brake pedal');
p('belts', 'Seat belts', 'seat_belts', 'Belts for the front seats.', 'Hold you in the seat and slow you gently in a crash.',
  'In a crash a small charge pulls the belt tight at once. Then it gives way a little, so the force on your chest stays lower.',
  'The tensioner removes slack in the first milliseconds, so the body slows with the car. The force limiter then lets webbing out at a set load, sharing the work with the airbag.',
  [0, 0.20, 0], 'airbags airbag-control front-seats', 'seatbelt, tensioner');
p('airbags', 'Airbags', 'airbags', 'Folded cushions in the wheel, dashboard, seats and roof edge.', 'Catch the body in a crash.',
  'They fill faster than you can blink and start to empty at once, which makes the landing soft. Shown in white, folded.',
  'Gas generators fill the bags within tens of milliseconds. Vents control how the bag gives way, so energy is absorbed instead of bouncing the person back.',
  [0, 0.52, 0], 'belts airbag-control steering-wheel', 'SRS, safety');
p('trim', 'Door panels and roof lining', 'door_cards headliner', 'The soft surfaces around the cabin.', 'Make the cabin quiet and comfortable.',
  'Behind them are speakers, cables and padding.',
  'Foam and fabric absorb high-frequency sound. Parts near the head must also deform in a controlled way.',
  [0, 0.62, 0], 'doors roof', 'door card, headliner, lining');

export { parts };
