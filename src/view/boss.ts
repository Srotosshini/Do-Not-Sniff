import * as THREE from 'three';
import { tuning } from '../config';
import type { Boss } from '../game/boss';
import type { World } from '../game/world';
import * as art from './bossArt';
import { card } from './paint';
import { candleWarmth, puppetPart, type Part } from './puppet';
import { note } from './tillArt';

/** Just behind the desk. The desk hides him from the waist down. */
const AT = { x: 5.75, y: 2.02, z: -2.3 };
const SCALE = 0.97;
/** Where he appears from the moth's plane, for candlelight. */
const SEEN = { x: 5.1, y: 3.5 };

const DARK = new THREE.Color(0.46, 0.52, 0.76);
const WARM = new THREE.Color(1.02, 0.94, 0.84);
const LAMP = new THREE.Color(1.12, 1.04, 0.9);

const LIDS = [0.3, 0.42, 0.62, 1];

interface Pose {
  lean: number;
  head: number;
  /** Eyestalks, back and front, turned from straight up. */
  stalks: [number, number];
  look: [number, number];
  lid: number;
  arm: number;
}

const WRITING: Pose = { lean: -0.24, head: -0.3, stalks: [-0.1, -0.52], look: [0.05, -0.06], lid: 2, arm: 0.24 };
const LISTENING: Pose = { lean: -0.05, head: 0.06, stalks: [0.2, -0.16], look: [-0.05, 0.02], lid: 0, arm: 0.05 };
const LOOKING: Pose = { lean: 0.03, head: 0.06, stalks: [0.26, -0.34], look: [0, 0], lid: 1, arm: 0 };

/** Moves towards a target and overshoots a little, like something soft on a stick. */
class Spring {
  private speed = 0;
  constructor(public value: number, private readonly stiff: number, private readonly damp: number) {}
  step(target: number, dt: number): number {
    // Small steps keep it steady when a frame is long.
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.speed += ((target - this.value) * this.stiff - this.speed * this.damp) * h;
      this.value += this.speed * h;
    }
    return this.value;
  }
}

export class BossView {
  readonly group = new THREE.Group();
  /** 1 with his desk lamp on, which is while he is turned round. */
  lamp = 0;

  private readonly puppet = new THREE.Group();
  private readonly shell: Part;
  private readonly torso = new THREE.Group();
  private readonly head = new THREE.Group();
  private readonly arm: Part;
  private readonly eyes: { stalk: THREE.Group; upright: THREE.Group; pupil: Part; lids: Part[]; bend: Spring }[] = [];
  private readonly materials: THREE.MeshBasicMaterial[] = [];
  private readonly lean = new Spring(WRITING.lean, 90, 13);
  private readonly nod = new Spring(WRITING.head, 110, 12);
  private readonly elbow = new Spring(WRITING.arm, 120, 16);
  private readonly look = new THREE.Vector2(...WRITING.look);
  private readonly tone = new THREE.Color();
  private warmth = 0;
  private blinkIn = 3;

  private readonly notes: { mesh: Part; age: number; x: number; y: number; vy: number; dropped: boolean }[] = [];
  private noteIn = 0;

  constructor() {
    const part = (picture: ReturnType<typeof card>, order: number, shadow = false) => {
      const m = puppetPart(picture, order, { shadow });
      this.materials.push(m.material);
      return m;
    };
    this.shell = part(card([-1.22, -1.22, 1.22, 1.22], art.shell, { detail: 230 }), 5.1, true);
    this.shell.position.set(-0.6, 1.0, 0);
    const body = part(card([-0.8, -0.85, 1.1, 1.55], art.body, { detail: 230 }), 5.2, true);
    this.head.position.set(0.4, 1.3, 0);
    const stalkCard = card([-0.15, -0.15, 0.15, 0.52], art.stalk, { detail: 230 });
    const ballCard = card([-0.24, -0.24, 0.24, 0.24], art.eyeball);
    const pupilCard = card([-0.12, -0.12, 0.12, 0.12], art.pupil);
    const lidCards = LIDS.map((closed) => card([-0.26, -0.26, 0.26, 0.26], (c) => art.lid(c, closed)));
    [[0.0, 0.4], [0.36, 0.42]].forEach(([x, y], i) => {
      const stalk = new THREE.Group();
      stalk.position.set(x, y, 0);
      const upright = new THREE.Group();
      upright.position.y = art.STALK;
      const pupil = part(pupilCard, 5.5);
      const lids = lidCards.map((c) => part(c, 5.6));
      upright.add(part(ballCard, 5.4), pupil, ...lids);
      stalk.add(part(stalkCard, 5.25), upright);
      this.head.add(stalk);
      this.eyes.push({ stalk, upright, pupil, lids, bend: new Spring(WRITING.stalks[i], 130, 9) });
    });
    this.head.add(part(card([-0.55, -0.48, 0.92, 0.62], art.head, { detail: 230 }), 5.3, true));
    this.arm = part(card([-0.32, -0.7, 1.35, 0.62], art.arm, { detail: 230 }), 5.7);
    this.arm.position.set(0.12, 0.62, 0);
    this.torso.add(body, this.head, this.arm);
    this.puppet.add(this.shell, this.torso);
    this.puppet.position.set(AT.x, AT.y, AT.z);
    this.group.add(this.puppet);

    for (let i = 0; i < 6; i++) {
      const mesh = puppetPart(card([-0.36, -0.36, 0.36, 0.36], (c) => note(c, i % 2 === 0), { detail: 200 }), 8, { onTop: true });
      mesh.visible = false;
      this.group.add(mesh);
      this.notes.push({ mesh, age: 9, x: 0, y: 0, vy: 0, dropped: false });
    }
  }

  update(world: World, humming: boolean, x: number, y: number, time: number, dt: number): void {
    const { boss } = world;
    // A strike sends him back to the desk, but not until the pause is over.
    const glaring = world.paused > 0;
    const pose = glaring || boss.phase === 'looking' || boss.phase === 'turning' ? LOOKING : boss.phase === 'quiet' ? LISTENING : WRITING;
    const face = this.facing(boss, glaring);
    const working = pose === WRITING && humming;
    const beat = working ? Math.sin(time * 4.2) : 0;

    // Paper has no thickness, so turning is a flip. Never quite edge-on, or he would vanish.
    this.puppet.scale.set(SCALE * (Math.abs(face) < 0.06 ? 0.06 : face), SCALE * (1 + beat * 0.006), SCALE);
    this.torso.rotation.z = this.lean.step(pose.lean, dt) + beat * 0.012;
    this.head.rotation.z = this.nod.step(pose.head + (glaring ? -0.1 : 0), dt) + beat * 0.035;
    this.shell.rotation.z = this.lean.value * 0.35 + beat * 0.012;
    // The nib runs along a line and jumps back to the start of the next.
    const nib = working ? (time * 0.55) % 1 : 0;
    this.arm.rotation.z = this.elbow.step(pose.arm, dt) + (working ? Math.sin(time * 21) * 0.022 : 0);
    this.arm.position.x = 0.12 + (working ? nib * 0.1 : 0);

    this.blinkIn -= dt;
    if (this.blinkIn < -0.16) this.blinkIn = 2.4 + Math.random() * 3.6;
    const lid = this.blinkIn < 0 && !glaring ? 3 : glaring ? 2 : pose.lid;
    this.eyes.forEach(({ stalk, upright, lids, bend }, i) => {
      stalk.rotation.z = bend.step(pose.stalks[i], dt) + beat * 0.05 * (i ? 1 : -1) + Math.sin(time * 1.3 + i * 2) * 0.015;
      upright.rotation.z = -(stalk.rotation.z + this.head.rotation.z + this.torso.rotation.z);
      lids.forEach((m, k) => (m.visible = k === lid));
    });
    let to = pose.look;
    if (pose === LOOKING) {
      const dx = (x - SEEN.x) * Math.sign(face);
      const dy = y - SEEN.y - 0.6;
      const d = Math.hypot(dx, dy) || 1;
      to = [(dx / d) * 0.075, (dy / d) * 0.05 - 0.012];
    }
    const ease = 1 - Math.exp(-14 * dt);
    this.look.x += (to[0] - this.look.x) * ease;
    this.look.y += (to[1] - this.look.y) * ease;
    for (const { pupil } of this.eyes) pupil.position.set(this.look.x, this.look.y, 0);

    const lit = glaring || boss.phase === 'looking' || (boss.phase === 'turning' && face < 0);
    this.lamp += ((lit ? 1 : 0) - this.lamp) * (1 - Math.exp(-(lit ? 26 : 9) * dt));
    this.warmth += (candleWarmth(world.candles, SEEN.x, SEEN.y) - this.warmth) * (1 - Math.exp(-5 * dt));
    this.tone.copy(DARK).lerp(WARM, this.warmth).lerp(LAMP, this.lamp * 0.85);
    for (const m of this.materials) m.color.copy(this.tone);

    this.sing(working, face, dt);
  }

  /** 1 faces his desk, -1 faces the shop. */
  private facing(boss: Boss, glaring: boolean): number {
    if (glaring || boss.phase === 'looking') return -1;
    if (boss.phase !== 'turning' && boss.phase !== 'returning') return 1;
    const share = Math.min(1, Math.max(0, 1 - boss.left / Math.max(0.01, tuning.boss.turnTime)));
    // Slow to start, as anyone would be by this hour.
    const turned = -Math.cos(Math.PI * share ** 1.5);
    return boss.phase === 'turning' ? -turned : turned;
  }

  /** Notes drift up while he hums. The moment he stops, they fall. */
  private sing(working: boolean, face: number, dt: number): void {
    this.noteIn -= dt;
    if (working && this.noteIn <= 0) {
      this.noteIn = 0.95;
      const n = this.notes.reduce((a, b) => (b.age > a.age ? b : a));
      Object.assign(n, { age: 0, x: SEEN.x + 1.25 * face + Math.random() * 0.35, y: SEEN.y + 0.2, vy: 0.85, dropped: false });
    }
    for (const n of this.notes) {
      n.age += dt;
      if (!working && !n.dropped && n.age < 2.6) {
        n.dropped = true;
        n.age = 0;
        n.vy = 0;
      }
      if (n.dropped) n.vy -= 16 * dt;
      n.y += n.vy * dt;
      const life = n.dropped ? 0.7 : 2.6;
      n.mesh.visible = n.age < life;
      if (!n.mesh.visible) continue;
      const v = n.age / life;
      n.mesh.position.set(n.x + (n.dropped ? 0 : Math.sin(n.age * 3) * 0.14 + v * 0.55), n.y, 0);
      n.mesh.rotation.z = n.dropped ? n.age * 3 : Math.sin(n.age * 3.4) * 0.22;
      n.mesh.scale.setScalar(0.75 + 0.25 * Math.min(1, n.age * 5));
      n.mesh.material.opacity = Math.min(1, n.age * 6 + (n.dropped ? 1 : 0)) * (1 - v ** 3);
    }
  }
}
