import { createFileRoute } from "@tanstack/react-router";
import { Story } from "@/components/story/Story";
import { useIllustrativeRotation } from "@/hooks/useIllustrativeRotation";
import { useCircleState, useUserCircles } from "@/hooks/useSorobanQueries";
import { seatsOf, turnOf } from "@/lib/seats";
import { money } from "@/lib/soroban";
import { useRotera } from "@/store/useRotera";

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
  const { data: mine } = useUserCircles(address);
  const mineId = address ? (activeCircleId ?? mine?.at(-1)?.toString() ?? null) : null;
  const { data: circle } = useCircleState(mineId);
  const example = useIllustrativeRotation(!circle);

  // The visitor's own circle opens the story once it is there. Until then, an example one does.
  if (!circle) return <Story {...example} showLabels />;
  const share = money(circle.contribution_amount, circle.token);
  return (
    <Story
      seats={seatsOf(circle, address, null)}
      currentSeat={turnOf(circle)}
      showLabels
      caption={
        circle.status === "Filling"
          ? `${circle.name} · ${circle.payout_order.length} of ${circle.member_count} seats · ${share} each`
          : circle.status === "Closed"
            ? `${circle.name} · closed`
            : `${circle.name} · cycle ${circle.current_cycle} of ${circle.member_count} · ${share} each`
      }
    />
  );
}
