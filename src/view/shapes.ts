import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/** Small builders for the shop's rounded furniture. */

interface Options {
  at?: [number, number, number];
  rotate?: [number, number, number];
  scale?: [number, number, number];
  cast?: boolean;
}

export function matte(color: string, extra: THREE.MeshStandardMaterialParameters = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
}

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, o: Options = {}): THREE.Mesh {
  const m = new THREE.Mesh(geometry, material);
  if (o.at) m.position.set(...o.at);
  if (o.rotate) m.rotation.set(...o.rotate);
  if (o.scale) m.scale.set(...o.scale);
  m.castShadow = o.cast ?? false;
  m.receiveShadow = true;
  return m;
}

export function box(w: number, h: number, d: number, material: THREE.Material, o: Options & { round?: number } = {}): THREE.Mesh {
  const round = Math.min(o.round ?? 0.06, w / 2.01, h / 2.01, d / 2.01);
  return mesh(new RoundedBoxGeometry(w, h, d, 3, round), material, o);
}

export function ball(r: number, material: THREE.Material, o: Options = {}): THREE.Mesh {
  return mesh(new THREE.SphereGeometry(r, 20, 14), material, o);
}

/** Something turned on a lathe: pairs of radius and height, bottom to top. */
export function turned(profile: [number, number][], material: THREE.Material, o: Options = {}): THREE.Mesh {
  const curve = new THREE.SplineCurve(profile.map(([r, y]) => new THREE.Vector2(r, y)));
  const points = curve.getPoints(profile.length * 7).map((p) => new THREE.Vector2(Math.max(0, p.x), p.y));
  return mesh(new THREE.LatheGeometry(points, 28), material, o);
}

/** A bent rod, such as a wrought-iron curl. */
export function rod(points: [number, number, number][], r: number, material: THREE.Material, o: Options = {}): THREE.Mesh {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  return mesh(new THREE.TubeGeometry(curve, points.length * 8, r, 8), material, o);
}
