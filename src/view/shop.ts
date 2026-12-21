import * as THREE from 'three';
import { ROOM } from '../config';
import { look, paint, tint } from './looks';
import { ball, box, drum, mesh, painted, pill } from './shapes';
import { BACK_Z, FRONT_Z } from './stage';

/**
 * Everything in the shop that never moves. Call after the sign font has loaded.
 * The wall behind the candles is kept bare on purpose: flames are the only
 * thing worth looking at there.
 */
export function buildShop(): THREE.Group {
  const shop = new THREE.Group();
  shop.add(shell(), sign(), moonWindow(), till(), desk());
  return shop;
}

function shell(): THREE.Group {
  const g = new THREE.Group();
  const w = ROOM.halfWidth;
  const h = ROOM.height;
  const depth = FRONT_Z - BACK_Z;
  const midZ = (FRONT_Z + BACK_Z) / 2;
  const plane = (pw: number, ph: number, material: THREE.Material, at: [number, number, number], rotate: [number, number, number]) =>
    mesh(new THREE.PlaneGeometry(pw, ph), material, { at, rotate });

  let floor = paint('floor');
  if (look().boards) {
    const boards = painted(1024, 256, (c) => {
      c.fillStyle = tint('floor');
      c.fillRect(0, 0, 1024, 256);
      c.fillStyle = tint('floorLine');
      for (let i = 0; i < 5; i++) {
        c.fillRect(0, i * 51, 1024, 3);
        c.fillRect(((i * 397) % 900) + 60, i * 51, 4, 51);
      }
    });
    floor = paint('floor', { map: boards });
  }

  g.add(
    plane(w * 2, h, paint('wall'), [0, h / 2, BACK_Z], [0, 0, 0]),
    plane(w * 2, depth, floor, [0, 0.001, midZ], [-Math.PI / 2, 0, 0]),
    plane(w * 2, depth - 0.2, paint('ceiling'), [0, h - 0.004, midZ - 0.1], [Math.PI / 2, 0, 0]),
  );

  const t = 0.42;
  g.add(
    box(w * 2 + t * 2, t, depth + 0.1, paint('edge'), { at: [0, -t / 2, midZ], round: 0.16 }),
    box(w * 2 + t * 2, t, depth + 0.1, paint('edge'), { at: [0, h + t / 2, midZ], round: 0.16 }),
  );
  for (const side of [-1, 1]) {
    g.add(
      box(t, h + t, depth + 0.1, paint('edge'), { at: [side * (w + t / 2), h / 2, midZ], round: 0.16 }),
      plane(depth - 0.2, h, paint('sideWall'), [side * (w - 0.004), h / 2, midZ - 0.1], [0, (-side * Math.PI) / 2, 0]),
    );
  }
  g.add(box(w * 2, 0.5, 0.2, paint('skirting'), { at: [0, 0.25, BACK_Z + 0.1], round: 0.07 }));

  const rug = new THREE.Group();
  rug.position.set(2, 0.02, -0.7);
  rug.scale.set(1, 1, 0.42);
  rug.add(
    mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.03, 48), paint('rug'), { line: false }),
    mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.03, 48), paint('rugRing'), { at: [0, 0.012, 0], line: false }),
    mesh(new THREE.CylinderGeometry(1.75, 1.75, 0.03, 48), paint('rug'), { at: [0, 0.024, 0], line: false }),
  );
  g.add(rug);
  return g;
}

function sign(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(1.9, 7.3, BACK_Z + 0.2);
  g.rotation.z = -0.045;
  const face = painted(1024, 360, (c) => {
    c.fillStyle = tint('signFace');
    c.fillRect(0, 0, 1024, 360);
    c.fillStyle = tint('signText');
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    const weight = look().finish === 'plaster' ? '700 ' : '';
    c.font = `${weight}168px ${look().page.font}`;
    c.fillText('NO MOTHS', 512, 190, 930);
  });
  g.add(
    box(3.8, 1.5, 0.16, paint('signBoard'), { round: 0.09, cast: true }),
    mesh(new THREE.PlaneGeometry(3.5, 1.22), paint('signFace', { map: face }), { at: [0, 0, 0.1] }),
  );
  for (const side of [-1, 1]) {
    g.add(pill(0.03, 0.75, paint('trim'), { at: [side * 0.62, 1.03, -0.05], rotate: [0, 0, side * 1.0], line: false }));
  }
  g.add(ball(0.1, paint('metal'), { at: [0, 1.3, 0] }));
  return g;
}

function moonWindow(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-5.7, 6.2, BACK_Z + 0.03);
  const sky = painted(256, 320, (c) => {
    c.fillStyle = tint('sky');
    c.fillRect(0, 0, 256, 320);
    c.fillStyle = tint('moon');
    c.beginPath();
    c.arc(186, 84, 40, 0, 7);
    c.fill();
    c.fillStyle = tint('skyline');
    c.beginPath();
    c.moveTo(0, 320);
    for (const [x, y] of [[0, 250], [52, 250], [52, 226], [88, 196], [124, 226], [124, 262], [176, 262], [176, 236], [256, 236], [256, 320]]) c.lineTo(x, y);
    c.fill();
  });
  g.add(
    mesh(new THREE.PlaneGeometry(2.5, 3), new THREE.MeshBasicMaterial({ map: sky, toneMapped: false }), { receive: false }),
    box(3, 0.3, 0.3, paint('frame'), { at: [0, 1.55, 0.05] }),
    box(3.4, 0.28, 0.6, paint('frame'), { at: [0, -1.58, 0.15] }),
    box(0.3, 3.2, 0.3, paint('frame'), { at: [-1.3, 0, 0.05] }),
    box(0.3, 3.2, 0.3, paint('frame'), { at: [1.3, 0, 0.05] }),
    box(0.14, 3, 0.14, paint('frame'), { at: [0, 0, 0.05], round: 0.05 }),
  );
  return g;
}

/** Scenery for now. It starts mattering in step 2. */
function till(): THREE.Group {
  const g = new THREE.Group();
  g.position.set(-6.2, 0, -1.35);
  g.add(
    box(3, 2, 1.5, paint('counter'), { at: [0, 1.05, 0], round: 0.18, cast: true }),
    box(3.35, 0.3, 1.85, paint('wood'), { at: [0, 2.12, 0], round: 0.13, cast: true }),
  );
  for (const x of [-0.72, 0.72]) {
    g.add(box(1.2, 1.35, 0.1, paint('counterPanel'), { at: [x, 1.02, 0.75], round: 0.14 }));
  }
  const register = new THREE.Group();
  register.position.set(-0.1, 2.27, 0.15);
  register.scale.setScalar(1.12);
  register.add(
    box(1.5, 0.38, 1.05, paint('registerDark'), { at: [0, 0.19, 0], round: 0.12, cast: true }),
    box(1.3, 0.62, 0.6, paint('register'), { at: [0, 0.66, -0.2], round: 0.17, cast: true }),
    box(1.3, 0.2, 0.62, paint('register'), { at: [0, 0.48, 0.2], rotate: [0.42, 0, 0], round: 0.09 }),
    box(0.86, 0.4, 0.26, paint('keys'), { at: [0, 1.12, -0.2], round: 0.11, cast: true }),
    box(0.62, 0.2, 0.05, paint('screen'), { at: [0, 1.12, -0.06], round: 0.03, line: false }),
    pill(0.05, 0.3, paint('metal'), { at: [0.8, 0.7, -0.15], rotate: [0, 0, -0.5] }),
    ball(0.12, paint('keys'), { at: [0.92, 0.92, -0.15] }),
  );
  for (let row = 0; row < 2; row++)
    for (let col = 0; col < 4; col++) {
      register.add(
        ball(0.1, paint('keys'), {
          at: [-0.42 + col * 0.28, 0.65 - row * 0.1, 0.1 + row * 0.24],
          scale: [1, 0.6, 1],
          line: false,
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
  g.add(
    box(3.4, 0.3, 1.65, paint('wood'), { at: [0, 1.85, 0], round: 0.13, cast: true }),
    box(1.05, 1.7, 1.35, paint('woodDark'), { at: [1.05, 0.87, 0], round: 0.14, cast: true }),
    box(0.3, 1.75, 1.3, paint('woodDark'), { at: [-1.4, 0.88, 0], round: 0.12, cast: true }),
  );
  for (const y of [0.55, 1.2]) {
    g.add(
      box(0.82, 0.52, 0.1, paint('wood'), { at: [1.05, y, 0.66], round: 0.09 }),
      ball(0.075, paint('metal'), { at: [1.05, y, 0.76] }),
    );
  }
  for (let i = 0; i < 4; i++) {
    g.add(box(0.78, 0.11, 0.9, paint('paper'), { at: [-1.0 + (i % 3) * 0.05, 2.06 + i * 0.115, 0.05], rotate: [0, (i % 4) * 0.11 - 0.14, 0], round: 0.04 }));
  }
  g.add(
    drum(0.23, 0.44, paint('mug'), { at: [1.2, 2.0, 0.3], cast: true }),
    // A lamp, off. The candles do the lighting.
    drum(0.3, 0.12, paint('lamp'), { at: [0.3, 2.0, -0.3] }),
    pill(0.055, 0.6, paint('lamp'), { at: [0.3, 2.4, -0.3] }),
    drum(0.42, 0.42, paint('lamp'), { at: [0.3, 2.72, -0.3], round: 0.2, cast: true }),
  );
  return g;
}
