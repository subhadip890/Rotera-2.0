import { lerp, wrap } from "./time";

/** How one doll stands at one moment. */
export type SeatPose = {
  /** Radians round the table, clockwise from the back. */
  angle: number;
  /** 0 is gone. */
  size: number;
  /** Steps this far in towards the pot. */
  step: number;
  /** Feet above the table. */
  y: number;
  /** Positive is pressed flat, negative is stretched. */
  squash: number;
  /** Tilts, in radians: to its side, and forwards. */
  lean: number;
  bow: number;
  /** Extra turn of the head. */
  look: number;
  nod: number;
  /** 0 watches the pot, 1 looks into the lens. */
  gaze: number;
  lit: number;
  late: number;
  lamp: number;
};

export type PotPose = {
  angle: number;
  /** Distance from the middle of the table. */
  r: number;
  y: number;
  /** How full it is. */
  level: number;
  squash: number;
  roll: number;
};

/** A coin on its way. Everything about its path follows from these. */
export type Flight = { key: number; kind: "in" | "out" | "burst"; start: number; i: number };

/** Where the camera stands and what it has to get into the frame. */
export type Shot = {
  /** Degrees round the table and above it. */
  az: number;
  el: number;
  roll: number;
  fov: number;
  /** Point it looks at. */
  x: number;
  y: number;
  z: number;
  /** World units that must fit inside the frame. */
  wide: number;
  tall: number;
  /** 0 backs off until the subject fits, 1 stands `near` units away and zooms to fit it. */
  close: number;
  near: number;
  /** 0 keeps the subject inside the free part of the page, 1 uses the whole window. */
  fill: number;
  /** Lens blur away from the subject. */
  blur: number;
};

/** Plain numbers that blend one by one. */
export type Mood = {
  night: number;
  /** 0 closed, 1 gathered off to the sides. */
  curtain: number;
  /** Table and drum gone down through the floor, for pages that have no table. */
  sink: number;
  /** Table top lifted off its drum. */
  lift: number;
  /** Turns of the works and of the key. */
  turns: number;
  wind: number;
  /** The hand with the strings: 0 is up out of sight. */
  hand: number;
  handX: number;
  handTilt: number;
  handRoll: number;
  cut: number;
  /** Degrees between two sets, and how far the ring lies open like a flower. */
  span: number;
  bloom: number;
  rain: number;
  stars: number;
  dust: number;
  beam: number;
  confetti: number;
  lock: number;
  locked: number;
  stool: number;
  names: number;
  /** Fade to lamp black. */
  shut: number;
};

export type Scene = Mood & {
  seats: Map<number, SeatPose>;
  pot: PotPose;
  flights: Flight[];
  /** The clock those flights run on. */
  time: number;
  /** One height per letter of the wordmark: 0 in place, 1 up out of sight. */
  letters: number[];
  shot: Shot;
};

export const REST: Mood = {
  night: 0,
  curtain: 1,
  sink: 0,
  lift: 0,
  turns: 0,
  wind: 0,
  hand: 0,
  handX: 0,
  handTilt: 0,
  handRoll: 0,
  cut: 0,
  span: 150,
  bloom: 0,
  rain: 0,
  stars: 0,
  dust: 0,
  beam: 0,
  confetti: -1,
  lock: 0,
  locked: 0,
  stool: 0,
  names: 1,
  shut: 0,
};

export const SEATED: SeatPose = {
  angle: 0,
  size: 1,
  step: 0,
  y: 0,
  squash: 0,
  lean: 0,
  bow: 0,
  look: 0,
  nod: 0,
  gaze: 0,
  lit: 0,
  late: 0,
  lamp: 1,
};

function blend<T extends Record<string, number>>(a: T, b: T, k: number): T {
  const out = {} as Record<string, number>;
  for (const key in a) out[key] = lerp(a[key]!, b[key]!, k);
  return out as T;
}

const turnTo = (a: number, b: number, k: number) => a + wrap(b - a) * k;

/** Everything but the table itself: camera, weather, curtain and letters. */
export function mixMood(a: Scene, b: Scene, k: number): Scene {
  if (k <= 0) return a;
  if (k >= 1) return b;
  const { seats: _s, pot: _p, flights: _f, time: _t, letters: _l, shot: _h, ...moodA } = a;
  const { seats: _S, pot: _P, flights: _F, time: _T, letters: _L, shot: _H, ...moodB } = b;
  return {
    ...a,
    ...blend<Mood>(moodA, moodB, k),
    confetti: (k < 0.5 ? a : b).confetti,
    cut: (k < 0.5 ? a : b).cut,
    letters: a.letters.map((v, i) => lerp(v, b.letters[i]!, k)),
    shot: blend(a.shot, b.shot, k),
  };
}

/** Carries the page's own table over into the story's, doll by doll. */
export function mixTable(into: Scene, a: Scene, b: Scene, k: number): Scene {
  const near = k < 0.5 ? a : b;
  const seats = new Map<number, SeatPose>();
  if (k <= 0 || k >= 1)
    return { ...into, seats: near.seats, pot: near.pot, flights: near.flights, time: near.time };
  for (const key of new Set([...a.seats.keys(), ...b.seats.keys()])) {
    const from = a.seats.get(key);
    const to = b.seats.get(key);
    const p = from ?? { ...to!, size: 0, lamp: 0 };
    const q = to ?? { ...from!, size: 0, lamp: 0 };
    seats.set(key, { ...blend(p, q, k), angle: turnTo(p.angle, q.angle, k) });
  }
  return {
    ...into,
    seats,
    pot: { ...blend(a.pot, b.pot, k), angle: turnTo(a.pot.angle, b.pot.angle, k) },
    flights: near.flights,
    time: near.time,
  };
}
