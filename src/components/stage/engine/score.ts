import { dollScale, POT_R, SEAT_R, seatAngle } from "@/components/world/dolls/layout";
import { PAID_AT, SAMIR, WEEK_AT } from "../beats";
import { REST, SEATED, type Flight, type Scene, type SeatPose, type Shot } from "./scene";
import { FLIGHT } from "./table";
import {
  clamp,
  during,
  easeIn,
  easeOut,
  lerp,
  overshoot,
  ramp,
  ring,
  smooth,
  TAU,
  track,
  type Track,
} from "./time";

/*
 * The story. Everything here is worked out from the second alone, so scroll can run it both
 * ways and a render can ask for any frame.
 */

const SIX = [0, 1, 2, 3, 4, 5];
const SNIP = 18.05;
const BURST = 43.6;
const REPAID = 62.3;
/** Everyone at the table in the last scene. Doll 3 is "You", and that seat is left open. */
const GUESTS = [0, 1, 2, 4, 5, 6, 7, 8, 9, 10, 11];
const TICK = 0.36;
const FILLING = 75.9;

// ------------------------------------------------------------------ Camera ---

const COLUMNS = [
  "az",
  "el",
  "x",
  "y",
  "z",
  "wide",
  "tall",
  "fov",
  "blur",
  "fill",
  "roll",
  "close",
] as const;
/** Second, then one number per column. Sizes run on a log scale, so zooms feel even. */
type Row = [at: number, ...values: number[]];

function path(rows: Row[], fixed: Partial<Shot> = {}) {
  const tracks = COLUMNS.map((name, c): [string, Track] => {
    const log = name === "wide" || name === "tall";
    const line = track(
      ...rows.map((r): [number, number] => {
        const v = r[c + 1] ?? 0;
        return [r[0], log ? Math.log(v) : v];
      }),
    );
    return [name, log ? (t) => Math.exp(line(t)) : line];
  });
  return (t: number): Shot => {
    const shot: Record<string, number> = { near: 3.6 };
    for (const [name, line] of tracks) shot[name] = line(t);
    return { ...(shot as Shot), ...fixed };
  };
}

/* prettier-ignore */
const TO_THE_POT = path([
  // at    az    el    x     y     z     wide  tall  fov  blur  fill  roll
  [0,     -7,   7,    0,    3.1,  -0.6, 14.6, 11,   32,  0,    0,    0],
  [6,      0,   8,    0,    2.95, -0.4, 13.2, 10,   32,  0.25, 0,    0],
  [7,      0,   8,    0,    2.95, -0.4, 13.2, 10,   32,  0.25, 0,    0],
  [9.4,  -20,   7,    0,    3.5,   0,   9.6,  10.4, 34,  0.3,  0,    0],
  [14,    -2,   4.5,  0,    3.3,   0,   9,    9.8,  34,  0.45, 0,    0],
  [17.6,  17,   6,    0,    3.1,   0,   9,    9.4,  34,  0.45, 0,    0],
  [19.3,  24,  13,    0,    0.9,   0,   9.2,  7,    33,  0.35, 0,    0],
  [21.2,  24,   7,    0.95, -1.15, 2.9, 6.4,  4,    33,  0.7,  0,    0],
  [23.4,  18,   5,    0.85, -0.85, 2.7, 6,    3.7,  33,  0.8,  0,    0],
  [24.9,   8,  10,    0.5,  0.25,  1.0, 5.6,  3,    33,  1,    0,    0],
  [26.8, -28,  11,   -0.4,  0.3,   0.8, 5.6,  3,    33,  1,    0,    0],
  [28.8, -14,  17,    0,    0.6,   0,   9.2,  6.6,  32,  0.3,  0,    0],
  [31.2,   9,  19,    0,    0.75,  0,   9,    6.2,  32,  0.3,  0,    0],
  [34.6,  -9,  27,    0,    0.75,  0,   8.4,  6,    32,  0.3,  0,    0],
  [35.6,  -9,  72,    0,    1,     0,   3.4,  3,    34,  0.3,  0.5,  0],
  [36.25, -9,  88,    0,    1.1,   0,   0.7,  0.6,  40,  0,    1,    0],
]);

/* prettier-ignore */
const IN_THE_POT = path([
  [36.2,   0, -89,    0,    3,     0,   6.1,  6.1, 100,  0,    0,   -24],
  [39.8,   0, -89,    0,    3,     0,   5.6,  5.6, 100,  0,    0,    22],
], { close: 1, near: 2.17 });

/* prettier-ignore */
const AND_OUT = path([
  [39.7,  -6,  60,    0,    1.1,   0,   2.4,  2,    34,  0.4,  0.6,  0],
  [40.8,  -4,  23,    0,    0.8,   0,   8.6,  6.2,  32,  0.3,  0,    0],
  [41.6,   4,  20,    0,    0.8,   0,   8.8,  6.4,  32,  0.3,  0,    0],
  // Over the heads of the front row, not through them.
  [42.5,   9,  37,   -0.5,  1.3,  -1,   6.4,  5.4,  44,  0.4,  0,    0,   0.5],
  [43.4,  15,  11,   -1.05, 1.5,  -2,   4.4,  4.1,  58,  0.8,  0,    0,   1],
  [47.2,  12,   8,   -1.05, 1.6,  -2,   4.2,  3.9,  56,  0.8,  0,    0,   1],
  [48.2,   5,  38,   -0.5,  1.3,  -1,   6.4,  5.4,  44,  0.4,  0,    0,   0.45],
  [49.2,  -3,  20,    0,    0.8,   0,   8.8,  6.3,  32,  0.3,  0,    0],
  [51,    -7,  19,    0,    0.8,   0,   8.8,  6.3,  32,  0.3,  0,    0],
  [53.6, -31,   8,   -1.4,  1.3,   2.2, 4.6,  4.1,  31,  1.2,  0,    0],
  [56.8, -16,   6,   -1.4,  1.35,  2.2, 4,    3.8,  31,  1.2,  0,    0],
  [58.4,   6,  17,    0,    0.8,   0,   8.8,  6.3,  32,  0.4,  0,    0],
  [60.2, -20,   9,   -1.75, 1.3,   2.7, 4.2,  4,    31,  1.2,  0,    0],
  [62,   -12,   8,   -1.7,  1.35,  2.6, 4,    3.9,  31,  1.2,  0,    0],
  [63.6,  -6,  18,    0,    0.8,   0,   9,    6.6,  32,  0.3,  0,    0],
  [66,     0,  89,    0,    0,     0,   14,   13,   32,  0,    0.4,  0],
  [68,     0,  89,    0,    0,     0,   30,   30,   32,  0,    0.4,  8],
  [73,     0,  89,    0,    0,     0,   40,   40.5, 32,  0,    0.4,  40],
  [74.4,  -8,  60,    0,    0.4,   0,   16,   13,   32,  0,    0.2,  14],
  [76.2, -20,  15,    0,    0.9,   0,   9.6,  7,    32,  0.3,  0,    0],
  [79.4,   7,  13,    0,    1.1,   0.2, 9.4,  6.6,  32,  0.35, 0,    0],
  [81.6,   0,   8.5,  0,    2.95, -0.2, 13.2, 10,   32,  0.3,  0,    0],
  [84,     0,   7.5,  0,    2.9,  -0.2, 12.8, 9.7,  32,  0.3,  0,    0],
]);

const shotAt = (t: number) => (t < 36.22 ? TO_THE_POT(t) : t < 39.72 ? IN_THE_POT(t) : AND_OUT(t));

// ----------------------------------------------------------------- The hand ---

/** The bar the strings hang from. It tilts, slips once, and everything under it follows. */
function handAt(t: number) {
  const on = smooth(ramp(t, 8.7, 9.9));
  const slip = -ring(t, 14.4, 1.05, 1.5) * 0.5;
  return {
    hand: Math.min(on, 1 - easeIn(ramp(t, SNIP + 0.05, SNIP + 1.1))),
    handX: 0.35 * Math.sin(t * 0.9) * on,
    handTilt: (0.13 * Math.sin(t * 1.35) + slip * 0.3) * on,
    handRoll: (0.17 * Math.sin(t * 1.05 + 1) + slip * 0.35) * on,
    slip: slip * on,
    cut: t - SNIP,
  };
}

/** How high the strings hold something at x, z, until they are cut. */
function held(t: number, x: number, z: number) {
  const taut = smooth(ramp(t, 9.4, 10.3));
  const at = Math.min(t, SNIP);
  const { handTilt, handRoll, slip } = handAt(at);
  const up =
    taut * Math.max(0, 0.72 + x * Math.sin(handRoll) - z * Math.sin(handTilt) + slip * 0.7);
  if (t < SNIP) return { y: up, squash: -0.03 * taut, landed: SNIP };
  const fall = Math.sqrt(up / 9);
  const landed = SNIP + fall;
  return {
    y: Math.max(0, up - 9 * (t - SNIP) ** 2),
    squash: ring(t, landed, 2.5, 5.5) * 0.24,
    landed,
  };
}

// ----------------------------------------------------------------- The dolls ---

const hops = (t: number, from: number, to: number, height: number, pace = 2.3) => {
  const k = during(t, from, to, 0.35);
  return k ? Math.abs(Math.sin((t - from) * pace * Math.PI)) * height * k : 0;
};

function litAt(i: number, t: number) {
  if (t < 18) return smooth(ramp(t, 3 + i * 0.42, 3.4 + i * 0.42)) * (1 - ramp(t, 8.3, 8.8));
  if (t < 48.6)
    return smooth(ramp(t, PAID_AT[i]! - 0.05, PAID_AT[i]! + 0.35)) * (1 - ramp(t, 48.2, 48.6));
  if (t < 64.6) {
    const at = i === SAMIR ? REPAID + 0.8 : 51.9 + i * 0.17;
    return smooth(ramp(t, at, at + 0.4)) * (1 - ramp(t, 64.2, 64.6));
  }
  const week = Math.max(0, WEEK_AT.filter((at) => t >= at - 0.62).length - 1);
  const at = WEEK_AT[week]!;
  const on = smooth(ramp(t, at - 0.6 + i * 0.05, at - 0.4 + i * 0.05));
  return week === 5 ? on : on * (1 - ramp(t, at + 0.42, at + 0.56));
}

function sixAt(t: number) {
  const seats = new Map<number, SeatPose>();
  for (const i of SIX) {
    const angle = seatAngle(i, 6);
    const x = Math.sin(angle) * SEAT_R;
    const z = -Math.cos(angle) * SEAT_R;
    const string = held(t, x, z);
    const hung = smooth(ramp(t, 9.4, 10.3)) * (1 - ramp(t, SNIP, SNIP + 0.2));
    const late = i === SAMIR ? during(t, 52.8, REPAID + 0.9, 0.9) : 0;
    const inPot = during(t, 35.7, 39.9, 0.5);
    const thunk = ring(t, 28.45, 2.6, 5) * 0.16;

    let hop = 0;
    if (i === 0) hop += hops(t, 43.8, 47.6, 0.5);
    else hop += hops(t, 44.2 + i * 0.13, 47, 0.14, 1.9);
    if (i === 1) hop += hops(t, 49.4, 50.8, 0.34) + hops(t, 57.9, 59.4, 0.3);
    if (i === SAMIR) hop += hops(t, REPAID + 0.9, REPAID + 2.1, 0.22);
    hop += hops(t, WEEK_AT[i]! - 0.05, WEEK_AT[i]! + 1, 0.45, 2.6);

    // Everyone turns towards whoever the pot has gone to.
    const watch = during(t, 43, 48, 0.6) * (i === 0 ? 0 : 1);
    seats.set(i, {
      ...SEATED,
      angle,
      size: dollScale(6),
      step: inPot * 1.05,
      y: string.y + hop,
      squash: string.squash + thunk - hop * 0.06,
      lean: hung * 0.14 * Math.sin(t * 1.35 + i * 1.9) + watch * 0.03 * Math.sin(t * 5 + i),
      bow: hung * 0.06 * Math.sin(t * 1.05 + i) + inPot * 0.1,
      nod:
        hung * 0.22 * Math.sin(t * 1.35 + i * 2.3) + during(t, 20.4, 28, 0.8) * 0.3 - watch * 0.04,
      look: hung * 0.3 * Math.sin(t * 0.95 + i * 1.3),
      gaze: inPot,
      lit: litAt(i, t),
      late,
    });
  }
  return seats;
}

/** Seats fill one by one from 3 to 12, always leaving the one in front of you free. */
function guestsAt(t: number) {
  const step = clamp((t - FILLING) / TICK, 0, 9);
  const count = 3 + Math.floor(step) + (step < 9 ? smooth(clamp((step % 1) * 1.5)) : 0);
  const seats = new Map<number, SeatPose>();
  const come = smooth(ramp(t, 74.5, 75.7));
  GUESTS.forEach((key, d) => {
    const joins = FILLING + (d - 2) * TICK;
    const old = SIX.includes(key);
    const here = d < 2 ? 1 : overshoot(ramp(t, joins, joins + 0.5));
    const stays = old ? 1 - come : 0;
    const angle = Math.PI + ((d + 1) / count) * TAU;
    const from = old ? seatAngle(key, 6) : angle;
    const k = d < 2 ? come : old && t < joins ? 0 : 1;
    const size = lerp(dollScale(Math.floor(count)), dollScale(Math.ceil(count)), count % 1);
    const turned = smooth(ramp(t, 79.5 + d * 0.05, 80.5 + d * 0.05));
    seats.set(key, {
      ...SEATED,
      angle: from + Math.atan2(Math.sin(angle - from), Math.cos(angle - from)) * k,
      size: size * Math.max(0, d < 2 ? 1 : t < joins ? stays : here),
      y: t < joins || d < 2 ? 0 : Math.sin(ramp(t, joins, joins + 0.42) * Math.PI) * 0.7,
      squash: ring(t, joins + 0.42, 2.6, 6) * 0.14,
      gaze: turned,
      nod: turned * 0.05 * Math.sin(t * 2.2 + d),
      lit: t < joins && d >= 2 ? stays : 1,
      lamp: 1,
    });
  });
  const you = 1 - smooth(ramp(t, 74.1, 74.7));
  if (you > 0.01)
    seats.set(3, { ...SEATED, angle: seatAngle(3, 6), size: dollScale(6) * you, lit: 1 });
  return seats;
}

// ------------------------------------------------------------- Coins and pot ---

const FLIGHTS: Flight[] = [];
const LANDINGS: number[] = [];
const send = (key: number, kind: Flight["kind"], start: number, count: number, gap = 0.08) => {
  for (let i = 0; i < count; i++) {
    FLIGHTS.push({ key, kind, start: start + i * gap, i: i + key * 13 });
    if (kind === "in") LANDINGS.push(start + i * gap + FLIGHT);
  }
};
SIX.forEach((i) => send(i, "in", 2.7 + i * 0.42 - FLIGHT + 0.5, 3));
PAID_AT.forEach((at, i) => send(i, "in", at - FLIGHT, 6));
send(0, "burst", BURST, 64, 0.03);
send(0, "out", BURST + 0.7, 12, 0.11);
SIX.filter((i) => i !== SAMIR).forEach((i) => send(i, "in", 51.9 + i * 0.17 - 0.3, 3));
send(1, "out", 57.5, 10, 0.09);
send(SAMIR, "in", REPAID, 6, 0.09);
WEEK_AT.forEach((at, week) => {
  SIX.forEach((i) => send(i, "in", at - 1.35 + i * 0.04, 2, 0.07));
  send(week, "out", at + 0.02, 7, 0.05);
});

const turnsTo = (seat: number) => seatAngle(seat, 6);
const potAngle = track(
  [0, turnsTo(0)],
  [48.4, turnsTo(0)],
  [49.5, turnsTo(1)],
  [64.4, turnsTo(1)],
  [65.2, turnsTo(0)],
  ...WEEK_AT.slice(1).flatMap((at, i): [number, number][] => [
    [at - 0.42, turnsTo(i)],
    [at, turnsTo(i + 1)],
  ]),
  [74, turnsTo(5)],
);
const potOut = track(
  [41.5, 0],
  [42.9, POT_R],
  [64.2, POT_R],
  [64.9, 0],
  [65.4, 0],
  [66, POT_R],
  [73.6, POT_R],
  [74.8, 0],
);

function levelAt(t: number) {
  if (t < 30) return ramp(t, 3.2, 5.8) * (1 - ramp(t, 14.4, 15)) * 0.9;
  if (t < 51) {
    if (t > 36.1 && t < 39.8) return 0;
    const paid = PAID_AT.reduce((n, at) => n + smooth(ramp(t, at, at + 0.3)), 0) / 6;
    return paid * (1 - smooth(ramp(t, BURST, BURST + 1.7)));
  }
  if (t < 64.5)
    return (
      (5 / 6) * smooth(ramp(t, 52.2, 53.2)) * (1 - smooth(ramp(t, 57.4, 58.4))) +
      (1 / 6) * smooth(ramp(t, REPAID + 0.9, REPAID + 1.3))
    );
  if (t > 74.6) return smooth(ramp(t, 75, 79));
  return WEEK_AT.reduce(
    (n, at) => n + smooth(ramp(t, at - 0.6, at - 0.2)) * (1 - smooth(ramp(t, at, at + 0.35))),
    0,
  );
}

function potAt(t: number) {
  const string = held(t, 0, 0);
  const hung = smooth(ramp(t, 9.4, 10.3)) * (t < SNIP ? 1 : 0);
  const up =
    t < SNIP ? string.y * 2.6 : Math.max(0, held(SNIP - 0.001, 0, 0).y * 2.6 - 9 * (t - SNIP) ** 2);
  const landed = SNIP + Math.sqrt((held(SNIP - 0.001, 0, 0).y * 2.6) / 9);
  const crouch = during(t, BURST - 0.45, BURST + 0.02, 0.2) * 0.16;
  const kicks = LANDINGS.reduce((n, at) => (t - at < 1.2 ? n + ring(t, at, 2.2, 7) : n), 0);
  return {
    angle: potAngle(t),
    r: potOut(t),
    y: up + Math.max(0, ring(t, BURST, 0.9, 2.4)) * 0.5,
    level: levelAt(t),
    squash:
      crouch +
      clamp(kicks * 0.04, -0.14, 0.14) +
      (t > SNIP ? ring(t, landed, 2.4, 5) * 0.26 : 0) -
      ring(t, BURST, 1.8, 3) * 0.2 +
      ring(t, 28.45, 2.6, 5) * 0.14,
    roll: hung * 0.16 * Math.sin(t * 1.2),
  };
}

// ---------------------------------------------------------------- The whole ---

/** A letter falls in on its string, bounces, and is pulled up again. */
function letterAt(i: number, t: number) {
  const drop = (at: number) =>
    t < at ? 1 : 1 - easeOut(ramp(t, at, at + 0.62)) - ring(t, at + 0.5, 1.5, 3.4) * 0.05;
  if (t < 40)
    return Math.max(drop(1.5 + i * 0.13), easeIn(ramp(t, 7.5 + i * 0.05, 8.3 + i * 0.05)));
  return drop(80.3 + i * 0.11);
}

/** The key goes round click by click. */
function windAt(t: number) {
  const step = ramp(t, 21.1, 24.1) * 12;
  return (Math.floor(step) + overshoot(clamp((step % 1) * 1.7))) / 4;
}

export const turnAt = track(
  [0, 0],
  [8, 0],
  [9.3, 1],
  [18, 1],
  [19.3, 2],
  [30, 2],
  [31.3, 3],
  [41, 3],
  [42.3, 4],
  [51, 4],
  [52.4, 5],
  [64.2, 5],
  [66.4, 5.7],
  [72.8, 11.1],
  [75, 12],
);

const runs = track([23.9, 0], [25.4, 0.12], [84, 7.2]);
const bloom = track([64.3, 0], [66.6, 1], [72.7, 1], [74.7, 0]);

export function sceneAt(t: number): Scene {
  const flower = bloom(t);
  return {
    ...REST,
    seats: t < 74 ? sixAt(t) : guestsAt(t),
    pot: potAt(t),
    flights: FLIGHTS,
    time: t,
    letters: SIX.map((i) => letterAt(i, t)),
    shot: shotAt(t),
    ...handAt(t),
    night: smooth(ramp(t, 51, 52.8)) * (1 - smooth(ramp(t, 63.2, 65.6))),
    curtain:
      t < 40
        ? 0.88 * smooth(ramp(t, 0.6, 3.1)) + 0.12 * smooth(ramp(t, 7.2, 8.6))
        : 1 - 0.12 * smooth(ramp(t, 79.8, 81.8)),
    lift: 2.5 * smooth(ramp(t, 19.4, 21.2)) * (1 - easeIn(ramp(t, 27.3, 28.45))),
    turns: runs(t),
    wind: windAt(t),
    span: lerp(150, 60, flower),
    bloom: flower,
    rain: during(t, 53, 62.4, 1),
    stars: during(t, 51.4, 65, 1.2),
    dust: 0.35 + 0.65 * during(t, 8, 30, 2),
    beam: 0.55 * (1 - ramp(t, 3, 7)) + during(t, 8.8, 18.6, 0.8) + 0.3 * during(t, 42.6, 48.4, 0.8),
    confetti: t < 60 ? t - BURST - 0.05 : -1,
    lock: during(t, 59.4, REPAID + 1.1, 0.5),
    locked: smooth(ramp(t, 60.5, 60.75)) * (1 - smooth(ramp(t, REPAID + 0.5, REPAID + 0.7))),
    stool: smooth(ramp(t, 75, 75.7)),
    names:
      during(t, 19.2, 20.6, 0.4) +
      during(t, 28.4, 35, 0.5) +
      during(t, 40.6, 42.4, 0.4) +
      during(t, 48.4, 52.8, 0.4) +
      during(t, 57.6, 59.2, 0.4) +
      during(t, 62.8, 64.6, 0.4),
    shut: Math.max(during(t, 36.02, 36.46, 0.2), during(t, 39.5, 39.96, 0.2)),
  };
}
