import * as THREE from 'three';
import { tuning } from '../config';
import { dice, toTexture } from './paint';
import { ball, box, matte, mesh, rod } from './shapes';

const RECEIPT_WIDTH = 0.34;
/** Out of the slot, over the front, down the counter and away across the floor. */
const RECEIPT_PATH = [
  [-0.62, 1.2, 0.3], [-0.64, 1.42, 0.5], [-0.66, 1.2, 0.72], [-0.67, 0.4, 0.8], [-0.68, -0.1, 0.94], [-0.68, -0.9, 0.94],
  [-0.66, -1.75, 0.96], [-0.6, -2.05, 1.2], [-0.3, -2.08, 1.55], [0.2, -2.07, 1.7], [0.8, -2.08, 1.62], [1.5, -2.07, 1.72], [2.4, -2.08, 1.66],
] as const;
const PIECES = 90;

/** A grand old cash register, for sales both real and performed. */
export class Register {
  readonly group = new THREE.Group();
  /** Shakes with the typing. The receipt does not. */
  private readonly machine = new THREE.Group();
  private readonly drawer: THREE.Object3D;
  private readonly keys: { mesh: THREE.Mesh; home: THREE.Vector3; down: number; dip: THREE.Vector3 }[] = [];
  private readonly receipt: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  private drawerOut = 0;
  private stroke = 0;
  /** 0 to 1 of the paper it has left. It stays out: it is evidence. */
  private printed = 0;

  constructor(wood: THREE.Material, brass: THREE.Material, enamel: THREE.Material, paper: THREE.Material) {
    this.drawer = box(1.3, 0.22, 0.9, wood, { at: [0, 0.2, 0.1], cast: true });
    this.drawer.add(box(0.4, 0.05, 0.04, brass, { at: [0, 0, 0.46] }));
    this.machine.add(
      box(1.55, 0.34, 1.05, enamel, { at: [0, 0.2, 0], cast: true }),
      box(1.62, 0.05, 1.12, brass, { at: [0, 0.03, 0] }),
      box(1.62, 0.05, 1.12, brass, { at: [0, 0.38, 0] }),
      mesh(new THREE.CylinderGeometry(0.62, 0.62, 1.36, 32, 1, false, 0, Math.PI), enamel, { at: [0, 0.4, -0.12], rotate: [0, 0, Math.PI / 2], cast: true }),
      box(1.0, 0.36, 0.2, enamel, { at: [0, 1.16, -0.14], cast: true }),
      box(0.8, 0.2, 0.03, matte('#c9b98f', { emissive: '#c9a45c', emissiveIntensity: 0.25 }), { at: [0, 1.16, -0.03] }),
      rod([[-0.52, 1.34, -0.14], [-0.4, 1.52, -0.14], [-0.16, 1.44, -0.14], [0, 1.6, -0.14], [0.16, 1.44, -0.14], [0.4, 1.52, -0.14], [0.52, 1.34, -0.14]], 0.03, brass, { cast: true }),
      rod([[0.72, 0.62, 0], [0.92, 0.7, 0], [0.98, 0.95, 0.05]], 0.028, brass),
      ball(0.075, matte('#5d1a26', { roughness: 0.3 }), { at: [0.98, 1.0, 0.05] }),
      this.drawer,
    );
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 6; i++) {
        const a = 0.55 + row * 0.27;
        const key = mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 14), row === 2 ? brass : paper, {
          at: [-0.46 + i * 0.184, 0.4 + Math.sin(a) * 0.68, -0.12 + Math.cos(a) * 0.68],
          rotate: [Math.PI / 2 - a, 0, 0],
        });
        this.machine.add(key);
        this.keys.push({ mesh: key, home: key.position.clone(), down: 0, dip: new THREE.Vector3(0, -Math.sin(a), -Math.cos(a)) });
      }
    this.receipt = receipt();
    this.group.add(this.machine, this.receipt);
  }

  sale(): void {
    this.drawerOut = 1;
  }

  reset(): void {
    this.printed = 0;
  }

  /** `typing` runs from 0 to 1 as the performance gets going. */
  update(typing: number, dt: number): void {
    this.drawerOut = Math.max(0, this.drawerOut - dt * 1.6);
    this.drawer.position.z = 0.1 + 0.55 * Math.sin(Math.PI * Math.min(1, this.drawerOut) ** 2);

    const going = typing > 0.5;
    if (going) {
      this.stroke += dt * tuning.comedy.typingSpeed;
      for (; this.stroke >= 1; this.stroke--) for (let i = 0; i < 2; i++) this.keys[Math.floor(Math.random() * this.keys.length)].down = 1;
      this.printed = Math.min(1, this.printed + dt * 0.085);
    }
    for (const key of this.keys) {
      key.down = Math.max(0, key.down - dt * 14);
      key.mesh.position.copy(key.home).addScaledVector(key.dip, key.down * 0.055);
    }
    this.machine.position.x = going ? (Math.random() - 0.5) * 0.02 : 0;

    // Paper feeds from the slot, so what is already printed slides along the path.
    this.receipt.visible = this.printed > 0.01;
    this.receipt.geometry.setDrawRange(0, Math.ceil(this.printed * PIECES) * 6);
    this.receipt.material.map!.offset.y = -this.printed * 9;
  }
}

function receipt(): THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> {
  const curve = new THREE.CatmullRomCurve3(RECEIPT_PATH.map(([x, y, z]) => new THREE.Vector3(x, y, z)));
  const points = curve.getSpacedPoints(PIECES);
  const position: number[] = [];
  const uv: number[] = [];
  const index: number[] = [];
  points.forEach((p, i) => {
    const next = points[Math.min(PIECES, i + 1)].clone().sub(points[Math.max(0, i - 1)]);
    // Flat to the path: across is level, and at right angles to where the paper is going.
    const across = Math.abs(next.x) > Math.hypot(next.y, next.z) ? new THREE.Vector3(0, 0.25, 0.97) : new THREE.Vector3(1, 0, 0);
    const lean = across.multiplyScalar(RECEIPT_WIDTH / 2);
    position.push(p.x - lean.x, p.y - lean.y, p.z - lean.z, p.x + lean.x, p.y + lean.y, p.z + lean.z);
    uv.push(0, (i / PIECES) * 9, 1, (i / PIECES) * 9);
    if (i < PIECES) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();

  // Rows and rows of nothing in particular.
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 256;
  const c = canvas.getContext('2d')!;
  const roll = dice(12);
  c.fillStyle = '#efe8da';
  c.fillRect(0, 0, 96, 256);
  c.fillStyle = 'rgba(58,44,66,0.75)';
  for (let y = 10; y < 250; y += 16) {
    c.fillRect(10, y, roll(18, 42), 4);
    c.fillRect(66, y, roll(10, 20), 4);
  }
  const map = toTexture(canvas);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const material = matte('#ffffff', { map, roughness: 0.9, side: THREE.DoubleSide, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.1 });
  const m = new THREE.Mesh(geometry, material);
  m.visible = false;
  return m;
}
