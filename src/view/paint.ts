import * as THREE from 'three';

/** Tools for painting parts on a 2D canvas and hanging them in the 3D scene. */

export type Ctx = CanvasRenderingContext2D;

/** Same picture every time: a small seeded random. */
export function dice(seed: number): (min?: number, max?: number) => number {
  let s = seed * 7919 + 17;
  return (min = 0, max = 1) => {
    s = (s * 16807) % 2147483647;
    return min + (s / 2147483647) * (max - min);
  };
}

export function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}

/** A painted rectangle in local units, y up, with its own origin as the pivot. */
export interface Card {
  geometry: THREE.PlaneGeometry;
  texture: THREE.CanvasTexture;
}

export function card(
  [x0, y0, x1, y1]: [number, number, number, number],
  draw: (c: Ctx) => void,
  { detail = 340, grid = 1, blur = 1 }: { detail?: number; grid?: number; blur?: number } = {},
): Card {
  const w = x1 - x0;
  const h = y1 - y0;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(w * detail);
  canvas.height = Math.ceil(h * detail);
  // Blurring is done by painting small and stretching, since Safari has no canvas filters.
  const small = document.createElement('canvas');
  small.width = Math.ceil(canvas.width / blur);
  small.height = Math.ceil(canvas.height / blur);
  const target = blur > 1 ? small : canvas;
  const scale = detail / blur;
  const c = target.getContext('2d')!;
  c.setTransform(scale, 0, 0, -scale, -x0 * scale, y1 * scale);
  c.lineCap = 'round';
  c.lineJoin = 'round';
  draw(c);
  if (blur > 1) {
    const full = canvas.getContext('2d')!;
    full.imageSmoothingQuality = 'high';
    full.drawImage(small, 0, 0, canvas.width, canvas.height);
  }
  const geometry = new THREE.PlaneGeometry(w, h, grid, grid);
  geometry.translate((x0 + x1) / 2, (y0 + y1) / 2, 0);
  return { geometry, texture: toTexture(canvas) };
}

/** A soft round blob of light or haze. */
export function softDot(stops: [number, string][], size = 256): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  for (const [at, color] of stops) g.addColorStop(at, color);
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  return toTexture(canvas);
}
