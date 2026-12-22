import { dice, type Ctx } from './paint';

/**
 * The moth, painted part by part: a rosy maple moth, all fluff. Units match the
 * shop, y is up, and each part's origin is the point it hangs from. Right-hand
 * parts are mirrored for the left.
 *
 * What keeps it sweet rather than eerie: a furry face with no bare mask, round
 * eyes with warmth in them, paws instead of limbs, and no eye-like wing spots.
 */

const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t);
const css = (rgb: number[], alpha = 1) => `rgba(${rgb.map(Math.round).join(',')},${alpha})`;

/** Fur colours from shadow to light. */
const FUR = [
  [176, 128, 112],
  [226, 188, 150],
  [250, 228, 190],
  [255, 248, 228],
];
function fur(light: number): number[] {
  const at = Math.min(0.999, Math.max(0, light)) * (FUR.length - 1);
  const i = Math.floor(at);
  return mix(FUR[i], FUR[i + 1], at - i);
}

/** One soft hair, thick at the root and gone at the tip. */
function hair(c: Ctx, x: number, y: number, angle: number, long: number, wide: number, color: string, bend = 0): void {
  const px = Math.cos(angle + Math.PI / 2) * wide;
  const py = Math.sin(angle + Math.PI / 2) * wide;
  const mx = x + Math.cos(angle) * long * 0.55;
  const my = y + Math.sin(angle) * long * 0.55;
  const tx = x + Math.cos(angle + bend) * long;
  const ty = y + Math.sin(angle + bend) * long;
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(x - px, y - py);
  c.quadraticCurveTo(mx - px, my - py, tx, ty);
  c.quadraticCurveTo(mx + px, my + py, x + px, y + py);
  c.fill();
}

/** A ball of fluff, lit from the upper left, its hairs falling outwards and down. */
function fluff(c: Ctx, cx: number, cy: number, rx: number, ry: number, seed: number, long = 0.1): void {
  const roll = dice(seed);
  const paint = (u: number, v: number, stretch: number, alpha: number) => {
    const light = 0.62 - u * 0.2 + v * 0.36 + roll(-0.1, 0.1) - Math.hypot(u, v) ** 3 * 0.16;
    const angle = Math.atan2(v * 0.9 - 0.5, u * 1.1 + roll(-0.25, 0.25));
    hair(c, cx + u * rx, cy + v * ry, angle, long * stretch, 0.011, css(fur(light), alpha), roll(-0.35, 0.35));
  };
  // The rim first, so the outline is soft.
  for (let i = 0; i < 420; i++) {
    const a = roll(0, Math.PI * 2);
    const u = Math.cos(a) * 0.94;
    const v = Math.sin(a) * 0.94;
    const light = 0.5 - u * 0.2 + v * 0.34 + roll(-0.08, 0.08);
    hair(c, cx + u * rx, cy + v * ry, Math.atan2(v * rx - 0.12, u * ry), long * roll(0.6, 1.05), 0.013, css(fur(light)), roll(-0.4, 0.4));
  }
  const g = c.createRadialGradient(cx - rx * 0.3, cy + ry * 0.4, 0, cx, cy, Math.max(rx, ry) * 1.1);
  g.addColorStop(0, css(fur(0.98)));
  g.addColorStop(0.6, css(fur(0.72)));
  g.addColorStop(1, css(fur(0.36)));
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(cx, cy, rx * 0.98, ry * 0.98, 0, 0, 7);
  c.fill();
  for (let i = 0; i < 1500; i++) {
    const a = roll(0, Math.PI * 2);
    const r = Math.sqrt(roll()) * 0.93;
    paint(Math.cos(a) * r, Math.sin(a) * r, roll(0.5, 0.95), 0.55);
  }
}

const FOREWING = new Path2D('M0 0.1 C0.22 0.5 0.62 0.86 1.02 0.88 C1.32 0.89 1.46 0.68 1.38 0.42 C1.3 0.12 1.08 -0.16 0.78 -0.22 C0.48 -0.27 0.18 -0.2 0 -0.08 Z');
const HINDWING = new Path2D('M0 0.08 C0.3 0.16 0.72 0.1 0.92 -0.12 C1.08 -0.32 1 -0.62 0.76 -0.72 C0.5 -0.82 0.22 -0.64 0.08 -0.36 C0.02 -0.22 -0.02 -0.06 0 0.08 Z');

/** Soft velvet wings: rose at the edge and root, cream between. */
function wing(c: Ctx, shape: Path2D, seed: number, reach: number, from: number, to: number): void {
  const roll = dice(seed);
  c.save();
  c.shadowColor = 'rgba(255, 206, 190, 0.35)';
  c.shadowBlur = 20;
  c.fillStyle = '#dc93a0';
  c.fill(shape);
  c.restore();

  c.save();
  c.clip(shape);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, reach);
  g.addColorStop(0, '#b9657c');
  g.addColorStop(0.24, '#d98a9a');
  g.addColorStop(0.42, '#f6d3b8');
  g.addColorStop(0.56, '#fdeccb');
  g.addColorStop(0.7, '#f4c9b8');
  g.addColorStop(0.84, '#df8f9f');
  g.addColorStop(1, '#c97089');
  c.fillStyle = g;
  c.fillRect(-0.3, -1.2, 2.2, 2.4);

  // Down: short strokes running outwards, in the colours already there.
  for (let i = 0; i < 2600; i++) {
    const a = roll(from, to);
    const r = roll(0.06, reach);
    const pale = roll() < 0.6;
    hair(c, Math.cos(a) * r, Math.sin(a) * r, a + roll(-0.12, 0.12), roll(0.05, 0.11), 0.006, pale ? `rgba(255,246,228,${roll(0.08, 0.3)})` : `rgba(168,74,102,${roll(0.05, 0.16)})`);
  }
  // Barely-there veins.
  for (let i = 1; i < 6; i++) {
    const a = from + ((to - from) * i) / 6;
    c.strokeStyle = 'rgba(160,78,100,0.2)';
    c.lineWidth = 0.012;
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(Math.cos(a + 0.1) * reach * 0.5, Math.sin(a + 0.1) * reach * 0.5, Math.cos(a) * reach, Math.sin(a) * reach);
    c.stroke();
  }
  // A soft light edge.
  for (const [width, alpha] of [[0.11, 0.16], [0.05, 0.3], [0.02, 0.7]] as const) {
    c.strokeStyle = `rgba(255,238,220,${alpha})`;
    c.lineWidth = width;
    c.stroke(shape);
  }
  c.restore();
}

export const forewing = (c: Ctx): void => wing(c, FOREWING, 3, 1.42, -0.42, 1.15);
export const hindwing = (c: Ctx): void => wing(c, HINDWING, 8, 1.12, -1.75, 0.2);

/** A short, plump feather. */
export function antenna(c: Ctx): void {
  const point = (t: number): [number, number] => {
    const u = 1 - t;
    const at = (b: number, d: number, e: number) => 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * e;
    return [at(0.02, 0.16, 0.5), at(0.26, 0.52, 0.52)];
  };
  const roll = dice(17);
  for (let i = 8; i <= 150; i++) {
    const t = i / 150;
    const [x, y] = point(t);
    const [x2, y2] = point(Math.max(0, t - 0.02));
    const along = Math.atan2(y - y2, x - x2);
    const long = 0.125 * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.12)) ** 0.7;
    for (const side of [-1, 1])
      hair(c, x, y, along + side * 0.8, long * roll(0.85, 1.1), 0.012, css(mix([226, 150, 158], [255, 232, 204], roll(0.2, 1) * (side > 0 ? 1 : 0.7))), side * -0.25);
  }
  c.strokeStyle = '#c07f82';
  c.lineWidth = 0.026;
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 1; i <= 24; i++) c.lineTo(...point((i / 24) * 0.96));
  c.stroke();
}

export const torso = (c: Ctx): void => fluff(c, 0, 0, 0.36, 0.38, 5, 0.11);

export function head(c: Ctx): void {
  fluff(c, 0, 0, 0.47, 0.4, 11, 0.1);
  // A tuft on top.
  const roll = dice(23);
  for (let i = 0; i < 60; i++) {
    const x = roll(-0.1, 0.1);
    hair(c, x, 0.36, Math.PI / 2 - x * 5 + roll(-0.2, 0.2), roll(0.08, 0.17), 0.013, css(fur(roll(0.7, 1))), roll(-0.4, 0.4));
  }
  for (const side of [-1, 1]) {
    const x = side * 0.32;
    const blush = c.createRadialGradient(x, -0.12, 0, x, -0.12, 0.13);
    blush.addColorStop(0, 'rgba(238,128,128,0.5)');
    blush.addColorStop(1, 'rgba(238,128,128,0)');
    c.fillStyle = blush;
    c.fillRect(x - 0.13, -0.25, 0.26, 0.26);
  }
}

/** Round and shiny, with warm brown in it. */
export function eye(c: Ctx): void {
  const r = 0.118;
  c.fillStyle = 'rgba(150,96,84,0.28)';
  c.beginPath();
  c.arc(0, 0, r * 1.14, 0, 7);
  c.fill();
  const g = c.createRadialGradient(0, -r * 0.72, r * 0.05, 0, 0, r);
  g.addColorStop(0, '#a5623c');
  g.addColorStop(0.45, '#5b3026');
  g.addColorStop(1, '#24141a');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, r, 0, 7);
  c.fill();
}

export function glint(c: Ctx): void {
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.arc(0, 0, 0.038, 0, 7);
  c.fill();
  c.fillStyle = 'rgba(255,236,214,0.85)';
  c.beginPath();
  c.arc(0.072, -0.082, 0.017, 0, 7);
  c.fill();
}

/** Grows over the eye until there is nothing else left. */
export function pupil(c: Ctx): void {
  c.fillStyle = '#120a10';
  c.beginPath();
  c.arc(0, 0, 0.112, 0, 7);
  c.fill();
}

/** The flame, as seen in the eye of someone who should know better. */
export function reflection(c: Ctx): void {
  const g = c.createRadialGradient(0, -0.02, 0, 0, 0, 0.07);
  g.addColorStop(0, '#fff3c4');
  g.addColorStop(0.5, '#ffb347');
  g.addColorStop(1, '#ff7a2a');
  c.fillStyle = g;
  c.fill(new Path2D('M0 0.07 C0.034 0.03 0.036 -0.02 0.02 -0.042 C0.008 -0.056 -0.008 -0.056 -0.02 -0.042 C-0.036 -0.02 -0.034 0.03 0 0.07 Z'));
}

/** Very wide open, for lying with. The pupil is separate so it can dart about. */
export function eyeWide(c: Ctx): void {
  c.fillStyle = '#8a5648';
  c.beginPath();
  c.arc(0, 0, 0.15, 0, 7);
  c.fill();
  const g = c.createLinearGradient(0, 0.13, 0, -0.13);
  g.addColorStop(0, '#e9d3c4');
  g.addColorStop(0.35, '#fffaf0');
  g.addColorStop(1, '#fff6e6');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 0.132, 0, 7);
  c.fill();
}

export function pinpoint(c: Ctx): void {
  c.fillStyle = '#7a452e';
  c.beginPath();
  c.arc(0, 0, 0.056, 0, 7);
  c.fill();
  c.fillStyle = '#1c0f14';
  c.beginPath();
  c.arc(0, 0, 0.037, 0, 7);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(-0.016, 0.019, 0.014, 0, 7);
  c.fill();
}

/** Shut with joy. */
export function eyeHappy(c: Ctx): void {
  c.strokeStyle = '#4a2a28';
  c.lineWidth = 0.034;
  c.beginPath();
  c.arc(0, -0.05, 0.1, Math.PI * 0.14, Math.PI * 0.86);
  c.stroke();
}

/** Lips of someone who has never whistled before. */
export function mouthWhistle(c: Ctx): void {
  c.fillStyle = '#c98274';
  c.beginPath();
  c.ellipse(0, 0, 0.05, 0.056, 0, 0, 7);
  c.fill();
  c.fillStyle = '#4a1f28';
  c.beginPath();
  c.ellipse(0, 0, 0.026, 0.031, 0, 0, 7);
  c.fill();
}

/** Trying to smile. Failing. */
export function mouthGuilty(c: Ctx): void {
  c.strokeStyle = '#5b2f30';
  c.lineWidth = 0.026;
  c.stroke(new Path2D('M-0.13 0.012 C-0.1 0.034 -0.075 0.03 -0.05 0.006 C-0.025 -0.018 0 -0.014 0.025 0.008 C0.05 0.03 0.08 0.028 0.13 -0.012'));
}

export function mouthHappy(c: Ctx): void {
  c.fillStyle = '#7a3038';
  c.fill(new Path2D('M-0.1 0.03 C-0.05 0.015 0.05 0.015 0.1 0.03 C0.09 -0.06 0.04 -0.09 0 -0.09 C-0.04 -0.09 -0.09 -0.06 -0.1 0.03 Z'));
  c.fillStyle = '#e58a86';
  c.fill(new Path2D('M-0.05 -0.06 C-0.02 -0.035 0.02 -0.035 0.05 -0.06 C0.03 -0.085 -0.03 -0.085 -0.05 -0.06 Z'));
}

/** All the way open. */
export function mouthScream(c: Ctx): void {
  const mouth = new Path2D('M0 0.15 C0.1 0.15 0.15 0.08 0.145 -0.03 C0.14 -0.15 0.08 -0.22 0 -0.22 C-0.08 -0.22 -0.14 -0.15 -0.145 -0.03 C-0.15 0.08 -0.1 0.15 0 0.15 Z');
  c.fillStyle = '#4a1420';
  c.fill(mouth);
  c.save();
  c.clip(mouth);
  c.fillStyle = '#e0787c';
  c.beginPath();
  c.ellipse(0, -0.2, 0.11, 0.1, 0, 0, 7);
  c.fill();
  c.fillStyle = '#c4525c';
  c.beginPath();
  c.ellipse(0, 0.1, 0.02, 0.045, 0, 0, 7);
  c.fill();
  c.restore();
  c.strokeStyle = '#7a2c34';
  c.lineWidth = 0.016;
  c.stroke(mouth);
}

/** For a moth that has told its employer it has a cold. */
export function nose(c: Ctx): void {
  const g = c.createRadialGradient(-0.015, 0.018, 0.005, 0, 0, 0.062);
  g.addColorStop(0, '#ff9c8c');
  g.addColorStop(0.5, '#ec5148');
  g.addColorStop(1, '#b62d34');
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(0, 0, 0.06, 0.05, 0, 0, 7);
  c.fill();
  c.fillStyle = 'rgba(255,255,255,0.85)';
  c.beginPath();
  c.ellipse(-0.02, 0.02, 0.013, 0.01, 0.5, 0, 7);
  c.fill();
}

/** Two strips, applied by someone with no hands. */
export function bandage(c: Ctx): void {
  for (const [angle, length] of [[0.62, 0.5], [-0.75, 0.42]]) {
    c.save();
    c.rotate(angle);
    c.shadowColor = 'rgba(60,20,40,0.45)';
    c.shadowBlur = 6;
    const g = c.createLinearGradient(0, 0.085, 0, -0.085);
    g.addColorStop(0, '#fffdf6');
    g.addColorStop(1, '#ded3c2');
    c.fillStyle = g;
    c.beginPath();
    c.roundRect(-length / 2, -0.085, length, 0.17, 0.03);
    c.fill();
    c.shadowBlur = 0;
    c.strokeStyle = 'rgba(140,120,100,0.35)';
    c.lineWidth = 0.008;
    for (let x = -length / 2 + 0.05; x < length / 2; x += 0.05) c.stroke(new Path2D(`M${x} -0.075 L${x} 0.075`));
    c.restore();
  }
}

/** Extra colour for the cheeks when it has been found out. */
export function flush(c: Ctx): void {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 0.16);
  g.addColorStop(0, 'rgba(240,84,84,0.62)');
  g.addColorStop(1, 'rgba(240,84,84,0)');
  c.fillStyle = g;
  c.fillRect(-0.16, -0.16, 0.32, 0.32);
}

export function sweat(c: Ctx): void {
  const g = c.createLinearGradient(-0.05, 0.05, 0.05, -0.07);
  g.addColorStop(0, '#f4fcff');
  g.addColorStop(1, '#7dbbe8');
  c.fillStyle = g;
  c.fill(new Path2D('M0 0.11 C0.035 0.04 0.058 0 0.05 -0.035 C0.04 -0.08 -0.04 -0.08 -0.05 -0.035 C-0.058 0 -0.035 0.04 0 0.11 Z'));
  c.fillStyle = 'rgba(255,255,255,0.9)';
  c.beginPath();
  c.arc(-0.018, -0.025, 0.013, 0, 7);
  c.fill();
}

/** The same eye shut: a small contented curve. */
export function eyeShut(c: Ctx): void {
  c.strokeStyle = '#4a2a28';
  c.lineWidth = 0.03;
  c.beginPath();
  c.arc(0, 0.05, 0.1, Math.PI * 1.15, Math.PI * 1.85);
  c.stroke();
}

/** Raised at the inner end. It is sorry in advance. */
export function brow(c: Ctx): void {
  c.strokeStyle = '#a8706a';
  c.lineWidth = 0.034;
  c.beginPath();
  c.moveTo(-0.06, 0.022);
  c.quadraticCurveTo(0.01, 0.026, 0.07, -0.024);
  c.stroke();
}

export const paw = (c: Ctx): void => fluff(c, 0, 0, 0.082, 0.075, 31, 0.035);
export const foot = (c: Ctx): void => fluff(c, 0, 0, 0.105, 0.075, 37, 0.04);

/** A small round apron on a round tummy. */
export function apronFront(c: Ctx): void {
  const cloth = new Path2D('M-0.24 0.02 C-0.1 -0.035 0.1 -0.035 0.24 0.02 C0.31 -0.1 0.32 -0.26 0.24 -0.36 C0.12 -0.45 -0.12 -0.45 -0.24 -0.36 C-0.32 -0.26 -0.31 -0.1 -0.24 0.02 Z');
  const g = c.createLinearGradient(-0.25, 0, 0.25, -0.4);
  g.addColorStop(0, '#5f9a86');
  g.addColorStop(0.6, '#437567');
  g.addColorStop(1, '#2c5350');
  c.fillStyle = g;
  c.fill(cloth);
  c.save();
  c.clip(cloth);
  for (const x of [-0.17, 0.02, 0.19]) {
    c.strokeStyle = 'rgba(18,48,48,0.22)';
    c.lineWidth = 0.035;
    c.beginPath();
    c.moveTo(x * 0.9, 0);
    c.quadraticCurveTo(x * 1.15, -0.2, x, -0.45);
    c.stroke();
  }
  c.strokeStyle = 'rgba(255,240,214,0.85)';
  c.lineWidth = 0.03;
  c.stroke(cloth);
  c.restore();
  const pocket = new Path2D('M-0.1 -0.14 L0.1 -0.14 C0.105 -0.22 0.08 -0.28 0 -0.285 C-0.08 -0.28 -0.105 -0.22 -0.1 -0.14 Z');
  c.fillStyle = '#386659';
  c.fill(pocket);
  c.strokeStyle = 'rgba(255,240,214,0.75)';
  c.lineWidth = 0.013;
  c.stroke(pocket);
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
    g.addColorStop(0, '#6b4236');
    g.addColorStop(1, '#321c1a');
    c.fillStyle = g;
    c.fill(half);
    c.clip(half);
    for (let i = 0; i < 40; i++) {
      const y = roll(-0.1, 0.09);
      c.strokeStyle = roll() < 0.5 ? 'rgba(196,138,108,0.3)' : 'rgba(30,14,12,0.35)';
      c.lineWidth = 0.007;
      c.beginPath();
      c.moveTo(0, y * 0.5);
      c.bezierCurveTo(0.12, y + 0.05, 0.22, y - 0.05, 0.42, y * 0.8);
      c.stroke();
    }
    c.restore();
  }
}
