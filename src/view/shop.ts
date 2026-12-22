import * as THREE from 'three';
import { ROOM } from '../config';
import { card, type Card } from './paint';
import { ball, box, matte, mesh, rod, turned } from './shapes';
import * as art from './shopArt';
import { BACK_Z, FRONT_Z } from './stage';

const wood = matte('#2b2537', { roughness: 0.62 });
const woodLight = matte('#3a3044', { roughness: 0.55 });
const iron = matte('#171c2c', { roughness: 0.42, metalness: 0.6 });
const brass = matte('#8f6c3c', { roughness: 0.34, metalness: 0.75 });
const enamel = matte('#1d3140', { roughness: 0.35 });
const paper = matte('#8d8f9c', { roughness: 0.9 });
const wax = matte('#4a4a5e', { roughness: 0.6 });

/** The room, and the parts of it that never keep still. */
export class ShopView {
  readonly group = new THREE.Group();
  private readonly mists: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; speed: number; opacity: number }[] = [];
  private readonly beams: THREE.MeshBasicMaterial;

  /** Create after the sign font has loaded. */
  constructor() {
    this.shell();
    this.group.add(sign(), rafters(), till(), desk());

    const beams = this.flat(card([-1.6, -4.8, 8.4, 4.4], art.moonbeams, { detail: 60, blur: 14 }), [art.WINDOW.x, art.WINDOW.bottom, BACK_Z + 0.75], 3);
    this.beams = beams.material;
    this.beams.blending = THREE.AdditiveBlending;

    // Mist behind the moth, along the floor, and a thin veil in front.
    for (const [z, y, w, h, opacity, speed, order, tint] of [
      [-2.2, 5.2, 16, 6.5, 0.5, 0.11, 2, '#6f9bd6'],
      [-1.9, 2.2, 16, 5.5, 0.6, -0.16, 4, '#5d86c4'],
      [-0.3, 0.7, 15, 2.6, 0.5, 0.2, 7, '#7ea6de'],
      [1.1, 1.0, 15, 3.2, 0.2, -0.27, 40, '#8fb2e2'],
    ] as const) {
      const m = this.flat(card([0, 0, 10, 3], (c) => art.mist(c, Math.abs(z * 10) + 3), { detail: 64 }), [0, 0, 0], order);
      m.geometry.translate(-5, -1.5, 0);
      m.scale.set(w / 10, h / 3, 1);
      m.position.set(0, y, z);
      m.material.color.set(tint);
      m.material.opacity = opacity;
      this.mists.push({ mesh: m, speed, opacity });
    }

    // Nearest the camera, but drawn before the moth (10 and up) so it never hides it.
    this.flat(card([-13, -4.5, 13, 13.5], art.foreground, { detail: 78, blur: 3 }), [0, 0, FRONT_Z], 9);
  }

  update(time: number): void {
    for (const m of this.mists) {
      m.mesh.position.x = Math.sin(time * m.speed) * 0.9;
      m.mesh.material.opacity = m.opacity * (0.85 + 0.15 * Math.sin(time * m.speed * 2.3 + 1));
    }
    this.beams.opacity = 0.8 + 0.12 * Math.sin(time * 0.4);
  }

  /** A painting hung in the room, shown exactly as painted. */
  private flat({ geometry, texture }: Card, at: [number, number, number], order: number) {
    const material = new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false });
    const m = new THREE.Mesh(geometry, material);
    m.position.set(...at);
    m.renderOrder = order;
    this.group.add(m);
    return m;
  }

  private shell(): void {
    const w = ROOM.halfWidth;
    const h = ROOM.height;
    const depth = FRONT_Z - BACK_Z;
    const midZ = (FRONT_Z + BACK_Z) / 2;

    // The wall carries its own moonlight, and candlelight lands on top of it.
    const wall = card([-w, 0, w, h], art.backWall, { detail: 118 });
    const painted = new THREE.MeshStandardMaterial({
      map: wall.texture,
      emissiveMap: wall.texture,
      emissive: '#ffffff',
      emissiveIntensity: 0.55,
      roughness: 0.95,
    });
    this.group.add(mesh(wall.geometry, painted, { at: [0, 0, BACK_Z] }));

    const pane = card([-1.6, -0.2, 1.6, 4.6], art.moonWindow, { detail: 190 });
    this.flat(pane, [art.WINDOW.x, art.WINDOW.bottom, BACK_Z + 0.03], 1);
    this.group.add(box(3.3, 0.16, 0.5, wood, { at: [art.WINDOW.x, art.WINDOW.bottom - 0.08, BACK_Z + 0.24], cast: true }));

    const boards = card([-w, 0, w, depth], art.floorBoards, { detail: 100 });
    this.group.add(
      mesh(boards.geometry, matte('#ffffff', { map: boards.texture, roughness: 0.36 }), {
        at: [0, 0.001, FRONT_Z],
        rotate: [-Math.PI / 2, 0, 0],
      }),
    );
    const side = matte('#141d34', { roughness: 0.95 });
    this.group.add(
      mesh(new THREE.PlaneGeometry(w * 2, depth), matte('#0e1426', { roughness: 1 }), { at: [0, h, midZ], rotate: [Math.PI / 2, 0, 0] }),
      mesh(new THREE.PlaneGeometry(depth, h), side, { at: [-w, h / 2, midZ], rotate: [0, Math.PI / 2, 0] }),
      mesh(new THREE.PlaneGeometry(depth, h), side, { at: [w, h / 2, midZ], rotate: [0, -Math.PI / 2, 0] }),
    );
  }
}

function sign(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(1.9, 7.15, BACK_Z + 0.55);
  g.rotation.z = -0.04;
  const face = card([-1.75, -0.62, 1.75, 0.62], art.signFace, { detail: 260 });
  g.add(
    box(3.8, 1.5, 0.12, wood, { cast: true }),
    mesh(face.geometry, matte('#ffffff', { map: face.texture, roughness: 0.8 }), { at: [0, 0, 0.07] }),
  );
  for (const side of [-1, 1]) g.add(rod([[side * 1.5, 0.7, 0], [side * 1.5, 1.2, 0], [side * 1.5, 2, 0]], 0.022, iron, { cast: true }));
  return g;
}

/** Beams, and candles drying in pairs. */
function rafters(): THREE.Group {
  const g = new THREE.Group();
  g.add(box(16, 0.34, 0.4, wood, { at: [0, 8.78, -1.9] }));
  for (const [from, to] of [[-3.1, -0.4], [3.9, 7.4]]) {
    g.add(rod([[from, 8.45, -1.7], [(from + to) / 2, 8.42, -1.7], [to, 8.45, -1.7]], 0.03, iron));
    for (let x = from + 0.15, i = 0; x < to; x += 0.235, i++) {
      const long = 0.55 + ((i * 7) % 4) * 0.07;
      g.add(turned([[0, 0], [0.05, 0.03], [0.055, long * 0.5], [0.03, long], [0.006, long + 0.05], [0.006, long + 0.16]], wax, { at: [x, 8.28 - long, -1.7] }));
    }
  }
  return g;
}

/** Scenery for now. It starts mattering in step 2. */
function till(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-6.2, 0, -1.35);
  g.add(
    box(3.1, 1.95, 1.4, wood, { at: [0, 1.0, 0], cast: true }),
    box(3.4, 0.14, 1.75, woodLight, { at: [0, 2.05, 0], cast: true }),
    box(3.25, 0.1, 1.55, woodLight, { at: [0, 1.88, 0] }),
    box(3.25, 0.2, 1.55, woodLight, { at: [0, 0.12, 0] }),
  );
  for (const x of [-1, 0, 1]) {
    g.add(box(0.78, 1.25, 0.06, woodLight, { at: [x, 1.0, 0.7] }), box(0.6, 1.05, 0.06, wood, { at: [x, 1.0, 0.72] }), ball(0.045, brass, { at: [x, 1.0, 0.78] }));
  }

  // A grand old cash register.
  const r = new THREE.Group();
  r.position.set(-0.1, 2.12, 0.1);
  r.add(
    box(1.55, 0.34, 1.05, enamel, { at: [0, 0.2, 0], cast: true }),
    box(1.62, 0.05, 1.12, brass, { at: [0, 0.03, 0] }),
    box(1.62, 0.05, 1.12, brass, { at: [0, 0.38, 0] }),
    mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.36, 32, 1, false, 0, Math.PI), enamel, { at: [0, 0.4, -0.12], rotate: [0, 0, Math.PI / 2], cast: true }),
    box(1.0, 0.36, 0.2, enamel, { at: [0, 1.16, -0.14], cast: true }),
    box(0.8, 0.2, 0.03, matte('#c9b98f', { emissive: '#c9a45c', emissiveIntensity: 0.25 }), { at: [0, 1.16, -0.03] }),
    rod([[-0.52, 1.34, -0.14], [-0.4, 1.52, -0.14], [-0.16, 1.44, -0.14], [0, 1.6, -0.14], [0.16, 1.44, -0.14], [0.4, 1.52, -0.14], [0.52, 1.34, -0.14]], 0.03, brass, { cast: true }),
    rod([[0.72, 0.62, 0], [0.92, 0.7, 0], [0.98, 0.95, 0.05]], 0.028, brass),
    ball(0.075, matte('#5d1a26', { roughness: 0.3 }), { at: [0.98, 1.0, 0.05] }),
    box(0.4, 0.05, 0.04, brass, { at: [0, 0.2, 0.54] }),
  );
  for (let row = 0; row < 3; row++)
    for (let i = 0; i < 6; i++) {
      const a = 0.55 + row * 0.27;
      r.add(
        mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 14), row === 2 ? brass : paper, {
          at: [-0.46 + i * 0.184, 0.4 + Math.sin(a) * 0.68, -0.12 + Math.cos(a) * 0.68],
          rotate: [Math.PI / 2 - a, 0, 0],
        }),
      );
    }
  g.add(r);
  return g;
}

/** Scenery for now. The boss moves in during step 2. */
function desk(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(6, 0, -1.4);
  g.add(
    box(3.5, 0.13, 1.6, woodLight, { at: [0, 1.92, 0], cast: true }),
    box(3.3, 0.24, 1.45, wood, { at: [0, 1.76, 0], cast: true }),
    box(1.0, 1.6, 1.3, wood, { at: [1.08, 0.85, 0], cast: true }),
  );
  for (const z of [-0.5, 0.5])
    g.add(turned([[0.06, 0], [0.11, 0.08], [0.06, 0.2], [0.09, 0.5], [0.12, 0.8], [0.07, 1.1], [0.1, 1.3], [0.06, 1.42], [0.11, 1.64]], wood, { at: [-1.45, 0, z], cast: true }));
  for (const y of [0.4, 0.86, 1.32]) g.add(box(0.8, 0.38, 0.05, woodLight, { at: [1.08, y, 0.65] }), ball(0.045, brass, { at: [1.08, y, 0.7] }));
  for (let i = 0; i < 11; i++)
    g.add(box(0.72, 0.035, 0.9, paper, { at: [-1.05 + ((i * 5) % 4) * 0.025, 2.02 + i * 0.045, 0.05], rotate: [0, ((i * 3) % 5) * 0.07 - 0.14, 0], round: 0.01 }));
  g.add(
    // An inkwell and quill, and a lamp that is off. The candles do the lighting.
    turned([[0, 0], [0.15, 0], [0.17, 0.08], [0.1, 0.17], [0.07, 0.2], [0, 0.2]], enamel, { at: [-0.25, 1.99, 0.35], cast: true }),
    rod([[-0.25, 2.12, 0.35], [-0.16, 2.45, 0.33], [0.05, 2.8, 0.3]], 0.016, paper),
    turned([[0, 0], [0.26, 0], [0.24, 0.05], [0.06, 0.1], [0.035, 0.3], [0.035, 0.75], [0.05, 0.82]], brass, { at: [0.62, 1.99, -0.25], cast: true }),
    turned([[0.42, 0], [0.4, 0.12], [0.26, 0.3], [0.1, 0.38], [0.04, 0.46]], enamel, { at: [0.62, 2.76, -0.25], cast: true }),
    turned([[0, 0], [0.16, 0], [0.18, 0.34], [0.16, 0.34], [0.14, 0.05], [0, 0.05]], enamel, { at: [1.4, 1.99, 0.3], cast: true }),
  );
  return g;
}
