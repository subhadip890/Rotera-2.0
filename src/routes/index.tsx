import { useEffect } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { Seat } from "@/components/roundtable/Roundtable";
import { Story } from "@/components/story/Story";
import { useRotera } from "@/store/useRotera";
import { truncateAddr } from "@/lib/rotera";
import { useCircleState, useUserCircles, stroopsToXlm } from "@/hooks/useSorobanQueries";
import { useIllustrativeRotation } from "@/hooks/useIllustrativeRotation";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Rotera — savings circles that run themselves" },
      {
        name: "description",
        content:
          "A fixed group, the same contribution each week, and one payout per cycle. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
      { property: "og:title", content: "Rotera — savings circles that run themselves" },
      {
        property: "og:description",
        content:
          "A fixed group, the same contribution each week, and one payout per cycle. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
    ],
  }),
  component: Landing,
});

function Landing() {
  const { activeCircleId, address } = useRotera();
  const { data: userCircles, isLoading: isUserCirclesLoading } = useUserCircles(address);

  // Smoothly scroll to target hash section on mount or hash change
  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash) {
      const id = window.location.hash.replace("#", "");
      const el = document.getElementById(id);
      if (el) {
        setTimeout(() => {
          el.scrollIntoView({ behavior: "smooth" });
        }, 50);
      }
    }
  }, []);

  // Auto-resolve target circle ID:
  //   1. If wallet is connected:
  //      a. Zustand-stored activeCircleId (persisted after create/join/navigate)
  //      b. Latest circle from on-chain member list (async query result)
  //   2. If no wallet connected (or connected wallet has zero circles):
  //      null — show illustrative demo animation
  const targetId: string | null = address
    ? activeCircleId ||
      (userCircles && userCircles.length > 0 ? String(userCircles[userCircles.length - 1]) : null)
    : null;

  const { data: circle, isLoading: isCircleLoading, isError } = useCircleState(targetId);

  // State 2: Real circle query is actively in-flight
  const isQueryLoading =
    (Boolean(address) && isUserCirclesLoading) ||
    (Boolean(targetId) && (isCircleLoading || (!circle && !isError)));

  // State 1: Real circle data loaded
  const hasRealCircle = Boolean(circle && !isQueryLoading);

  // State 3: Disconnected / No circles at all (drive illustrative animation)
  const isIllustrative = !hasRealCircle && !isQueryLoading;
  const illustrative = useIllustrativeRotation(isIllustrative);

  // Determine props for Roundtable based on the 3 distinct states
  let seats: Seat[];
  let currentSeat: number;
  let caption: string;
  let showLabels: boolean;

  if (hasRealCircle && circle) {
    // ── STATE 1: Real circle data loaded ──
    seats = Array.from({ length: circle.member_count }, (_, i) => {
      if (i < circle.payout_order.length) {
        const addr = circle.payout_order[i] || "";
        const ms = addr ? circle.member_states.get(addr) : undefined;
        const cycleIdx = circle.current_cycle - 1;
        const currentCycleRecord = circle.cycles.length > cycleIdx ? circle.cycles[cycleIdx] : null;
        const paid =
          addr && currentCycleRecord
            ? (currentCycleRecord.contributions.get(addr) ?? false)
            : false;
        const isLate =
          !paid && circle.cycle_deadline > 0 && Date.now() / 1000 > circle.cycle_deadline;
        const isDefaulted = ms ? ms.missed_cycles > 0 : false;
        const isMe = Boolean(address && addr === address);

        return {
          id: addr || `seat-${i}`,
          name: isMe ? "You" : addr ? truncateAddr(addr) : `Seat ${i + 1}`,
          status: paid
            ? ("paid" as const)
            : isLate || isDefaulted
              ? ("late" as const)
              : ("waiting" as const),
        };
      } else {
        return {
          id: `seat-${i}`,
          name: `Seat ${i + 1}`,
          status: "waiting" as const,
        };
      }
    });

    currentSeat =
      (circle.status === "Active" || circle.status === "Completed") && circle.current_cycle > 0
        ? (circle.current_cycle - 1) % circle.member_count
        : -1;

    caption =
      circle.status === "Filling"
        ? `${circle.name} · Filling (${circle.payout_order.length}/${circle.member_count} seats) · ${stroopsToXlm(circle.contribution_amount)} XLM each`
        : `${circle.name} · cycle ${circle.current_cycle} of ${circle.member_count} · ${stroopsToXlm(circle.contribution_amount)} XLM each`;

    showLabels = true;
  } else if (isQueryLoading) {
    // ── STATE 2: Loading skeleton (fetching on-chain data) ──
    seats = Array.from({ length: 6 }, (_, i) => ({
      id: `seat-${i}`,
      name: "",
      status: "waiting" as const,
    }));
    currentSeat = -1;
    caption = "Loading circle from Stellar…";
    showLabels = false;
  } else {
    // ── STATE 3: Disconnected / No circles (Illustrative animation) ──
    seats = illustrative.seats;
    currentSeat = illustrative.currentSeat;
    caption = illustrative.caption;
    showLabels = true;
  }

  return (
    <Story seats={seats} currentSeat={currentSeat} showLabels={showLabels} caption={caption} />
  );
}
