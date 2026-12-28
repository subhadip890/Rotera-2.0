export type SeatStatus = "paid" | "waiting" | "late";

/** How often a circle can pay out. The short ones let you see a whole rotation in one sitting. */
export const CADENCES = [
  { seconds: 7 * 86_400, label: "Weekly" },
  { seconds: 14 * 86_400, label: "Every two weeks" },
  { seconds: 30 * 86_400, label: "Monthly" },
  { seconds: 300, label: "5 minutes" },
  { seconds: 60, label: "1 minute" },
] as const;

export function cadenceLabel(seconds: number): string {
  const known = CADENCES.find((c) => c.seconds === seconds);
  if (known) return known.label;
  if (seconds % 86_400 === 0) return `${seconds / 86_400} days`;
  if (seconds % 60 === 0) return `${seconds / 60} minutes`;
  return `${seconds} seconds`;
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
