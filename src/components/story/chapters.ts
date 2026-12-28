import type { SeatStatus } from "@/lib/rotera";
import type { TableProps } from "@/components/world/types";
import { PAID_AT, SAMIR, SUNDAY_SIX, WEEK_AT, type BeatId } from "@/components/stage/beats";
import type { Tone } from "@/components/stage/tones";

/** Paint of the signboard in each beat. It has to stand out from the set behind it. */
export const BOARDS: Record<BeatId, Tone> = {
  opening: "indigo",
  strings: "marigold",
  "how-it-works": "indigo",
  "pay-your-share": "peacock",
  "take-your-turn": "rani",
  "samir-is-late": "vermilion",
  "six-weeks": "leaf",
  "pull-up-a-seat": "rani",
};

const table = (status: (i: number) => SeatStatus, currentSeat: number, fill: number) => ({
  seats: SUNDAY_SIX.map((name, i) => ({ id: name, name, status: status(i) })),
  currentSeat,
  fill,
  showLabels: true,
});

/** What the painted table shows at a second of the story. */
export function tableAt(t: number): TableProps {
  if (t < 30) return table(() => "waiting", -1, 0);
  if (t < 42) {
    const paid = PAID_AT.filter((at) => t >= at).length;
    return table((i) => (t >= PAID_AT[i]! ? "paid" : "waiting"), -1, paid / 6);
  }
  if (t < 48.4) return table(() => "paid", 0, t < 44 ? 1 : 0);
  if (t < 51.5) return table(() => "waiting", 1, 0);
  if (t < 62.6) return table((i) => (i === SAMIR ? "late" : "paid"), 1, t < 57.4 ? 5 / 6 : 0);
  if (t < 65) return table(() => "paid", 1, 0);
  const week = Math.max(0, WEEK_AT.filter((at) => t >= at - 0.4).length - 1);
  return table(() => "paid", week, 1);
}
