import * as THREE from 'three';
import { ROOM } from '../config';

/** The moth flies on z = 0, which faces the camera squarely. */
export const CAMERA_Z = 17;
export const CAMERA_Y = ROOM.height / 2;
/** Where the front edge of the dollhouse sits. */
export const FRONT_Z = 1.3;
export const BACK_Z = -2.8;

/**
 * Where to put something at depth z so that, from the fixed camera, it lines up
 * with a spot on the moth's plane. Candles stand behind the moth but must look
 * and behave as if they were level with it.
 */
export function lineUp(x: number, y: number, z: number): THREE.Vector3 {
  const k = (CAMERA_Z - z) / CAMERA_Z;
  return new THREE.Vector3(x * k, CAMERA_Y + (y - CAMERA_Y) * k, z);
}

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(35, 1, 1, 60);
  readonly renderer: THREE.WebGLRenderer;

  private pixelRatio = Math.min(window.devicePixelRatio, 2);
  private slowFrames = 0;
  private frames = 0;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.setPixelRatio(this.pixelRatio);
    host.append(this.renderer.domElement);

    this.scene.background = new THREE.Color('#150d18');
    this.camera.position.set(0, CAMERA_Y, CAMERA_Z);

    // Just enough night to see by when every candle is out.
    this.scene.add(new THREE.HemisphereLight('#7d8fd0', '#2a1a2c', 0.55));
    const moon = new THREE.DirectionalLight('#9db4ff', 0.45);
    moon.position.set(-5, 9, 12);
    this.scene.add(moon);

    new ResizeObserver(() => this.fit()).observe(host);
    this.fit();
  }

  /** The camera never moves. It only zooms so the whole front of the shop fits. */
  private fit(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const distance = CAMERA_Z - FRONT_Z;
    const needHalfHeight = ROOM.height / 2 + 0.6;
    const needHalfWidth = ROOM.halfWidth + 0.65;
    const aspect = w / h;
    const halfHeight = Math.max(needHalfHeight, needHalfWidth / aspect);
    this.camera.aspect = aspect;
    this.camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(halfHeight / distance));
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  render(frameSeconds: number): void {
    this.renderer.render(this.scene, this.camera);
    this.easeOff(frameSeconds);
  }

  /** On a slow machine, give up sharpness first and shadows second. Smooth flight matters more. */
  private easeOff(frameSeconds: number): void {
    this.frames++;
    if (frameSeconds > 0.024 && frameSeconds < 0.5) this.slowFrames++;
    if (this.frames < 90) return;
    const slow = this.slowFrames > 45;
    this.frames = 0;
    this.slowFrames = 0;
    if (!slow) return;
    if (this.pixelRatio > 1) {
      this.pixelRatio = Math.max(1, this.pixelRatio - 0.5);
      this.renderer.setPixelRatio(this.pixelRatio);
      this.fit();
    } else if (this.renderer.shadowMap.enabled) {
      this.renderer.shadowMap.enabled = false;
      this.scene.traverse((o) => {
        if (o instanceof THREE.Light) o.castShadow = false;
        if (o instanceof THREE.Mesh) (o.material as THREE.Material).needsUpdate = true;
      });
    }
  }
}
