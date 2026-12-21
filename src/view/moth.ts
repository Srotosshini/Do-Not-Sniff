import * as THREE from 'three';
import type { Candle, Moth } from '../game/world';
import * as art from './mothArt';
import { card, type Card } from './paint';

/** Painted size to shop size. */
const SCALE = 0.74;

const MOONLIT = new THREE.Color(0.7, 0.8, 1.0);
const CANDLELIT = new THREE.Color(1.12, 1.03, 0.9);
const SOOT = new THREE.Color(0.16, 0.13, 0.15);

interface Wing {
  pivot: THREE.Group;
  mesh: THREE.Mesh<THREE.PlaneGeometry>;
  rest: Float32Array;
  side: number;
  hind: boolean;
}

/**
 * The employee: a painted paper puppet hung in the 3D shop. Every part keeps its
 * own pivot (the moustache hangs from its left tip, for peeling in step 3).
 */
export class MothView {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly wings: Wing[] = [];
  private readonly eyes: { group: THREE.Group; side: number; glint: THREE.Object3D }[] = [];
  private readonly antennae: { mesh: THREE.Object3D; side: number }[] = [];
  private readonly legs: THREE.Object3D[] = [];
  private readonly materials: THREE.MeshBasicMaterial[] = [];

  private beat = 0;
  private flapTime = 1;
  private soot = 0;
  private spin = 0;
  private spinSpeed = 0;
  private warmth = 0;
  private trail = 0;
  private lift = 0;
  private blinkIn = 2;
  private readonly look = new THREE.Vector2();
  private readonly tone = new THREE.Color();

  constructor() {
    const pair = (part: Card, z: number, order: number, at: [number, number], parent: THREE.Group, shadow = false) =>
      [1, -1].map((side) => {
        const pivot = new THREE.Group();
        pivot.position.set(side * at[0], at[1], z);
        const m = this.part(part, order, shadow);
        m.scale.x = side;
        pivot.add(m);
        parent.add(pivot);
        return { pivot, mesh: m, side };
      });
    const single = (part: Card, z: number, order: number, at: [number, number], parent: THREE.Group, shadow = false) => {
      const m = this.part(part, order, shadow);
      m.position.set(at[0], at[1], z);
      parent.add(m);
      return m;
    };

    // Each side gets its own geometry, because the wings bend separately.
    const hind = card([-0.2, -2.35, 1.3, 0.25], art.hindwing, { grid: 14 });
    const fore = card([-0.2, -0.5, 1.9, 1.3], art.forewing, { grid: 10 });
    for (const [part, z, order, at, isHind] of [
      [hind, -0.12, 10, [0.1, -0.02], true],
      [fore, -0.08, 11, [0.1, 0.1], false],
    ] as const) {
      for (const { pivot, mesh, side } of pair(part, z, order, [at[0], at[1]], this.body, true)) {
        mesh.geometry = mesh.geometry.clone();
        const rest = Float32Array.from(mesh.geometry.getAttribute('position').array);
        this.wings.push({ pivot, mesh, rest, side, hind: isHind });
      }
    }

    for (const { pivot } of pair(card([-0.1, -0.4, 0.2, 0.1], art.leg), -0.04, 12, [0.08, -0.85], this.body)) this.legs.push(pivot);
    single(card([-0.36, -1.15, 0.36, 0.2], art.abdomen), -0.02, 13, [0, 0], this.body, true);
    single(card([-0.42, -0.85, 0.42, 0.08], art.apronFront), 0, 14, [0, -0.2], this.body, true);
    pair(card([-0.08, -0.42, 0.22, 0.08], art.arm), 0.02, 15, [0.2, -0.18], this.body);
    single(card([-0.75, -0.7, 0.75, 0.6], art.ruff), 0.04, 16, [0, 0.12], this.body, true);

    this.head.position.set(0, 0.52, 0.06);
    for (const { pivot, side } of pair(card([-0.15, -0.1, 1.1, 1], art.antenna), -0.01, 17, [0.13, 0.3], this.head, true))
      this.antennae.push({ mesh: pivot, side });
    single(card([-0.6, -0.5, 0.6, 0.65], art.mask), 0, 18, [0, 0], this.head, true);
    const eye = card([-0.2, -0.22, 0.2, 0.22], art.eye);
    const glint = card([-0.1, -0.14, 0.08, 0.08], art.glint);
    for (const { pivot, side } of pair(eye, 0.02, 19, [0.185, 0.04], this.head)) {
      const shine = this.part(glint, 20);
      shine.position.set(0.03, 0.06, 0.005);
      pivot.add(shine);
      this.eyes.push({ group: pivot, side, glint: shine });
    }
    const tash = new THREE.Group();
    tash.position.set(-0.41, -0.18, 0.04);
    const hair = this.part(card([-0.5, -0.2, 0.5, 0.2], art.moustache, { detail: 460 }), 21);
    hair.position.x = 0.41;
    hair.rotation.z = -0.05;
    hair.scale.setScalar(0.92);
    tash.add(hair);
    this.head.add(tash);

    this.body.add(this.head);
    this.group.add(this.body);
    this.group.scale.setScalar(SCALE);
  }

  private part({ geometry, texture }: Card, order: number, shadow = false): THREE.Mesh<THREE.PlaneGeometry> {
    // Painted colours are used as they are. Candlelight is mixed in by hand in update().
    const material = new THREE.MeshBasicMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.materials.push(material);
    const m = new THREE.Mesh(geometry, material);
    m.renderOrder = order;
    if (shadow) {
      m.castShadow = true;
      m.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
    }
    return m;
  }

  flap(): void {
    this.flapTime = 0;
  }

  singe(direction: number): void {
    this.soot = 1;
    this.spinSpeed = -direction * 15;
  }

  /** x and y are passed in because the view draws between simulation steps. */
  update(moth: Moth, x: number, y: number, target: Candle | null, candles: Candle[], time: number, dt: number): void {
    const tumbling = moth.stun > 0;
    const speed = Math.hypot(moth.vx, moth.vy);
    const ease = 1 - Math.exp(-8 * dt);

    this.group.position.set(x, y + (tumbling ? 0 : Math.sin(time * 2.1) * 0.06), 0);

    // Tumble while stunned, then settle upright by the shortest way round.
    if (tumbling) {
      this.spin += this.spinSpeed * dt;
      this.spinSpeed *= Math.exp(-0.9 * dt);
    } else {
      this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * Math.exp(-7 * dt);
    }
    this.group.rotation.z = this.spin;
    const roll = tumbling ? 0 : THREE.MathUtils.clamp(-moth.vx * 0.05, -0.42, 0.42);
    const yaw = tumbling ? 0 : THREE.MathUtils.clamp(moth.vx * 0.06, -0.45, 0.45);
    this.body.rotation.z += (roll - this.body.rotation.z) * ease;
    this.body.rotation.y += (yaw - this.body.rotation.y) * ease;

    // Tails and legs hang back from wherever it is going.
    this.trail += (THREE.MathUtils.clamp(-moth.vx * 0.1, -0.7, 0.7) - this.trail) * (1 - Math.exp(-5 * dt));
    this.lift += (THREE.MathUtils.clamp(-moth.vy * 0.05, -0.3, 0.3) - this.lift) * (1 - Math.exp(-5 * dt));
    for (const leg of this.legs) leg.rotation.z = this.trail * 0.7 + Math.sin(time * 3.3) * 0.05;

    // Slow, deep wingbeats, and one enormous one for a flap.
    this.beat += dt * (13 + Math.min(13, speed * 1.7));
    this.flapTime = Math.min(1, this.flapTime + dt / 0.42);
    const big = Math.sin(this.flapTime * Math.PI * 2) * (1 - this.flapTime);
    for (const wing of this.wings) {
      const phase = this.beat - (wing.hind ? 0.55 : 0);
      const stroke = tumbling ? 0.55 + 0.2 * Math.sin(time * 30) : 0.42 + 0.5 * Math.sin(phase);
      const open = this.flapTime < 1 ? 0.1 - big * 1.25 : stroke;
      wing.pivot.rotation.y = wing.side * open;
      wing.pivot.rotation.z = wing.side * (tumbling ? 0.35 : big * -0.4 - 0.06 * Math.sin(phase));
      this.bend(wing, Math.cos(phase) * 0.12 + big * 0.35, time);
    }
    const stretch = 1 + big * 0.12;
    this.body.scale.set(1 / Math.sqrt(stretch), stretch, 1);
    this.body.position.y = -Math.sin(this.beat - 0.4) * 0.035;

    // Eyes go to whichever flame has a hold.
    let lookX = THREE.MathUtils.clamp(moth.vx * 0.12, -1, 1);
    let lookY = THREE.MathUtils.clamp(moth.vy * 0.12, -1, 1);
    if (target) {
      const d = Math.hypot(target.x - x, target.y - y) || 1;
      lookX = (target.x - x) / d;
      lookY = (target.y - y) / d;
    }
    this.look.x += (lookX - this.look.x) * ease;
    this.look.y += (lookY - this.look.y) * ease;
    this.blinkIn -= dt;
    if (this.blinkIn < -0.13) this.blinkIn = 1.6 + Math.random() * 3.2;
    const lid = tumbling ? 0.12 : this.blinkIn < 0 ? 0.08 : 1;
    for (const { group, side, glint } of this.eyes) {
      group.position.set(side * 0.185 + this.look.x * 0.06, 0.04 + this.look.y * 0.045, 0.02);
      group.scale.y += (lid - group.scale.y) * (1 - Math.exp(-40 * dt));
      glint.position.x = 0.03 + this.look.x * 0.018;
      glint.position.y = 0.06 + this.look.y * 0.02;
    }
    this.head.position.x = this.look.x * 0.035;
    this.head.rotation.z = -this.look.x * 0.07;
    for (const { mesh, side } of this.antennae)
      mesh.rotation.z = Math.sin(time * 2.4 + side) * 0.05 + this.trail * 0.35 + side * (big * 0.25 - this.lift * 0.5);

    this.lightUp(candles, x, y, dt);
  }

  /** Curls the wing along its length and lets the long tail trail behind. */
  private bend({ mesh, rest, side, hind }: Wing, curl: number, time: number): void {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) {
      const x = rest[i * 3];
      const y = rest[i * 3 + 1];
      const down = hind ? Math.max(0, (-0.55 - y) / 1.5) : 0;
      const sway = (this.trail * side + Math.sin(time * 2.7 - down * 2 + side) * 0.07) * down * down;
      position.setXYZ(i, x + sway, y + this.lift * down * down * 1.2, -curl * x * x - down * down * 0.12);
    }
    position.needsUpdate = true;
  }

  /** Cool in the dark, warm by a flame, black for a while after a singe. */
  private lightUp(candles: Candle[], x: number, y: number, dt: number): void {
    let light = 0;
    for (const c of candles) if (c.lit) light += 1 / (1 + 0.45 * ((c.x - x) ** 2 + (c.y - y) ** 2));
    this.warmth += (Math.min(1, light) - this.warmth) * (1 - Math.exp(-7 * dt));
    this.soot = Math.max(0, this.soot - dt / 5);
    this.tone.copy(MOONLIT).lerp(CANDLELIT, this.warmth).lerp(SOOT, Math.min(0.82, this.soot * 1.3));
    for (const m of this.materials) m.color.copy(this.tone);
  }
}
