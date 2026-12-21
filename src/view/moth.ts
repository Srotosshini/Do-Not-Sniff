import * as THREE from 'three';
import type { Candle, Moth } from '../game/world';
import { paint, type Role } from './looks';
import { ball, box, mesh, pill, puffy } from './shapes';

type Paint = ReturnType<typeof paint>;

const SOOT = new THREE.Color('#2b2326');

export interface MothKind {
  id: string;
  name: string;
  build: (kit: Kit) => void;
}

interface WingOptions {
  /** Seconds-ish behind the front pair. */
  lag?: number;
  /** A second colour laid on top. */
  mark?: THREE.Shape;
  markRole?: Role;
}

/** What a moth is assembled from. The animation only ever touches these parts. */
interface Kit {
  body: THREE.Group;
  head: THREE.Group;
  /** Paint that a singe can blacken. */
  fur(role: Role, doubleSided?: boolean): Paint;
  wing(side: number, shape: THREE.Shape, at: [number, number, number], role: Role, o?: WingOptions): void;
  eye(side: number, at: [number, number, number], radius: number, pupil: number, lid?: number): void;
  antenna(side: number, at: [number, number, number], size: number, tilt: number): void;
  moustache(at: [number, number, number], size: number): void;
}

/** The same outline, smaller, around a point: leaves an even border on a wing. */
function inset(shape: THREE.Shape, size: number, x: number, y: number): THREE.Shape {
  return new THREE.Shape(shape.getPoints(14).map((p) => new THREE.Vector2(x + (p.x - x) * size, y + (p.y - y) * size)));
}

/** One round cloud of fluff. Nearly all face. */
const puff: MothKind = {
  id: 'puff',
  name: 'Puff',
  build(k) {
    const fur = k.fur('fur');
    const light = k.fur('furLight');
    // The scalloped edge is the silhouette, so it is one even ring.
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      k.body.add(ball(0.23, fur, { at: [Math.sin(a) * 0.55, Math.cos(a) * 0.52, -0.06], cast: true }));
    }
    k.body.add(ball(0.6, light, { scale: [1, 0.95, 0.86], cast: true }));
    hangingApron(k.body);
    for (const side of [-1, 1]) {
      const upper = new THREE.Shape();
      upper.moveTo(0, -0.1);
      upper.bezierCurveTo(0.2, 0.3, 0.7, 0.66, 1.16, 0.6);
      upper.bezierCurveTo(1.34, 0.5, 1.16, -0.02, 0.9, -0.2);
      upper.bezierCurveTo(0.6, -0.38, 0.2, -0.32, 0, -0.1);
      k.wing(side, upper, [side * 0.34, 0.08, -0.3], 'wingLow', { mark: inset(upper, 0.72, 0.62, 0.14), markRole: 'wing' });
      const lower = new THREE.Shape();
      lower.moveTo(0, 0.1);
      lower.bezierCurveTo(0.36, 0.16, 0.78, -0.04, 0.72, -0.34);
      lower.bezierCurveTo(0.64, -0.6, 0.28, -0.5, 0, 0.1);
      k.wing(side, lower, [side * 0.36, -0.16, -0.38], 'wing', { lag: 0.7 });
      k.antenna(side, [side * 0.16, 0.6, 0.05], 0.95, 0.1);
      k.body.add(
        ball(0.12, fur, { at: [side * 0.6, -0.2, 0.28], cast: true }),
        ball(0.13, k.fur('furDark'), { at: [side * 0.24, -0.72, 0.1], scale: [1, 0.75, 1.2], cast: true }),
      );
      k.eye(side, [side * 0.235, 0.17, 0.43], 0.175, 0.62);
    }
    k.moustache([0, -0.08, 0.56], 0.86);
  },
};

/** A tall pill in an apron. Has worked in retail for years. */
const bean: MothKind = {
  id: 'bean',
  name: 'Bean',
  build(k) {
    const fur = k.fur('fur');
    k.body.add(pill(0.4, 0.82, fur, { cast: true }));
    apron(k.body, { width: 1.25, top: -0.02, bottom: -0.62, radius: 0.41 });
    for (const side of [-1, 1]) {
      // One long wing each side, hanging like a coat.
      const wing = new THREE.Shape();
      wing.moveTo(0, 0.16);
      wing.bezierCurveTo(0.5, 0.3, 1.02, 0.02, 1.0, -0.42);
      wing.bezierCurveTo(0.98, -0.86, 0.56, -0.98, 0.36, -0.7);
      wing.bezierCurveTo(0.2, -0.46, 0.08, -0.14, 0, 0.16);
      k.wing(side, wing, [side * 0.26, 0.26, -0.24], 'wingLow', { mark: inset(wing, 0.74, 0.6, -0.3), markRole: 'wing' });
      k.antenna(side, [side * 0.12, 0.76, 0], 0.72, 0);
      k.body.add(
        pill(0.075, 0.26, fur, { at: [side * 0.44, -0.16, 0.14], rotate: [0.3, 0, side * 0.28], cast: true }),
        pill(0.09, 0.08, k.fur('furDark'), { at: [side * 0.17, -0.86, 0.06], cast: true }),
      );
      k.eye(side, [side * 0.165, 0.5, 0.3], 0.165, 0.5, 0.3);
    }
    k.moustache([0, 0.17, 0.42], 1.15);
  },
};

/** Wings closed into one big triangle, the way a real moth sits, with a small worried face on top. */
const cloak: MothKind = {
  id: 'cloak',
  name: 'Cloak',
  build(k) {
    const fur = k.fur('fur');
    const light = k.fur('furLight');
    k.body.add(pill(0.27, 0.62, light, { at: [0, -0.3, 0.04], cast: true }));
    apron(k.body, { width: 1.2, top: -0.16, bottom: -0.66, radius: 0.28, z: 0.04 });
    // A fur collar, as one ring.
    k.body.add(mesh(new THREE.TorusGeometry(0.28, 0.16, 16, 32), fur, { at: [0, 0.14, 0.04], rotate: [Math.PI / 2 - 0.2, 0, 0], cast: true }));
    for (const side of [-1, 1]) {
      const wing = new THREE.Shape();
      wing.moveTo(0, 0.2);
      wing.bezierCurveTo(0.42, 0.16, 0.86, -0.3, 1.08, -0.86);
      wing.bezierCurveTo(1.1, -1.02, 0.94, -1.04, 0.8, -0.94);
      wing.bezierCurveTo(0.66, -1.12, 0.48, -1.1, 0.38, -0.96);
      wing.bezierCurveTo(0.24, -1.06, 0.08, -1.0, 0, -0.86);
      const band = new THREE.Shape();
      band.moveTo(0.02, -0.52);
      band.bezierCurveTo(0.3, -0.62, 0.6, -0.6, 0.8, -0.44);
      band.lineTo(0.9, -0.6);
      band.bezierCurveTo(0.62, -0.78, 0.3, -0.8, 0.02, -0.7);
      k.wing(side, wing, [side * 0.05, 0.06, -0.16], 'wing', { mark: band });
      k.antenna(side, [side * 0.1, 0.8, 0], 0.88, 0.05);
      k.body.add(pill(0.065, 0.16, fur, { at: [side * 0.28, -0.2, 0.24], rotate: [0.4, 0, side * 0.5], cast: true }));
      k.eye(side, [side * 0.17, 0.53, 0.25], 0.175, 0.55);
    }
    k.head.add(ball(0.36, fur, { at: [0, 0.5, 0], scale: [1.08, 0.95, 0.95], cast: true }));
    k.moustache([0, 0.31, 0.35], 0.95);
  },
};

export const MOTHS: MothKind[] = [puff, bean, cloak];

/** An apron wrapped round a pill-shaped body. Width is in radians each side of straight ahead. */
function apron(body: THREE.Group, o: { width: number; top: number; bottom: number; radius: number; z?: number }): void {
  const height = o.top - o.bottom;
  const cloth = new THREE.CylinderGeometry(o.radius + 0.025, o.radius + 0.05, height, 28, 1, true, -o.width, o.width * 2);
  const middle = (o.top + o.bottom) / 2;
  const z = o.z ?? 0;
  body.add(
    mesh(cloth, paint('apron', { doubleSided: true }), { at: [0, middle, z], line: false, cast: true }),
    box(o.radius * 0.8, height * 0.36, 0.05, paint('apronTrim'), { at: [0, middle, z + o.radius + 0.035], round: 0.04, line: false }),
  );
}

/** A half apron, tied under a round belly and hanging loose over the feet. */
function hangingApron(body: THREE.Group): void {
  const cloth = new THREE.Shape();
  cloth.moveTo(-0.34, 0);
  cloth.lineTo(0.34, 0);
  cloth.bezierCurveTo(0.4, -0.16, 0.45, -0.34, 0.44, -0.44);
  cloth.bezierCurveTo(0.42, -0.56, -0.42, -0.56, -0.44, -0.44);
  cloth.bezierCurveTo(-0.45, -0.34, -0.4, -0.16, -0.34, 0);
  body.add(
    mesh(puffy(cloth, 0.02, 0.03), paint('apron'), { at: [0, -0.33, 0.58], rotate: [0.16, 0, 0], cast: true }),
    pill(0.045, 0.8, paint('apronTrim'), { at: [0, -0.33, 0.6], rotate: [0, 0, Math.PI / 2], line: false }),
  );
}

/**
 * The employee. Every kind of moth is built from the same named parts, so one
 * set of animations drives them all, including the comedy ones in step 3.
 */
export class MothView {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly wings: { pivot: THREE.Group; side: number; lag: number }[] = [];
  private readonly pupils: { mesh: THREE.Object3D; radius: number; roam: number }[] = [];
  private readonly antennae: THREE.Group[] = [];
  private readonly sootable: { material: Paint; clean: THREE.Color }[] = [];

  private beat = 0;
  private flapTime = 1;
  private soot = 0;
  private spin = 0;
  private spinSpeed = 0;
  private readonly look = new THREE.Vector2();

  constructor(kind: MothKind) {
    kind.build({
      body: this.body,
      head: this.head,
      fur: (role, doubleSided) => this.fur(role, doubleSided),
      wing: (side, shape, at, role, o = {}) => this.addWing(side, shape, at, role, o),
      eye: (side, at, radius, pupil, lid) => this.addEye(side, at, radius, pupil, lid),
      antenna: (side, at, size, tilt) => this.addAntenna(side, at, size, tilt),
      moustache: (at, size) => this.addMoustache(at, size),
    });
    this.body.add(this.head);
    this.group.add(this.body);
    this.group.scale.setScalar(1.18);
  }

  private fur(role: Role, doubleSided = false): Paint {
    const known = this.sootable.find((s) => s.material.name === role + doubleSided);
    if (known) return known.material;
    const material = paint(role, { own: true, doubleSided });
    material.name = role + doubleSided;
    this.sootable.push({ material, clean: material.color.clone() });
    return material;
  }

  private addWing(
    side: number,
    shape: THREE.Shape,
    at: [number, number, number],
    role: Role,
    { lag = 0, mark, markRole = 'wingSpot' }: WingOptions,
  ): void {
    const pivot = new THREE.Group();
    pivot.position.set(...at);
    const flip = new THREE.Group();
    flip.scale.x = side;
    // Mirroring turns faces inside out, so wings show both sides.
    flip.add(mesh(puffy(shape, 0.03, 0.05), this.fur(role, true), { cast: true }));
    if (mark) flip.add(mesh(puffy(mark, 0.01, 0.02), this.fur(markRole, true), { at: [0, 0, 0.065], line: false }));
    pivot.add(flip);
    this.body.add(pivot);
    this.wings.push({ pivot, side, lag });
  }

  /** `pupil` is its share of the eye. `lid` is how far down the lid sits, 0 to 1. */
  private addEye(side: number, at: [number, number, number], radius: number, pupil: number, lid = 0): void {
    const eye = new THREE.Group();
    eye.position.set(...at);
    const size = radius * pupil;
    const dot = ball(size, paint('pupil'), { scale: [1, 1, 0.4], receive: false, line: false });
    dot.add(ball(size * 0.3, new THREE.MeshBasicMaterial({ color: '#ffffff' }), { at: [size * 0.34, size * 0.4, size * 0.8], receive: false, line: false }));
    eye.add(ball(radius, paint('eye'), { receive: false }), dot);
    if (lid > 0) {
      const shell = new THREE.SphereGeometry(radius * 1.1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
      eye.add(mesh(shell, this.fur('fur', true), { rotate: [0.55 - lid * 0.6, 0, side * -0.06], line: false }));
    }
    this.pupils.push({ mesh: dot, radius, roam: radius * (1 - pupil) * 0.95 });
    this.head.add(eye);
  }

  /** A fern-shaped feather arching outwards, which is what tells a moth from a rabbit. */
  private addAntenna(side: number, at: [number, number, number], size: number, tilt: number): void {
    const g = new THREE.Group();
    g.position.set(...at);
    const spine = new THREE.CubicBezierCurve(
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.02, 0.34),
      new THREE.Vector2(0.24, 0.56),
      new THREE.Vector2(0.66, 0.46),
    );
    const teeth = 7;
    const edge = (out: number, from: number, to: number): THREE.Vector2[] => {
      const points: THREE.Vector2[] = [];
      const steps = teeth * 8;
      for (let i = 0; i <= steps; i++) {
        const u = from + ((to - from) * i) / steps;
        const p = spine.getPoint(u);
        const t = spine.getTangent(u);
        const along = Math.max(0, (u - 0.22) / 0.78);
        const plume = along > 0 ? 0.135 * Math.sin(Math.PI * Math.min(1, along * 0.86 + 0.1)) : 0;
        const tooth = 0.45 + 0.55 * Math.abs(Math.sin(along * teeth * Math.PI));
        const width = 0.018 + plume * tooth;
        points.push(new THREE.Vector2(p.x - t.y * out * width, p.y + t.x * out * width));
      }
      return points;
    };
    const feather = new THREE.Shape([...edge(1, 0, 1), ...edge(-1, 1, 0)]);
    const lean = new THREE.Group();
    lean.rotation.z = -side * tilt;
    lean.scale.set(side * size, size, size);
    lean.add(mesh(puffy(feather, 0.02, 0.014), this.fur('furDark', true)));
    g.add(lean);
    this.antennae.push(g);
    this.head.add(g);
  }

  /** Obviously not real. Its origin is the left tip, which is where it will peel from. */
  private addMoustache(at: [number, number, number], size: number): void {
    const half = new THREE.Shape();
    half.moveTo(0, 0.05);
    half.bezierCurveTo(0.1, 0.13, 0.22, 0.08, 0.29, 0.0);
    half.bezierCurveTo(0.33, -0.04, 0.38, -0.01, 0.4, 0.07);
    half.bezierCurveTo(0.47, -0.05, 0.42, -0.16, 0.28, -0.16);
    half.bezierCurveTo(0.16, -0.16, 0.06, -0.12, 0, -0.04);
    const hair = paint('moustache', { doubleSided: true });
    const geometry = puffy(half, 0.05, 0.035);
    const g = new THREE.Group();
    g.position.set(at[0] - 0.4 * size, at[1], at[2]);
    g.scale.setScalar(size);
    g.add(
      mesh(geometry, hair, { at: [0.4, 0, 0], line: false }),
      mesh(geometry, hair, { at: [0.4, 0, 0], scale: [-1, 1, 1], line: false }),
    );
    this.head.add(g);
  }

  flap(): void {
    this.flapTime = 0;
  }

  singe(direction: number): void {
    this.soot = 1;
    this.spinSpeed = -direction * 15;
  }

  /** x and y are passed in because the view draws between simulation steps. */
  update(moth: Moth, x: number, y: number, target: Candle | null, time: number, dt: number): void {
    const tumbling = moth.stun > 0;
    const speed = Math.hypot(moth.vx, moth.vy);

    this.group.position.set(x, y + (tumbling ? 0 : Math.sin(time * 3.1) * 0.05), 0);

    // Tumble while stunned, then settle upright by the shortest way round.
    if (tumbling) {
      this.spin += this.spinSpeed * dt;
      this.spinSpeed *= Math.exp(-0.9 * dt);
    } else {
      this.spin = Math.atan2(Math.sin(this.spin), Math.cos(this.spin)) * Math.exp(-9 * dt);
    }
    const ease = 1 - Math.exp(-10 * dt);
    const roll = tumbling ? 0 : THREE.MathUtils.clamp(-moth.vx * 0.055, -0.5, 0.5);
    const yaw = tumbling ? 0 : THREE.MathUtils.clamp(moth.vx * 0.09, -0.65, 0.65);
    const pitch = tumbling ? 0 : THREE.MathUtils.clamp(-moth.vy * 0.045, -0.35, 0.35);
    this.body.rotation.z += (roll - this.body.rotation.z) * ease;
    this.body.rotation.y += (yaw - this.body.rotation.y) * ease;
    this.body.rotation.x += (pitch - this.body.rotation.x) * ease;
    this.group.rotation.z = this.spin;

    // Wings: a quick flutter, and one enormous beat for a flap.
    this.beat += dt * (34 + Math.min(22, speed * 2.5));
    this.flapTime = Math.min(1, this.flapTime + dt / 0.38);
    const big = Math.sin(this.flapTime * Math.PI * 2) * (1 - this.flapTime);
    for (const { pivot, side, lag } of this.wings) {
      const flutter = tumbling ? 0.9 : 0.35 + 0.42 * Math.sin(this.beat - lag);
      const open = this.flapTime < 1 ? 0.2 - big * 1.15 : flutter;
      pivot.rotation.y = side * open;
      pivot.rotation.z = side * (tumbling ? -0.5 : big * -0.45);
    }
    const stretch = 1 + big * 0.16;
    this.body.scale.set(1 / Math.sqrt(stretch), stretch, 1 / Math.sqrt(stretch));

    // Eyes go to whichever flame has a hold.
    let lookX = THREE.MathUtils.clamp(moth.vx * 0.12, -1, 1);
    let lookY = THREE.MathUtils.clamp(moth.vy * 0.12, -1, 1);
    if (target) {
      const dx = target.x - x;
      const dy = target.y - y;
      const d = Math.hypot(dx, dy) || 1;
      lookX = dx / d;
      lookY = dy / d;
    }
    this.look.x += (lookX - this.look.x) * ease;
    this.look.y += (lookY - this.look.y) * ease;
    // Pupils slide over the round front of the eye.
    for (const { mesh: pupil, radius, roam } of this.pupils) {
      const px = this.look.x * roam;
      const py = this.look.y * roam;
      pupil.position.set(px, py, Math.sqrt(Math.max(0, radius * radius - px * px - py * py)) * 0.97);
      pupil.rotation.set(-py / radius, px / radius, 0);
    }
    this.head.rotation.y = this.look.x * 0.22;
    this.head.rotation.x = -this.look.y * 0.14;
    this.antennae.forEach((a, i) => {
      a.rotation.z = Math.sin(time * 5 + i * 1.7) * 0.05 - moth.vx * 0.025;
    });

    this.soot = Math.max(0, this.soot - dt / 5);
    for (const { material, clean } of this.sootable) material.color.copy(clean).lerp(SOOT, Math.min(0.85, this.soot * 1.3));
  }
}
