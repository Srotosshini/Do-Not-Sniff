import * as THREE from 'three';

/**
 * A look is a full set of colours, one surface finish, and the light to go with
 * it. Scenery asks for paint by role ("wall", "apron"), never by colour, so a
 * look can be swapped without touching any model.
 */

const ROLES = [
  'edge', 'wall', 'sideWall', 'ceiling', 'floor', 'floorLine', 'skirting', 'trim',
  'wood', 'woodDark', 'metal', 'signBoard', 'signFace', 'signText', 'frame', 'sky', 'skyline', 'moon',
  'counter', 'counterPanel', 'register', 'registerDark', 'keys', 'screen', 'paper', 'mug', 'lamp', 'rug', 'rugRing',
  'wax1', 'wax2', 'wax3', 'wax4', 'wax5', 'wick', 'dish',
  'fur', 'furLight', 'furDark', 'wing', 'wingLow', 'wingSpot', 'apron', 'apronTrim', 'moustache', 'eye', 'pupil',
] as const;
export type Role = (typeof ROLES)[number];

export interface Look {
  id: string;
  name: string;
  finish: 'clay' | 'ink' | 'plaster';
  colors: Record<Role, string>;
  background: string;
  light: { color: string; intensity: number; z: number; halo: number; shadowBlur: number };
  night: { sky: string; ground: string; level: number; front: string; frontLevel: number };
  exposure: number;
  flame: { outer: string; inner: string };
  smoke: string;
  boards: boolean;
  page: { ground: string; text: string; track: string; fill: string; font: string; size: string };
}

const clay: Look = {
  id: 'clay',
  name: 'Clay',
  finish: 'clay',
  background: '#3d3240',
  colors: {
    edge: '#e9d9c0', wall: '#9c8fb3', sideWall: '#8b7fa3', ceiling: '#b9aebf', floor: '#8a6a63', floorLine: '#74564f',
    skirting: '#e9d9c0', trim: '#e9d9c0', wood: '#c48a5c', woodDark: '#95604a', metal: '#dcb35a',
    signBoard: '#95604a', signFace: '#f4e8d2', signText: '#b04536', frame: '#e9d9c0', sky: '#39446e', skyline: '#28304f', moon: '#f8edcf',
    counter: '#6f8f6a', counterPanel: '#86a57f', register: '#c65a45', registerDark: '#a34636', keys: '#f4e8d2', screen: '#4b5f4c',
    paper: '#f4efe4', mug: '#5f8a99', lamp: '#dcb35a', rug: '#c65a45', rugRing: '#eac9a2',
    wax1: '#e79a9a', wax2: '#f3e3c0', wax3: '#9fc1a4', wax4: '#cbb1dd', wax5: '#eec06c', wick: '#3a2b2b', dish: '#dcb35a',
    fur: '#efe0c2', furLight: '#fbf1da', furDark: '#b98a68', wing: '#f0cfc2', wingLow: '#cf9a94', wingSpot: '#b8757a',
    apron: '#4c7f8f', apronTrim: '#f4e8d2', moustache: '#3b2620', eye: '#fffdf6', pupil: '#1c1618',
  },
  light: { color: '#ffd2a0', intensity: 17, z: 1.7, halo: 3.2, shadowBlur: 7 },
  night: { sky: '#a9b0dc', ground: '#6d5560', level: 1.15, front: '#c3caf0', frontLevel: 0.75 },
  exposure: 0.98,
  flame: { outer: '#ffb84a', inner: '#fff4cf' },
  smoke: '#d9d0d6',
  boards: true,
  page: { ground: '#3d3240', text: '#f4e8d2', track: '#2c2330', fill: '#ffb84a', font: "'Young Serif', Georgia, serif", size: '27px' },
};

const ink: Look = {
  id: 'ink',
  name: 'Ink',
  finish: 'ink',
  background: '#1f1a44',
  colors: {
    edge: '#f6ecd4', wall: '#e2553f', sideWall: '#cf4636', ceiling: '#cf4636', floor: '#f0b58a', floorLine: '#1f1a44',
    skirting: '#f6ecd4', trim: '#f6ecd4', wood: '#f6ecd4', woodDark: '#3b5fb5', metal: '#ffcb2e',
    signBoard: '#1f1a44', signFace: '#f6ecd4', signText: '#1f1a44', frame: '#f6ecd4', sky: '#3b5fb5', skyline: '#1f1a44', moon: '#f6ecd4',
    counter: '#3b5fb5', counterPanel: '#5b7fd0', register: '#ffcb2e', registerDark: '#e8a820', keys: '#f6ecd4', screen: '#1f1a44',
    paper: '#f6ecd4', mug: '#ffcb2e', lamp: '#ffcb2e', rug: '#3b5fb5', rugRing: '#f6ecd4',
    wax1: '#f6ecd4', wax2: '#f6ecd4', wax3: '#f6ecd4', wax4: '#f6ecd4', wax5: '#f6ecd4', wick: '#1f1a44', dish: '#3b5fb5',
    fur: '#fbeecb', furLight: '#fffaf0', furDark: '#ffcb2e', wing: '#fffaf0', wingLow: '#8fb0ee', wingSpot: '#8fb0ee',
    apron: '#3b5fb5', apronTrim: '#fffaf0', moustache: '#1f1a44', eye: '#ffffff', pupil: '#1f1a44',
  },
  light: { color: '#ffffff', intensity: 30, z: 1.3, halo: 0, shadowBlur: 4 },
  night: { sky: '#ffffff', ground: '#ffffff', level: 0.5, front: '#ffffff', frontLevel: 0.25 },
  exposure: 1,
  flame: { outer: '#ffcb2e', inner: '#fffaf0' },
  smoke: '#f6ecd4',
  boards: true,
  page: { ground: '#1f1a44', text: '#f6ecd4', track: '#120e2c', fill: '#ffcb2e', font: "'Bowlby One', 'Arial Black', sans-serif", size: '24px' },
};

const bone = '#d6d2cc';
const plaster: Look = {
  id: 'plaster',
  name: 'Plaster',
  finish: 'plaster',
  background: '#6d727b',
  colors: {
    ...(Object.fromEntries(ROLES.map((r) => [r, bone])) as Record<Role, string>),
    edge: '#e2dfda', signFace: '#e2dfda', signText: '#4a4c52', sky: '#5a606c', skyline: '#474c56', moon: '#f2f0ec',
    screen: '#a9a7a4', wick: '#55524f', floor: '#cbc7c1', rug: '#c4c0ba', rugRing: '#d6d2cc',
    fur: '#f1e6d2', furLight: '#fbf5e8', furDark: '#c08a5e', wing: '#f0d9b8', wingLow: '#d9a878', wingSpot: '#c98a62',
    apron: '#d23a2a', apronTrim: '#f4efe6', moustache: '#181214', eye: '#ffffff', pupil: '#181214',
  },
  light: { color: '#ffdcb0', intensity: 15, z: 1.6, halo: 3.4, shadowBlur: 10 },
  night: { sky: '#aebbd6', ground: '#6f747f', level: 1.0, front: '#b9c6e2', frontLevel: 0.6 },
  exposure: 0.95,
  flame: { outer: '#ff9a2e', inner: '#fff1c9' },
  smoke: '#b9b7b4',
  boards: false,
  page: { ground: '#6d727b', text: '#ffffff', track: '#4d525b', fill: '#ff9a2e', font: "'Hanken Grotesk', system-ui, sans-serif", size: '22px' },
};

export const LOOKS: Look[] = [clay, ink, plaster];

let current: Look = LOOKS[0];
let shared = new Map<Role, THREE.Material>();
let outline: THREE.Material | null = null;

/** The moth has to stand out wherever it flies, so in print it never falls into full shadow. */
const ALWAYS_LIT = new Set<Role>(['fur', 'furLight', 'furDark', 'wing', 'wingLow', 'wingSpot', 'apron', 'apronTrim', 'moustache', 'eye', 'pupil']);

export const look = (): Look => current;

/** Everything has to be rebuilt after this. */
export function useLook(next: Look): void {
  current = next;
  shared = new Map();
  outline = null;
}

/** The colour of a role, as an unlit CSS colour, for painting textures. */
export const tint = (role: Role): string => current.colors[role];

/** Paint by role. Same role, same material, unless `own` asks for a private copy. */
export function paint(role: Role, options: { own?: boolean; map?: THREE.Texture; doubleSided?: boolean } = {}): THREE.Material & { color: THREE.Color } {
  const plain = !options.own && !options.map && !options.doubleSided;
  const known = plain && shared.get(role);
  if (known) return known as THREE.MeshStandardMaterial;

  const common = {
    color: options.map ? '#ffffff' : current.colors[role],
    map: options.map ?? null,
    side: options.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
  };
  // The cut edge of the dollhouse is out of the candlelight, so in print it is just flat colour.
  if (current.finish === 'ink' && role === 'edge') {
    const flat = new THREE.MeshBasicMaterial(common);
    shared.set(role, flat);
    return flat;
  }
  const material =
    current.finish === 'ink'
      ? inked(new THREE.MeshLambertMaterial(common), ALWAYS_LIT.has(role) ? 0.5 : 0)
      : new THREE.MeshStandardMaterial({ ...common, roughness: current.finish === 'clay' ? 0.92 : 1 });
  if (current.finish === 'clay') thumbed(material);
  if (plain) shared.set(role, material);
  return material;
}

/** The dark line around everything, or null for looks without one. */
export function outlineMaterial(): THREE.Material | null {
  if (current.finish !== 'ink') return null;
  if (outline) return outline;
  const m = new THREE.MeshBasicMaterial({ color: current.background, side: THREE.BackSide });
  m.onBeforeCompile = (shader) => {
    // Pushed out in view space, so stretched shapes still get an even line.
    shader.vertexShader = shader.vertexShader.replace(
      '#include <project_vertex>',
      `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
       mvPosition.xyz += normalize(normalMatrix * normal) * 0.04;
       gl_Position = projectionMatrix * mvPosition;`,
    );
  };
  return (outline = m);
}

/** Flat colour in three steps, so candlelight falls in hard-edged pools like a print. */
function inked(material: THREE.MeshLambertMaterial, atLeast: number): THREE.MeshLambertMaterial {
  const dark = new THREE.Color(current.background);
  material.onBeforeCompile = (shader) => {
    shader.uniforms.inkDark = { value: dark };
    shader.uniforms.inkFloor = { value: atLeast };
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform vec3 inkDark;\nuniform float inkFloor;\nvoid main() {')
      .replace(
        '#include <opaque_fragment>',
        `vec3 falling = (reflectedLight.directDiffuse + reflectedLight.indirectDiffuse) / max(diffuseColor.rgb, vec3(0.02));
         float level = max(inkFloor, dot(falling, vec3(0.3333)));
         float soft = clamp(fwidth(level), 0.0005, 0.03);
         float middle = smoothstep(0.40 - soft, 0.40 + soft, level);
         float bright = smoothstep(1.15 - soft, 1.15 + soft, level);
         outgoingLight = mix(inkDark, diffuseColor.rgb, 0.2);
         outgoingLight = mix(outgoingLight, mix(inkDark, diffuseColor.rgb, 0.68), middle);
         outgoingLight = mix(outgoingLight, diffuseColor.rgb, bright);
         #include <opaque_fragment>`,
      );
  };
  return material;
}

/** Soft dents, as if pressed into shape by hand. */
function thumbed(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vClay;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvClay = position * vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz));');
    shader.fragmentShader = shader.fragmentShader
      .replace(
        'void main() {',
        `varying vec3 vClay;
         float clayHash(vec3 p) { p = fract(p * 0.3183 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
         float clayNoise(vec3 x) {
           vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
           return mix(mix(mix(clayHash(i), clayHash(i + vec3(1,0,0)), f.x), mix(clayHash(i + vec3(0,1,0)), clayHash(i + vec3(1,1,0)), f.x), f.y),
                      mix(mix(clayHash(i + vec3(0,0,1)), clayHash(i + vec3(1,0,1)), f.x), mix(clayHash(i + vec3(0,1,1)), clayHash(i + vec3(1,1,1)), f.x), f.y), f.z);
         }
         float clayHeight(vec3 p) { return clayNoise(p * 2.6) * 0.04 + clayNoise(p * vec3(9.0, 10.0, 9.0)) * 0.006; }
         void main() {`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
         {
           vec3 across = dFdx(-vViewPosition); vec3 down = dFdy(-vViewPosition);
           float h = clayHeight(vClay);
           vec3 r1 = cross(down, normal); vec3 r2 = cross(normal, across);
           float det = dot(across, r1);
           vec3 slope = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2);
           normal = normalize(abs(det) * normal - slope);
         }`,
      );
  };
}
