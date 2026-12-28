export type SeatStatus = "paid" | "waiting" | "late";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** How often a circle can pay out. The short ones let you see a whole rotation in one sitting. */
export const CADENCES = [
  { seconds: MINUTE, label: "1 minute" },
  { seconds: 4 * MINUTE, label: "4 minutes" },
  { seconds: DAY, label: "1 day" },
  { seconds: 7 * DAY, label: "Weekly" },
  { seconds: 14 * DAY, label: "Every two weeks" },
  { seconds: 30 * DAY, label: "Monthly" },
] as const;

/** For a period of one's own. */
export const UNITS = { minutes: MINUTE, hours: HOUR, days: DAY };
export const MIN_CYCLE = MINUTE;
export const MAX_CYCLE = 365 * DAY;

export function cadenceLabel(seconds: number): string {
  const known = CADENCES.find((c) => c.seconds === seconds);
  if (known) return known.label;
  const [size, unit] =
    seconds % DAY === 0
      ? [DAY, "day"]
      : seconds % HOUR === 0
        ? [HOUR, "hour"]
        : seconds % MINUTE === 0
          ? [MINUTE, "minute"]
          : [1, "second"];
  const n = seconds / size;
  return `${n} ${unit}${n === 1 ? "" : "s"}`;
}

export const truncateAddr = (address: string) =>
  address.length <= 12 ? address : `${address.slice(0, 6)}…${address.slice(-4)}`;

/** "6 d 04:12:09", without the days when there are none. */
export function countdown(target: number, from: number) {
  const s = Math.max(0, Math.floor((target - from) / 1000));
  const pad = (v: number) => String(v).padStart(2, "0");
  const days = Math.floor(s / 86_400);
  const clock = [Math.floor((s % 86_400) / 3600), Math.floor((s % 3600) / 60), s % 60];
  return `${days ? `${days} d ` : ""}${clock.map(pad).join(":")}`;
}
