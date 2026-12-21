import { dice, type Ctx } from './paint';

/**
 * The moth, painted part by part. Units match the shop, y is up, and each part's
 * origin is the point it hangs from. Right-hand parts are mirrored for the left.
 */

const FOREWING = new Path2D(
  'M0.02 0.1 C0.3 0.46 0.86 0.94 1.5 1.05 C1.62 1.07 1.68 1 1.62 0.9 C1.47 0.62 1.27 0.44 1.22 0.13 C1.19 -0.1 1.08 -0.25 0.86 -0.28 C0.55 -0.32 0.22 -0.2 0.02 -0.06 Z',
);
const HINDWING = new Path2D(
  'M0.02 0.02 C0.36 0.08 0.8 0.04 0.97 -0.2 C1.09 -0.4 0.95 -0.62 0.8 -0.8 C0.67 -0.97 0.63 -1.2 0.75 -1.5 C0.84 -1.72 1.02 -1.86 1.02 -2.02 C1.01 -2.14 0.84 -2.12 0.7 -1.96 C0.52 -1.74 0.46 -1.46 0.45 -1.22 C0.44 -1 0.42 -0.86 0.34 -0.74 C0.24 -0.58 0.08 -0.4 0 -0.14 Z',
);

function wing(c: Ctx, shape: Path2D, seed: number, reach: number, veins: [number, number, number, number][]): void {
  const roll = dice(seed);

  // A breath of light around the wing, so it lifts off the dark.
  c.save();
  c.shadowColor = 'rgba(170, 226, 226, 0.5)';
  c.shadowBlur = 34;
  c.fillStyle = '#9ed3c4';
  c.fill(shape);
  c.restore();

  c.save();
  c.clip(shape);
  const base = c.createRadialGradient(0, 0, 0.04, 0, 0, reach);
  base.addColorStop(0, '#16243f');
  base.addColorStop(0.2, '#2f5470');
  base.addColorStop(0.45, '#6ea5ab');
  base.addColorStop(0.72, '#b3dccf');
  base.addColorStop(1, '#f4fbea');
  c.fillStyle = base;
  c.fillRect(-0.2, -2.3, 2, 3.6);

  // Wing scales: thousands of faint strokes running outwards.
  for (let i = 0; i < 3600; i++) {
    const a = roll(-1.75, 1.0);
    const r = roll(0.1, reach);
    const long = roll(0.03, 0.1);
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    c.strokeStyle = roll() < 0.55 ? `rgba(255,255,246,${roll(0.03, 0.13)})` : `rgba(24,52,84,${roll(0.04, 0.14)})`;
    c.lineWidth = roll(0.003, 0.008);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * long, y + Math.sin(a) * long);
    c.stroke();
  }

  for (const [cx, cy, x, y] of veins) {
    for (const [color, width, shift] of [
      ['rgba(22,50,82,0.5)', 0.011, 0],
      ['rgba(240,255,250,0.35)', 0.005, 0.01],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = width;
      c.beginPath();
      c.moveTo(0, shift);
      c.quadraticCurveTo(cx, cy + shift, x, y + shift);
      c.stroke();
    }
  }

  // A pale margin that fades inwards, crisp only at the very edge.
  for (const [width, alpha] of [[0.2, 0.09], [0.12, 0.14], [0.06, 0.25], [0.022, 0.95]] as const) {
    c.strokeStyle = `rgba(250,255,240,${alpha})`;
    c.lineWidth = width;
    c.stroke(shape);
  }
  c.restore();
}

function eyespot(c: Ctx, x: number, y: number, r: number): void {
  c.save();
  c.translate(x, y);
  c.rotate(-0.5);
  c.scale(1.25, 0.92);
  const disc = (radius: number, color: string, dx = 0, dy = 0) => {
    c.fillStyle = color;
    c.beginPath();
    c.arc(dx, dy, radius, 0, 7);
    c.fill();
  };
  c.shadowColor = 'rgba(255,220,150,0.7)';
  c.shadowBlur = 12;
  disc(r, '#5a2b48');
  c.shadowBlur = 0;
  disc(r * 0.8, '#f3cf86');
  disc(r * 0.56, '#2a1830');
  disc(r * 0.5, '#8fd0c8', r * 0.1, -r * 0.08);
  disc(r * 0.4, '#1a1226', r * 0.02, r * 0.06);
  disc(r * 0.12, '#ffffff', -r * 0.18, r * 0.22);
  c.restore();
}

export function forewing(c: Ctx): void {
  wing(c, FOREWING, 3, 1.75, [
    [0.5, 0.42, 1.54, 0.94],
    [0.55, 0.3, 1.42, 0.6],
    [0.55, 0.18, 1.3, 0.32],
    [0.55, 0.06, 1.24, 0.06],
    [0.45, -0.04, 1.08, -0.2],
    [0.3, -0.08, 0.76, -0.28],
  ]);
  // The wine-dark leading edge.
  c.save();
  c.clip(FOREWING);
  const edge = c.createLinearGradient(0, 0, 1.6, 0.9);
  edge.addColorStop(0, '#4a1c38');
  edge.addColorStop(0.6, '#8a3d58');
  edge.addColorStop(1, 'rgba(190,120,130,0.2)');
  c.strokeStyle = edge;
  c.lineWidth = 0.11;
  c.stroke(new Path2D('M0 0.1 C0.3 0.47 0.86 0.96 1.52 1.07'));
  c.restore();
  eyespot(c, 0.86, 0.36, 0.095);
}

export function hindwing(c: Ctx): void {
  wing(c, HINDWING, 8, 1.75, [
    [0.5, -0.02, 0.98, -0.2],
    [0.5, -0.16, 1.02, -0.46],
    [0.46, -0.3, 0.9, -0.78],
    [0.6, -0.8, 0.8, -1.86],
    [0.5, -0.7, 0.56, -1.6],
    [0.22, -0.34, 0.42, -0.78],
  ]);
  eyespot(c, 0.64, -0.3, 0.08);
}

export function antenna(c: Ctx): void {
  const point = (t: number): [number, number] => {
    const u = 1 - t;
    const mix = (a: number, b: number, d: number, e: number) => u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * e;
    return [mix(0, 0.03, 0.3, 0.86), mix(0, 0.42, 0.78, 0.66)];
  };
  c.shadowColor = 'rgba(255,236,200,0.5)';
  c.shadowBlur = 8;
  const barbs = 34;
  for (let i = 2; i <= barbs; i++) {
    const t = i / barbs;
    const [x, y] = point(t);
    const [x2, y2] = point(Math.min(1, t + 0.01));
    const along = Math.atan2(y2 - y, x2 - x) || -0.35;
    const long = 0.19 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.08)) ** 0.8;
    for (const side of [-1, 1]) {
      const a = along + side * 0.95;
      c.strokeStyle = side > 0 ? '#fff6df' : '#d9c7a6';
      c.lineWidth = 0.013;
      c.beginPath();
      c.moveTo(x, y);
      c.quadraticCurveTo(x + Math.cos(a) * long * 0.6, y + Math.sin(a) * long * 0.6, x + Math.cos(a - side * 0.3) * long, y + Math.sin(a - side * 0.3) * long);
      c.stroke();
    }
  }
  c.strokeStyle = '#b48f6a';
  c.lineWidth = 0.022;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 1; i <= 40; i++) c.lineTo(...point(i / 40));
  c.stroke();
}

/** Tapered hairs, each drawn from its root outwards. */
function hair(c: Ctx, x: number, y: number, angle: number, long: number, wide: number, color: string, bend = 0): void {
  const tx = x + Math.cos(angle + bend) * long;
  const ty = y + Math.sin(angle + bend) * long;
  const px = Math.cos(angle + Math.PI / 2) * wide;
  const py = Math.sin(angle + Math.PI / 2) * wide;
  const mx = x + Math.cos(angle) * long * 0.55;
  const my = y + Math.sin(angle) * long * 0.55;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - px, y - py);
  c.quadraticCurveTo(mx - px, my - py, tx, ty);
  c.quadraticCurveTo(mx + px, my + py, x + px, y + py);
  c.fill();
}

export function abdomen(c: Ctx): void {
  const shape = new Path2D('M-0.2 0.1 C-0.27 -0.25 -0.2 -0.72 0 -1.06 C0.2 -0.72 0.27 -0.25 0.2 0.1 Z');
  const g = c.createLinearGradient(-0.24, 0, 0.24, 0);
  g.addColorStop(0, '#a9a08f');
  g.addColorStop(0.4, '#fbf2dc');
  g.addColorStop(1, '#8b8a8e');
  c.fillStyle = g;
  c.fill(shape);
  c.save();
  c.clip(shape);
  for (let i = 0; i < 8; i++) {
    const y = -0.12 - i * 0.12;
    c.strokeStyle = 'rgba(104,72,84,0.5)';
    c.lineWidth = 0.028;
    c.beginPath();
    c.moveTo(-0.3, y + 0.05);
    c.quadraticCurveTo(0, y - 0.06, 0.3, y + 0.05);
    c.stroke();
  }
  c.restore();
  const roll = dice(5);
  for (let i = 0; i < 120; i++) {
    const v = roll();
    const side = roll() < 0.5 ? -1 : 1;
    const width = 0.23 * Math.sqrt(1 - v ** 1.8);
    hair(c, side * width * 0.94, 0.05 - v * 1.02, -Math.PI / 2 + side * roll(0.2, 0.7), roll(0.05, 0.1), 0.008, 'rgba(250,240,220,0.75)');
  }
}

export function apronFront(c: Ctx): void {
  const cloth = new Path2D(
    'M-0.15 0 L0.15 0 C0.16 -0.1 0.18 -0.16 0.26 -0.2 C0.33 -0.4 0.36 -0.56 0.37 -0.68 C0.24 -0.76 0.1 -0.72 0 -0.75 C-0.1 -0.72 -0.24 -0.76 -0.37 -0.68 C-0.36 -0.56 -0.33 -0.4 -0.26 -0.2 C-0.18 -0.16 -0.16 -0.1 -0.15 0 Z',
  );
  const g = c.createLinearGradient(-0.3, 0, 0.32, -0.7);
  g.addColorStop(0, '#c03a4c');
  g.addColorStop(0.5, '#96263a');
  g.addColorStop(1, '#4e1024');
  c.fillStyle = g;
  c.fill(cloth);
  c.save();
  c.clip(cloth);
  for (const [x, w, color] of [
    [-0.2, 0.05, 'rgba(50,6,22,0.4)'],
    [-0.12, 0.025, 'rgba(255,150,150,0.2)'],
    [0.09, 0.05, 'rgba(50,6,22,0.45)'],
    [0.16, 0.022, 'rgba(255,150,150,0.18)'],
    [0.26, 0.05, 'rgba(40,4,18,0.45)'],
  ] as const) {
    c.strokeStyle = color;
    c.lineWidth = w;
    c.beginPath();
    c.moveTo(x * 0.6, -0.24);
    c.quadraticCurveTo(x * 0.9, -0.5, x * 1.25, -0.8);
    c.stroke();
  }
  c.restore();
  c.strokeStyle = 'rgba(255,214,190,0.55)';
  c.lineWidth = 0.01;
  c.stroke(cloth);
  // Waist tie.
  c.strokeStyle = '#f3e2c4';
  c.lineWidth = 0.032;
  c.beginPath();
  c.moveTo(-0.27, -0.21);
  c.quadraticCurveTo(0, -0.27, 0.27, -0.21);
  c.stroke();
  // Pocket, with a pencil for looking busy.
  c.strokeStyle = '#f0b84e';
  c.lineWidth = 0.026;
  c.beginPath();
  c.moveTo(0.07, -0.42);
  c.lineTo(0.1, -0.31);
  c.stroke();
  c.fillStyle = '#7d1d31';
  c.strokeStyle = 'rgba(243,226,196,0.8)';
  c.lineWidth = 0.011;
  const pocket = new Path2D('M-0.13 -0.38 L0.15 -0.38 L0.13 -0.55 C0.08 -0.59 -0.07 -0.59 -0.11 -0.55 Z');
  c.fill(pocket);
  c.stroke(pocket);
}

export function arm(c: Ctx): void {
  c.lineWidth = 0.05;
  c.strokeStyle = '#b9a88f';
  const path = new Path2D('M0 0 C0.13 -0.06 0.15 -0.2 0.04 -0.3');
  c.stroke(path);
  c.lineWidth = 0.028;
  c.strokeStyle = '#fbf0d8';
  c.stroke(path);
  c.fillStyle = '#fbf0d8';
  c.beginPath();
  c.ellipse(0.02, -0.32, 0.045, 0.038, 0.4, 0, 7);
  c.fill();
}

export function leg(c: Ctx): void {
  c.strokeStyle = '#6d5a62';
  c.lineWidth = 0.03;
  c.stroke(new Path2D('M0 0 C0.05 -0.1 0.02 -0.2 0.04 -0.3 L0.12 -0.32'));
}

export function ruff(c: Ctx): void {
  const roll = dice(11);
  c.fillStyle = '#cfcabb';
  c.beginPath();
  c.arc(0, 0, 0.2, 0, 7);
  c.fill();
  const layers: [number, number, string[]][] = [
    [0.45, 260, ['#5d7a8c', '#7f9aa3', '#68708a']],
    [0.4, 320, ['#a9bab6', '#97aeb0', '#c2c0b2']],
    [0.34, 380, ['#ddd8c6', '#cdcab8', '#ece4d0']],
    [0.27, 420, ['#fffaf0', '#f4ecd9', '#e6dcc6']],
  ];
  for (const [reach, count, colors] of layers)
    for (let i = 0; i < count; i++) {
      const a = roll(0, Math.PI * 2);
      const start = roll(0, 0.16);
      const down = 1 - 0.22 * Math.sin(a);
      hair(
        c,
        Math.cos(a) * start * 1.2,
        Math.sin(a) * start,
        a,
        (reach - start) * down * roll(0.82, 1.12) * (1 + 0.2 * Math.abs(Math.cos(a))),
        roll(0.007, 0.014),
        colors[i % colors.length],
        roll(-0.2, 0.2) - 0.25 * Math.cos(a),
      );
    }
}

export function mask(c: Ctx): void {
  const face = new Path2D(
    'M0 -0.37 C0.17 -0.36 0.39 -0.18 0.43 0.06 C0.46 0.28 0.27 0.4 0 0.4 C-0.27 0.4 -0.46 0.28 -0.43 0.06 C-0.39 -0.18 -0.17 -0.36 0 -0.37 Z',
  );
  c.save();
  c.shadowColor = 'rgba(214,240,240,0.55)';
  c.shadowBlur = 22;
  c.fillStyle = '#ffffff';
  c.fill(face);
  c.restore();
  const g = c.createRadialGradient(-0.08, 0.14, 0.05, 0, 0.02, 0.5);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.6, '#f6f5ee');
  g.addColorStop(0.86, '#cfd9da');
  g.addColorStop(1, '#8ea3b4');
  c.fillStyle = g;
  c.fill(face);
  // A tuft where the antennae grow.
  const roll = dice(21);
  for (let i = 0; i < 90; i++) {
    const x = roll(-0.17, 0.17);
    hair(c, x, 0.36 - Math.abs(x) * 0.25, Math.PI / 2 - x * 3.4 + roll(-0.3, 0.3), roll(0.06, 0.15), 0.008, i % 3 ? '#f4eddc' : '#b9c3c2');
  }
  // The faintest blush. It knows what it did.
  c.save();
  c.clip(face);
  for (const side of [-1, 1]) {
    const blush = c.createRadialGradient(side * 0.29, -0.09, 0, side * 0.29, -0.09, 0.13);
    blush.addColorStop(0, 'rgba(226,128,128,0.42)');
    blush.addColorStop(1, 'rgba(226,128,128,0)');
    c.fillStyle = blush;
    c.fillRect(-0.5, -0.5, 1, 1);
  }
  c.restore();
}

/** One dark eye, its outer corner drooping. Mirrored for the left. */
export function eye(c: Ctx): void {
  c.save();
  c.rotate(-0.2);
  const g = c.createRadialGradient(0.01, -0.05, 0.01, 0, 0, 0.17);
  g.addColorStop(0, '#2c2744');
  g.addColorStop(0.75, '#0c0a16');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 0.108, 0.158, 0, 0, 7);
  c.fill();
  c.restore();
}

export function glint(c: Ctx): void {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.ellipse(0.0, 0.0, 0.032, 0.042, 0.3, 0, 7);
  c.ellipse(-0.045, -0.085, 0.013, 0.016, 0, 0, 7);
  c.fill();
}

/** Obviously not real. */
export function moustache(c: Ctx): void {
  const half = new Path2D(
    'M0 0.035 C0.07 0.1 0.17 0.08 0.24 0.01 C0.29 -0.035 0.36 -0.03 0.375 0.03 C0.385 0.075 0.345 0.1 0.315 0.075 C0.335 0.14 0.44 0.13 0.445 0.03 C0.45 -0.08 0.34 -0.125 0.23 -0.115 C0.13 -0.105 0.05 -0.09 0 -0.04 Z',
  );
  const roll = dice(4);
  for (const side of [1, -1]) {
    c.save();
    c.scale(side, 1);
    const g = c.createLinearGradient(0, 0.1, 0, -0.12);
    g.addColorStop(0, '#4d2f2c');
    g.addColorStop(1, '#150b10');
    c.fillStyle = g;
    c.fill(half);
    c.clip(half);
    for (let i = 0; i < 46; i++) {
      const y = roll(-0.1, 0.09);
      c.strokeStyle = roll() < 0.5 ? 'rgba(170,112,90,0.34)' : 'rgba(10,4,8,0.5)';
      c.lineWidth = 0.006;
      c.beginPath();
      c.moveTo(0, y * 0.5);
      c.bezierCurveTo(0.12, y + 0.05, 0.22, y - 0.05, 0.42, y * 0.8);
      c.stroke();
    }
    c.restore();
  }
}
