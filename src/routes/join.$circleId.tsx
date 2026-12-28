import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CircleCheck } from "lucide-react";
import { ExplorerLink } from "@/components/circle/ExplorerLink";
import { Notice } from "@/components/circle/Notice";
import { TopUp } from "@/components/circle/TopUp";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { PageScene } from "@/components/world/PageScene";
import { useCircleState, useJoinCircle, useUsdcGap } from "@/hooks/useSorobanQueries";
import { trackEvent } from "@/lib/posthog";
import { cadenceLabel, truncateAddr } from "@/lib/rotera";
import { freeSeats, hasPaid, seatsOf } from "@/lib/seats";
import { describeError, money } from "@/lib/soroban";
import { useRotera } from "@/store/useRotera";

export const Route = createFileRoute("/join/$circleId")({
  head: () => ({
    meta: [
      { title: "Join a circle — Rotera" },
      {
        name: "description",
        content:
          "Claim your seat in a savings circle: see the contribution, the schedule, your position in the rotation and exactly what you're agreeing to before you join.",
      },
      { property: "og:title", content: "Join a circle — Rotera" },
      {
        property: "og:description",
        content: "See your seat and the full agreement before you commit.",
      },
    ],
  }),
  component: JoinCircle,
});

function JoinCircle() {
  const { circleId } = Route.useParams();
  const { wallet, address, setActiveCircleId } = useRotera();
  const connected = wallet === "connected";
  const { data: circle, isLoading, isError } = useCircleState(circleId);
  const join = useJoinCircle();
  const [error, setError] = useState<string | null>(null);
  const joined = Boolean(address && circle?.payout_order.includes(address));
  const gap = useUsdcGap(
    connected && circle?.status === "Filling" && !joined ? address : null,
    circle?.deposit_amount ?? 0n,
    circle?.token ?? "",
  );

  if (isLoading) {
    return (
      <PageScene tone="rani" title="Opening your invite…" table={<EmptyTable />}>
        <div aria-hidden className="skeleton h-80 rounded-2xl" />
      </PageScene>
    );
  }

  if (!circle) {
    return (
      <PageScene
        tone="rani"
        short
        title={isError ? "Can't reach Stellar" : "Circle not found"}
        lead={
          isError
            ? "We couldn't read this circle. Check your connection and try again."
            : "This invite link doesn't lead to a circle. Ask the person who sent it for a new one."
        }
        table={<EmptyTable />}
      >
        <Link to="/create" className="btn btn-pot">
          Start your own circle
        </Link>
      </PageScene>
    );
  }

  const taken = circle.payout_order.length;
  const total = circle.member_count;
  const free = total - taken;
  const mySeat = address ? circle.payout_order.indexOf(address) : -1;
  const share = money(circle.contribution_amount, circle.token);

  async function takeSeat() {
    if (join.isPending || !circle) return;
    setError(null);
    trackEvent("circle_join_started", { circle_id: circleId });
    try {
      await join.mutateAsync({ circleId, amount: circle.deposit_amount, token: circle.token });
      setActiveCircleId(circleId);
    } catch (e) {
      setError(describeError(e));
    }
  }

  return (
    <PageScene
      tone="rani"
      title={`Join ${circle.name}`}
      lead={`${total} people, ${total} cycles, one payout each. Once you're in, none of this can change.`}
      table={
        <Roundtable
          seats={seatsOf(circle, address, null)}
          currentSeat={mySeat >= 0 ? mySeat : free ? taken : -1}
          size={520}
          caption={
            circle.status === "Closed"
              ? "This circle is closed"
              : free
                ? `${free} of ${total} seats free`
                : "Every seat is taken"
          }
        />
      }
    >
      <div className="space-y-5">
        <div className="panel overflow-hidden">
          <dl className="stats sm:grid-cols-3">
            <Stat k="You pay" v={share} />
            <Stat k="How often" v={cadenceLabel(circle.cycle_seconds)} />
            <Stat
              k="You get, once"
              v={money(circle.contribution_amount * BigInt(total), circle.token)}
            />
          </dl>

          <div className="border-t border-border p-5 sm:p-7">
            <h2 className="text-xl font-bold leading-tight">What you're agreeing to</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-rani">
              <li>You pay {share} every cycle, before the cutoff.</li>
              <li>
                {circle.payout_order_type === "RandomPending" && circle.status === "Filling"
                  ? "The person who started the circle gets the first pot. The contract shuffles the others when the last seat is taken."
                  : "Payouts go out in the order below. The person who started the circle is first."}
              </li>
              <li>If you miss a cutoff, the contract records what you owe.</li>
              <li>
                {money(circle.deposit_amount, circle.token)} is locked as a deposit. You get it back
                after the last cycle, once you owe nothing.
              </li>
              <li>You can't leave early. Your seat stays in the rotation.</li>
              <li>
                The person who started the circle can close it at any time. You then get back your
                deposit and what you paid into the open cycle, but not your share of pots that have
                already gone out.
              </li>
            </ul>
          </div>

          <div className="border-t border-border bg-secondary p-5 sm:p-7">
            {joined ? (
              <>
                <p className="flex gap-2.5 text-xl font-bold leading-tight text-leaf">
                  <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0" />
                  You have seat {mySeat + 1}.
                </p>
                <p className="mt-2 text-muted-foreground">
                  {circle.status === "Closed"
                    ? "The person who started this circle has closed it."
                    : free
                      ? `The circle starts when the last ${free === 1 ? "seat is" : `${free} seats are`} taken.`
                      : circle.status === "Active"
                        ? "The circle has started. Pay your share before the cutoff."
                        : "This circle is finished."}
                  {join.data && (
                    <>
                      {" "}
                      Transaction <ExplorerLink kind="tx" id={join.data.txHash} />
                    </>
                  )}
                </p>
                <Link
                  to="/circle"
                  search={{ circleId: Number(circleId) }}
                  className="btn btn-pot mt-5 w-full"
                >
                  {circle.status === "Active" && address && !hasPaid(circle, address)
                    ? "Pay my share"
                    : "Go to the circle"}
                </Link>
              </>
            ) : circle.status !== "Filling" ? (
              <>
                <p className="text-xl font-bold leading-tight">
                  {circle.status === "Closed" ? "This circle is closed" : "Every seat is taken"}
                </p>
                <Link
                  to="/circle"
                  search={{ circleId: Number(circleId) }}
                  className="btn btn-line mt-4 w-full"
                >
                  {circle.status === "Closed" ? "See the circle" : "Watch this circle"}
                </Link>
              </>
            ) : (
              <>
                <p className="text-xl font-bold leading-tight">Seat {taken + 1} is yours to take</p>
                <p className="mt-2 text-muted-foreground">
                  Today you only lock the {money(circle.deposit_amount, circle.token)} deposit.
                </p>
                {connected ? (
                  <>
                    <TopUp {...gap} />
                    <button
                      type="button"
                      onClick={() => void takeSeat()}
                      disabled={join.isPending || gap.missing > 0n}
                      className="btn btn-pot mt-5 w-full"
                    >
                      {join.isPending ? "Approve it in your wallet…" : "Take a seat"}
                    </button>
                  </>
                ) : (
                  <>
                    <ConnectButton className="btn btn-pot mt-5 w-full" />
                    <p className="mt-4 text-muted-foreground">
                      No wallet yet?{" "}
                      <Link to="/" hash="wallets" className="link text-kajal">
                        See how they work
                      </Link>
                    </p>
                  </>
                )}
              </>
            )}
            {error && <Notice className="mt-4">{error}</Notice>}
          </div>
        </div>

        {taken > 0 && (
          <div className="panel overflow-hidden">
            <h2 className="px-5 py-4 text-xl font-bold leading-tight sm:px-7">Who is in</h2>
            <ol>
              {circle.payout_order.map((member, i) => (
                <li key={member} className="rule flex items-center gap-3 px-5 py-3 sm:px-7">
                  <span className="seat-number num">{i + 1}</span>
                  <span className="num truncate font-semibold" title={member}>
                    {truncateAddr(member)}
                  </span>
                  {member === address && <span className="tag tag-you ml-auto">You</span>}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </PageScene>
  );
}

const EmptyTable = () => (
  <Roundtable seats={freeSeats(6, false)} currentSeat={-1} size={520} showLabels={false} />
);

function Stat({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt>{k}</dt>
      <dd className="num">{v}</dd>
    </div>
  );
}
