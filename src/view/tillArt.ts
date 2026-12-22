import type { Ctx } from './paint';

/** Customers seen from behind as they stand at the till, and the boss's humming. */

const COOL = 'rgba(150,186,240,0.85)';
const WARM = 'rgba(255,178,104,0.95)';

/** A dark shape with moonlight down its left side and candlelight down its right. */
function lit(c: Ctx, path: Path2D, fill: string, x0: number, x1: number, width = 0.07): void {
  c.fillStyle = fill;
  c.fill(path);
  c.save();
  c.clip(path);
  const g = c.createLinearGradient(x0, 0, x1, 0);
  g.addColorStop(0, COOL);
  g.addColorStop(0.3, 'rgba(150,186,240,0.05)');
  g.addColorStop(0.68, 'rgba(255,178,104,0.05)');
  g.addColorStop(1, WARM);
  c.strokeStyle = g;
  for (const [wide, alpha] of [[2.6, 0.16], [1.5, 0.28], [0.6, 0.8]] as const) {
    c.globalAlpha *= alpha;
    c.lineWidth = width * wide;
    c.stroke(path);
    c.globalAlpha /= alpha;
  }
  c.restore();
}

const oval = (x: number, y: number, rx: number, ry: number, turn = 0) => {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, turn, 0, 7);
  return p;
};

function feeler(c: Ctx, d: string, color: string): void {
  c.strokeStyle = color;
  c.lineWidth = 0.035;
  c.stroke(new Path2D(d));
}

/** Each stands on y = 0 and is about 2.4 tall. */
export const CUSTOMERS: ((c: Ctx) => void)[] = [
  // A round beetle in a tall hat.
  (c) => {
    feeler(c, 'M-0.12 1.72 C-0.3 1.95 -0.5 1.98 -0.62 1.86', COOL);
    feeler(c, 'M0.12 1.72 C0.3 1.95 0.5 1.98 0.62 1.86', WARM);
    for (const x of [-0.3, 0.3]) lit(c, oval(x, 0.05, 0.2, 0.1), '#0c1020', -0.5, 0.5, 0.04);
    lit(c, oval(0, 1.5, 0.37, 0.32), '#141a30', -0.37, 0.37);
    lit(c, oval(0, 0.76, 0.7, 0.76), '#17243c', -0.7, 0.7, 0.1);
    c.strokeStyle = 'rgba(8,12,26,0.9)';
    c.lineWidth = 0.03;
    c.stroke(new Path2D('M0 1.5 C0.02 1 0.02 0.5 0 0.02'));
    for (const x of [-0.26, 0.26]) c.stroke(new Path2D(`M${x} 1.42 C${x * 1.5} 1 ${x * 1.5} 0.5 ${x} 0.12`));
    lit(c, oval(0, 1.76, 0.44, 0.09), '#1b1430', -0.44, 0.44, 0.04);
    lit(c, new Path2D('M-0.27 1.78 L-0.3 2.36 C-0.1 2.42 0.1 2.42 0.3 2.36 L0.27 1.78 Z'), '#1b1430', -0.3, 0.3);
    c.fillStyle = '#7a2b3c';
    c.fill(new Path2D('M-0.275 1.83 L-0.285 1.95 C-0.1 1.99 0.1 1.99 0.285 1.95 L0.275 1.83 C0.1 1.8 -0.1 1.8 -0.275 1.83 Z'));
  },
  // A ladybird in a bonnet, with a basket.
  (c) => {
    for (const x of [-0.26, 0.26]) lit(c, oval(x, 0.05, 0.18, 0.09), '#0c1020', -0.5, 0.5, 0.04);
    c.strokeStyle = '#4b3a44';
    c.lineWidth = 0.05;
    c.stroke(new Path2D('M0.42 0.66 C0.44 1.02 0.9 1.02 0.92 0.66'));
    lit(c, new Path2D('M0.36 0.68 L0.98 0.68 L0.9 0.28 C0.75 0.22 0.58 0.22 0.45 0.28 Z'), '#33262f', 0.3, 1);
    lit(c, oval(0, 0.7, 0.66, 0.7), '#4a1a2b', -0.66, 0.66, 0.1);
    c.fillStyle = 'rgba(14,10,24,0.85)';
    for (const [x, y, r] of [[-0.32, 0.95, 0.12], [0.32, 0.95, 0.12], [-0.38, 0.5, 0.13], [0.36, 0.5, 0.13], [-0.18, 0.24, 0.08], [0.18, 0.24, 0.08]] as const) c.fill(oval(x, y, r, r));
    c.strokeStyle = 'rgba(14,10,24,0.9)';
    c.lineWidth = 0.035;
    c.stroke(new Path2D('M0 1.38 L0 0.02'));
    lit(c, new Path2D('M-0.46 1.36 C-0.56 1.86 -0.3 2.14 0 2.14 C0.3 2.14 0.56 1.86 0.46 1.36 C0.2 1.24 -0.2 1.24 -0.46 1.36 Z'), '#262a4e', -0.5, 0.5, 0.08);
    c.strokeStyle = 'rgba(150,170,220,0.25)';
    c.lineWidth = 0.02;
    c.stroke(new Path2D('M-0.42 1.44 C-0.2 1.34 0.2 1.34 0.42 1.44 M0 2.1 C-0.1 1.8 -0.1 1.6 -0.08 1.4 M0 2.1 C0.14 1.8 0.14 1.6 0.12 1.4'));
    c.fillStyle = '#8c3a4a';
    c.fill(new Path2D('M0 1.34 C-0.18 1.46 -0.26 1.34 -0.2 1.22 L0 1.3 L0.2 1.22 C0.26 1.34 0.18 1.46 0 1.34 Z M-0.03 1.3 L-0.12 0.98 L-0.02 1.02 L0.02 1.02 L0.12 0.98 L0.03 1.3 Z'));
  },
  // A bumblebee in a flat cap and scarf.
  (c) => {
    for (const x of [-0.28, 0.28]) lit(c, oval(x, 0.05, 0.2, 0.1), '#0c1020', -0.5, 0.5, 0.04);
    for (const s of [-1, 1]) {
      c.globalAlpha = 0.5;
      lit(c, oval(s * 0.66, 1.06, 0.4, 0.22, s * -0.5), '#3d5684', s * 0.66 - 0.4, s * 0.66 + 0.4, 0.05);
      c.globalAlpha = 1;
    }
    const round = oval(0, 0.72, 0.68, 0.72);
    lit(c, round, '#171a30', -0.68, 0.68, 0.1);
    c.save();
    c.clip(round);
    for (const y of [0.98, 0.5]) {
      const g = c.createLinearGradient(-0.7, 0, 0.7, 0);
      g.addColorStop(0, '#5a5a6c');
      g.addColorStop(0.5, '#8a6a3c');
      g.addColorStop(1, '#d89a4c');
      c.fillStyle = g;
      c.fill(new Path2D(`M-0.8 ${y} C-0.3 ${y - 0.12} 0.3 ${y - 0.12} 0.8 ${y} L0.8 ${y + 0.2} C0.3 ${y + 0.08} -0.3 ${y + 0.08} -0.8 ${y + 0.2} Z`));
    }
    c.restore();
    lit(c, oval(0, 1.6, 0.4, 0.36), '#1a1d34', -0.4, 0.4);
    lit(c, new Path2D('M-0.42 1.34 C-0.2 1.2 0.2 1.2 0.42 1.34 L0.42 1.48 C0.2 1.36 -0.2 1.36 -0.42 1.48 Z M0.2 1.36 L0.46 0.9 L0.28 0.86 L0.08 1.32 Z'), '#7a2b3c', -0.45, 0.45, 0.04);
    lit(c, new Path2D('M-0.48 1.74 C-0.5 2.06 -0.2 2.12 0.05 2.1 C0.36 2.08 0.52 1.94 0.48 1.76 C0.2 1.68 -0.2 1.66 -0.48 1.74 Z'), '#3a3040', -0.5, 0.5, 0.06);
    c.fillStyle = '#4d4156';
    c.fill(oval(0, 2.1, 0.05, 0.035));
  },
];

/** What a served customer carries home. */
export function taper(c: Ctx): void {
  c.fillStyle = '#d9c9ae';
  c.fill(new Path2D('M-0.05 -0.3 L0.05 -0.3 L0.045 0.18 L-0.045 0.18 Z'));
  const g = c.createRadialGradient(0, 0.3, 0, 0, 0.3, 0.34);
  g.addColorStop(0, 'rgba(255,206,132,0.7)');
  g.addColorStop(1, 'rgba(255,150,70,0)');
  c.fillStyle = g;
  c.fillRect(-0.34, -0.04, 0.68, 0.68);
  c.fillStyle = '#fff0c4';
  c.fill(new Path2D('M0 0.44 C0.08 0.32 0.06 0.2 0 0.19 C-0.06 0.2 -0.08 0.32 0 0.44 Z'));
}

/** One note of a tune he does not know he is humming. */
export function note(c: Ctx, double: boolean): void {
  c.shadowColor = 'rgba(255,206,138,0.9)';
  c.shadowBlur = 12;
  c.fillStyle = '#ffe4b0';
  c.strokeStyle = '#ffe4b0';
  c.lineWidth = 0.045;
  const heads = double ? [-0.14, 0.14] : [0];
  for (const x of heads) {
    c.fill(oval(x - 0.05, -0.16, 0.085, 0.062, 0.4));
    c.stroke(new Path2D(`M${x + 0.02} -0.14 L${x + 0.02} ${double ? 0.2 + x * 0.2 : 0.22}`));
  }
  if (double) c.fill(new Path2D('M-0.14 0.2 L0.18 0.26 L0.18 0.15 L-0.14 0.09 Z'));
  else c.stroke(new Path2D('M0.02 0.21 C0.04 0.1 0.18 0.1 0.13 -0.04'));
}
