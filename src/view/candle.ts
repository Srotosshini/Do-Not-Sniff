import * as THREE from 'three';
import { tuning } from '../config';
import type { Candle, World } from '../game/world';
import { softDot } from './paint';
import { matte, mesh, rod, turned } from './shapes';
import { BACK_Z, lineUp } from './stage';

/** Candles stand a little behind the moth, so it passes in front of them. */
const CANDLE_Z = -0.75;

/** From the top of the wax to the middle of the flame. */
const FLAME_LIFT = 0.36;

interface Kind {
  wax: string;
  radius: number;
  height: number;
  stand: 'floor' | 'wall';
  /** Burnt-down neighbours on the same dish: offset, radius, height. */
  stubs: [number, number, number][];
}

const KINDS: Kind[] = [
  { wax: '#cfc3b4', radius: 0.17, height: 1.35, stand: 'floor', stubs: [[-0.33, 0.12, 0.5], [0.31, 0.1, 0.72]] },
  { wax: '#d6cbb8', radius: 0.21, height: 0.95, stand: 'wall', stubs: [[0.4, 0.13, 0.45], [-0.36, 0.1, 0.28]] },
  { wax: '#c4b8b4', radius: 0.26, height: 0.7, stand: 'floor', stubs: [[-0.44, 0.13, 0.34], [0.42, 0.11, 0.5]] },
  { wax: '#d2c4ba', radius: 0.16, height: 1.25, stand: 'wall', stubs: [[0.34, 0.12, 0.62], [-0.33, 0.13, 0.4]] },
  { wax: '#d8ccb4', radius: 0.19, height: 1.05, stand: 'wall', stubs: [[-0.38, 0.12, 0.62], [0.36, 0.14, 0.3]] },
];

const iron = matte('#1b2133', { roughness: 0.45, metalness: 0.6 });

const FLAME_VERTEX = `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

/** A living flame: a teardrop that bends more the higher it gets. */
const FLAME_FRAGMENT = `
  varying vec2 vUv;
  uniform float time, seed, burn, lean, reach;
  void main() {
    float y = vUv.y * 2.0 - 0.3;
    float tall = (0.92 + reach * 0.55) * burn * (1.0 + 0.05 * sin(time * 9.0 + seed) + 0.04 * sin(time * 17.0 + seed * 3.0));
    float v = clamp(y / max(tall, 0.01), 0.0, 1.0);
    float sway = (sin(time * 3.1 + seed + v * 2.6) * 0.05 + sin(time * 7.7 + seed - v * 5.0) * 0.022) * v + lean * v * v * 0.62;
    float x = (vUv.x - 0.5) * 2.0 - sway;
    float wide = (0.155 + reach * 0.04) * (0.35 + 0.65 * burn) * pow(sin(3.14159 * pow(v, 0.52)), 0.85) * (1.0 - v * 0.22);
    float d = abs(x) / max(wide, 0.001);
    float inside = (1.0 - smoothstep(0.62, 1.0, d)) * step(0.0, y) * step(y, tall);
    float heat = (1.0 - smoothstep(0.0, 0.85, d)) * (1.0 - smoothstep(0.42, 1.0, v));
    vec3 color = mix(vec3(1.0, 0.42, 0.12), vec3(1.0, 0.76, 0.36), smoothstep(0.0, 0.5, heat));
    color = mix(color, vec3(1.0, 0.97, 0.84), smoothstep(0.35, 0.85, heat));
    float root = 1.0 - smoothstep(0.0, 0.2, v);
    color = mix(color, vec3(0.32, 0.46, 1.0), root * 0.75);
    float alpha = inside * mix(1.0, 0.45, root) * smoothstep(0.02, 0.2, burn);
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }`;

let halo: THREE.Texture | null = null;

export class CandleView {
  readonly group = new THREE.Group();
  private readonly flame: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly near: THREE.Sprite;
  private readonly far: THREE.Sprite;
  private readonly light = new THREE.PointLight('#ffb069', 0, 0, 1.9);
  private readonly ember: THREE.Sprite;
  private readonly glow = { value: 1 };
  private readonly post: THREE.Object3D | null = null;
  private readonly base: number;
  /** 0 is out, 1 is burning. */
  private burn = 1;
  private lean = 0;
  private reach = 0;
  private size = 1;

  constructor(private readonly index: number) {
    const { wax: color, radius: r, height: h, stand, stubs } = KINDS[index];
    const top = -FLAME_LIFT;
    this.base = top - h - 0.06;

    const wax = this.translucent(color);
    this.group.add(this.taper(r, h, wax, 0, top - h, 0, index));
    stubs.forEach(([x, sr, sh], i) => {
      const old = matte(color, { roughness: 0.6 });
      this.group.add(this.taper(sr, sh, old, x, top - h, i ? 0.12 : -0.1, index + i + 5));
    });

    // Dish with a dripping rim.
    const wide = 0.66;
    this.group.add(
      turned([[0, -0.1], [wide * 0.5, -0.1], [wide * 0.95, -0.02], [wide, 0.05], [wide * 0.93, 0.05], [wide * 0.8, 0], [0, 0]], iron, {
        at: [0, top - h, 0],
        cast: true,
      }),
    );
    if (stand === 'wall') this.wallBracket();
    else this.post = this.floorStand();

    const wick = rod([[0, 0, 0], [0.01, 0.08, 0], [0.035, 0.15, 0]], 0.014, matte('#0c0a10'), { at: [0, top, 0] });
    this.group.add(wick);

    const glowing = (stops: [number, string][]) =>
      new THREE.SpriteMaterial({ map: softDot(stops), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    halo ??= softDot([
      [0, 'rgba(255,196,120,0.55)'],
      [0.12, 'rgba(255,160,84,0.3)'],
      [0.35, 'rgba(230,112,60,0.11)'],
      [0.7, 'rgba(180,80,70,0.03)'],
      [1, 'rgba(160,70,70,0)'],
    ]);
    const wideGlow = new THREE.SpriteMaterial({ map: halo, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, toneMapped: false });
    this.far = new THREE.Sprite(wideGlow);
    this.far.renderOrder = 5;
    this.near = new THREE.Sprite(glowing([[0, 'rgba(255,226,170,0.75)'], [0.3, 'rgba(255,176,96,0.28)'], [1, 'rgba(255,140,60,0)']]));
    this.near.material.depthTest = false;
    this.near.renderOrder = 29;
    this.near.position.y = 0.04;
    this.ember = new THREE.Sprite(glowing([[0, 'rgba(255,190,120,1)'], [0.18, 'rgba(255,96,30,0.8)'], [1, 'rgba(255,60,10,0)']]));
    this.ember.position.set(0.03, top + 0.15, 0.05);
    this.ember.renderOrder = 28;

    // Drawn over everything, moth included: the player must always see the flame.
    this.flame = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      new THREE.ShaderMaterial({
        vertexShader: FLAME_VERTEX,
        fragmentShader: FLAME_FRAGMENT,
        uniforms: { time: { value: 0 }, seed: { value: index * 4.7 }, burn: { value: 1 }, lean: { value: 0 }, reach: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    // The flame's root sits 0.3 up the plane.
    this.flame.position.y = top + 0.08 + 0.7;
    this.flame.renderOrder = 30;
    this.group.add(this.far, this.near, this.ember, this.flame);

    // The light sits in front of the moth's plane, so its shadow lands on the back wall.
    this.light.position.set(0, 0.1, 1.5);
    this.light.castShadow = true;
    this.light.shadow.autoUpdate = false;
    this.light.shadow.needsUpdate = true;
    this.light.shadow.mapSize.set(512, 512);
    this.light.shadow.camera.near = 0.2;
    this.light.shadow.camera.far = 14;
    this.light.shadow.bias = -0.004;
    this.light.shadow.normalBias = 0.03;
    this.light.shadow.radius = 6;
    this.group.add(this.light);
  }

  /** Wax that glows from within near its flame. */
  private translucent(color: string): THREE.MeshStandardMaterial {
    const m = matte(color, { roughness: 0.55 });
    m.onBeforeCompile = (shader) => {
      shader.uniforms.waxGlow = this.glow;
      shader.vertexShader = shader.vertexShader
        .replace('void main() {', 'varying float vWax;\nvoid main() {')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWax = position.y;');
      shader.fragmentShader = shader.fragmentShader
        .replace('void main() {', 'varying float vWax;\nuniform float waxGlow;\nvoid main() {')
        .replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
           totalEmissiveRadiance += vec3(1.0, 0.5, 0.2) * waxGlow * 1.25 * exp((vWax - ${KINDS[this.index].height.toFixed(3)}) * 3.4);`,
        );
    };
    return m;
  }

  /** A slightly uneven column of wax with long drips. */
  private taper(r: number, h: number, wax: THREE.Material, x: number, y: number, z: number, seed: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(turned([[0, 0], [r * 1.5, 0], [r * 1.12, 0.06], [r, 0.2], [r * 0.96, h * 0.6], [r * 0.93, h - 0.05], [r * 0.99, h], [r * 0.8, h - 0.015], [0, h - 0.05]], wax, { cast: true }));
    for (let i = 0; i < 5; i++) {
      const a = i * 1.26 + seed;
      const long = Math.min(h * 0.85, 0.16 + ((i * 5 + seed * 3) % 7) * 0.09);
      const drip = mesh(new THREE.CapsuleGeometry(r * 0.17, long, 4, 8), wax, { at: [Math.cos(a) * r * 0.93, h - 0.02 - long / 2, Math.sin(a) * r * 0.93] });
      g.add(drip);
    }
    return g;
  }

  /** A wrought-iron arm with curls, reaching out from the back wall. */
  private wallBracket(): void {
    const y = this.base;
    const back = BACK_Z - CANDLE_Z + 0.05;
    const curl = (side: number) =>
      rod(
        [[0, y - 0.05, 0], [side * 0.3, y - 0.12, 0.05], [side * 0.62, y - 0.3, 0.05], [side * 0.66, y - 0.56, 0.05], [side * 0.44, y - 0.64, 0.05], [side * 0.34, y - 0.48, 0.05], [side * 0.44, y - 0.4, 0.05]],
        0.028,
        iron,
        { cast: true },
      );
    this.group.add(
      curl(1),
      curl(-1),
      rod([[0, y - 0.02, 0], [0, y - 0.5, 0], [0, y - 0.95, -0.02], [0.02, y - 1.12, 0]], 0.034, iron, { cast: true }),
      rod([[0, y - 0.1, 0], [0, y - 0.2, back * 0.5], [0, y - 0.7, back]], 0.05, iron, { cast: true }),
    );
  }

  /** A tall turned stand on three feet. Returned parts stretch to reach the floor. */
  private floorStand(): THREE.Object3D {
    const post = turned([[0.05, 0], [0.05, 0.18], [0.09, 0.24], [0.045, 0.32], [0.04, 0.6], [0.1, 0.68], [0.04, 0.76], [0.05, 0.94], [0.1, 1]], iron, { cast: true });
    this.group.add(post);
    for (const a of [0.5, 2.6, 4.7]) {
      const x = Math.cos(a);
      const z = Math.sin(a) * 0.6;
      const foot = rod([[0, 0.2, 0], [x * 0.24, 0.2, z * 0.24], [x * 0.42, 0.06, z * 0.42], [x * 0.56, 0.03, z * 0.56], [x * 0.6, 0.11, z * 0.6]], 0.034, iron, { cast: true });
      foot.name = 'foot';
      this.group.add(foot);
    }
    return post;
  }

  update(candle: Candle, { moth, t, wind }: World, time: number, dt: number): void {
    const at = lineUp(candle.x, candle.y, CANDLE_Z);
    this.group.position.copy(at);
    if (this.post) {
      this.post.position.y = -at.y;
      this.post.scale.y = Math.max(0.05, at.y + this.base - 0.03);
      for (const child of this.group.children) if (child.name === 'foot') child.position.y = -at.y;
    }

    this.burn += ((candle.lit ? 1 : 0) - this.burn) * (1 - Math.exp(-(candle.lit ? 7 : 24) * dt));
    const seed = this.index * 17.3;
    const flicker = 1 + 0.05 * Math.sin(time * 11 + seed) + 0.035 * Math.sin(time * 23.7 + seed * 2) + 0.04 * Math.sin(time * 5.1 + seed);

    // The flame stretches and leans towards the moth as its pull grows, so the
    // growth can be seen coming.
    const grip = Math.min(1, candle.pull / Math.max(1, t.moth.thrust));
    const ease = 1 - Math.exp(-8 * dt);
    this.reach += (grip - this.reach) * ease;
    const dx = moth.x - candle.x;
    const dy = moth.y - candle.y;
    this.lean += ((dx / (Math.hypot(dx, dy) || 1)) * this.reach + Math.min(1, wind * 0.09) - this.lean) * ease;

    // Bigger than usual, once somebody has complained about the light.
    this.size += ((t.flame.range / Math.max(0.01, tuning.flame.range)) ** 1.8 - this.size) * ease;
    this.flame.scale.setScalar(this.size);
    this.flame.position.y = -FLAME_LIFT + 0.08 + 0.7 * this.size;

    const u = this.flame.material.uniforms;
    u.time.value = time;
    u.burn.value = this.burn;
    u.lean.value = this.lean;
    u.reach.value = this.reach;
    this.flame.visible = this.burn > 0.02;

    const strength = this.burn * flicker * (1 + this.reach * 0.4) * this.size;
    this.light.intensity = strength * 25;
    this.glow.value = this.burn * flicker;
    this.far.scale.setScalar(7.5 * (0.6 + 0.4 * strength));
    this.far.material.opacity = Math.min(1, strength);
    this.near.scale.setScalar(1.9 * (0.6 + 0.4 * strength));
    this.near.material.opacity = Math.min(1, strength * 0.85);

    const warning = Math.max(0.01, t.candle.relightWarning);
    const warming = !candle.lit && candle.relightIn < warning ? 1 - candle.relightIn / warning : 0;
    const smoulder = candle.lit ? 0 : Math.max(0, 1 - (t.candle.relightAfter - candle.relightIn) / 1.8);
    const hot = Math.max(smoulder * 0.8, warming * (0.8 + 0.2 * Math.sin(time * 38)));
    this.ember.material.opacity = hot;
    this.ember.scale.setScalar(0.22 + hot * 0.5);
  }

  /** Shadows are redrawn on request: five lights every frame is a lot of drawing. */
  refreshShadow(): void {
    this.light.shadow.needsUpdate = true;
  }

  /** Where smoke comes from. */
  wickPosition(): THREE.Vector3 {
    return this.group.position.clone().add(new THREE.Vector3(0.03, -FLAME_LIFT + 0.16, 0));
  }
}
