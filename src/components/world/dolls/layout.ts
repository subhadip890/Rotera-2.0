/** Shared by the 3D table and the flat one, so swapping them does not move anybody. */

/** Clockwise from the back. Even counts sit half a step round so the front stays open. */
export function seatAngle(i: number, count: number) {
  const step = (Math.PI * 2) / Math.max(count, 1);
  return i * step - (count % 2 === 0 ? step / 2 : 0);
}

export function dollScale(count: number) {
  if (count <= 4) return 1.32;
  if (count <= 6) return 1.22;
  if (count <= 8) return 1.08;
  if (count <= 10) return 0.94;
  return 0.84;
}

export const SEAT_R = 2.85;
export const TABLE_R = 4;
export const POT_R = 1.02;

/** Which way a doll faces: towards the pot, but never so far that we lose the face. */
export const facing = (angle: number, az = 0) => az + Math.sin(-angle - az) * 0.62;

/** The lamp stands where its doll is looking, so no doll ever hides its own lamp. */
export function lampSpot(angle: number) {
  const yaw = facing(angle);
  return {
    x: Math.sin(angle) * SEAT_R + Math.sin(yaw) * 0.98,
    z: -Math.cos(angle) * SEAT_R + Math.cos(yaw) * 0.98,
  };
}

export function clip(name: string, max: number) {
  if (name.length <= max) return name;
  return name.includes("…") ? name.slice(0, name.indexOf("…") + 1) : `${name.slice(0, max - 1)}…`;
}
