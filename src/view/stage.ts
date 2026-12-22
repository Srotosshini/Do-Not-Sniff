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
  private zoom = 1;
  private slowFrames = 0;
  private frames = 0;

  constructor(private readonly host: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.setPixelRatio(this.pixelRatio);
    host.append(this.renderer.domElement);

    this.camera.position.set(0, CAMERA_Y, CAMERA_Z);

    this.scene.background = new THREE.Color('#05080f');
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.15;

    // Just enough night to see by when every candle is out, and the moon behind,
    // drawing a cold edge along everything.
    const front = new THREE.DirectionalLight('#8fb0ea', 0.35);
    front.position.set(-3, 6, 12);
    const moon = new THREE.DirectionalLight('#9cc4ff', 2.1);
    moon.position.set(-9, 9, -5);
    this.scene.add(new THREE.HemisphereLight('#6f93d6', '#141a30', 0.7), front, moon);

    new ResizeObserver(() => this.fit()).observe(host);
    this.fit();
  }

  /** Pixels covered by one unit at a distance of one, for sizing dust and smoke. */
  get pixelsPerUnit(): number {
    const height = this.renderer.domElement.height;
    return (this.zoom * height) / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
  }

  /** Where a spot on the moth's plane is on the page, in pixels from the top left of the shop. */
  place(x: number, y: number): { x: number; y: number } {
    const { clientWidth: w, clientHeight: h } = this.host;
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * CAMERA_Z;
    return { x: (w / 2) * (1 + x / (half * this.camera.aspect)), y: (h / 2) * (1 - (y - CAMERA_Y) / half) };
  }

  /**
   * Enlarges the picture around a spot on the moth's plane. The camera itself stays
   * put, so nothing in the room shifts: it is a push in on a still photograph.
   */
  closeUp(x: number, y: number, zoom: number): void {
    if (zoom < 1.002) {
      if (this.zoom !== 1) this.camera.clearViewOffset();
      this.zoom = 1;
      return;
    }
    this.zoom = zoom;
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const half = Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2) * CAMERA_Z;
    // Slides from the middle of the shop to the spot, and never past the edge of the picture.
    const reach = 1 - 1 / zoom;
    const slide = Math.min(1, reach * 1.6);
    const cx = THREE.MathUtils.clamp((x / (half * this.camera.aspect)) * slide, -reach, reach);
    const cy = THREE.MathUtils.clamp(((y - CAMERA_Y) / half) * slide, -reach, reach);
    this.camera.setViewOffset(w * zoom, h * zoom, ((cx + 1) / 2) * w * zoom - w / 2, ((1 - cy) / 2) * h * zoom - h / 2, w, h);
  }

  /** The camera never moves. It only zooms so the whole front of the shop fits. */
  private fit(): void {
    const w = Math.max(1, this.host.clientWidth);
    const h = Math.max(1, this.host.clientHeight);
    const distance = CAMERA_Z - FRONT_Z;
    const needHalfHeight = ROOM.height / 2 + 0.15;
    const needHalfWidth = ROOM.halfWidth + 0.2;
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
