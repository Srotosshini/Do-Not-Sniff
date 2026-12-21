import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { look, outlineMaterial } from './looks';

/** Small builders, so everything in the shop shares the same chunky, rounded shapes. */

interface Options {
  at?: [number, number, number];
  rotate?: [number, number, number];
  scale?: [number, number, number];
  cast?: boolean;
  receive?: boolean;
  /** False for flat things and details too small to carry an outline. */
  line?: boolean;
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, o: Options = {}): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  if (o.at) m.position.set(...o.at);
  if (o.rotate) m.rotation.set(...o.rotate);
  if (o.scale) m.scale.set(...o.scale);
  m.castShadow = o.cast ?? false;
  m.receiveShadow = o.receive ?? true;
  const line = outlineMaterial();
  if (line && o.line !== false && !(geometry instanceof THREE.PlaneGeometry)) m.add(new THREE.Mesh(forOutline(geometry), line));
  return m;
}

/** Cut-out shapes have hard corners, which would tear the outline open. This closes them. */
function forOutline(geometry: THREE.BufferGeometry): THREE.BufferGeometry {
  if (!(geometry instanceof THREE.ExtrudeGeometry)) return geometry;
  const positions = new THREE.BufferGeometry().setAttribute('position', geometry.getAttribute('position').clone());
  const closed = mergeVertices(positions, 0.004);
  closed.computeVertexNormals();
  return closed;
}

export function box(
  w: number,
  h: number,
  d: number,
  material: THREE.Material,
  o: Options & { round?: number } = {},
): THREE.Mesh {
  const softer = look().finish === 'clay' ? 1.7 : 1;
  const round = Math.min((o.round ?? 0.1) * softer, w / 2.01, h / 2.01, d / 2.01);
  return mesh(new RoundedBoxGeometry(w, h, d, 4, round), material, o);
}

export function ball(r: number, material: THREE.Material, o: Options = {}): THREE.Mesh {
  return mesh(new THREE.SphereGeometry(r, 28, 20), material, o);
}

export function pill(r: number, length: number, material: THREE.Material, o: Options = {}): THREE.Mesh {
  return mesh(new THREE.CapsuleGeometry(r, length, 6, 14), material, o);
}

/** A cylinder with softened rims, standing on y = 0. */
export function drum(r: number, h: number, material: THREE.Material, o: Options & { round?: number } = {}): THREE.Mesh {
  const e = Math.min(o.round ?? 0.08, r * 0.9, h / 2);
  const points = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    points.push(new THREE.Vector2(r - e + Math.sin(a) * e, e - Math.cos(a) * e));
  }
  for (let i = 0; i <= 5; i++) {
    const a = (i / 5) * (Math.PI / 2);
    points.push(new THREE.Vector2(r - e + Math.cos(a) * e, h - e + Math.sin(a) * e));
  }
  points.push(new THREE.Vector2(0, h));
  return mesh(new THREE.LatheGeometry(points, 32), material, o);
}

/** A flat outline given a soft, puffy thickness. */
export function puffy(shape: THREE.Shape, depth: number, bevel: number): THREE.ExtrudeGeometry {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 4,
    curveSegments: 18,
  });
  g.translate(0, 0, -depth / 2);
  return g;
}

/** A texture painted once on a 2D canvas. */
export function painted(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext('2d')!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}
