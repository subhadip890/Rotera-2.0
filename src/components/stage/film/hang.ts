import { CAPTIONS } from "../beats";

const r3 = (v: number) => Number(v.toFixed(3));

/** Seconds a board needs to come in, and to leave. */
const IN = 0.75;
const OUT = 0.6;

/**
 * Where a caption board hangs at a second of the film. It is let down from above on its ropes,
 * or hauled up from below in a tall picture, gives a little when they go tight, and swings
 * itself still. A function of `t` alone: no state, no CSS animation.
 */
export function hang(t: number, i: number, tall: boolean) {
  const { from, to } = CAPTIONS[i]!;
  // The last one stays for the end of the film.
  const last = i === CAPTIONS.length - 1;
  const since = t - from + IN;
  const come = Math.exp(-5.5 * since) * Math.cos(4.2 * since);
  const go = last ? 0 : Math.max(0, (t - to) / OUT) ** 2.4;
  // The last one stands on the lower edge of a tall picture. The others are free to swing.
  const side = last && tall ? 0 : i % 2 ? -1 : 1;
  const swing = side * 2.4 * Math.exp(-1.3 * since) * Math.sin(4 * since);
  const sway = side && 0.2 * Math.sin(t * 1.1 + i);
  return {
    shown: since > 0 && (last || t < to + OUT),
    transform: `translate3d(0, ${r3((come + go) * (tall ? 115 : -115))}vh, 0) rotate(${r3(swing + sway)}deg)`,
  };
}
