import * as THREE from "three";
import type { Shot } from "./scene";
import { lerp } from "./time";

const DEG = Math.PI / 180;

/** In CSS pixels of the window. */
export type Box = { x: number; y: number; w: number; h: number };

/** Turns a shot into a camera that keeps its subject inside a box on the page. */
export class Rig {
  camera = new THREE.PerspectiveCamera(32, 1, 0.5, 260);
  /** Distance to what the shot is looking at. */
  reach = 10;
  private at = new THREE.Vector3();
  private out = new THREE.Vector3();

  aim(shot: Shot, box: Box, width: number, height: number, sway: { x: number; y: number }) {
    const { camera, at, out } = this;
    const loose = 1 - shot.fill;
    const az = (shot.az + sway.x * 4 * loose) * DEG;
    const el = (shot.el + sway.y * 1.6 * loose) * DEG;
    const w = lerp(box.w, width, shot.fill);
    const h = lerp(box.h, height, shot.fill);
    const cx = lerp(box.x, 0, shot.fill) + w / 2;
    const cy = lerp(box.y, 0, shot.fill) + h / 2;

    const visible = Math.max(shot.tall * (height / h), shot.wide * (height / w));
    const fitted = visible / (2 * Math.tan((shot.fov * DEG) / 2));
    this.reach = lerp(fitted, shot.near, shot.close);
    // Standing closer or farther than the fit, the lens zooms until the subject fits again.
    const fov = (2 * Math.atan(visible / (2 * this.reach))) / DEG;
    at.set(shot.x, shot.y, shot.z);
    out.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    camera.position.copy(at).addScaledVector(out, this.reach);
    camera.up
      .set(-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el))
      .applyAxisAngle(out, shot.roll * DEG);
    camera.lookAt(at);
    camera.fov = fov;
    camera.near = this.reach < 4 ? 0.05 : 0.5;
    camera.aspect = width / height;
    camera.setViewOffset(width, height, width / 2 - cx, height / 2 - cy, width, height);
    camera.updateMatrixWorld();
  }

  /** Hangs something flat in front of the lens, covering the window down to `bottom` pixels. */
  veil(root: THREE.Object3D, distance: number, width: number, height: number, bottom: number) {
    const { camera } = this;
    const unit = (2 * Math.tan((camera.fov * DEG) / 2) * distance) / height;
    const view = camera.view!;
    const x = view.offsetX * unit;
    const y = (height / 2 - (view.offsetY + bottom / 2)) * unit;
    root.quaternion.copy(camera.quaternion);
    root.position.set(x, y, -distance).applyQuaternion(camera.quaternion).add(camera.position);
    return { w: width * unit, h: bottom * unit };
  }
}
