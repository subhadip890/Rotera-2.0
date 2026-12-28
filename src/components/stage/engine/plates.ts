import * as THREE from "three";
import { SEAT_R, TABLE_R } from "@/components/world/dolls/layout";
import type { Actor } from "./cast";
import type { SeatPose } from "./scene";
import { clamp } from "./time";

type Plate = { el: HTMLElement; full: number; short: number; mode: string; status: string };
type Spot = { i: number; x: number; y: number; rank: number };

/**
 * Name plates over the dolls. They are ordinary page text, moved by hand in the same frame
 * the picture is drawn in, so a name never drifts off its doll.
 */
export class Plates {
  private plates: Plate[] = [];
  private tick = 0;
  private a = new THREE.Vector3();
  private b = new THREE.Vector3();

  attach(els: HTMLElement[]) {
    this.plates = els.map((el) => {
      el.dataset["mode"] = "short";
      const short = el.offsetWidth;
      el.dataset["mode"] = "full";
      const full = el.offsetWidth;
      return { el, full, short, mode: "full", status: "" };
    });
    this.tick = 0;
  }

  place(
    camera: THREE.Camera,
    width: number,
    height: number,
    az: number,
    lift: number,
    order: number[],
    actors: Map<number, Actor>,
    seats: Map<number, SeatPose>,
    current: number,
    strength: number,
  ) {
    const count = Math.min(this.plates.length, order.length);
    const spots: Spot[] = [];
    for (let i = 0; i < count; i++) {
      const key = order[i]!;
      const pose = seats.get(key);
      const actor = actors.get(key);
      if (!pose || !actor) continue;
      const p = actor.root.position;
      const back = Math.cos(pose.angle + az) > 0.3;
      this.a.set(p.x, lift + (back ? p.y + (actor.height + 0.22) * pose.size : 0), p.z);
      this.a.project(camera);
      const x = (this.a.x * 0.5 + 0.5) * width;
      let y = (-this.a.y * 0.5 + 0.5) * height;
      if (back) y -= 14;
      else {
        // On the rim of the table, straight below the doll.
        const drop = Math.sqrt(Math.max(0, TABLE_R ** 2 - p.x ** 2));
        const edge = this.b.set(p.x, lift - 0.12, Math.max(p.z + 0.7, drop * 0.98));
        if (Math.abs(p.x) > SEAT_R * 0.8) edge.set(p.x, lift, p.z + 1.2);
        edge.project(camera);
        y = (-edge.y * 0.5 + 0.5) * height + 6;
      }
      const status = pose.late > 0.5 ? "late" : pose.lit > 0.5 ? "paid" : "waiting";
      const plate = this.plates[i]!;
      if (plate.status !== status) plate.el.dataset["status"] = plate.status = status;
      const turn = i === current;
      if (turn !== "turn" in plate.el.dataset) {
        if (turn) plate.el.dataset["turn"] = "";
        else delete plate.el.dataset["turn"];
      }
      spots.push({ i, x, y, rank: turn ? 0 : key === 3 ? 1 : status === "late" ? 2 : 3 });
    }
    if (this.tick++ % 8 === 0) this.settle(spots);
    for (const { i, x, y } of spots) {
      const plate = this.plates[i]!;
      const w = (plate.mode === "full" ? plate.full : plate.short) / 2 + 2;
      const left = clamp(x, w, Math.max(w, width - w));
      const top = clamp(y, 14, height - 14);
      plate.el.style.transform = `translate3d(${left.toFixed(1)}px,${top.toFixed(1)}px,0) translate(-50%,-50%)`;
      const pose = seats.get(order[i]!)!;
      const shown = plate.mode !== "off" && y < height && pose.size > 0.4;
      plate.el.style.opacity = shown ? strength.toFixed(2) : "0";
    }
    for (let i = 0; i < this.plates.length; i++)
      if (!spots.some((s) => s.i === i)) this.plates[i]!.el.style.opacity = "0";
  }

  /** Decides which names fit. If one ordinary name does not, they all become seat numbers. */
  private settle(spots: Spot[]) {
    const order = [...spots].sort((m, n) => m.rank - n.rank || m.i - n.i);
    const place = (tight: boolean) => {
      const taken: [number, number, number][] = [];
      const free = (x: number, y: number, w: number) =>
        taken.every(([tx, ty, tw]) => Math.abs(tx - x) > (tw + w) / 2 + 3 || Math.abs(ty - y) > 25);
      let crowded = false;
      const modes = order.map((s) => {
        const { full, short } = this.plates[s.i]!;
        const plain = s.rank === 3;
        const roomy = free(s.x, s.y, full);
        if (plain && !roomy) crowded = true;
        const mode = roomy && !(tight && plain) ? "full" : free(s.x, s.y, short) ? "short" : "off";
        if (mode !== "off") taken.push([s.x, s.y, mode === "full" ? full : short]);
        return mode;
      });
      return { modes, crowded };
    };
    let placed = place(false);
    if (placed.crowded) placed = place(true);
    order.forEach((s, k) => {
      const plate = this.plates[s.i]!;
      const mode = placed.modes[k]!;
      if (mode !== plate.mode) plate.el.dataset["mode"] = plate.mode = mode;
    });
  }
}
