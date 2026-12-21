import * as THREE from 'three';
import { tuning } from '../config';
import type { Candle, Moth } from '../game/world';
import { BACK_Z, lineUp } from './stage';
import { ball, box, drum, matte, mesh, painted, pill } from './shapes';

/** Candles stand a little behind the moth, so it passes in front of them. */
const CANDLE_Z = -0.75;

interface Look {
  wax: string;
  radius: number;
  height: number;
  stand: 'pedestal' | 'shelf';
}

const LOOKS: Look[] = [
  { wax: '#ef8fa6', radius: 0.3, height: 0.95, stand: 'pedestal' },
  { wax: '#f6e3bf', radius: 0.36, height: 0.7, stand: 'shelf' },
  { wax: '#93cdb6', radius: 0.4, height: 0.62, stand: 'pedestal' },
  { wax: '#bfa0dc', radius: 0.27, height: 1.05, stand: 'shelf' },
  { wax: '#f4ad5c', radius: 0.33, height: 0.8, stand: 'shelf' },
];

/** From the top of the wax to the middle of the flame. */
const FLAME_LIFT = 0.36;

let glowTexture: THREE.Texture | null = null;
function glow(): THREE.Texture {
  return (glowTexture ??= painted(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,214,140,0.85)');
    g.addColorStop(0.18, 'rgba(255,160,80,0.36)');
    g.addColorStop(0.5, 'rgba(255,110,50,0.1)');
    g.addColorStop(1, 'rgba(255,110,40,0)');
    c.fillStyle = g;
    c.fillRect(0, 0, 256, 256);
  }));
}

/** A teardrop with its middle at the origin. */
function flameGeometry(width: number, height: number): THREE.LatheGeometry {
  const points: THREE.Vector2[] = [];
  for (let i = 0; i <= 18; i++) {
    const v = i / 18;
    const r = Math.sin(Math.PI * v ** 0.62) * (1 - v * 0.35);
    points.push(new THREE.Vector2(Math.max(0, r) * width, (v - 0.36) * height));
  }
  return new THREE.LatheGeometry(points, 18);
}

export class CandleView {
  readonly group = new THREE.Group();
  private readonly flame = new THREE.Group();
  private readonly halo: THREE.Sprite;
  private readonly light = new THREE.PointLight('#ffad62', 0, 0, 2);
  private readonly ember: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private readonly post: THREE.Mesh | null;
  private readonly postTop: number;
  /** 0 is out, 1 is burning. */
  private burn = 1;
  private lean = 0;
  private reach = 0;

  constructor(private readonly index: number) {
    const look = LOOKS[index];
    const { radius: r, height: h } = look;
    const wax = matte(look.wax, { roughness: 0.55, emissive: look.wax, emissiveIntensity: 0.08 });
    const top = -FLAME_LIFT;
    const wood = matte('#a8683c');
    const brass = matte('#d8a84a', { roughness: 0.45 });

    this.group.add(
      drum(r, h, wax, { at: [0, top - h, 0], round: r * 0.4, cast: true }),
      drum(r + 0.2, 0.1, brass, { at: [0, top - h - 0.1, 0], round: 0.05, cast: true }),
    );
    // Drips.
    for (let i = 0; i < 6; i++) {
      const a = i * 1.05 + index;
      const long = 0.1 + ((i * 7 + index * 3) % 5) * 0.06;
      this.group.add(pill(0.055, long, wax, { at: [Math.cos(a) * r * 0.97, top - 0.1 - long / 2, Math.sin(a) * r * 0.97] }));
    }

    const wick = pill(0.028, 0.14, matte('#2c1f22'), { at: [0, top + 0.07, 0] });
    this.ember = ball(0.05, matte('#3a2624', { emissive: '#ff5a1a', emissiveIntensity: 0 }), {
      at: [0, top + 0.17, 0],
    }) as typeof this.ember;
    this.group.add(wick, this.ember);

    // Drawn over everything, moth included: the player must always see the flame.
    const onTop = { toneMapped: false, depthTest: false, transparent: true };
    const outer = new THREE.MeshBasicMaterial({ color: '#ffb02e', ...onTop });
    const inner = new THREE.MeshBasicMaterial({ color: '#fff3c4', ...onTop });
    this.flame.position.y = top + 0.1;
    const body = mesh(flameGeometry(0.17, 0.74), outer, { at: [0, 0.27, 0], receive: false });
    const core = mesh(flameGeometry(0.095, 0.42), inner, { at: [0, 0.16, 0.1], receive: false });
    body.renderOrder = 5;
    core.renderOrder = 6;
    this.flame.add(body, core);
    this.group.add(this.flame);

    this.halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glow(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    this.group.add(this.halo);

    // The light sits in front of the moth's plane, so faces are lit and the moth
    // throws a shadow on the back wall.
    this.light.position.set(0, 0.1, 1.5);
    this.light.castShadow = true;
    this.light.shadow.autoUpdate = false;
    this.light.shadow.needsUpdate = true;
    this.light.shadow.mapSize.set(512, 512);
    this.light.shadow.camera.near = 0.2;
    this.light.shadow.camera.far = 14;
    this.light.shadow.bias = -0.004;
    this.light.shadow.normalBias = 0.03;
    this.light.shadow.radius = 5;
    this.group.add(this.light);

    const base = top - h - 0.1;
    this.postTop = base - 0.18;
    if (look.stand === 'shelf') {
      const depth = CANDLE_Z - BACK_Z + 0.55;
      this.group.add(
        box(1.9, 0.18, depth, wood, { at: [0, base - 0.09, 0.55 - depth / 2], round: 0.07, cast: true }),
        box(0.14, 0.62, 0.5, wood, { at: [-0.6, base - 0.42, 0.25 - depth / 2], round: 0.06 }),
        box(0.14, 0.62, 0.5, wood, { at: [0.6, base - 0.42, 0.25 - depth / 2], round: 0.06 }),
      );
      this.post = null;
    } else {
      this.group.add(drum(0.82, 0.18, wood, { at: [0, base - 0.18, 0], round: 0.08, cast: true }));
      // One unit tall, stretched to reach the floor.
      this.post = mesh(new THREE.CylinderGeometry(0.15, 0.2, 1, 18), wood, { cast: true });
      this.group.add(this.post);
    }
  }

  update(candle: Candle, moth: Moth, time: number, dt: number): void {
    const at = lineUp(candle.x, candle.y, CANDLE_Z);
    this.group.position.copy(at);
    if (this.post) {
      const length = Math.max(0.05, at.y + this.postTop);
      this.post.scale.y = length;
      this.post.position.y = this.postTop - length / 2;
    }

    this.burn += ((candle.lit ? 1 : 0) - this.burn) * (1 - Math.exp(-(candle.lit ? 9 : 26) * dt));
    const seed = this.index * 17.3;
    const flicker =
      1 + 0.05 * Math.sin(time * 11 + seed) + 0.035 * Math.sin(time * 23.7 + seed * 2) + 0.03 * Math.sin(time * 5.1 + seed);

    // The flame stretches and leans towards the moth as its pull grows, so the
    // growth can be seen coming.
    const grip = Math.min(1, candle.pull / Math.max(1, tuning.moth.thrust));
    const ease = 1 - Math.exp(-8 * dt);
    this.reach += (grip - this.reach) * ease;
    const dx = moth.x - candle.x;
    const dy = moth.y - candle.y;
    const sideways = dx / (Math.hypot(dx, dy) || 1);
    this.lean += (-sideways * this.reach * 0.75 - this.lean) * ease;

    const visible = this.burn > 0.02;
    this.flame.visible = visible;
    this.flame.scale.set(this.burn * (1 + this.reach * 0.25), this.burn * flicker * (1 + this.reach * 0.55), this.burn * (1 + this.reach * 0.25));
    this.flame.rotation.z = this.lean + 0.05 * Math.sin(time * 3.3 + seed);

    const strength = this.burn * flicker * (1 + this.reach * 0.35);
    this.light.intensity = strength * 26;
    this.halo.visible = visible;
    this.halo.scale.setScalar(4.4 * strength);

    const warning = Math.max(0.01, tuning.candle.relightWarning);
    const warming = !candle.lit && candle.relightIn < warning ? 1 - candle.relightIn / warning : 0;
    const smoulder = candle.lit ? 0 : Math.max(0, 1 - (tuning.candle.relightAfter - candle.relightIn) / 1.5);
    this.ember.material.emissiveIntensity = Math.max(smoulder * 2, warming * (3 + 2 * Math.sin(time * 40)));
    this.ember.scale.setScalar(1 + warming * 0.8);
  }

  /** Shadows are redrawn on request: five lights every frame is a lot of drawing. */
  refreshShadow(): void {
    this.light.shadow.needsUpdate = true;
  }

  /** Where smoke comes from. */
  wickPosition(): THREE.Vector3 {
    return this.group.position.clone().add(new THREE.Vector3(0, -FLAME_LIFT + 0.2, 0));
  }
}
