import type { Seat } from "@/components/roundtable/Roundtable";
import { truncateAddr } from "@/lib/rotera";
import type { OnChainCircle } from "@/lib/soroban";

/** The seat that gets the pot in the current cycle, or -1 before the first one. */
export const turnOf = (circle: OnChainCircle) =>
  circle.status !== "Filling" && circle.current_cycle > 0
    ? (circle.current_cycle - 1) % circle.member_count
    : -1;

export const cutoffPassed = (circle: OnChainCircle, now: number | null) =>
  circle.status === "Active" && now !== null && now / 1000 > circle.cycle_deadline;

export const hasPaid = (circle: OnChainCircle, address: string) =>
  circle.cycles[circle.current_cycle - 1]?.contributions.get(address) ?? false;

/** Every seat of the circle in payout order. Free seats are called "Seat 4". */
export function seatsOf(circle: OnChainCircle, me: string | null, now: number | null): Seat[] {
  const late = cutoffPassed(circle, now);
  return Array.from({ length: circle.member_count }, (_, i) => {
    const address = circle.payout_order[i];
    if (!address) return { id: `seat-${i}`, name: `Seat ${i + 1}`, status: "waiting" };
    const owes = (circle.member_states.get(address)?.debt ?? 0n) > 0n;
    return {
      id: address,
      name: address === me ? "You" : truncateAddr(address),
      status: hasPaid(circle, address) ? "paid" : late || owes ? "late" : "waiting",
    };
  });
}

/** A table nobody sits at yet. */
export const freeSeats = (count: number, named = true): Seat[] =>
  Array.from({ length: count }, (_, i) => ({
    id: `seat-${i}`,
    name: named ? `Seat ${i + 1}` : "",
    status: "waiting",
  }));
