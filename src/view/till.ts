import * as THREE from 'three';
import { tuning } from '../config';
import type { World } from '../game/world';
import { card } from './paint';
import { candleWarmth, puppetPart, type Part } from './puppet';
import { matte, rod, turned } from './shapes';
import { lineUp } from './stage';
import { CUSTOMERS, taper } from './tillArt';

const RING_FRAGMENT = `
  varying vec2 vUv;
  uniform vec3 color; uniform float share, strength, fill;
  void main() {
    vec2 p = (vUv - 0.5) * 2.4;
    float r = length(p);
    // Starts at the top and runs clockwise.
    float turn = fract(atan(p.x, p.y) / 6.28318 + 1.0);
    float on = 1.0 - smoothstep(share - 0.004, share + 0.004, turn);
    float line = exp(-pow((r - 1.0) / 0.022, 2.0));
    float glow = exp(-pow((r - 1.0) / 0.09, 2.0)) * 0.4;
    float inside = smoothstep(1.0, 0.2, r) * fill * 0.34;
    float a = ((line + glow) * mix(0.16, 1.0, on) + inside) * strength;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, 0.0);
  }`;

const PATIENCE = new THREE.Color('#ffc061');
const DANGER = new THREE.Color('#ff5a48');
const SAFE = new THREE.Color('#ffe7b4');

const BELL = lineUp(-6.95, 6.55, -1.3);
const STAND = lineUp(-5.0, 0.12, 0.7);

/** Everything about the till that moves: the ring that calls the moth, the bell and the customers. */
export class TillView {
  readonly group = new THREE.Group();
  private readonly ring: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly bell = new THREE.Group();
  private swing = 0;
  private swingSpeed = 0;

  private readonly people: { body: Part; group: THREE.Group }[];
  private readonly candle: Part;
  private who = 0;
  private x = -4.6;
  private state: 'away' | 'here' | 'pleased' | 'cross' = 'away';
  private paid = false;
  private steps = 0;
  private hop = 0;

  constructor() {
    this.ring = new THREE.Mesh(
      new THREE.PlaneGeometry(2.4, 2.4),
      new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: RING_FRAGMENT,
        uniforms: { color: { value: new THREE.Color() }, share: { value: 1 }, strength: { value: 0 }, fill: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneFactor,
      }),
    );
    this.ring.renderOrder = 9.8;

    const brass = matte('#c4924c', { roughness: 0.28, metalness: 0.7, emissive: '#5c3814', emissiveIntensity: 0.5 });
    const iron = matte('#1b2133', { roughness: 0.45, metalness: 0.6 });
    this.bell.position.copy(BELL);
    this.bell.add(
      rod([[0, 0, 0], [0, -0.1, 0], [0, -0.2, 0]], 0.014, iron),
      turned([[0.3, -0.62], [0.29, -0.58], [0.21, -0.46], [0.17, -0.3], [0.1, -0.21], [0, -0.18]], brass, { cast: true }),
      turned([[0, -0.74], [0.05, -0.71], [0.05, -0.66], [0, -0.62]], brass),
    );
    const bracket = rod([[-1.0, 0.1, 0], [-0.6, 0.18, 0], [-0.2, 0.2, 0], [0, 0.12, 0], [0.02, 0.02, 0]], 0.03, iron, { cast: true });
    bracket.position.copy(BELL);

    this.people = CUSTOMERS.map((draw) => {
      const body = puppetPart(card([-1.15, -0.1, 1.15, 2.5], draw, { detail: 230 }), 9.4);
      const group = new THREE.Group();
      group.add(body);
      group.visible = false;
      return { body, group };
    });
    this.candle = puppetPart(card([-0.36, -0.34, 0.36, 0.68], taper, { detail: 230 }), 9.5);
    this.candle.position.set(-0.78, 1.05, 0.02);
    this.group.add(this.ring, this.bell, bracket, ...this.people.map((p) => p.group));
  }

  reset(): void {
    this.state = 'away';
    this.x = -4.6;
  }

  /** The bell goes, and somebody walks in. */
  arrive(): void {
    this.swingSpeed = 13;
    this.who = (this.who + 1) % this.people.length;
    this.state = 'here';
    this.paid = false;
    this.x = -4.6;
    this.candle.removeFromParent();
  }

  served(): void {
    this.paid = true;
  }

  walkedOut(): void {
    this.state = 'cross';
  }

  update(world: World, time: number, dt: number): void {
    const { boss, customer } = world;
    const playing = !world.result;
    this.swingSpeed += (-this.swing * 95 - this.swingSpeed * 2.1) * dt;
    this.swing += this.swingSpeed * dt;
    this.bell.rotation.z = this.swing;

    // Danger outranks a customer: the ring says what matters most right now.
    const alarm = playing && (boss.phase === 'quiet' || boss.phase === 'turning' || boss.phase === 'looking');
    const calling = playing && customer.waiting;
    const u = this.ring.material.uniforms;
    const ease = 1 - Math.exp(-12 * dt);
    const pulse = 0.75 + 0.25 * Math.sin(time * 13);
    const strength = alarm ? (world.atTill ? 0.8 : pulse) : calling ? 0.95 : 0;
    u.strength.value += (strength - u.strength.value) * ease;
    u.fill.value += ((alarm && world.atTill ? 1 : 0) - u.fill.value) * ease;
    if (alarm) (u.color.value as THREE.Color).lerp(world.atTill ? SAFE : DANGER, ease);
    else if (calling) (u.color.value as THREE.Color).lerp(PATIENCE, ease);
    if (alarm || calling) u.share.value = calling && !(alarm && world.atTill) ? customer.left / Math.max(0.01, tuning.customer.patience) : 1;
    this.ring.position.set(tuning.till.x, tuning.till.y, 0);
    this.ring.scale.setScalar(tuning.till.reach);

    // The customer walks in from the left, waits, and leaves the same way. One served
    // straight away still comes in to collect.
    if (this.paid && this.state === 'here' && this.x === 0) {
      this.state = 'pleased';
      this.hop = 1;
      this.people[this.who].group.add(this.candle);
    }
    const speed = this.state === 'here' ? 4.6 : this.state === 'cross' ? 6 : 3.4;
    const target = this.state === 'here' ? 0 : -4.6;
    const before = this.x;
    if (this.hop <= 0 || this.state !== 'pleased') this.x += Math.sign(target - this.x) * Math.min(Math.abs(target - this.x), speed * dt);
    const walking = this.x !== before;
    this.steps = walking ? this.steps + dt * speed * 2.4 : 0;
    this.hop = Math.max(0, this.hop - dt * 1.7);
    const impatient = this.state === 'here' && !walking && !this.paid ? 1 - customer.left / Math.max(0.01, tuning.customer.patience) : 0;
    this.people.forEach(({ body, group }, i) => {
      group.visible = i === this.who && this.x > -4.5;
      if (!group.visible) return;
      const bounce = Math.abs(Math.sin(this.steps)) * 0.12 + Math.abs(Math.sin(this.hop * Math.PI * 2)) * 0.28;
      group.position.set(STAND.x + this.x, STAND.y + bounce, STAND.z);
      group.rotation.z = Math.sin(this.steps) * 0.05 + Math.sin(time * (5 + impatient * 14)) * 0.035 * impatient;
      const warm = candleWarmth(world.candles, -5 + this.x, 1.6);
      body.material.color.setRGB(0.72 + warm * 0.4, 0.78 + warm * 0.26, 0.98);
    });
  }
}
