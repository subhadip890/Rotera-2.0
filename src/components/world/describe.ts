import type { Seat } from "@/components/roundtable/Roundtable";

/** What the table shows, in words. */
export function describeTable(seats: Seat[], currentSeat: number) {
  const count = Math.max(seats.length, 1);
  return currentSeat >= 0
    ? `Rotation ring with ${count} seats. Seat ${currentSeat + 1}, ${
        seats[currentSeat]?.name ?? "next member"
      }, receives this cycle's pot.`
    : `Rotation ring with ${count} seats. Circle is currently filling.`;
}
