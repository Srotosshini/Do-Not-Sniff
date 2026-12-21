import * as THREE from 'three';
import type { Candle, Moth } from '../game/world';
import { ball, box, matte, mesh, pill, puffy } from './shapes';

const FUR = '#e2c79c';
const FUR_LIGHT = '#fbeccb';
const SOOT = new THREE.Color('#2b2326');

/**
 * The employee. Built from separate groups (moustache, brows, pupils, arms) so
 * the comedy animations in step 3 have something to grab.
 */
export class MothView {
  readonly group = new THREE.Group();
  private readonly body = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly wings: { pivot: THREE.Group; side: number; lower: boolean }[] = [];
  private readonly pupils: THREE.Mesh[] = [];
  private readonly antennae: THREE.Group[] = [];
  private readonly sootable: { material: THREE.MeshStandardMaterial; clean: THREE.Color }[] = [];

  private beat = 0;
  private flapTime = 1;
  private soot = 0;
  private spin = 0;
  private spinSpeed = 0;
  private readonly look = new THREE.Vector2();

  constructor() {
    const fur = this.fur(FUR);
    const light = this.fur(FUR_LIGHT);
    const stripe = this.fur('#a9794f');

    // Abdomen, with stripes showing below the apron.
    this.body.add(
      ball(0.42, fur, { at: [0, -0.2, 0], scale: [1, 1.22, 0.92], cast: true }),
      mesh(new THREE.TorusGeometry(0.3, 0.06, 10, 28), stripe, { at: [0, -0.52, 0], rotate: [Math.PI / 2, 0, 0] }),
    );
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      this.body.add(ball(0.155, light, { at: [Math.sin(a) * 0.27, 0.23, Math.cos(a) * 0.24], cast: true }));
    }

    this.body.add(this.apron());

    for (const side of [-1, 1]) {
      this.body.add(
        pill(0.065, 0.24, stripe, { at: [side * 0.42, -0.06, 0.18], rotate: [0.35, 0, side * 0.75], cast: true }),
        pill(0.07, 0.1, stripe, { at: [side * 0.17, -0.76, 0.06], rotate: [0.2, 0, side * 0.15], cast: true }),
      );
      this.addWing(side, false);
      this.addWing(side, true);
    }

    this.buildHead(fur);
    this.body.add(this.head);
    this.group.add(this.body);
  }

  private fur(color: string): THREE.MeshStandardMaterial {
    const material = matte(color, { roughness: 1 });
    this.sootable.push({ material, clean: material.color.clone() });
    return material;
  }

  private apron(): THREE.Group {
    const g = new THREE.Group();
    const cloth = matte('#2f8f7a', { side: THREE.DoubleSide });
    const trim = matte('#f6ead2');
    // A curved front panel that hugs the belly. Phi is centred on +z.
    const panel = (r: number, spread: number, top: number, bottom: number) =>
      new THREE.SphereGeometry(r, 24, 14, Math.PI / 2 - spread, spread * 2, top, bottom - top);
    g.add(
      mesh(panel(0.455, 1.15, 1.35, 2.45), cloth, { at: [0, -0.2, 0], scale: [1, 1.22, 0.95], cast: true }),
      mesh(panel(0.455, 0.62, 0.75, 1.5), cloth, { at: [0, -0.2, 0], scale: [1, 1.22, 0.95] }),
      box(0.3, 0.17, 0.04, trim, { at: [0, -0.33, 0.44], rotate: [0.12, 0, 0], round: 0.03 }),
    );
    for (const side of [-1, 1]) {
      g.add(
        pill(0.028, 0.2, trim, { at: [side * 0.2, 0.16, 0.36], rotate: [-0.35, 0, side * 0.28] }),
        // Bow at the back, peeking out at the sides.
        pill(0.05, 0.12, trim, { at: [side * 0.45, -0.24, -0.1], rotate: [0, 0, side * 1.1] }),
      );
    }
    return g;
  }

  private addWing(side: number, lower: boolean): void {
    const shape = new THREE.Shape();
    if (lower) {
      shape.moveTo(0, 0.08);
      shape.bezierCurveTo(0.35, 0.16, 0.86, 0.02, 0.82, -0.34);
      shape.bezierCurveTo(0.78, -0.72, 0.34, -0.72, 0.2, -0.42);
      shape.bezierCurveTo(0.12, -0.24, 0.03, -0.12, 0, 0.08);
    } else {
      shape.moveTo(0, -0.1);
      shape.bezierCurveTo(0.12, 0.42, 0.62, 0.86, 1.12, 0.82);
      shape.bezierCurveTo(1.44, 0.78, 1.36, 0.3, 1.14, 0.04);
      shape.bezierCurveTo(0.9, -0.24, 0.36, -0.3, 0, -0.1);
    }
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.16, lower ? -0.06 : 0.1, -0.22 - (lower ? 0.06 : 0));
    const flip = new THREE.Group();
    flip.scale.x = side;
    // Mirroring turns faces inside out, so these materials show both sides.
    const base = this.fur(lower ? '#c79f73' : '#d9b98a');
    const mark = this.fur('#8a5a4a');
    const spot = this.fur('#f7e2b4');
    for (const m of [base, mark, spot]) m.side = THREE.DoubleSide;
    flip.add(mesh(puffy(shape, 0.02, 0.045), base, { cast: true }));
    const [x, y, r] = lower ? [0.5, -0.3, 0.13] : [0.96, 0.42, 0.18];
    flip.add(
      ball(r, mark, { at: [x, y, 0.03], scale: [1, 1, 0.3] }),
      ball(r * 0.55, spot, { at: [x, y, 0.07], scale: [1, 1, 0.3] }),
    );
    if (!lower) flip.add(ball(0.09, mark, { at: [0.5, 0.2, 0.035], scale: [1.5, 0.8, 0.3] }));
    pivot.add(flip);
    this.body.add(pivot);
    this.wings.push({ pivot, side, lower });
  }

  private buildHead(fur: THREE.MeshStandardMaterial): void {
    this.head.position.set(0, 0.56, 0.06);
    this.head.add(ball(0.37, fur, { scale: [1.08, 0.94, 0.95], cast: true }));

    const white = matte('#fffdf5', { roughness: 0.3, emissive: '#fff6e0', emissiveIntensity: 0.22 });
    const black = matte('#17121a', { roughness: 0.15 });
    const brown = matte('#4a2c22');
    for (const side of [-1, 1]) {
      const eye = new THREE.Group();
      eye.position.set(side * 0.165, 0.07, 0.25);
      const pupil = ball(0.085, black, { at: [0, 0, 0.135], scale: [1, 1, 0.45], receive: false });
      pupil.add(ball(0.026, new THREE.MeshBasicMaterial({ color: '#ffffff' }), { at: [0.028, 0.034, 0.07], receive: false }));
      eye.add(ball(0.17, white, { cast: false, receive: false }), pupil);
      this.pupils.push(pupil);
      this.head.add(
        eye,
        pill(0.028, 0.13, brown, { at: [side * 0.18, 0.3, 0.27], rotate: [0, 0, Math.PI / 2 - side * 0.28] }),
      );
      this.head.add(this.antenna(side));
    }

    this.head.add(this.moustache());
  }

  /** Obviously not real. Its origin is the left tip, which is where it will peel from. */
  private moustache(): THREE.Group {
    const half = new THREE.Shape();
    half.moveTo(0, 0.05);
    half.bezierCurveTo(0.1, 0.12, 0.2, 0.06, 0.27, -0.01);
    half.bezierCurveTo(0.32, -0.05, 0.38, -0.02, 0.39, 0.06);
    half.bezierCurveTo(0.46, -0.06, 0.4, -0.15, 0.28, -0.15);
    half.bezierCurveTo(0.16, -0.15, 0.06, -0.12, 0, -0.03);
    const hair = matte('#3a211b', { roughness: 0.7, side: THREE.DoubleSide });
    const geometry = puffy(half, 0.03, 0.025);
    const g = new THREE.Group();
    g.position.set(-0.4, -0.19, 0.36);
    const right = mesh(geometry, hair, { at: [0.4, 0, 0] });
    const left = mesh(geometry, hair, { at: [0.4, 0, 0], scale: [-1, 1, 1] });
    g.add(right, left);
    return g;
  }

  private antenna(side: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(side * 0.13, 0.28, 0.05);
    const curve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(side * 0.06, 0.32, 0),
      new THREE.Vector3(side * 0.38, 0.5, 0),
    );
    const material = this.fur('#8a5a4a');
    g.add(mesh(new THREE.TubeGeometry(curve, 16, 0.024, 8), material));
    for (let i = 3; i <= 9; i++) {
      const p = curve.getPoint(i / 9);
      const long = 0.16 * Math.sin((i / 10) * Math.PI) + 0.05;
      const along = curve.getTangent(i / 9);
      const angle = Math.atan2(along.y, along.x);
      for (const out of [-1, 1])
        g.add(
          pill(0.014, long, material, {
            at: [p.x + Math.cos(angle + out * 1.05) * long * 0.5, p.y + Math.sin(angle + out * 1.05) * long * 0.5, 0],
            rotate: [0, 0, angle + out * 1.05 - Math.PI / 2],
          }),
        );
    }
    this.antennae.push(g);
    return g;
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
    for (const { pivot, side, lower } of this.wings) {
      const flutter = tumbling ? 0.9 : 0.35 + 0.42 * Math.sin(this.beat - (lower ? 0.7 : 0));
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
    for (const pupil of this.pupils) {
      pupil.position.x = this.look.x * 0.075;
      pupil.position.y = this.look.y * 0.075;
      pupil.position.z = 0.135 - 0.03 * this.look.length();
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
