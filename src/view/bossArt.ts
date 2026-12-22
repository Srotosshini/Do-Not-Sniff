import type { Ctx } from './paint';

/**
 * The boss, painted part by part, facing right: a snail who has managed this shop
 * for a very long time. Units match the shop, y is up, and each part's origin is
 * the point it hangs from.
 *
 * Kin to the moth: soft shapes and warm colours, tired rather than frightening.
 */

const SKIN = { shine: '#dfe6bd', light: '#c3cf9f', mid: '#94a67f', dark: '#5d7365', line: '#3f5049' };
const CLOTH = { light: '#56486f', mid: '#3b3152', dark: '#241d38' };
const SHIRT = { light: '#efe6d8', mid: '#cfc3c0', dark: '#94879a' };

function linear(c: Ctx, from: [number, number], to: [number, number], colors: string[]): CanvasGradient {
  const g = c.createLinearGradient(...from, ...to);
  colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
  return g;
}

/** Fills a shape, runs `inside` clipped to it, then lays a soft light edge along its rim. */
function shape(c: Ctx, path: Path2D, fill: string | CanvasGradient, inside: () => void = () => {}, rim = 'rgba(250,244,222,0.5)'): void {
  c.fillStyle = fill;
  c.fill(path);
  c.save();
  c.clip(path);
  inside();
  c.strokeStyle = rim;
  for (const [width, alpha] of [[0.09, 0.2], [0.045, 0.35], [0.018, 0.8]] as const) {
    c.globalAlpha = alpha;
    c.lineWidth = width;
    c.stroke(path);
  }
  c.restore();
}

function line(c: Ctx, path: string, color: string, width: number): void {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(path));
}

export const SHELL = 1.15;

/**
 * A polished shell, shaded pixel by pixel: every point knows which turn of the
 * spiral it is on and how far across it, so each turn can be lit like a tube.
 */
export function shell(c: Ctx): void {
  const size = 560;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const flat = canvas.getContext('2d')!;
  const image = flat.createImageData(size, size);
  const reach = SHELL * 1.04;
  // Each turn is this much smaller than the one outside it.
  const shrink = Math.log(1 / 0.5);
  const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * Math.min(1, Math.max(0, t)));
  const smooth = (a: number, b: number, v: number) => {
    const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
    return t * t * (3 - 2 * t);
  };
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * 2 * reach - reach;
      const y = reach - ((j + 0.5) / size) * 2 * reach;
      const r = Math.hypot(x, y);
      // The mouth of the shell is at the lower right, behind his back.
      const turn = (((Math.atan2(y, x) + 0.9) / (Math.PI * 2)) % 1 + 1) % 1;
      const depth = Math.log(SHELL / Math.max(r, 0.004)) / shrink - turn;
      const edge = (SHELL * Math.exp(-shrink * turn) - r) / 0.008;
      if (edge < 0) continue;
      const across = depth - Math.floor(depth);
      const along = Math.floor(depth) + turn;
      const angle = Math.atan2(y, x);
      // Lit from the upper left, as a tube wound around the middle.
      const slope = Math.cos(across * Math.PI);
      const facing = slope * (Math.cos(angle) * -0.62 + Math.sin(angle) * 0.72) + Math.sin(across * Math.PI) * 0.66;
      const ridge = 0.5 + 0.5 * Math.sin(along * 46 + Math.sin(across * 3) * 1.4);
      const band = smooth(0.3, 0.42, across) * (1 - smooth(0.58, 0.72, across));
      let rgb = mix([38, 28, 62], [94, 66, 118], 0.35 + facing * 0.75 - ridge * 0.16);
      rgb = mix(rgb, mix([120, 62, 58], [246, 178, 104], 0.2 + facing * 0.75 - ridge * 0.2), band * 0.86);
      rgb = mix(rgb, [255, 236, 214], Math.max(0, facing - 0.82) * 2.2);
      rgb = mix(rgb, [22, 14, 38], (1 - smooth(0, 0.11, across)) * 0.8 + smooth(0.93, 1, across) * 0.5);
      const at = (j * size + i) * 4;
      image.data[at] = rgb[0];
      image.data[at + 1] = rgb[1];
      image.data[at + 2] = rgb[2];
      image.data[at + 3] = Math.min(1, edge) * 255;
    }
  flat.putImageData(image, 0, 0);
  c.save();
  c.scale(1, -1);
  c.drawImage(canvas, -reach, -reach, reach * 2, reach * 2);
  c.restore();
  // Moonlight along the outer edge.
  c.lineWidth = 0.03;
  c.strokeStyle = 'rgba(190,212,255,0.55)';
  c.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = 0.7 + (i / 60) * 2.9;
    const r = SHELL * Math.exp(-shrink * ((a + 0.9) / (Math.PI * 2))) - 0.022;
    c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  c.stroke();
}

/** Neck and chest, in a shirt, tie and waistcoat. Origin at the desk's edge. */
export function body(c: Ctx): void {
  const whole = new Path2D(
    'M-0.5 -0.8 C-0.72 -0.1 -0.62 0.42 -0.3 0.74 C-0.1 0.94 0.06 1.06 0.1 1.34 C0.24 1.5 0.62 1.48 0.7 1.32 C0.68 1.08 0.76 0.92 0.86 0.62 C0.98 0.2 0.96 -0.3 0.86 -0.8 Z',
  );
  shape(c, whole, linear(c, [-0.2, 1.2], [0.9, 0.9], [SKIN.mid, SKIN.light, SKIN.mid]), () => {
    line(c, 'M0.02 1.2 C0.3 1.1 0.5 1.12 0.72 1.18 M0 1.08 C0.3 0.98 0.5 1.0 0.76 1.06', 'rgba(63,80,73,0.35)', 0.022);
    // Shirt.
    c.fillStyle = linear(c, [-0.4, 0.2], [0.95, 0.2], [SHIRT.dark, SHIRT.light, SHIRT.mid]);
    c.fill(new Path2D('M-0.8 -0.9 L-0.7 0.6 C-0.2 0.86 0.3 0.82 0.52 0.86 C0.66 0.9 0.74 0.96 0.95 0.98 L1.1 -0.9 Z'));
    // Waistcoat, open at the neck.
    c.fillStyle = linear(c, [-0.5, 0.5], [0.95, -0.3], [CLOTH.light, CLOTH.mid, CLOTH.dark]);
    c.fill(new Path2D('M-0.8 -0.9 L-0.75 0.62 C-0.3 0.84 0.06 0.86 0.3 0.84 C0.36 0.6 0.46 0.36 0.62 0.12 C0.7 0.34 0.78 0.56 0.8 0.86 L1.1 0.9 L1.1 -0.9 Z'));
    for (let x = -0.7; x < 1; x += 0.13) line(c, `M${x} -0.9 C${x - 0.03} -0.2 ${x + 0.02} 0.3 ${x + 0.12} 0.9`, 'rgba(178,150,206,0.13)', 0.016);
    line(c, 'M0.3 0.84 C0.36 0.6 0.46 0.36 0.62 0.12 C0.7 0.34 0.78 0.56 0.8 0.86', 'rgba(20,12,34,0.55)', 0.02);
  });
  for (const [x, y] of [[0.63, 0.02], [0.645, -0.17], [0.65, -0.36]] as const) {
    c.fillStyle = '#d9a75e';
    c.beginPath();
    c.arc(x, y, 0.032, 0, 7);
    c.fill();
  }
  line(c, 'M0.63 0.02 C0.5 -0.2 0.24 -0.18 0.12 -0.02', '#d9a75e', 0.016);
  // A tie that was straight this morning.
  c.fillStyle = linear(c, [0.45, 0.8], [0.7, 0.2], ['#a2434f', '#6e2438']);
  c.fill(new Path2D('M0.53 0.86 L0.69 0.86 L0.665 0.75 L0.72 0.38 L0.63 0.16 L0.53 0.38 L0.575 0.75 Z'));
  line(c, 'M0.57 0.62 L0.69 0.54 M0.555 0.48 L0.705 0.38', 'rgba(244,196,150,0.5)', 0.018);
  // Collar.
  for (const d of ['M0.14 1.0 C0.3 0.98 0.48 0.94 0.6 0.88 L0.44 0.7 L0.2 0.8 Z', 'M0.6 0.88 C0.68 0.93 0.74 0.98 0.78 1.02 L0.83 0.84 L0.74 0.72 Z'])
    shape(c, new Path2D(d), linear(c, [0.2, 1], [0.8, 0.7], [SHIRT.light, SHIRT.mid]), undefined, 'rgba(120,100,130,0.5)');
}

/** Origin where it sits on the neck. */
export function head(c: Ctx): void {
  const skull = new Path2D(
    'M-0.4 -0.06 C-0.48 0.24 -0.28 0.5 0.08 0.52 C0.46 0.54 0.76 0.36 0.8 0.08 C0.82 -0.1 0.74 -0.24 0.58 -0.28 C0.42 -0.38 0.14 -0.4 -0.06 -0.34 C-0.26 -0.3 -0.37 -0.2 -0.4 -0.06 Z',
  );
  const skin = c.createRadialGradient(0.1, 0.26, 0.05, 0.16, 0.08, 0.72);
  skin.addColorStop(0, SKIN.shine);
  skin.addColorStop(0.42, SKIN.light);
  skin.addColorStop(0.8, SKIN.mid);
  skin.addColorStop(1, SKIN.dark);
  shape(c, skull, skin, () => {
    // A paler muzzle, and cheeks that have seen some winters.
    for (const [x, y, r, color] of [[0.6, -0.12, 0.34, '232,232,200,0.6'], [0.2, -0.06, 0.2, '226,142,112,0.42'], [0.78, 0.02, 0.14, '226,142,112,0.36']] as const) {
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${color})`);
      g.addColorStop(1, `rgba(${color.replace(/[\d.]+$/, '0')})`);
      c.fillStyle = g;
      c.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const [x, y, r] of [[-0.16, 0.3, 0.035], [-0.05, 0.38, 0.022], [-0.24, 0.17, 0.025], [-0.13, 0.15, 0.017]] as const) {
      c.fillStyle = 'rgba(93,115,101,0.4)';
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  });
  // The mouth of someone reading last month's figures.
  line(c, 'M0.75 -0.1 C0.64 -0.06 0.5 -0.07 0.38 -0.15', SKIN.line, 0.03);
  line(c, 'M0.34 -0.1 C0.33 -0.15 0.34 -0.2 0.38 -0.23', 'rgba(63,80,73,0.5)', 0.02);
}

/** Origin at the root. The eye sits at STALK. */
export const STALK = 0.46;
export function stalk(c: Ctx): void {
  shape(
    c,
    new Path2D(`M-0.095 -0.1 C-0.075 0.1 -0.06 0.24 -0.07 ${STALK} L0.07 ${STALK} C0.06 0.24 0.075 0.1 0.095 -0.1 Z`),
    linear(c, [-0.09, 0], [0.09, 0], [SKIN.mid, SKIN.light, SKIN.mid]),
  );
}

const EYE = 0.185;
export function eyeball(c: Ctx): void {
  c.fillStyle = SKIN.mid;
  c.beginPath();
  c.arc(0, 0, EYE * 1.15, 0, 7);
  c.fill();
  c.fillStyle = linear(c, [-0.1, 0.15], [0.1, -0.18], ['#fffaf0', '#f1e2d2', '#c9aeb0']);
  c.beginPath();
  c.arc(0, 0, EYE, 0, 7);
  c.fill();
}

export function pupil(c: Ctx): void {
  c.fillStyle = '#9a6440';
  c.beginPath();
  c.arc(0, 0, 0.1, 0, 7);
  c.fill();
  c.fillStyle = '#22141f';
  c.beginPath();
  c.arc(0, 0, 0.068, 0, 7);
  c.fill();
  c.fillStyle = '#fff';
  c.beginPath();
  c.arc(-0.026, 0.032, 0.021, 0, 7);
  c.fill();
}

/** An upper lid closed by this much, 0 to 1, with the bag that lives under the eye. */
export function lid(c: Ctx, closed: number): void {
  const r = EYE * 1.17;
  const y = r - closed * 2 * r;
  const half = Math.sqrt(Math.max(0, r * r - y * y));
  const a = Math.atan2(y, half);
  c.save();
  c.beginPath();
  c.arc(0, 0, r, a, Math.PI - a);
  c.quadraticCurveTo(0, y - 0.035, half, y);
  c.closePath();
  c.fillStyle = linear(c, [0, r], [0, y - 0.04], [SKIN.shine, SKIN.light, SKIN.mid]);
  c.fill();
  c.restore();
  line(c, `M${-half} ${y} Q0 ${y - 0.035} ${half} ${y}`, SKIN.line, 0.024);
  c.strokeStyle = 'rgba(63,80,73,0.45)';
  c.lineWidth = 0.03;
  c.beginPath();
  c.arc(0, 0.01, r, Math.PI * 1.22, Math.PI * 1.78);
  c.stroke();
}

/** Shirt sleeve and garter, elbow on the desk, and a quill. Origin at the shoulder. */
export function arm(c: Ctx): void {
  // The quill goes behind the hand.
  c.save();
  c.translate(0.78, -0.4);
  c.rotate(-0.34);
  shape(c, new Path2D('M-0.012 -0.16 L0.012 -0.16 L0.02 0.18 C0.15 0.34 0.14 0.66 0.04 0.92 C-0.09 0.68 -0.11 0.38 -0.015 0.18 Z'), linear(c, [0, 0.2], [0, 0.9], ['#c9bfd0', '#fbf5ea']), () => {
    for (let i = 0; i < 9; i++) line(c, `M0.01 ${0.22 + i * 0.07} L0.13 ${0.3 + i * 0.07} M0 ${0.22 + i * 0.07} L-0.11 ${0.3 + i * 0.07}`, 'rgba(120,104,146,0.3)', 0.008);
  });
  c.restore();
  const sleeve = new Path2D('M-0.2 0.02 C-0.16 0.18 0.1 0.18 0.16 0.02 C0.2 -0.1 0.2 -0.18 0.26 -0.24 C0.38 -0.27 0.5 -0.27 0.62 -0.28 L0.62 -0.52 C0.4 -0.6 0.12 -0.64 -0.08 -0.54 C-0.22 -0.42 -0.24 -0.16 -0.2 0.02 Z');
  shape(c, sleeve, linear(c, [-0.1, 0.1], [0.2, -0.6], [SHIRT.light, SHIRT.light, SHIRT.mid, SHIRT.dark]), () => {
    line(c, 'M-0.3 -0.1 C-0.1 -0.16 0.1 -0.14 0.3 -0.06', '#8a3445', 0.07);
    line(c, 'M0.16 -0.3 C0.1 -0.36 0.02 -0.4 -0.04 -0.4 M0.24 -0.34 C0.2 -0.42 0.12 -0.48 0.04 -0.5', 'rgba(120,104,130,0.4)', 0.016);
  });
  shape(c, new Path2D('M0.7 -0.28 C0.84 -0.22 0.98 -0.3 0.97 -0.42 C0.96 -0.54 0.8 -0.57 0.68 -0.52 Z'), linear(c, [0.7, -0.25], [0.86, -0.55], [SKIN.light, SKIN.mid]));
  shape(c, new Path2D('M0.6 -0.24 L0.73 -0.25 L0.73 -0.54 L0.6 -0.56 Z'), SHIRT.light, undefined, 'rgba(120,100,130,0.5)');
}
