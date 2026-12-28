import type { Tone } from "./tones";

/** The example circle, in payout order. */
export const SUNDAY_SIX = ["Priya", "Tunde", "Mariela", "You", "Samir", "Nomsa"];
export const SAMIR = 4;
export const SHARE = 200;

/**
 * The story, in seconds. Scroll moves through it on the page; the film plays it straight
 * through. `from` and `to` are the only clock both of them use.
 */
export const BEATS = [
  { id: "opening", name: "Rotera", tone: "peacock", from: 0, to: 8 },
  { id: "strings", name: "Somebody always holds the strings", tone: "rani", from: 8, to: 18 },
  { id: "how-it-works", name: "Agree once", tone: "marigold", from: 18, to: 30 },
  { id: "pay-your-share", name: "Pay your share", tone: "vermilion", from: 30, to: 41 },
  { id: "take-your-turn", name: "Take your turn", tone: "leaf", from: 41, to: 51 },
  { id: "samir-is-late", name: "Samir is late", tone: "indigo", from: 51, to: 64 },
  { id: "six-weeks", name: "Six weeks, six pots", tone: "marigold", from: 64, to: 74 },
  { id: "pull-up-a-seat", name: "Pull up a seat", tone: "peacock", from: 74, to: 84 },
] as const satisfies readonly { id: string; name: string; tone: Tone; from: number; to: number }[];

export type BeatId = (typeof BEATS)[number]["id"];

/** The curtain goes up by itself; scroll takes over from here. */
export const CURTAIN_UP = 6;
export const RUNTIME = BEATS[BEATS.length - 1]!.to;

export const beatAt = (t: number) => {
  let i = 0;
  while (i < BEATS.length - 1 && t >= BEATS[i + 1]!.from) i++;
  return i;
};

/** When each share lands in the pot in "Pay your share". */
export const PAID_AT = [32.4, 33.2, 34.0, 36.9, 37.7, 38.5];
/** When the pot reaches each seat in "Six weeks, six pots". */
export const WEEK_AT = [66, 67.2, 68.4, 69.6, 70.8, 72];

const xlm = (n: number) => `${n.toLocaleString("en-US")} XLM`;

/** The plaque under the table. Null when the picture says it all. */
export function signAt(t: number): string | null {
  if (t < 19.5) return null;
  if (t < 30) return "The Sunday Six, an example circle";
  if (t < 42) return `${xlm(PAID_AT.filter((at) => t >= at).length * SHARE)} in the pot`;
  if (t < 48) return t < 44 ? `${xlm(1200)} in the pot` : `${xlm(1200)} to Priya`;
  if (t < 51.5) return "Next week: Tunde";
  if (t < 57.4) return `Samir: ${xlm(SHARE)} missed`;
  if (t < 60) return `${xlm(1000)} to Tunde`;
  if (t < 62.6) return "20 XLM deposit locked";
  if (t < 65) return "Samir repaid his 200 XLM";
  if (t < 74) {
    const week = Math.max(0, WEEK_AT.filter((at) => t >= at - 0.4).length - 1);
    return `Week ${week + 1} of 6: ${SUNDAY_SIX[week]}`;
  }
  return null;
}

/** What the film says while it plays. One line at a time, short enough to read once. */
export const CAPTIONS: { from: number; to: number; title: string; line: string }[] = [
  {
    from: 9.4,
    to: 17.4,
    title: "Somebody always holds the strings.",
    line: "One organizer keeps the money, the list and the peace.",
  },
  {
    from: 19.2,
    to: 29.4,
    title: "Agree once.",
    line: "Six people. 200 XLM a week. The order is fixed when the circle goes live.",
  },
  {
    from: 31,
    to: 40.4,
    title: "Pay your share.",
    line: "One tap each week. When your share is in, your lamp is lit.",
  },
  {
    from: 42.2,
    to: 50.4,
    title: "Take your turn.",
    line: "The whole pot goes to whoever's seat is up.",
  },
  {
    from: 52.4,
    to: 63.4,
    title: "Samir is late.",
    line: "The pot still goes out. The contract keeps his debt and his deposit.",
  },
  {
    from: 65.4,
    to: 73.4,
    title: "Six weeks, six pots.",
    line: "Everyone pays in. Everyone has a turn.",
  },
  {
    from: 77,
    to: 84,
    title: "Pull up a seat.",
    line: "Savings circles that run themselves, on Stellar testnet.",
  },
];
