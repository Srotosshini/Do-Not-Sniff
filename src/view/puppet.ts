import * as THREE from 'three';
import type { Candle } from '../game/world';
import type { Card } from './paint';

/** The characters are painted paper puppets. These hang their parts in the 3D shop. */

export type Part = THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

export function puppetPart({ geometry, texture }: Card, order: number, { shadow = false, onTop = false } = {}): Part {
  // Painted colours are used as they are. Candlelight is mixed in by hand, as a tint.
  const material = new THREE.MeshBasicMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    depthTest: !onTop,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
  const m = new THREE.Mesh(geometry, material);
  m.renderOrder = order;
  if (shadow) {
    m.castShadow = true;
    m.customDistanceMaterial = new THREE.MeshDistanceMaterial({ map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
  }
  return m;
}

/** 0 in the dark, 1 beside a flame. */
export function candleWarmth(candles: Candle[], x: number, y: number): number {
  let light = 0;
  for (const c of candles) if (c.lit) light += 1 / (1 + 0.45 * ((c.x - x) ** 2 + (c.y - y) ** 2));
  return Math.min(1, light);
}
