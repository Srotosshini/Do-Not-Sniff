import * as THREE from 'three';
import { ROOM } from '../config';
import { BACK_Z, FRONT_Z } from './stage';
import { ball, box, drum, matte, mesh, painted, pill } from './shapes';

const SIGN_FONT = "'Bowlby One', 'Arial Black', sans-serif";

/** Everything in the shop that never moves. Call after the sign font has loaded. */
export function buildShop(): THREE.Group {
  const shop = new THREE.Group();
  shop.add(shell(), sign(), moonWindow(), till(), desk(), stock());
  return shop;
}

const wood = matte('#a8683c');
const darkWood = matte('#6e3f2a');
const cream = matte('#f3dfbd');

function shell(): THREE.Group {
  const g = new THREE.Group();
  const w = ROOM.halfWidth;
  const h = ROOM.height;
  const depth = FRONT_Z - BACK_Z;
  const midZ = (FRONT_Z + BACK_Z) / 2;
  const edge = matte('#d9798c', { emissive: '#d9798c', emissiveIntensity: 0.16 });

  const paper = painted(512, 512, (c) => {
    c.fillStyle = '#3f7c78';
    c.fillRect(0, 0, 512, 512);
    c.fillStyle = '#387069';
    for (let x = 0; x < 512; x += 128) c.fillRect(x, 0, 64, 512);
    c.fillStyle = '#6aa79a';
    for (let y = 0; y < 512; y += 128)
      for (let x = 0; x < 512; x += 128) {
        const cx = x + 96;
        const cy = y + ((x / 128) % 2 ? 64 : 0) + 32;
        c.beginPath();
        c.moveTo(cx, cy - 17);
        c.bezierCurveTo(cx + 15, cy, cx + 11, cy + 15, cx, cy + 15);
        c.bezierCurveTo(cx - 11, cy + 15, cx - 15, cy, cx, cy - 17);
        c.fill();
      }
  });
  paper.wrapS = paper.wrapT = THREE.RepeatWrapping;
  paper.repeat.set(4, 2.25);
  g.add(mesh(new THREE.PlaneGeometry(w * 2, h), matte('#ffffff', { map: paper }), { at: [0, h / 2, BACK_Z] }));

  const boards = painted(1024, 256, (c) => {
    const tones = ['#9a5f38', '#8f5632', '#a56840', '#955b35'];
    for (let i = 0; i < 8; i++) {
      c.fillStyle = tones[(i * 3) % 4];
      c.fillRect(0, i * 32, 1024, 32);
      c.fillStyle = '#5f3621';
      c.fillRect(0, i * 32, 1024, 2.5);
      c.fillRect(((i * 397) % 900) + 60, i * 32, 3, 32);
      c.fillRect(((i * 613 + 300) % 900) + 60, i * 32, 3, 32);
    }
  });
  g.add(
    mesh(new THREE.PlaneGeometry(w * 2, depth), matte('#ffffff', { map: boards }), {
      at: [0, 0.001, midZ],
      rotate: [-Math.PI / 2, 0, 0],
    }),
  );

  // The cut edge of the dollhouse.
  const t = 0.5;
  g.add(
    box(w * 2 + t * 2, t, depth + 0.1, edge, { at: [0, -t / 2, midZ], round: 0.16 }),
    box(w * 2 + t * 2, t, depth + 0.1, edge, { at: [0, h + t / 2, midZ], round: 0.16 }),
  );
  // Its own colour underneath, or the pink edge bounces the candlelight back red.
  g.add(
    mesh(new THREE.PlaneGeometry(w * 2, depth - 0.2), matte('#8f8a86'), {
      at: [0, h - 0.004, midZ - 0.1],
      rotate: [Math.PI / 2, 0, 0],
    }),
  );
  const sideWall = matte('#4b8a83');
  for (const side of [-1, 1]) {
    g.add(
      box(t, h + t, depth + 0.1, edge, { at: [side * (w + t / 2), h / 2, midZ], round: 0.16 }),
      mesh(new THREE.PlaneGeometry(depth - 0.2, h), sideWall, {
        at: [side * (w - 0.004), h / 2, midZ - 0.1],
        rotate: [0, (-side * Math.PI) / 2, 0],
      }),
    );
  }

  // Panelling, rail and skirting along the back.
  g.add(
    box(w * 2, 1.5, 0.14, cream, { at: [0, 0.75, BACK_Z + 0.05], round: 0.04 }),
    box(w * 2, 0.16, 0.28, wood, { at: [0, 1.55, BACK_Z + 0.12], round: 0.07 }),
    box(w * 2, 0.24, 0.26, wood, { at: [0, 0.12, BACK_Z + 0.12], round: 0.07 }),
  );
  for (let x = -7.5; x <= 7.5; x += 1) {
    g.add(box(0.06, 1.2, 0.04, matte('#d9bf96'), { at: [x, 0.82, BACK_Z + 0.13], round: 0.02 }));
  }

  const rug = new THREE.Group();
  rug.position.set(1.6, 0.02, -0.7);
  rug.scale.set(1, 1, 0.42);
  for (const [r, color, y] of [
    [2.9, '#b8485a', 0],
    [2.4, '#f0c9a0', 0.012],
    [1.9, '#b8485a', 0.024],
  ] as const) {
    rug.add(mesh(new THREE.CylinderGeometry(r, r, 0.03, 48), matte(color), { at: [0, y, 0] }));
  }
  g.add(rug);
  return g;
}

function sign(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(1.6, 7.35, BACK_Z + 0.2);
  g.rotation.z = -0.035;
  const face = painted(1024, 360, (c) => {
    c.fillStyle = '#f7ead0';
    c.fillRect(0, 0, 1024, 360);
    c.strokeStyle = '#b3263a';
    c.lineWidth = 16;
    c.strokeRect(24, 24, 976, 312);
    c.fillStyle = '#b3263a';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = `150px ${SIGN_FONT}`;
    c.fillText('NO MOTHS', 512, 190, 900);
  });
  g.add(
    box(3.7, 1.42, 0.16, darkWood, { round: 0.08 }),
    mesh(new THREE.PlaneGeometry(3.45, 1.2), matte('#ffffff', { map: face }), { at: [0, 0, 0.09] }),
  );
  for (const side of [-1, 1]) {
    g.add(
      pill(0.022, 0.75, cream, { at: [side * 0.62, 1, 0], rotate: [0, 0, side * 1.0] }),
      ball(0.07, matte('#d8a84a'), { at: [side * 1.5, 0.5, 0.1] }),
    );
  }
  g.add(ball(0.08, matte('#d8a84a'), { at: [0, 1.27, 0] }));
  return g;
}

function moonWindow(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-5.7, 6.15, BACK_Z + 0.03);
  const sky = painted(256, 320, (c) => {
    const gradient = c.createLinearGradient(0, 0, 0, 320);
    gradient.addColorStop(0, '#141b46');
    gradient.addColorStop(1, '#3a4683');
    c.fillStyle = gradient;
    c.fillRect(0, 0, 256, 320);
    c.fillStyle = '#eef0ff';
    for (let i = 0; i < 26; i++) {
      c.beginPath();
      c.arc((i * 97) % 250, (i * 61) % 230, i % 5 ? 1.2 : 2.2, 0, 7);
      c.fill();
    }
    c.fillStyle = '#fff3d0';
    c.beginPath();
    c.arc(176, 96, 34, 0, 7);
    c.fill();
    c.fillStyle = '#10173a';
    c.beginPath();
    c.moveTo(0, 320);
    for (const [x, y] of [[0, 262], [48, 262], [48, 236], [74, 214], [100, 236], [100, 270], [160, 270], [160, 244], [220, 244], [220, 276], [256, 276], [256, 320]]) c.lineTo(x, y);
    c.fill();
  });
  g.add(mesh(new THREE.PlaneGeometry(2.5, 3), new THREE.MeshBasicMaterial({ map: sky }), { receive: false }));
  const frame = cream;
  g.add(
    box(3, 0.26, 0.3, frame, { at: [0, 1.55, 0.05] }),
    box(3.3, 0.24, 0.5, frame, { at: [0, -1.58, 0.12] }),
    box(0.26, 3.2, 0.3, frame, { at: [-1.32, 0, 0.05] }),
    box(0.26, 3.2, 0.3, frame, { at: [1.32, 0, 0.05] }),
    box(0.12, 3, 0.14, frame, { at: [0, 0, 0.05], round: 0.05 }),
    box(2.5, 0.12, 0.14, frame, { at: [0, 0.1, 0.05], round: 0.05 }),
  );
  return g;
}

/** Scenery for now. It starts mattering in step 2. */
function till(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-6.2, 0, -1.35);
  g.add(
    box(3, 2, 1.5, matte('#4d6fa0'), { at: [0, 1.05, 0], round: 0.16, cast: true }),
    box(3.3, 0.24, 1.8, wood, { at: [0, 2.15, 0], round: 0.1, cast: true }),
  );
  for (const x of [-0.95, 0, 0.95]) {
    g.add(box(0.78, 1.4, 0.08, matte('#6487b8'), { at: [x, 1.05, 0.76], round: 0.1 }));
  }

  const body = matte('#c8485c');
  const register = new THREE.Group();
  register.position.set(-0.1, 2.27, 0.15);
  register.add(
    box(1.5, 0.36, 1.05, matte('#a8364a'), { at: [0, 0.18, 0], round: 0.1, cast: true }),
    box(1.3, 0.62, 0.55, body, { at: [0, 0.62, -0.22], round: 0.14, cast: true }),
    box(1.3, 0.16, 0.6, body, { at: [0, 0.47, 0.22], rotate: [0.42, 0, 0], round: 0.07 }),
    box(0.8, 0.38, 0.22, cream, { at: [0, 1.08, -0.22], round: 0.09, cast: true }),
    box(0.62, 0.2, 0.04, matte('#2f4a45', { emissive: '#5fe0a8', emissiveIntensity: 0.25 }), {
      at: [0, 1.08, -0.1],
      round: 0.02,
    }),
    box(0.5, 0.06, 0.05, cream, { at: [0, 0.18, 0.53], round: 0.02 }),
    pill(0.04, 0.3, matte('#d8a84a'), { at: [0.78, 0.7, -0.15], rotate: [0, 0, -0.5] }),
    ball(0.09, cream, { at: [0.88, 0.9, -0.15] }),
  );
  for (let row = 0; row < 3; row++)
    for (let col = 0; col < 5; col++) {
      register.add(
        ball(0.065, col === 4 ? matte('#f2b84b') : cream, {
          at: [-0.42 + col * 0.21, 0.63 - row * 0.075, 0.06 + row * 0.165],
          scale: [1, 0.7, 1],
        }),
      );
    }
  g.add(register);
  return g;
}

/** Scenery for now. The boss moves in during step 2. */
function desk(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(6, 0, -1.4);
  const paper = matte('#f6efe0');
  g.add(
    box(3.3, 0.24, 1.6, wood, { at: [0, 1.85, 0], round: 0.1, cast: true }),
    box(0.95, 1.7, 1.35, darkWood, { at: [1.05, 0.87, 0], round: 0.1, cast: true }),
    box(0.24, 1.75, 1.3, darkWood, { at: [-1.4, 0.88, 0], round: 0.1, cast: true }),
  );
  for (const y of [0.45, 0.95, 1.42]) {
    g.add(
      box(0.78, 0.4, 0.06, wood, { at: [1.05, y, 0.68], round: 0.05 }),
      ball(0.06, matte('#d8a84a'), { at: [1.05, y, 0.74] }),
    );
  }
  for (let i = 0; i < 7; i++) {
    g.add(box(0.72, 0.06, 0.9, paper, { at: [-1.05 + (i % 3) * 0.03, 2.0 + i * 0.062, 0.05], rotate: [0, (i % 4) * 0.09 - 0.12, 0], round: 0.02 }));
  }
  g.add(
    drum(0.2, 0.4, matte('#6aa79a'), { at: [1.25, 1.97, 0.3], cast: true }),
    mesh(new THREE.TorusGeometry(0.12, 0.035, 8, 18), matte('#6aa79a'), { at: [1.47, 2.17, 0.3] }),
    // A lamp, off. The candles do the lighting.
    drum(0.26, 0.09, matte('#e0a63c'), { at: [0.55, 1.97, -0.3] }),
    pill(0.04, 0.6, matte('#e0a63c'), { at: [0.55, 2.35, -0.3] }),
    mesh(new THREE.ConeGeometry(0.42, 0.44, 24, 1, true), matte('#e0a63c', { side: THREE.DoubleSide }), {
      at: [0.55, 2.85, -0.3],
      cast: true,
    }),
  );
  return g;
}

/** Unlit goods along the walls, so it reads as a candle shop. */
function stock(): THREE.Group {
  const g = new THREE.Group();
  const waxes = ['#e58aa0', '#f3dfbd', '#8fbfae', '#b79ad0', '#eeb063'].map((c) => matte(c));
  const wick = matte('#3b2a2a');
  const candle = (x: number, y: number, z: number, r: number, h: number, i: number) => {
    g.add(
      drum(r, h, waxes[i % waxes.length], { at: [x, y, z], round: r * 0.35, cast: false }),
      pill(0.018, 0.08, wick, { at: [x, y + h + 0.05, z] }),
    );
  };

  // A long low shelf along the back wall.
  g.add(box(4.6, 0.16, 0.7, wood, { at: [2.6, 2.95, BACK_Z + 0.38], round: 0.06, cast: true }));
  for (let i = 0; i < 9; i++) candle(0.65 + i * 0.49, 3.03, BACK_Z + 0.4, 0.13 + ((i * 7) % 3) * 0.025, 0.42 + ((i * 5) % 4) * 0.14, i);

  // Crates on the floor.
  g.add(
    box(1.15, 0.85, 0.8, wood, { at: [-2.1, 0.43, -2.1], round: 0.06, cast: true }),
    box(1.02, 0.1, 0.68, darkWood, { at: [-2.1, 0.83, -2.1], round: 0.03 }),
  );
  for (let i = 0; i < 5; i++) candle(-2.48 + i * 0.19, 0.72, -2.1 + (i % 2) * 0.22, 0.085, 0.5 + ((i * 3) % 4) * 0.08, i + 2);
  return g;
}
