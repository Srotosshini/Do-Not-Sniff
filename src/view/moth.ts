import * as THREE from 'three';
import type { Candle, Moth } from '../game/world';
import * as art from './mothArt';
import { card, type Card } from './paint';

/** Painted size to shop size. */
const SCALE = 0.8;

const MOONLIT = new THREE.Color(0.8, 0.82, 0.96);
const CANDLELIT = new THREE.Color(1.12, 1.03, 0.9);
const SOOT = new THREE.Color(0.2, 0.16, 0.17);

/** Where the face and paws sit, before they move. */
const EYE = { x: 0.2, y: 0.29 };
const BROW_Y = 0.475;
const PAW = { x: 0.24, y: -0.13 };

interface Wing {
  pivot: THREE.Group;
  mesh: THREE.Mesh<THREE.PlaneGeometry>;
  rest: Float32Array;
  side: number;
  hind: boolean;
}

interface Eye {
  open: THREE.Group;
  shut: THREE.Object3D;
  glint: THREE.Object3D;
  brow: THREE.Object3D;
  side: number;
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
  private readonly eyes: Eye[] = [];
  private readonly antennae: { mesh: THREE.Object3D; side: number }[] = [];
  private readonly feet: THREE.Object3D[] = [];
  private readonly paws: THREE.Object3D[] = [];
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
    const hind = card([-0.15, -0.95, 1.15, 0.3], art.hindwing, { grid: 8 });
    const fore = card([-0.15, -0.4, 1.55, 1.05], art.forewing, { grid: 10 });
    for (const [part, z, order, at, isHind] of [
      [hind, -0.12, 10, [0.12, -0.12], true],
      [fore, -0.08, 11, [0.12, 0.08], false],
    ] as const) {
      for (const { pivot, mesh, side } of pair(part, z, order, [at[0], at[1]], this.body, true)) {
        mesh.geometry = mesh.geometry.clone();
        const rest = Float32Array.from(mesh.geometry.getAttribute('position').array);
        this.wings.push({ pivot, mesh, rest, side, hind: isHind });
      }
    }

    for (const { pivot } of pair(card([-0.17, -0.15, 0.17, 0.14], art.foot), -0.04, 12, [0.16, -0.56], this.body)) this.feet.push(pivot);
    single(card([-0.52, -0.55, 0.52, 0.52], art.torso), -0.02, 13, [0, -0.2], this.body, true);
    single(card([-0.36, -0.48, 0.36, 0.06], art.apronFront), 0, 14, [0, -0.14], this.body);
    for (const { pivot } of pair(card([-0.14, -0.14, 0.14, 0.14], art.paw), 0.02, 15, [PAW.x, PAW.y], this.body)) this.paws.push(pivot);

    // The head turns about the neck.
    this.head.position.set(0, 0.12, 0.06);
    for (const { pivot, side } of pair(card([-0.12, -0.08, 0.7, 0.72], art.antenna), -0.01, 16, [0.14, 0.6], this.head, true))
      this.antennae.push({ mesh: pivot, side });
    single(card([-0.62, -0.55, 0.62, 0.62], art.head), 0, 17, [0, 0.28], this.head, true);
    const eye = card([-0.15, -0.15, 0.15, 0.15], art.eye);
    const shut = card([-0.15, -0.12, 0.15, 0.08], art.eyeShut);
    const brow = card([-0.1, -0.06, 0.1, 0.06], art.brow);
    const glint = card([-0.06, -0.12, 0.11, 0.06], art.glint);
    for (const { pivot, side } of pair(eye, 0.02, 18, [EYE.x, EYE.y], this.head)) {
      const shine = this.part(glint, 19);
      pivot.add(shine);
      const lid = single(shut, 0.02, 18, [side * EYE.x, EYE.y], this.head);
      const worry = single(brow, 0.02, 19, [side * EYE.x, BROW_Y], this.head);
      worry.scale.x = side;
      this.eyes.push({ open: pivot, shut: lid, glint: shine, brow: worry, side });
    }
    const tash = new THREE.Group();
    tash.position.set(-0.3, 0.06, 0.04);
    const hair = this.part(card([-0.5, -0.2, 0.5, 0.2], art.moustache, { detail: 460 }), 20);
    hair.position.x = 0.3;
    hair.rotation.z = -0.05;
    hair.scale.setScalar(0.64);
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
      // Never hidden by the ceiling, walls or foreground: the player must always see it.
      depthTest: false,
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

    // Feet and paws swing back from wherever it is going.
    this.trail += (THREE.MathUtils.clamp(-moth.vx * 0.1, -0.7, 0.7) - this.trail) * (1 - Math.exp(-5 * dt));
    this.lift += (THREE.MathUtils.clamp(-moth.vy * 0.05, -0.3, 0.3) - this.lift) * (1 - Math.exp(-5 * dt));
    this.feet.forEach((foot, i) => {
      foot.position.x = (i ? -0.16 : 0.16) + this.trail * 0.09;
      foot.position.y = -0.56 + this.lift * 0.1 + Math.sin(time * 3.3 + i * 2) * 0.012;
    });
    this.paws.forEach((paw, i) => {
      const side = i ? -1 : 1;
      paw.position.x = side * (PAW.x + (tumbling ? 0.16 : 0)) + this.trail * 0.05;
      paw.position.y = PAW.y + (tumbling ? 0.12 * Math.sin(time * 22 + i * 3) : Math.sin(time * 2.6 + i) * 0.01);
    });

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
      this.bend(wing, Math.cos(phase) * 0.12 + big * 0.35);
    }
    const stretch = 1 + big * 0.2;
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
    const shut = tumbling || this.blinkIn < 0;
    for (const { open, shut: lid, glint, brow, side } of this.eyes) {
      open.visible = !shut;
      lid.visible = shut;
      open.position.set(side * EYE.x + this.look.x * 0.035, EYE.y + this.look.y * 0.025, 0.02);
      glint.position.set(-0.034 + this.look.x * 0.02, 0.04 + this.look.y * 0.016, 0.005);
      brow.position.x = side * EYE.x + this.look.x * 0.03;
      brow.position.y = BROW_Y + this.look.y * 0.02 + (target ? 0.025 : 0);
    }
    this.head.position.x = this.look.x * 0.03;
    this.head.rotation.z = -this.look.x * 0.09;
    for (const { mesh, side } of this.antennae)
      mesh.rotation.z = Math.sin(time * 2.4 + side) * 0.05 + this.trail * 0.35 + side * (big * 0.25 - this.lift * 0.5);

    this.lightUp(candles, x, y, dt);
  }

  /** Curls the wing along its length. */
  private bend({ mesh, rest }: Wing, curl: number): void {
    const position = mesh.geometry.getAttribute('position');
    for (let i = 0; i < position.count; i++) position.setZ(i, -curl * rest[i * 3] ** 2);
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
