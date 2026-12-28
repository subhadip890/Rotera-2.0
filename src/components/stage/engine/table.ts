import * as THREE from "three";
import { facing, lampSpot, SEAT_R } from "@/components/world/dolls/layout";
import { disposeTree, inkMaterial } from "@/components/world/three/build";
import { buildPot, buildTable, coinGeometry, coinMaterial } from "@/components/world/three/props";
import { buildActor, dropActor, type Actor } from "./cast";
import type { Flight, PotPose, Scene, SeatPose } from "./scene";
import { chance, clamp, lerp, ring, TAU, wrap } from "./time";

const MAX_COINS = 90;
/** Seconds a coin is in the air. */
export const FLIGHT = 0.95;
const FOUNTAIN = 1.7;

type Glance = { x: number; y: number };

/** The painted table and everything that stands on it. It shows a scene; it decides nothing. */
export class Table {
  /** Lifts off the drum as one piece. */
  root = new THREE.Group();
  actors = new Map<number, Actor>();
  private susan: THREE.Group;
  private pot = buildPot();
  private coins: THREE.InstancedMesh;
  private dummy = new THREE.Object3D();
  private pokes = new Map<number, number>();
  private shades = new THREE.Color();

  constructor() {
    const table = buildTable();
    this.susan = table.susan;
    this.root.add(table.root, this.pot.root);
    this.coins = new THREE.InstancedMesh(coinGeometry(), coinMaterial(), MAX_COINS);
    this.coins.frustumCulled = false;
    this.coins.castShadow = true;
    const outline = new THREE.InstancedMesh(this.coins.geometry, inkMaterial(0.012), MAX_COINS);
    outline.instanceMatrix = this.coins.instanceMatrix;
    outline.frustumCulled = false;
    this.coins.add(outline);
    this.root.add(this.coins);
  }

  actor(key: number) {
    let actor = this.actors.get(key);
    if (!actor) {
      actor = buildActor(key);
      this.actors.set(key, actor);
      this.root.add(actor.root, actor.lamp.root);
    }
    return actor;
  }

  /** A nudge from the pointer. */
  poke(key: number, clock: number) {
    this.pokes.set(key, clock);
  }

  show(scene: Scene, clock: number, eye: THREE.Vector3, az: number, glance: Glance | null) {
    this.root.position.y = scene.lift;
    this.placePot(scene.pot);
    for (const [key, actor] of this.actors) {
      const pose = scene.seats.get(key);
      const here = Boolean(pose && pose.size > 0.01);
      actor.root.visible = actor.lamp.root.visible = here;
      if (pose && here) this.placeSeat(key, actor, pose, scene, clock, eye, az, glance);
    }
    for (const [key, pose] of scene.seats)
      if (pose.size > 0.01 && !this.actors.has(key)) {
        this.placeSeat(key, this.actor(key), pose, scene, clock, eye, az, glance);
      }
    this.placeCoins(scene, eye);
  }

  private placePot(p: PotPose) {
    const { root, heap } = this.pot;
    root.position.set(Math.sin(p.angle) * p.r, 0.115 + p.y, -Math.cos(p.angle) * p.r);
    root.rotation.set(0, -p.angle, p.roll);
    root.scale.set(1.08 * (1 + p.squash * 0.6), 1.08 * (1 - p.squash), 1.08 * (1 + p.squash * 0.6));
    heap.position.y = lerp(0.42, 0.86, p.level);
    heap.visible = p.level > 0.02;
    this.susan.rotation.y = -p.angle;
  }

  private placeSeat(
    key: number,
    actor: Actor,
    p: SeatPose,
    scene: Scene,
    clock: number,
    eye: THREE.Vector3,
    az: number,
    glance: Glance | null,
  ) {
    const { root, head, lamp } = actor;
    const phase = key * 1.7;
    const x = Math.sin(p.angle) * (SEAT_R - p.step);
    const z = -Math.cos(p.angle) * (SEAT_R - p.step);
    const side = x < 0 ? -1 : 1;
    const nudge = this.pokes.get(key);
    const wobble = nudge === undefined ? 0 : ring(clock, nudge, 2.1, 2.6);

    const toPot = facing(p.angle, az);
    const toLens = Math.atan2(eye.x - x, eye.z - z);
    const yaw = toPot + wrap(toLens - toPot) * p.gaze * 0.7;
    root.position.set(x, p.y + Math.abs(wobble) * 0.16, z);
    root.rotation.set(
      p.bow,
      yaw,
      p.lean - p.late * 0.13 * side + Math.sin(clock * 1.1 + phase) * 0.012 + wobble * 0.16,
      "YXZ",
    );
    const s = Math.max(0.001, p.size);
    root.scale.set(s * (1 + p.squash * 0.5), s * (1 - p.squash), s * (1 + p.squash * 0.5));

    const nod = Math.sin(clock * 0.7 + phase * 2);
    const up = Math.atan2(eye.y - scene.lift - 1.9 * s, Math.hypot(eye.x - x, eye.z - z));
    head.rotation.set(
      lerp(-0.16 + p.late * 0.2, -up * 0.8, p.gaze) +
        nod * 0.02 +
        p.nod +
        (glance ? glance.y * 0.1 : 0),
      wrap(toLens - yaw) * p.gaze * 0.9 +
        Math.sin(wrap(-p.angle - az)) * 0.12 * (1 - p.gaze) +
        Math.sin(clock * 0.43 + phase) * 0.1 +
        p.look +
        (glance ? glance.x * 0.32 : 0),
      p.late * -0.1 * side + nod * 0.025 - wobble * 0.2,
    );

    const shade = lerp(1, lerp(0.5, 1, p.lit), scene.night) * lerp(1, 0.8, p.late);
    this.shades.setScalar(shade);
    for (const m of actor.materials) m.color.copy(this.shades);

    const at = lampSpot(p.angle);
    const still = p.lamp * Math.min(1, s * 2) * (0.35 + s * 0.65);
    lamp.root.visible = still > 0.01;
    lamp.root.position.set(at.x, 0.005, at.z);
    lamp.root.rotation.y = az;
    lamp.root.scale.setScalar(Math.max(0.001, still));
    const flick =
      1 + Math.sin(clock * 11 + phase) * 0.07 + Math.sin(clock * 17.3 + phase * 3) * 0.05;
    lamp.flame.visible = p.lit > 0.02;
    lamp.flame.scale.set(p.lit * 1.15, p.lit * flick * 1.25, p.lit * 1.15);
    lamp.flame.rotation.z = Math.sin(clock * 3.1 + phase) * 0.08;
    lamp.glow.visible = p.lit > 0.02;
    lamp.glow.material.opacity = p.lit * lerp(0.42, 0.8, scene.night) * flick;
    lamp.smoke.forEach((puff, i) => {
      const life = (clock * 0.34 + i / 4) % 1;
      puff.visible = p.late > 0.05;
      puff.position.set(Math.sin(life * 5 + i) * 0.12, 0.34 + life * 1.3, 0.3);
      puff.scale.setScalar(0.16 + life * 0.34);
      puff.material.rotation = i * 1.7 + life * 1.2;
      puff.material.opacity = p.late * Math.min(1, (1 - life) * 2.4, life * 8) * 0.92;
    });
  }

  private placeCoins({ flights, time, pot, seats }: Scene, eye: THREE.Vector3) {
    const d = this.dummy;
    const px = Math.sin(pot.angle) * pot.r;
    const pz = -Math.cos(pot.angle) * pot.r;
    // Seen from inside the pot, a coin stops at the rim instead of flying through the lens.
    const inside = Math.hypot(eye.x - px, eye.z - pz) < 0.3 && eye.y < 1.2 + pot.y;
    let n = 0;
    const put = (size: number) => {
      d.scale.setScalar(size);
      d.updateMatrix();
      this.coins.setMatrixAt(n++, d.matrix);
    };
    for (const f of flights) {
      if (n >= MAX_COINS) break;
      const age = time - f.start;
      if (f.kind === "burst") {
        const p = age / FOUNTAIN;
        if (p <= 0 || p >= 1) continue;
        // Thrown up and out to both sides, so the face behind the pot stays in view.
        const a = (f.i % 2 ? 1 : -1) * (1 + chance(f.i) * 1.1);
        const out = ((3.6 + chance(f.i + 0.5) * 2.6) * (1 - Math.exp(-2.2 * age))) / 2.2;
        const up = 5.4 + chance(f.i + 0.25) * 2.6;
        d.position.set(
          px + Math.sin(a) * out,
          Math.max(0.05, 1.1 + pot.y + up * age - 5.2 * age * age),
          pz + Math.cos(a) * out,
        );
        d.rotation.set(age * (6 + (f.i % 5)), a, age * 5);
        put(1.2 * Math.min(1, (1 - p) * 5));
        continue;
      }
      const seat = seats.get(f.key);
      const p = age / FLIGHT;
      // An arriving coin goes on falling inside the pot for a moment.
      if (!seat || p <= 0 || p >= (f.kind === "in" && !inside ? 1.3 : 1)) continue;
      const hx = Math.sin(seat.angle) * SEAT_R * 0.8;
      const hz = -Math.cos(seat.angle) * SEAT_R * 0.8;
      // Shares are tossed in high. The pot comes back low, into the lap.
      const back = f.kind === "out";
      const hy = seat.size * (back ? 0.55 : 1) + seat.y;
      const mouth = 1.15 + pot.y;
      const k = back ? 1 - p : Math.min(1, p);
      const arc = Math.sin(k * Math.PI);
      const drift = (f.i % 2 ? 1 : -1) * (0.08 + (f.i % 5) * 0.04);
      d.position.set(
        lerp(hx, px, k) + arc * drift * 2,
        lerp(hy, mouth, k) + arc * (back ? 0.4 : 1.35) - (p > 1 ? (p - 1) * 2.6 : 0),
        lerp(hz, pz, k),
      );
      if (inside) {
        const a = chance(f.i) * TAU;
        d.position.x += Math.sin(a) * 0.22 * k;
        d.position.z += Math.cos(a) * 0.22 * k;
      }
      const spin = 7 + (f.i % 9) * 1.3;
      d.rotation.set(p * spin, p * 3, p * spin * 0.6);
      put(1.25 * clamp(Math.min(p * 8, back ? (1 - p) * 8 : 9)));
    }
    this.coins.count = n;
    (this.coins.children[0] as THREE.InstancedMesh).count = n;
    this.coins.visible = n > 0;
    this.coins.instanceMatrix.needsUpdate = true;
  }

  dispose() {
    for (const actor of this.actors.values()) dropActor(actor);
    this.coins.dispose();
    disposeTree(this.root);
  }
}
