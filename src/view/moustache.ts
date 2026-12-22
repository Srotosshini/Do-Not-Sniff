import * as THREE from 'three';
import { moustache } from './mothArt';
import { card } from './paint';
import { puppetPart, type Part } from './puppet';

/** Painted length, tip to tip. */
const LENGTH = 0.89;
const SCALE = 0.64;

/** Held on by glue at the left tip, and by hope everywhere else. Its origin is the left tip. */
export class Moustache {
  readonly part: Part;
  private readonly rest: Float32Array;
  private shown = 0;
  private speed = 0;

  constructor(order: number) {
    const picture = card([-0.5, -0.2, 0.5, 0.2], moustache, { detail: 460 });
    picture.geometry = new THREE.PlaneGeometry(1, 0.4, 32, 2);
    picture.geometry.translate(LENGTH / 2, 0, 0);
    this.rest = Float32Array.from(picture.geometry.getAttribute('position').array);
    this.part = puppetPart(picture, order, { onTop: true });
    this.part.scale.setScalar(SCALE);
    this.part.rotation.z = -0.05;
  }

  /** `peel` is how much has let go, from the right. `wind` is how hard the air is pulling at it. */
  update(peel: number, wind: number, time: number, dt: number): void {
    // It swings into place rather than snapping.
    for (let left = dt; left > 0; left -= 1 / 120) {
      const h = Math.min(left, 1 / 120);
      this.speed += ((peel - this.shown) * 260 - this.speed * 15) * h;
      this.shown += this.speed * h;
    }
    const loose = Math.max(0, this.shown);
    const from = LENGTH * (1 - loose);
    const position = this.part.geometry.getAttribute('position');

    // Walk along it from the glued tip: flat until it lets go, then hanging.
    const columns = 33;
    let x = this.rest[0];
    let y = 0;
    for (let i = 0; i < columns; i++) {
      const s = this.rest[i * 3];
      const free = Math.max(0, s - from);
      const hang = Math.min(1, free / 0.26);
      const flutter = Math.sin(time * 19 - s * 9) * (0.05 + wind * 0.4) * Math.min(1, free / 0.4);
      const angle = -1.42 * hang * hang * (3 - 2 * hang) + free * 0.5 + flutter;
      if (i > 0) {
        const step = s - this.rest[(i - 1) * 3];
        x += Math.cos(angle) * step;
        y += Math.sin(angle) * step;
      }
      for (let row = 0; row < 3; row++) {
        const k = row * columns + i;
        const across = this.rest[k * 3 + 1];
        position.setXY(k, x - Math.sin(angle) * across, y + Math.cos(angle) * across);
      }
    }
    position.needsUpdate = true;
  }
}
