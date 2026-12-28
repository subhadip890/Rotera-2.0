import type * as THREE from "three";

/*
 * The world in one place.
 *
 * The table top is at y = 0 and reaches 4 units from the middle. The stage floor is at
 * FLOOR. The audience sits on +z. Angles on the ring run clockwise from the back, seen from
 * above: 0 is straight behind the table, +90 degrees is to its right.
 */
export const FLOOR = -2.4;

/** Turns a ring position into x and z. `angle` is in radians. */
export const onRing = (angle: number, r: number) => ({
  x: Math.sin(angle) * r,
  z: -Math.cos(angle) * r,
});

/**
 * One painted flat of a set. The world turns past the table; pieces that come round to the
 * back stand up like a page of a pop-up book, and lie down flat again as they leave.
 */
export type Piece = {
  /** Painted side faces +z. The origin is the hinge on the floor, or the hook it hangs from. */
  root: THREE.Object3D;
  kind: "stand" | "hang";
  /** Degrees from the middle of its own set, -62 to 62. Positive is to the audience's right. */
  at: number;
  /** Distance from the middle of the table, 7.5 to 14. */
  r: number;
  /** Hanging pieces: height of the hook. */
  y?: number;
  /** Idle life. Must depend on `clock` (seconds) alone, so it can be scrubbed. */
  tick?: (clock: number) => void;
};
