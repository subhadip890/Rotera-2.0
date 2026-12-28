/*
 * The story is a pure function of time: any frame can be asked for, in any order, and comes
 * out the same. Nothing in here keeps state.
 */
export type Track = (t: number) => number;

export const TAU = Math.PI * 2;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
/** The same angle, between -PI and PI. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** 0 before `from`, 1 after `to`, straight in between. */
export const ramp = (t: number, from: number, to: number) => clamp((t - from) / (to - from));
export const smooth = (k: number) => k * k * (3 - 2 * k);
export const easeOut = (k: number) => 1 - (1 - k) ** 3;
export const easeIn = (k: number) => k * k * k;
/** Arrives a little past the mark and comes back. */
export const overshoot = (k: number) => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2;
/** Up at `from`, down again at `to`, with soft shoulders `edge` seconds long. */
export const during = (t: number, from: number, to: number, edge = 0.6) =>
  smooth(ramp(t, from, from + edge)) * (1 - smooth(ramp(t, to - edge, to)));
/** Rings like a struck string after `at`, then dies away. */
export const ring = (t: number, at: number, perSecond: number, decay: number) =>
  t < at ? 0 : Math.exp((at - t) * decay) * Math.sin((t - at) * perSecond * TAU);

/**
 * A smooth line through the keys that never overshoots them (monotone cubic). Two equal
 * keys in a row hold still.
 */
export function track(...keys: [at: number, value: number][]): Track {
  const n = keys.length;
  const x = keys.map((k) => k[0]);
  const y = keys.map((k) => k[1]);
  const slope = (i: number) => (y[i + 1]! - y[i]!) / (x[i + 1]! - x[i]!);
  const m = y.map((_, i) => {
    if (i === 0 || i === n - 1) return 0;
    const a = slope(i - 1);
    const b = slope(i);
    if (a * b <= 0) return 0;
    const h0 = x[i]! - x[i - 1]!;
    const h1 = x[i + 1]! - x[i]!;
    return (3 * (h0 + h1)) / ((2 * h1 + h0) / a + (h1 + 2 * h0) / b);
  });
  return (t) => {
    if (t <= x[0]!) return y[0]!;
    if (t >= x[n - 1]!) return y[n - 1]!;
    let i = 0;
    while (t > x[i + 1]!) i++;
    const h = x[i + 1]! - x[i]!;
    const k = (t - x[i]!) / h;
    const k2 = k * k;
    const k3 = k2 * k;
    return (
      (2 * k3 - 3 * k2 + 1) * y[i]! +
      (k3 - 2 * k2 + k) * h * m[i]! +
      (3 * k2 - 2 * k3) * y[i + 1]! +
      (k3 - k2) * h * m[i + 1]!
    );
  };
}

/** A number from 0 to 1 that is always the same for the same seed. */
export const chance = (seed: number) => {
  const v = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};
