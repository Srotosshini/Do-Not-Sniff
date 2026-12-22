import { dice, type Ctx } from './paint';

/** The painted parts of the shop: far wall, moonlight and the dark shapes up close. */

export const SIGN_FONT = "'IM FELL Double Pica', Georgia, serif";

/** Night colours, from the far haze to the nearest shadow. */
export const NIGHT = {
  haze: '#46658f',
  far: '#223657',
  middle: '#15233f',
  near: '#0b1427',
  black: '#05080f',
};

/** A pointed arch standing on y = bottom. */
function arch(x: number, bottom: number, w: number, h: number): Path2D {
  const l = x - w / 2;
  const r = x + w / 2;
  const spring = bottom + h * 0.6;
  const p = new Path2D();
  p.moveTo(l, bottom);
  p.lineTo(l, spring);
  p.bezierCurveTo(l, spring + h * 0.2, x - w * 0.22, bottom + h * 0.92, x, bottom + h);
  p.bezierCurveTo(x + w * 0.22, bottom + h * 0.92, r, spring + h * 0.2, r, spring);
  p.lineTo(r, bottom);
  p.closePath();
  return p;
}

const BOTTLES = ['round', 'tall', 'candle', 'jar', 'candle', 'tall', 'stub', 'round', 'candle', 'jar'] as const;

/** A row of goods in silhouette. */
function goods(c: Ctx, x0: number, x1: number, y: number, seed: number): void {
  const roll = dice(seed);
  let x = x0 + 0.12;
  while (x < x1 - 0.15) {
    const kind = BOTTLES[Math.floor(roll(0, BOTTLES.length))];
    const size = roll(0.8, 1.15);
    c.beginPath();
    if (kind === 'round') {
      c.arc(x, y + 0.15 * size, 0.15 * size, 0, 7);
      c.rect(x - 0.04, y + 0.25 * size, 0.08, 0.16 * size);
      c.rect(x - 0.06, y + 0.4 * size, 0.12, 0.04);
    } else if (kind === 'tall') {
      c.roundRect(x - 0.09, y, 0.18, 0.38 * size, 0.05);
      c.rect(x - 0.035, y + 0.34 * size, 0.07, 0.2 * size);
    } else if (kind === 'jar') {
      c.roundRect(x - 0.13, y, 0.26, 0.28 * size, 0.05);
      c.roundRect(x - 0.1, y + 0.28 * size, 0.2, 0.06, 0.02);
    } else if (kind === 'candle') {
      c.rect(x - 0.045, y, 0.09, 0.62 * size);
      c.rect(x - 0.006, y + 0.6 * size, 0.012, 0.08);
    } else {
      c.roundRect(x - 0.09, y, 0.18, 0.2 * size, 0.03);
      c.rect(x - 0.006, y + 0.18 * size, 0.012, 0.07);
    }
    c.fill();
    x += roll(0.24, 0.42);
  }
}

export const WINDOW = { x: -5.6, bottom: 4.2, w: 2.7, h: 4.3 };

/** The back wall. x runs -8 to 8, y runs 0 to 9. */
export function backWall(c: Ctx): void {
  const roll = dice(2);
  c.fillStyle = NIGHT.near;
  c.fillRect(-9, -1, 18, 11);
  // Moonlit haze, thickest near the window and thinning into the corners.
  for (const [x, y, r, color] of [
    [-3.4, 5.6, 9.5, 'rgba(62,96,146,0.95)'],
    [2.8, 4.4, 7, 'rgba(42,66,110,0.75)'],
    [-5.4, 6.2, 4.6, 'rgba(120,160,206,0.6)'],
  ] as const) {
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(20,34,64,0)');
    c.fillStyle = g;
    c.fillRect(-9, -1, 18, 11);
  }
  // Old plaster.
  for (let i = 0; i < 900; i++) {
    const x = roll(-8, 8);
    const y = roll(0, 9);
    c.fillStyle = roll() < 0.5 ? 'rgba(160,190,230,0.025)' : 'rgba(4,8,20,0.05)';
    c.beginPath();
    c.ellipse(x, y, roll(0.1, 0.7), roll(0.05, 0.3), roll(0, 3), 0, 7);
    c.fill();
  }

  // Shelved alcoves fading into the dark.
  for (const [x, bottom, w, h, seed] of [
    [-1.55, 1.7, 2.6, 6.2, 4],
    [1.75, 1.7, 2.6, 6.2, 9],
    [5.05, 1.7, 2.6, 6.2, 13],
  ] as const) {
    const shape = arch(x, bottom, w, h);
    c.save();
    const g = c.createLinearGradient(0, bottom, 0, bottom + h);
    g.addColorStop(0, 'rgba(12,22,44,0.92)');
    g.addColorStop(1, 'rgba(20,34,62,0.62)');
    c.fillStyle = g;
    c.fill(shape);
    c.clip(shape);
    c.fillStyle = 'rgba(7,13,28,0.72)';
    for (const y of [2.5, 3.65, 4.8, 5.95]) {
      c.fillRect(x - w / 2, y - 0.07, w, 0.07);
      goods(c, x - w / 2, x + w / 2, y, seed + y * 3);
    }
    c.restore();
    c.strokeStyle = 'rgba(126,162,210,0.24)';
    c.lineWidth = 0.05;
    c.stroke(shape);
    c.strokeStyle = 'rgba(5,10,22,0.6)';
    c.lineWidth = 0.02;
    c.stroke(arch(x, bottom, w + 0.22, h + 0.16));
  }

  // Panelling.
  c.fillStyle = 'rgba(8,14,28,0.78)';
  c.fillRect(-9, -1, 18, 2.55);
  c.fillStyle = 'rgba(126,162,210,0.2)';
  c.fillRect(-9, 1.52, 18, 0.035);
  for (let x = -7.6; x < 8; x += 1.27) {
    c.strokeStyle = 'rgba(116,150,200,0.12)';
    c.lineWidth = 0.025;
    c.stroke(arch(x, 0.22, 0.95, 1.12));
  }
}

/** Outside, by night or at dawn, behind leaded gothic tracery. Origin at the sill's middle. */
export function windowView(c: Ctx, dawn: boolean): void {
  const { w, h } = WINDOW;
  const shape = arch(0, 0, w, h);
  c.save();
  c.clip(shape);
  if (dawn) {
    const sky = c.createLinearGradient(0, 0, 0, h);
    for (const [at, color] of [[0, '#ffe2a6'], [0.2, '#ffb877'], [0.42, '#e98d80'], [0.7, '#9a7fae'], [1, '#5a6ba6']] as const) sky.addColorStop(at, color);
    c.fillStyle = sky;
    c.fillRect(-w, -1, w * 2, h + 2);
    const sun = c.createRadialGradient(0.3, 0.75, 0.1, 0.3, 0.75, 2.4);
    sun.addColorStop(0, 'rgba(255,252,226,1)');
    sun.addColorStop(0.22, 'rgba(255,238,176,0.85)');
    sun.addColorStop(1, 'rgba(255,190,120,0)');
    c.fillStyle = sun;
    c.fillRect(-w, -1, w * 2, h + 2);
  } else {
    const sky = c.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#a9c8e0');
    sky.addColorStop(0.45, '#6d94c0');
    sky.addColorStop(1, '#2b4a7c');
    c.fillStyle = sky;
    c.fillRect(-w, -1, w * 2, h + 2);
    const moon = c.createRadialGradient(0.35, 2.55, 0.5, 0.35, 2.55, 2.3);
    moon.addColorStop(0, 'rgba(240,250,255,0.9)');
    moon.addColorStop(0.2, 'rgba(210,232,248,0.45)');
    moon.addColorStop(1, 'rgba(160,200,235,0)');
    c.fillStyle = moon;
    c.fillRect(-w, -1, w * 2, h + 2);
    c.fillStyle = '#f7fcff';
    c.beginPath();
    c.arc(0.35, 2.55, 0.6, 0, 7);
    c.fill();
    c.fillStyle = 'rgba(178,204,226,0.5)';
    for (const [x, y, r] of [[0.15, 2.7, 0.13], [0.5, 2.4, 0.17], [0.55, 2.8, 0.07], [0.2, 2.3, 0.08]] as const) {
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
    }
  }
  // Rooftops in the mist.
  const roofs = dawn ? ['rgba(150,96,118,0.7)', 'rgba(74,50,88,0.95)'] : ['rgba(70,102,148,0.75)', 'rgba(28,48,88,0.95)'];
  for (const [color, lift] of [[roofs[0], 0.5], [roofs[1], 0]] as const) {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(-2, -1);
    for (const [x, y] of [[-1.4, 0.5], [-1.1, 0.95], [-0.8, 0.5], [-0.8, 0.35], [-0.35, 0.35], [-0.35, 0.9], [-0.22, 1.5], [-0.09, 0.9], [-0.09, 0.4], [0.5, 0.4], [0.8, 0.8], [1.1, 0.4], [1.5, 0.4]] as const) c.lineTo(x + lift * 0.4, y + lift);
    c.lineTo(2, -1);
    c.fill();
  }
  c.restore();

  c.strokeStyle = NIGHT.black;
  c.lineWidth = 0.055;
  const mullion = new Path2D(`M0 0 V${h * 0.62} M${-w / 2} ${h * 0.3} H${w / 2} M${-w / 2} ${h * 0.6} H${w / 2}`);
  c.stroke(mullion);
  c.lineWidth = 0.045;
  c.stroke(arch(-w / 4, 0, w / 2, h * 0.76));
  c.stroke(arch(w / 4, 0, w / 2, h * 0.76));
  c.beginPath();
  c.arc(0, h * 0.77, 0.29, 0, 7);
  c.stroke();
  for (let i = 0; i < 4; i++) {
    c.beginPath();
    c.arc(Math.cos((i * Math.PI) / 2) * 0.13, h * 0.77 + Math.sin((i * Math.PI) / 2) * 0.13, 0.13, 0, 7);
    c.stroke();
  }
  c.lineWidth = 0.17;
  c.stroke(shape);
  c.lineWidth = 0.02;
  c.strokeStyle = 'rgba(150,190,232,0.55)';
  c.stroke(arch(0, 0.05, w - 0.17, h - 0.2));
}

/** Moonlight falling across the room, in slats. */
export function moonbeams(c: Ctx): void {
  for (const [a, b, alpha] of [[0.02, 0.4, 0.3], [0.56, 0.98, 0.36]] as const) {
    const g = c.createLinearGradient(0, 2.6, 5, -3.6);
    g.addColorStop(0, 'rgba(170,208,246,0)');
    g.addColorStop(0.16, `rgba(170,208,246,${alpha})`);
    g.addColorStop(0.55, `rgba(130,176,226,${alpha * 0.45})`);
    g.addColorStop(1, 'rgba(110,150,210,0)');
    c.fillStyle = g;
    c.beginPath();
    c.moveTo(-1.1 + a * 2.2, 2.7);
    c.lineTo(-1.1 + b * 2.2, 2.7);
    c.lineTo(3.4 + b * 4.6, -4.4);
    c.lineTo(3.4 + a * 4.6, -4.4);
    c.fill();
  }
}

/** Uneven haze that tiles nowhere and is never still. */
export function mist(c: Ctx, seed: number): void {
  const roll = dice(seed);
  for (let i = 0; i < 46; i++) {
    const x = roll(1.2, 8.8);
    const y = roll(0.8, 2.2);
    const r = roll(0.5, 1.25);
    c.save();
    c.translate(x, y);
    c.scale(1.7, 0.62);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
    g.addColorStop(0, 'rgba(255,255,255,0.1)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.fillRect(-r, -r, r * 2, r * 2);
    c.restore();
  }
}

/** Black shapes right up against the viewer: the cut edge of the dollhouse, hung with stock. */
export function foreground(c: Ctx): void {
  const roll = dice(31);
  c.fillStyle = NIGHT.black;
  // The surround, with an opening that sags like old timber.
  const hole = new Path2D();
  hole.rect(-14, -5, 28, 19);
  hole.moveTo(-7.9, 0.08);
  hole.bezierCurveTo(-8.06, 3, -7.9, 6, -7.72, 7.7);
  hole.bezierCurveTo(-7.5, 8.75, -6.4, 8.86, -4.4, 8.8);
  hole.bezierCurveTo(-1.5, 8.72, 1.5, 8.72, 4.4, 8.8);
  hole.bezierCurveTo(6.4, 8.86, 7.5, 8.75, 7.72, 7.7);
  hole.bezierCurveTo(7.9, 6, 8.06, 3, 7.9, 0.08);
  hole.bezierCurveTo(4, -0.05, -4, -0.05, -7.9, 0.08);
  c.fill(hole, 'evenodd');

  // Bunches of dipped candles hung by their wicks.
  const hang = (x: number, long: number, wide: number) => {
    c.lineWidth = 0.018;
    c.strokeStyle = NIGHT.black;
    c.beginPath();
    c.moveTo(x, 9);
    c.lineTo(x, 9 - long * 0.4);
    c.stroke();
    c.beginPath();
    c.moveTo(x - wide * 0.4, 8.9 - long * 0.38);
    c.lineTo(x + wide * 0.4, 8.9 - long * 0.38);
    c.quadraticCurveTo(x + wide * 0.62, 8.9 - long * 0.9, x + wide * 0.42, 8.9 - long);
    c.quadraticCurveTo(x, 8.82 - long, x - wide * 0.42, 8.9 - long);
    c.quadraticCurveTo(x - wide * 0.62, 8.9 - long * 0.9, x - wide * 0.4, 8.9 - long * 0.38);
    c.fill();
  };
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) hang(side * (7.75 - i * 0.29), 2.3 - i * 0.33 + roll(-0.15, 0.15), 0.17);
  for (const x of [-3.2, -2.92, -2.7, 3.5, 3.78, 4.02]) hang(x, roll(0.55, 0.9), 0.13);

  // Stubs crowding the bottom corners.
  for (const side of [-1, 1])
    for (let i = 0; i < 7; i++) {
      const x = side * (8.0 - i * 0.32);
      const h = Math.max(0.12, 1.15 - i * 0.2 + roll(-0.12, 0.12));
      c.beginPath();
      c.roundRect(x - 0.13, -0.5, 0.26, h + 0.5, 0.05);
      c.fill();
      c.fillRect(x - 0.012, h, 0.024, 0.1);
    }
}

export function signFace(c: Ctx): void {
  const roll = dice(6);
  const g = c.createLinearGradient(-1.7, 0.6, 1.7, -0.6);
  g.addColorStop(0, '#d9ccb0');
  g.addColorStop(1, '#a9997f');
  c.fillStyle = g;
  c.fillRect(-1.75, -0.62, 3.5, 1.24);
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgba(70,46,34,${roll(0.03, 0.12)})`;
    c.lineWidth = roll(0.004, 0.012);
    const y = roll(-0.62, 0.62);
    const x = roll(-1.75, 1.5);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + roll(0.2, 1), y + roll(-0.012, 0.012));
    c.stroke();
  }
  c.strokeStyle = 'rgba(58,22,26,0.85)';
  c.lineWidth = 0.022;
  c.strokeRect(-1.64, -0.51, 3.28, 1.02);
  c.save();
  c.scale(0.01, -0.01);
  c.fillStyle = '#4a1219';
  c.font = `62px ${SIGN_FONT}`;
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillText('NO MOTHS', 0, 4, 304);
  c.restore();
}

export function floorBoards(c: Ctx): void {
  const roll = dice(14);
  for (let i = 0; i < 9; i++) {
    const y = i * 0.5;
    c.fillStyle = ['#262a40', '#22263b', '#2b2e45', '#20243a'][i % 4];
    c.fillRect(-8, y, 16, 0.5);
    for (let k = 0; k < 60; k++) {
      c.strokeStyle = `rgba(8,10,22,${roll(0.08, 0.3)})`;
      c.lineWidth = roll(0.005, 0.014);
      const x = roll(-8, 7);
      const gy = y + roll(0.04, 0.46);
      c.beginPath();
      c.moveTo(x, gy);
      c.lineTo(x + roll(0.4, 2), gy + roll(-0.02, 0.02));
      c.stroke();
    }
    c.fillStyle = '#070a16';
    c.fillRect(-8, y, 16, 0.03);
    c.fillRect(roll(-7, 7), y, 0.03, 0.5);
    c.fillRect(roll(-7, 7), y, 0.03, 0.5);
  }
}
