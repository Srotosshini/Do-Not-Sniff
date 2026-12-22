import * as THREE from 'three';
import { ROOM } from '../config';
import type { World } from '../game/world';
import { card } from './paint';

const MOTES = 130;
const MOST = 420;

interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  grow: number;
  r: number;
  g: number;
  b: number;
  alpha: number;
  /** 1 glows, 0 covers. */
  shine: number;
  curl: number;
}

const VERTEX = `
  attribute float size; attribute vec4 tint; attribute float shine;
  uniform float pixels;
  varying vec4 vTint; varying float vShine;
  void main() {
    vTint = tint; vShine = shine;
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = size * pixels / -p.z;
    gl_Position = projectionMatrix * p;
  }`;
const FRAGMENT = `
  varying vec4 vTint; varying float vShine;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float a = vTint.a * pow(max(0.0, 1.0 - d), 1.6);
    gl_FragColor = vec4(vTint.rgb, 1.0);
    #include <colorspace_fragment>
    gl_FragColor = vec4(gl_FragColor.rgb * a, a * (1.0 - vShine));
  }`;

/** Drifting dust, smoke, embers and wing dust, the ring of a gust, and the debug ranges. */
export class Effects {
  readonly group = new THREE.Group();
  private readonly particles: Particle[] = [];
  private readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private readonly gust: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private gustAge = 1;
  private readonly ranges = new THREE.Group();
  private readonly circles: { glow: THREE.LineLoop; touch: THREE.LineLoop }[] = [];
  private readonly gustCircle: THREE.LineLoop;
  private readonly motes: { x: number; y: number; z: number; phase: number; size: number }[] = [];

  constructor() {
    for (let i = 0; i < MOTES; i++)
      this.motes.push({
        x: (Math.random() - 0.5) * 16,
        y: Math.random() * 9,
        z: -2.4 + Math.random() * 3.4,
        phase: Math.random() * 40,
        size: 0.03 + Math.random() ** 3 * 0.1,
      });

    const geometry = new THREE.BufferGeometry();
    const total = MOTES + MOST;
    for (const [name, width] of [['position', 3], ['size', 1], ['tint', 4], ['shine', 1]] as const)
      geometry.setAttribute(name, new THREE.BufferAttribute(new Float32Array(total * width), width).setUsage(THREE.DynamicDrawUsage));
    this.points = new THREE.Points(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader: FRAGMENT,
        uniforms: { pixels: { value: 1000 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.CustomBlending,
        blendSrc: THREE.OneFactor,
        blendDst: THREE.OneMinusSrcAlphaFactor,
      }),
    );
    this.points.frustumCulled = false;
    this.points.renderOrder = 25;

    const ring = card([-1.2, -1.2, 1.2, 1.2], (c) => {
      const g = c.createRadialGradient(0, 0, 0.55, 0, 0, 1.06);
      g.addColorStop(0, 'rgba(200,232,255,0)');
      g.addColorStop(0.75, 'rgba(210,236,255,0.28)');
      g.addColorStop(0.9, 'rgba(240,250,255,0.9)');
      g.addColorStop(1, 'rgba(210,236,255,0)');
      c.fillStyle = g;
      c.fillRect(-1.2, -1.2, 2.4, 2.4);
    }, { detail: 200 });
    this.gust = new THREE.Mesh(
      ring.geometry,
      new THREE.MeshBasicMaterial({ map: ring.texture, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, toneMapped: false }),
    );
    this.gust.renderOrder = 24;
    this.gust.visible = false;

    for (let i = 0; i < ROOM.candles; i++) {
      const pair = { glow: circle('#ffd23f'), touch: circle('#ff4b3e') };
      this.circles.push(pair);
      this.ranges.add(pair.glow, pair.touch);
    }
    this.gustCircle = circle('#6fd3ff');
    this.ranges.add(this.gustCircle);
    this.ranges.visible = false;
    this.group.add(this.points, this.gust, this.ranges);
  }

  set showRanges(on: boolean) {
    this.ranges.visible = on;
  }

  private add(p: Partial<Particle> & { x: number; y: number }): void {
    if (this.particles.length >= MOST) this.particles.shift();
    this.particles.push({ z: 0.1, vx: 0, vy: 0, age: 0, life: 1, size: 0.1, grow: 0, r: 1, g: 1, b: 1, alpha: 1, shine: 1, curl: 0, ...p });
  }

  /** A thin curl of smoke, called repeatedly while a wick is still warm. */
  smoke(at: THREE.Vector3): void {
    this.add({
      x: at.x, y: at.y, z: at.z + 0.1,
      vx: (Math.random() - 0.5) * 0.12, vy: 0.75 + Math.random() * 0.25,
      life: 2.2 + Math.random(), size: 0.1, grow: 0.3,
      r: 0.55, g: 0.66, b: 0.85, alpha: 0.2, shine: 0.3, curl: 0.5 + Math.random() * 0.5,
    });
  }

  /** Embers and soot from a singe. */
  burst(x: number, y: number): void {
    for (let i = 0; i < 46; i++) {
      const a = Math.random() * Math.PI * 2;
      const speed = 1 + Math.random() * 5;
      const hot = i % 4 > 0;
      this.add({
        x, y, z: 0.2,
        vx: Math.cos(a) * speed, vy: Math.sin(a) * speed + 1,
        life: 0.5 + Math.random() * 0.9, size: hot ? 0.07 + Math.random() * 0.1 : 0.5, grow: hot ? -0.04 : 0.5,
        ...(hot ? { r: 1, g: 0.42, b: 0.12, alpha: 1, shine: 1 } : { r: 0.02, g: 0.02, b: 0.04, alpha: 0.5, shine: 0 }),
      });
    }
  }

  /** Pale dust off the wings. */
  dust(x: number, y: number, count: number, push = 0.4): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      this.add({
        x: x + Math.cos(a) * Math.random() * 0.8, y: y + Math.sin(a) * Math.random() * 0.6, z: 0.05,
        vx: Math.cos(a) * push * (0.4 + Math.random()), vy: Math.sin(a) * push * (0.4 + Math.random()) - 0.15,
        life: 0.9 + Math.random() * 1.1, size: 0.045 + Math.random() * 0.06,
        r: 0.6, g: 0.95, b: 0.9, alpha: 0.75, shine: 1, curl: 0.3,
      });
    }
  }

  /** A small fountain of change. */
  coins(x: number, y: number): void {
    for (let i = 0; i < 18; i++)
      this.add({
        x: x + (Math.random() - 0.5) * 0.8, y, z: 0.1,
        vx: (Math.random() - 0.5) * 2.4, vy: 2.4 + Math.random() * 2.2,
        life: 0.7 + Math.random() * 0.5, size: 0.08 + Math.random() * 0.08,
        r: 1, g: 0.74, b: 0.32,
      });
  }

  /** Soot trailing from a tumbling moth. */
  soot(x: number, y: number): void {
    this.add({ x, y, z: -0.05, vy: 0.4, life: 0.9, size: 0.45, grow: 0.5, r: 0.03, g: 0.03, b: 0.06, alpha: 0.42, shine: 0 });
    this.add({ x, y, z: 0.1, vx: (Math.random() - 0.5) * 2, vy: Math.random() * 1.5, life: 0.6, size: 0.08, r: 1, g: 0.45, b: 0.14, alpha: 1 });
  }

  /** Whatever the open window lets in. */
  draught(strength: number): void {
    this.add({
      x: -6 + Math.random() * 3, y: 1 + Math.random() * 7.4, z: -0.6 + Math.random() * 1.2,
      vx: 5 + strength * (0.7 + Math.random() * 0.5), vy: -0.5 + Math.random() * 0.7,
      life: 1.5 + Math.random() * 0.7, size: 0.08 + Math.random() * 0.12,
      r: 0.72, g: 0.86, b: 1, alpha: 1, shine: 0.45, curl: 0.4,
    });
  }

  /** What comes out in a sneeze. */
  spray(x: number, y: number): void {
    for (let i = 0; i < 26; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2;
      const speed = 2 + Math.random() * 5;
      this.add({ x, y, z: 0.2, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: 0.35 + Math.random() * 0.4, size: 0.05 + Math.random() * 0.05, r: 0.75, g: 0.92, b: 1, alpha: 0.9 });
    }
  }

  blow(x: number, y: number): void {
    this.gust.position.set(x, y, 0.1);
    this.gustAge = 0;
    this.dust(x, y, 26, 2.6);
  }

  /** `pixels` is how many pixels one unit covers at a distance of one. */
  update(world: World, x: number, y: number, time: number, dt: number, pixels: number): void {
    this.points.material.uniforms.pixels.value = pixels;
    const g = this.points.geometry;
    const position = g.getAttribute('position') as THREE.BufferAttribute;
    const size = g.getAttribute('size') as THREE.BufferAttribute;
    const tint = g.getAttribute('tint') as THREE.BufferAttribute;
    const shine = g.getAttribute('shine') as THREE.BufferAttribute;

    // Dust hanging in the air, brighter where a flame catches it.
    this.motes.forEach((m, i) => {
      const mx = m.x + Math.sin(time * 0.13 + m.phase) * 0.9;
      const my = ((m.y + time * 0.06 + Math.sin(time * 0.31 + m.phase) * 0.2) % 9 + 9) % 9;
      let warm = 0;
      for (const c of world.candles) if (c.lit) warm += Math.max(0, 1 - Math.hypot(c.x - mx, c.y - my) / 2.6);
      warm = Math.min(1, warm);
      const twinkle = 0.55 + 0.45 * Math.sin(time * 0.9 + m.phase * 3);
      position.setXYZ(i, mx, my, m.z);
      size.setX(i, m.size);
      tint.setXYZW(i, 0.45 + warm * 0.55, 0.62 + warm * 0.02, 0.95 - warm * 0.62, (0.3 + warm * 0.6) * twinkle);
      shine.setX(i, 1);
    });

    for (let i = this.particles.length - 1; i >= 0; i--) if ((this.particles[i].age += dt) >= this.particles[i].life) this.particles.splice(i, 1);
    const slow = Math.exp(-1.7 * dt);
    this.particles.forEach((p, k) => {
      const i = MOTES + k;
      const v = p.age / p.life;
      if (p.shine > 0.5 || p.shine === 0) {
        p.vx *= slow;
        p.vy *= slow;
      }
      p.x += (p.vx + Math.sin(p.age * 3.4 + p.curl * 9) * p.curl * 0.34 * v) * dt;
      p.y += p.vy * dt;
      p.size = Math.max(0.01, p.size + p.grow * dt);
      position.setXYZ(i, p.x, p.y, p.z);
      size.setX(i, p.size);
      tint.setXYZW(i, p.r, p.g, p.b, p.alpha * Math.min(1, v * 8) * (1 - v));
      shine.setX(i, p.shine);
    });
    g.setDrawRange(0, MOTES + this.particles.length);
    for (const attribute of [position, size, tint, shine]) attribute.needsUpdate = true;

    // The ring stops exactly at the blow-out radius.
    this.gustAge = Math.min(1, this.gustAge + dt / 0.4);
    this.gust.visible = this.gustAge < 1;
    this.gust.scale.setScalar(world.t.flap.gustRadius * (1 - (1 - this.gustAge) ** 3));
    this.gust.material.opacity = 0.6 * (1 - this.gustAge) ** 1.4;

    if (!this.ranges.visible) return;
    world.candles.forEach((c, i) => {
      const { glow, touch } = this.circles[i];
      glow.visible = touch.visible = c.lit;
      glow.position.set(c.x, c.y, 0);
      touch.position.set(c.x, c.y, 0);
      glow.scale.setScalar(world.t.flame.range);
      touch.scale.setScalar(world.t.flame.touchRadius);
    });
    this.gustCircle.position.set(x, y, 0);
    this.gustCircle.scale.setScalar(world.t.flap.gustRadius);
  }
}

function circle(color: string): THREE.LineLoop {
  const points = Array.from({ length: 72 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2;
    return new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
  });
  const line = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(points),
    new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, toneMapped: false }),
  );
  line.renderOrder = 60;
  return line;
}
