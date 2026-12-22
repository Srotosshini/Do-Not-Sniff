import * as THREE from 'three';
import { card } from './paint';
import { puppetPart, type Part } from './puppet';
import { note } from './tillArt';

/** Music on its way up, until whoever is making it stops. Then it drops. */
export class Notes {
  readonly group = new THREE.Group();
  private readonly notes: { mesh: Part; age: number; x: number; y: number; vy: number; drift: number; dropped: boolean }[] = [];
  private wait = 0;

  constructor(private readonly size: number, private readonly every: number, tint: string) {
    for (let i = 0; i < 6; i++) {
      const mesh = puppetPart(card([-0.36, -0.36, 0.36, 0.36], (c) => note(c, i % 2 === 0), { detail: 200 }), 21, { onTop: true });
      mesh.material.color.set(tint);
      mesh.visible = false;
      this.group.add(mesh);
      this.notes.push({ mesh, age: 9, x: 0, y: 0, vy: 0, drift: 0, dropped: false });
    }
  }

  /** `from` is where the tune comes out, or null for silence. */
  update(from: { x: number; y: number; drift: number } | null, dt: number): void {
    this.wait -= dt;
    if (from && this.wait <= 0) {
      this.wait = this.every;
      const n = this.notes.reduce((a, b) => (b.age > a.age ? b : a));
      Object.assign(n, { age: 0, x: from.x + Math.random() * 0.3, y: from.y, vy: 0.85, drift: from.drift, dropped: false });
    }
    for (const n of this.notes) {
      n.age += dt;
      if (!from && !n.dropped && n.age < 2.6) Object.assign(n, { dropped: true, age: 0, vy: 0 });
      if (n.dropped) n.vy -= 16 * dt;
      n.y += n.vy * dt;
      const life = n.dropped ? 0.7 : 2.6;
      n.mesh.visible = n.age < life;
      if (!n.mesh.visible) continue;
      const v = n.age / life;
      n.mesh.position.set(n.x + (n.dropped ? 0 : Math.sin(n.age * 3) * 0.14 + v * n.drift), n.y, 0);
      n.mesh.rotation.z = n.dropped ? n.age * 3 : Math.sin(n.age * 3.4) * 0.22;
      n.mesh.scale.setScalar(this.size * (0.75 + 0.25 * Math.min(1, n.age * 5)));
      n.mesh.material.opacity = Math.min(1, n.age * 6 + (n.dropped ? 1 : 0)) * (1 - v ** 3);
    }
  }
}
