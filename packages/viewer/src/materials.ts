import * as THREE from 'three/webgpu';
import * as TSL from 'three/tsl';
import { gaussianBlur } from 'three/addons/tsl/display/GaussianBlurNode.js';

// The TSL type definitions cannot follow values that move between shader stages, so nodes are untyped here and only here.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type N = any;
const { attribute, color, dot, float, frontFacing, interleavedGradientNoise, ivec2, mix, mx_noise_float, normalGeometry, normalView, output, positionGeometry, positionView, positionViewDirection, screenCoordinate, screenUV, select, smoothstep, textureLoad, transformNormalToView, uniform, varying, vec3, vec4 } = TSL as Record<string, N>;

export const COLS = 6;
/** One row per object: three texels of matrix, then how it looks. The GPU reads it, so moving 400 objects costs one small upload. */
export class StyleTable {
  readonly data: Float32Array;
  readonly texture: THREE.DataTexture;
  constructor(readonly count: number) {
    this.data = new Float32Array(count * COLS * 4);
    this.texture = new THREE.DataTexture(this.data, COLS, count, THREE.RGBAFormat, THREE.FloatType);
    this.texture.needsUpdate = true;
  }
}

export type Uniforms = ReturnType<typeof createUniforms>;
export const createUniforms = () => ({
  cut: uniform(new THREE.Vector4(0, 0, 1, 99)),
  cutOn: uniform(0),
  lights: uniform(0),
  /** Brightness of the whole studio, and the bright band that crosses the car in the opening. */
  base: uniform(1),
  band: uniform(-9),
  paint: uniform(new THREE.Color()),
  flake: uniform(0.5),
  floor: uniform(1),
  shadow: uniform(1),
});

export type ClassName = 'tech' | 'paint' | 'carbon' | 'glass';
export type Materials = { solid: Record<ClassName, THREE.NodeMaterial>; /** The same, with both sides drawn, for a car that is cut open. */ open: Record<ClassName, THREE.NodeMaterial>; ghost: THREE.NodeMaterial; ghostDepth: THREE.NodeMaterial; pick: THREE.NodeMaterial; pickGhost: { value: number }; dispose(): void };

export function createMaterials(table: StyleTable, u: Uniforms): Materials {
  const id = attribute('aId', 'float').add(0.5).toInt();
  const row = (c: number) => textureLoad(table.texture, ivec2(c, id));
  const p4 = vec4(positionGeometry, 1);
  const [r0, r1, r2] = [row(0), row(1), row(2)];
  const world = vec3(dot(r0, p4), dot(r1, p4), dot(r2, p4));
  const normal = vec3(dot(r0.xyz, normalGeometry), dot(r1.xyz, normalGeometry), dot(r2.xyz, normalGeometry));
  const style = row(3); // solid, ghost, dim, glow
  const flags = row(5); // can be cut
  const away = vec3(0, -500, 0);
  const vStyle = varying(style, 'vStyle');
  const vTint = varying(row(4), 'vTint');
  const vWorld = varying(world, 'vWorld');
  const vNormal = varying(normal, 'vNormalW');
  const vCut = varying(flags.x, 'vCut');
  const vCol = attribute('aColor', 'vec4');
  const vAux = attribute('aAux', 'vec4'); // metalness, light, opacity
  const kept = vCut.lessThan(0.5).or(dot(u.cut.xyz as N, vWorld).lessThan((u.cut as N).w));
  const solidMask = vStyle.x.greaterThan(interleavedGradientNoise(screenCoordinate.xy).mul(0.99)).and(kept);
  const viewNormal = transformNormalToView(vNormal).normalize();

  const lum = (c: N) => dot(c, vec3(0.3, 0.6, 0.1));
  const calm = (c: N) => mix(c, mix(vec3(lum(c)), vec3(0.055, 0.057, 0.058), 0.6), vStyle.z.mul(0.85));
  const vPattern = varying(flags.y, 'vPattern');
  const lines = vWorld.x.add(vWorld.y).add(vWorld.z).div(0.022).fract().sub(0.5).abs().greaterThan(0.36);
  const bars = vWorld.y.div(0.02).fract().sub(0.5).abs().greaterThan(0.36);
  const weaveMark = vWorld.x.div(0.03).floor().add(vWorld.z.div(0.03).floor()).mod(2).greaterThan(0.5);
  const marked = vPattern.greaterThan(0.5).and(select(vPattern.lessThan(1.5), lines, select(vPattern.lessThan(2.5), bars, weaveMark)));
  const tinted = (c: N) => mix(c, vTint.rgb.mul(lum(c).mul(0.5).add(0.5)).mul(select(marked, float(0.55), float(1))), vTint.a);
  const edge = float(1).sub(normalView.dot(positionViewDirection).abs());
  const band = vWorld.x.sub(u.band as N).mul(2.6);
  const reveal = (u.base as N).add(band.mul(band).negate().exp().mul(float(1).sub(u.base as N)).mul(1.5));

  const hatch = smoothstep(0.32, 0.4, screenCoordinate.x.add(screenCoordinate.y).div(9).fract().sub(0.5).abs());
  const capped = (c: N) => {
    const lit = c.rgb.mul(mix(float(1), float(0.42), vStyle.z)).add(vec3(1, 0.86, 0.66).mul(edge.pow(2.5)).mul(vStyle.w).mul(0.5)).mul(reveal);
    const face = mix(vec3(0.5, 0.36, 0.2), vec3(0.09, 0.08, 0.07), hatch).mul(mix(float(1), float(0.35), vStyle.z));
    return vec4(select(frontFacing.or((u.cutOn as N).lessThan(0.5)), lit, face), c.a);
  };
  const setup = (m: THREE.NodeMaterial, visible: N) => {
    const n = m as N;
    n.positionNode = select(visible, world, away);
    return n;
  };

  const tech = new THREE.MeshStandardNodeMaterial();
  setup(tech, style.x.greaterThan(0.004));
  Object.assign(tech as N, { normalNode: viewNormal, maskNode: solidMask, colorNode: calm(tinted(vCol.rgb)), roughnessNode: vCol.a.clamp(0.08, 1), metalnessNode: vAux.x.mul(float(1).sub(vTint.a.mul(0.5))), emissiveNode: vCol.rgb.mul(vAux.y).mul((u.lights as N).mul(7).add(0.02)), outputNode: capped(output) });

  const paint = new THREE.MeshPhysicalNodeMaterial();
  setup(paint, style.x.greaterThan(0.004));
  const near = smoothstep(7, 1.5, positionView.z.negate());
  const sparkle = mx_noise_float(positionGeometry.mul(850)).mul(near);
  Object.assign(paint as N, {
    normalNode: viewNormal, maskNode: solidMask, clearcoatNode: float(1), clearcoatRoughnessNode: float(0.035),
    colorNode: calm(tinted((u.paint as N).mul(sparkle.mul(u.flake as N).mul(0.55).add(1)))),
    metalnessNode: (u.flake as N).mul(0.75), roughnessNode: float(0.42).sub(sparkle.mul(0.1)), outputNode: capped(output),
  });

  const carbon = new THREE.MeshPhysicalNodeMaterial();
  setup(carbon, style.x.greaterThan(0.004));
  const w = positionGeometry.xz.div(0.0065);
  const twill = w.x.floor().add(w.y.floor()).mod(4).lessThan(2);
  const weave = select(twill, w.x.fract(), w.y.fract()).sub(0.5).abs();
  const weaveFade = smoothstep(6, 2, positionView.z.negate());
  Object.assign(carbon as N, {
    normalNode: viewNormal, maskNode: solidMask, clearcoatNode: float(1), clearcoatRoughnessNode: float(0.05),
    colorNode: calm(tinted(vec3(0.02, 0.021, 0.022).add(select(twill, float(0.022), float(0.004)).sub(weave.mul(0.02)).mul(weaveFade)))),
    roughnessNode: float(0.45), metalnessNode: float(0.2), outputNode: capped(output),
  });

  const glass = new THREE.MeshPhysicalNodeMaterial({ transparent: true, depthWrite: false });
  setup(glass, style.x.greaterThan(0.004));
  Object.assign(glass as N, {
    normalNode: viewNormal, maskNode: kept, colorNode: calm(vCol.rgb), roughnessNode: float(0.04), metalnessNode: float(0),
    opacityNode: mix(vAux.z, float(0.9), edge.pow(4)).mul(vStyle.x), emissiveNode: vCol.rgb.mul(vAux.y).mul((u.lights as N).mul(1.2)), outputNode: vec4(output.rgb.mul(reveal), output.a),
  });

  const ghost = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  setup(ghost, style.y.greaterThan(0.004));
  Object.assign(ghost as N, {
    normalNode: viewNormal, maskNode: kept, colorNode: mix(color(0xb9c4c4), color(0xffe3bd), vStyle.w).mul(reveal), opacityNode: edge.pow(2.4).mul(0.8).add(0.025).mul(vStyle.y),
  });
  const ghostDepth = new THREE.MeshBasicNodeMaterial({ colorWrite: false, transparent: true });
  setup(ghostDepth, style.y.greaterThan(0.004));
  (ghostDepth as N).maskNode = kept;

  const pick = new THREE.MeshBasicNodeMaterial();
  const pickGhost = uniform(0);
  setup(pick, select((pickGhost as N).greaterThan(0.5), style.y.greaterThan(0.05), style.x.greaterThan(0.5)));
  const vId = varying(attribute('aId', 'float'), 'vPick').add(1.5).floor();
  (pick as N).maskNode = kept;
  (pick as N).fragmentNode = vec4(vId.mod(256).div(255), vId.div(256).floor().div(255), 0, 1);
  pick.side = THREE.DoubleSide;

  const solid = { tech, paint, carbon, glass };
  // separate materials, because changing the side of one builds its shader again each time
  const both = (m: THREE.NodeMaterial) => { const c = m.clone() as THREE.NodeMaterial; c.side = THREE.DoubleSide; return c; };
  const open = { tech: both(tech), paint: both(paint), carbon: both(carbon), glass };
  return { solid, open, ghost, ghostDepth, pick, pickGhost: pickGhost as unknown as { value: number }, dispose: () => [...Object.values(solid), open.tech, open.paint, open.carbon, ghost, ghostDepth, pick].forEach((m) => m.dispose()) };
}

/** Long overhead lights and a faint horizon: the only light source of the studio. */
export function createEnvironment(): THREE.Scene {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x030303);
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, i: number, warm = 1) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicNodeMaterial({ color: new THREE.Color(i, i * (0.94 + 0.06 * warm), i * (0.84 + 0.16 * warm)) }));
    m.position.set(x, y, z);
    s.add(m);
  };
  box(9, 0.1, 0.42, 0, 3.4, -1.7, 13, 0.4);
  box(9, 0.1, 0.42, 0, 3.4, 1.7, 13, 0.4);
  box(9, 0.1, 0.2, 0, 4.2, 0, 9, 0.4);
  // wide, weak panels so that sides and nose never go fully black
  box(11, 1.5, 0.1, 0, 1.5, -6.5, 1.15, 0.8);
  box(11, 1.5, 0.1, 0, 1.5, 6.5, 1.15, 0.8);
  box(0.1, 1.5, 4.5, -6.5, 1.9, 0, 2.6, 0.6);
  box(0.1, 1.2, 5, 6.5, 1.6, 0, 1.6, 0.6);
  box(12, 0.1, 12, 0, -1.2, 0, 0.035);
  return s;
}

export function createBackdrop(u: Uniforms) {
  const d = screenUV.sub(vec3(0.5, 0.56, 0).xy).mul(vec3(1, 1.25, 0).xy).length();
  const studio = mix(vec3(0.022, 0.0225, 0.023), vec3(0.0045, 0.0045, 0.005), smoothstep(0.0, 0.75, d));
  const bench = mix(vec3(0.030, 0.031, 0.0315), vec3(0.010, 0.0105, 0.011), smoothstep(0.1, 0.85, d));
  return mix(bench, studio.mul((u.base as N).mul(0.85).add(0.15)), u.floor as N);
}

const blurred = (r: N): N => gaussianBlur(r, null as never, 3);

/** Satin floor with an analytic contact shadow, so no shadow map is needed. */
export function createFloor(u: Uniforms, reflection: N | null) {
  const p = positionGeometry.xy; // plane before rotation: x along the car, y across it
  const q = vec3(p.x.sub(1.43), p.y, 0).abs().sub(vec3(2.05, 0.62, 0)).max(0).length();
  const shade = smoothstep(0.02, 0.95, q);
  const wheel = (x: number) => { const a = vec3(p.x.sub(x), p.y.abs().sub(0.8), 0); return smoothstep(0.05, 0.34, a.mul(vec3(1, 1.6, 0)).length()); };
  const contact = mix(float(1), shade.mul(0.9).add(0.1).mul(wheel(0)).mul(wheel(2.857)), u.shadow as N);
  const far = smoothstep(8.5, 1.2, vec3(p.x.sub(1.4), p.y, 0).length());
  const joint = (a: N) => smoothstep(0.0, 0.006, a.div(2.4).fract().sub(0.5).abs().mul(2.4));
  const lines = joint(p.x.add(0.6)).mul(joint(p.y)).mul(0.35).add(0.65);
  const m = new THREE.MeshBasicNodeMaterial({ transparent: true });
  const grazing = float(1).sub(positionViewDirection.dot(normalView).abs()).pow(2).mul(0.55).add(0.16);
  let c: N = vec3(0.03, 0.03, 0.0295).mul(contact).mul(lines).mul((u.base as N).mul(0.9).add(0.1));
  if (reflection) c = c.add(blurred(reflection).rgb.min(0.9).mul(grazing).mul(mix(float(0.55), float(1), contact)));
  Object.assign(m as N, { colorNode: c, opacityNode: far.mul(u.floor as N) });
  return m;
}
