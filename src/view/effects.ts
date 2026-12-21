import * as THREE from 'three';
import { ROOM, tuning } from '../config';
import type { World } from '../game/world';
import { look } from './looks';

const PUFFS = 90;

interface Puff {
  at: THREE.Vector3;
  velocity: THREE.Vector3;
  age: number;
  life: number;
  size: number;
  color: THREE.Color;
}

/** Round puffs of smoke and soot, the ring of a flap's gust, and the debug ranges. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly puffs: Puff[] = [];
  private readonly mesh: THREE.InstancedMesh;
  private readonly matrix = new THREE.Matrix4();
  private readonly gust: THREE.Mesh<THREE.TorusGeometry, THREE.MeshBasicMaterial>;
  private gustAge = 1;
  private readonly ranges = new THREE.Group();
  private readonly circles: { glow: THREE.LineLoop; touch: THREE.LineLoop }[] = [];
  private readonly gustCircle: THREE.LineLoop;

  constructor() {
    this.mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 10), look().finish === 'ink' ? new THREE.MeshBasicMaterial() : new THREE.MeshStandardMaterial({ roughness: 1 }), PUFFS);
    this.mesh.frustumCulled = false;
    for (let i = 0; i < PUFFS; i++) this.mesh.setColorAt(i, new THREE.Color('#ffffff'));

    this.gust = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.03, 8, 56),
      new THREE.MeshBasicMaterial({ color: look().page.text, transparent: true, depthWrite: false }),
    );
    this.gust.visible = false;

    for (let i = 0; i < ROOM.candles; i++) {
      const pair = { glow: circle('#ffd23f'), touch: circle('#ff4b3e') };
      this.circles.push(pair);
      this.ranges.add(pair.glow, pair.touch);
    }
    this.gustCircle = circle('#6fd3ff');
    this.ranges.add(this.gustCircle);
    this.ranges.visible = false;

    this.group.add(this.mesh, this.gust, this.ranges);
  }

  get showRanges(): boolean {
    return this.ranges.visible;
  }
  set showRanges(on: boolean) {
    this.ranges.visible = on;
  }

  puff(at: THREE.Vector3, velocity: THREE.Vector3, size: number, life: number, color: string): void {
    if (this.puffs.length >= PUFFS) this.puffs.shift();
    this.puffs.push({ at: at.clone(), velocity, age: 0, life, size, color: new THREE.Color(color) });
  }

  smoke(at: THREE.Vector3, count = 6): void {
    for (let i = 0; i < count; i++) {
      this.puff(
        at,
        new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.7 + Math.random() * 0.9, (Math.random() - 0.5) * 0.4),
        0.08 + Math.random() * 0.1,
        0.8 + Math.random() * 0.7,
        look().smoke,
      );
    }
  }

  burst(x: number, y: number): void {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const speed = 2 + Math.random() * 2.5;
      this.puff(
        new THREE.Vector3(x, y, 0.3),
        new THREE.Vector3(Math.cos(a) * speed, Math.sin(a) * speed, 0.4),
        0.12 + Math.random() * 0.14,
        0.45 + Math.random() * 0.35,
        i % 3 ? '#3f363b' : look().flame.outer,
      );
    }
  }

  blow(x: number, y: number): void {
    this.gust.position.set(x, y, 0.1);
    this.gustAge = 0;
  }

  update(world: World, x: number, y: number, dt: number): void {
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const p = this.puffs[i];
      p.age += dt;
      if (p.age >= p.life) {
        this.puffs.splice(i, 1);
        continue;
      }
      p.at.addScaledVector(p.velocity, dt);
      p.velocity.multiplyScalar(Math.exp(-1.6 * dt));
    }
    this.puffs.forEach((p, i) => {
      const v = p.age / p.life;
      const size = p.size * Math.sin(Math.PI * Math.min(1, 0.25 + v * 0.75)) * 1.2;
      this.matrix.makeScale(size, size, size).setPosition(p.at);
      this.mesh.setMatrixAt(i, this.matrix);
      this.mesh.setColorAt(i, p.color);
    });
    this.mesh.count = this.puffs.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;

    // The ring stops exactly at the blow-out radius.
    this.gustAge = Math.min(1, this.gustAge + dt / 0.32);
    this.gust.visible = this.gustAge < 1;
    this.gust.scale.setScalar(tuning.flap.gustRadius * (1 - (1 - this.gustAge) ** 3));
    this.gust.material.opacity = 0.65 * (1 - this.gustAge);

    if (!this.ranges.visible) return;
    world.candles.forEach((c, i) => {
      const { glow, touch } = this.circles[i];
      glow.visible = touch.visible = c.lit;
      glow.position.set(c.x, c.y, 0);
      touch.position.set(c.x, c.y, 0);
      glow.scale.setScalar(tuning.flame.range);
      touch.scale.setScalar(tuning.flame.touchRadius);
    });
    this.gustCircle.position.set(x, y, 0);
    this.gustCircle.scale.setScalar(tuning.flap.gustRadius);
  }
}

function circle(color: string): THREE.LineLoop {
  const points = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  });
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true }),
  );
  line.renderOrder = 10;
  return line;
}
