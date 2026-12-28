import * as THREE from "three";
import type { SeatStatus } from "@/lib/rotera";
import { castSeats, PEOPLE } from "@/components/world/dolls/people";
import { dollScale, POT_R, seatAngle } from "@/components/world/dolls/layout";
import type { TableProps } from "@/components/world/types";
import { REST, SEATED, type Flight, type Scene, type SeatPose, type Shot } from "./scene";
import { clamp, lerp, ring, TAU, wrap } from "./time";
import { FLIGHT } from "./table";

const { damp } = THREE.MathUtils;

type Seat = {
  angle: number;
  angleTo: number;
  size: number;
  sizeTo: number;
  status: SeatStatus;
  lit: number;
  late: number;
  hopAt: number;
  hop: number;
};

const SHOT: Shot = {
  az: 0,
  el: 21,
  roll: 0,
  fov: 32,
  x: 0,
  y: 0.62,
  z: 0.1,
  wide: 8.9,
  tall: 5.9,
  close: 0,
  near: 0,
  fill: 0,
  blur: 0,
};

/** The page's own table. React only says what is true; this does the moving. */
export class LiveTable {
  /** Keys in seat order, for the name plates. */
  order: number[] = [];
  current = -1;
  private seats = new Map<number, Seat>();
  private flights: Flight[] = [];
  private landings: number[] = [];
  private time = 0;
  private started = false;
  private snap = true;
  private level = 0;
  private levelTo = 0;
  private pot = { angle: 0, speed: 0, r: 0 };
  private from: TableProps | null = null;

  set(table: TableProps | null, still: boolean) {
    if (table === this.from) return;
    this.from = table;
    const list = table?.seats ?? [];
    const count = list.length;
    const met = new Map<number, number>();
    const keys = castSeats(list.map((s) => s.name)).map((who) => {
      const nth = met.get(who) ?? 0;
      met.set(who, nth + 1);
      return who + nth * PEOPLE.length;
    });
    const before = this.order[this.current];
    for (const [key, seat] of this.seats) if (!keys.includes(key)) seat.sizeTo = 0;

    const paying: number[] = [];
    keys.forEach((key, i) => {
      const { status } = list[i]!;
      const angle = seatAngle(i, count);
      let seat = this.seats.get(key);
      if (!seat || seat.size < 0.05) {
        seat = {
          angle,
          angleTo: angle,
          size: this.started ? 0 : 0.7,
          sizeTo: 1,
          status,
          lit: status === "paid" ? 1 : 0,
          late: 0,
          hopAt: -9,
          hop: 0,
        };
        this.seats.set(key, seat);
      } else if (this.started && status === "paid" && seat.status !== "paid") paying.push(key);
      seat.angleTo = seat.angle + wrap(angle - seat.angle);
      seat.sizeTo = dollScale(count);
      seat.status = status;
    });

    const paid = list.filter((s) => s.status === "paid").length;
    const level = table?.fill ?? (count ? paid / count : 0);
    const current = table?.currentSeat ?? -1;
    if (this.started && !still) {
      paying.forEach((key, i) => this.throwCoins(key, "in", i * 0.12, 5));
      if (this.levelTo - level > 0.3) {
        const to = before !== undefined && keys.includes(before) ? before : keys[current];
        if (to !== undefined) {
          this.throwCoins(to, "out", 0.1, 9);
          this.hop(to, 1);
        }
      }
    }
    if (current !== this.current && current >= 0) this.hop(keys[current], 0.6);
    this.levelTo = level;
    this.order = keys;
    this.current = current;
    this.started ||= count > 0;
    if (still) this.snap = true;
  }

  private hop(key: number | undefined, height: number) {
    const seat = key === undefined ? undefined : this.seats.get(key);
    if (!seat) return;
    seat.hopAt = this.time;
    seat.hop = height;
  }

  private throwCoins(key: number, kind: "in" | "out", delay: number, count: number) {
    for (let i = 0; i < count; i++) {
      const start = this.time + delay + i * 0.09;
      this.flights.push({ key, kind, start, i });
      if (kind === "in") this.landings.push(start + FLIGHT);
    }
  }

  step(dt: number): Scene {
    const d = this.snap ? 60 : dt;
    if (!this.snap) this.time += dt;
    const t = this.time;
    const seats = new Map<number, SeatPose>();
    for (const [key, s] of this.seats) {
      s.angle = damp(s.angle, s.angleTo, 5, d);
      s.size = damp(s.size, s.sizeTo, s.sizeTo ? 6 : 9, d);
      if (!s.sizeTo && s.size < 0.02) {
        this.seats.delete(key);
        continue;
      }
      const there = s.sizeTo > 0;
      s.lit = damp(s.lit, there && s.status === "paid" ? 1 : 0, 7, d);
      s.late = damp(s.late, there && s.status === "late" ? 1 : 0, 3.5, d);
      const up = s.hop * Math.exp((s.hopAt - t) * 1.5);
      const hop = up > 0.01 ? Math.abs(Math.sin((t - s.hopAt) * 7)) * up * 0.34 : 0;
      seats.set(key, {
        ...SEATED,
        angle: s.angle,
        size: s.size,
        y: hop,
        squash: -hop * 0.05,
        lit: s.lit,
        late: s.late,
      });
    }
    this.flights = this.flights.filter((f) => t - f.start < FLIGHT * 1.4);
    this.landings = this.landings.filter((at) => t - at < 2);
    this.level = damp(this.level, this.levelTo, 3.2, d);
    this.turnPot(d);
    this.snap = false;
    return {
      ...REST,
      seats,
      pot: {
        angle: this.pot.angle,
        r: this.pot.r,
        y: 0,
        level: this.level,
        squash: clamp(
          this.landings.reduce((sum, at) => sum + ring(t, at, 2.1, 7) * 0.05, 0),
          -0.2,
          0.2,
        ),
        roll: 0,
      },
      flights: this.flights,
      time: t,
      letters: [1, 1, 1, 1, 1, 1],
      shot: SHOT,
    };
  }

  /** The pot rides the turning plate on a soft spring, and always goes on, never back. */
  private turnPot(dt: number) {
    const { pot } = this;
    const count = this.order.length;
    const out = this.current >= 0 && count > 0;
    if (out) {
      let gap = wrap(seatAngle(this.current, count) - pot.angle);
      if (gap < -Math.PI * 0.6) gap += TAU;
      if (dt > 1) {
        pot.angle += gap;
        pot.speed = 0;
      } else {
        pot.speed += (gap * 34 - pot.speed * 8.6) * dt;
        pot.angle += pot.speed * dt;
      }
    }
    pot.r = lerp(pot.r, out ? POT_R : 0, 1 - Math.exp(-4 * dt));
  }
}
