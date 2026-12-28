import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { CirclePicker } from "@/components/circle/CirclePicker";
import { CloseCircle } from "@/components/circle/CloseCircle";
import { CopyLink } from "@/components/circle/CopyLink";
import { Notice } from "@/components/circle/Notice";
import { TopUp } from "@/components/circle/TopUp";
import { Dialog } from "@/components/Dialog";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { PageScene } from "@/components/world/PageScene";
import { PotSvg } from "@/components/world/TableSvg";
import {
  useCircleState,
  useCloseCycle,
  useContribute,
  useRepayDebt,
  useUsdcGap,
  useUserCircles,
  useWithdrawDeposit,
} from "@/hooks/useSorobanQueries";
import { EXAMPLE_CIRCLE } from "@/lib/network";
import { cadenceLabel, countdown, truncateAddr, type SeatStatus } from "@/lib/rotera";
import { cutoffPassed, freeSeats, hasPaid, seatsOf, turnOf } from "@/lib/seats";
import { describeError, money } from "@/lib/soroban";
import { useRotera } from "@/store/useRotera";

export const Route = createFileRoute("/circle")({
  validateSearch: (search: Record<string, unknown>): { circleId?: number } => {
    const id = Number(search["circleId"]);
    return Number.isSafeInteger(id) && id > 0 ? { circleId: id } : {};
  },
  head: () => ({
    meta: [
      { title: "Your circle — Rotera" },
      {
        name: "description",
        content:
          "Live view of your savings circle: this cycle's contribution, the countdown to cutoff, who has paid, whose turn is next, and one tap to pay your share.",
      },
      { property: "og:title", content: "Your circle — Rotera" },
      {
        property: "og:description",
        content:
          "Live view of your savings circle: contribution amount, countdown, paid status and payout turn.",
      },
    ],
  }),
  component: CircleDashboard,
});

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Null until the page is running in the browser, so the server's page still matches. */
function useNow() {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function CircleDashboard() {
  const navigate = Route.useNavigate();
  const { circleId: asked } = Route.useSearch();
  const { wallet, address, activeCircleId, setActiveCircleId, onboardingDone } = useRotera();
  const { lastPayout, setLastPayout, dismissPayout } = useRotera();
  const connected = wallet === "connected";
  const { data: mine } = useUserCircles(address);

  // The link first, then the circle looked at last, then the newest one of this wallet.
  const circleId = asked ? String(asked) : (activeCircleId ?? mine?.at(-1)?.toString() ?? null);
  const { data: circle, isLoading, isError } = useCircleState(circleId);
  const found = Boolean(circle);
  useEffect(() => {
    if (found && circleId) setActiveCircleId(circleId);
  }, [found, circleId, setActiveCircleId]);

  const contribute = useContribute();
  const close = useCloseCycle();
  const withdraw = useWithdrawDeposit();
  const repay = useRepayDebt();
  const now = useNow();
  const [error, setError] = useState<string | null>(null);

  const me = address ? circle?.member_states.get(address) : undefined;
  const debt = me?.debt ?? 0n;
  const late = circle ? cutoffPassed(circle, now) : false;
  const paid = Boolean(circle && address && hasPaid(circle, address));
  const mustPay = circle?.status === "Active" && !late && !paid && (Boolean(me) || !connected);
  // What the next button on this page takes out of the wallet.
  const due = debt > 0n ? debt : mustPay && me ? circle!.contribution_amount : 0n;
  const gap = useUsdcGap(connected ? address : null, due, circle?.token ?? "");

  if (isLoading) {
    return (
      <PageScene tone="peacock" side="left" title="Reading your circle…" table={<EmptyTable />}>
        <div aria-hidden className="skeleton h-72 rounded-2xl" />
      </PageScene>
    );
  }

  if (!circle || !circleId) {
    return (
      <PageScene
        tone="peacock"
        side="left"
        short
        title={isError ? "Can't reach Stellar" : circleId ? "Circle not found" : "No circle yet"}
        lead={
          isError
            ? "We couldn't read this circle. Check your connection and try again."
            : circleId
              ? `There is no circle #${circleId} on this contract.`
              : connected
                ? "This wallet isn't in a circle. Start one, or open the invite you were sent."
                : "Connect your wallet to find your circles, or open the invite you were sent."
        }
        table={<EmptyTable />}
      >
        <div className="flex flex-wrap gap-3">
          {!connected && !circleId && <ConnectButton className="btn btn-pot" />}
          <Link to="/create" className={`btn ${connected || circleId ? "btn-pot" : "btn-line"}`}>
            Start a circle
          </Link>
          <Link to="/join" className="btn btn-line">
            Open an invite
          </Link>
        </div>
        {!circleId && (
          <p className="mt-5 text-on-ground-soft">
            Just looking?{" "}
            <Link
              to="/circle"
              search={{ circleId: EXAMPLE_CIRCLE }}
              className="link text-on-ground"
            >
              See a finished circle
            </Link>
          </p>
        )}
      </PageScene>
    );
  }

  const { token, status, member_count: total } = circle;
  const seats = seatsOf(circle, address, now);
  const joined = circle.payout_order.length;
  const turn = turnOf(circle);
  const recipient = seats[turn]?.name ?? "the recipient";
  const myTurn = turn >= 0 && circle.payout_order[turn] === address;
  const paidCount = circle.payout_order.filter((a) => hasPaid(circle, a)).length;
  const share = money(circle.contribution_amount, token);
  const collected = circle.contribution_amount * BigInt(paidCount);
  const busy = [contribute, close, withdraw, repay].some((m) => m.isPending);

  /** Sends one transaction and says what went wrong if it did. */
  async function send(action: typeof contribute, amount: bigint, then?: () => void) {
    if (busy) return;
    setError(null);
    try {
      await action.mutateAsync({ circleId: circleId!, amount, token });
      then?.();
    } catch (e) {
      setError(describeError(e));
    }
  }
  const label = (action: typeof contribute, text: string) =>
    action.isPending ? "Approve it in your wallet…" : text;

  const caption =
    status === "Filling"
      ? `Waiting for ${plural(total - joined, "more member")}`
      : status === "Completed"
        ? "Every payout is done"
        : status === "Closed"
          ? "This circle is closed"
          : `${money(collected, token)} in the pot for ${myTurn ? "you" : recipient}`;

  return (
    <>
      {connected && !onboardingDone && <Onboarding />}
      <PageScene
        tone="peacock"
        side="left"
        title={circle.name}
        lead={
          <span className="num">
            #{circleId} ·{" "}
            {status === "Filling"
              ? `${joined} of ${total} seats taken`
              : status === "Completed"
                ? "Completed"
                : status === "Closed"
                  ? "Closed"
                  : `Cycle ${circle.current_cycle} of ${total}`}{" "}
            · {cadenceLabel(circle.cycle_seconds)}
          </span>
        }
        action={
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <CirclePicker
              value={circleId}
              onPick={(id) => void navigate({ search: { circleId: Number(id) } })}
            />
            <Link to="/history" className="link inline-flex min-h-11 items-center">
              Full record
            </Link>
          </div>
        }
        table={<Roundtable seats={seats} currentSeat={turn} size={600} caption={caption} />}
      >
        <div className="space-y-5">
          <div className="panel overflow-hidden">
            <div className="p-5 sm:p-6">
              {status === "Filling" ? (
                <>
                  <h2 className={ACTION_TITLE}>Waiting for {plural(total - joined, "seat")}</h2>
                  <p className="mb-4 mt-2 text-muted-foreground">
                    The first cycle starts by itself when all {total} seats are taken. Send this
                    link to your group:
                  </p>
                  <CopyLink circleId={circleId} />
                  {!me && (
                    <Link
                      to="/join/$circleId"
                      params={{ circleId }}
                      className="btn btn-kajal mt-3 w-full"
                    >
                      Take a seat yourself
                    </Link>
                  )}
                </>
              ) : status === "Closed" ? (
                <>
                  <h2 className={ACTION_TITLE}>
                    {circle.organizer === address ? "You closed" : "The creator closed"} this circle
                  </h2>
                  {me?.deposit_withdrawn ? (
                    <p className="mt-2 text-muted-foreground">
                      {money(me.deposit_amount, token)} came back to your wallet.
                    </p>
                  ) : me ? (
                    <>
                      <p className="mt-2 text-muted-foreground">
                        Your refund couldn't be delivered, so the contract keeps it for you. Your
                        wallet has to accept {token} again before you take it.
                      </p>
                      <button
                        type="button"
                        onClick={() => void send(withdraw, me.deposit_amount)}
                        disabled={busy || !connected}
                        className="btn btn-pot mt-5 w-full"
                      >
                        {label(withdraw, `Take back ${money(me.deposit_amount, token)}`)}
                      </button>
                    </>
                  ) : (
                    <p className="mt-2 text-muted-foreground">
                      Everything it still held went back to its members.
                    </p>
                  )}
                </>
              ) : status === "Completed" ? (
                <>
                  <h2 className={ACTION_TITLE}>All {total} payouts are done</h2>
                  {me && debt === 0n && !me.deposit_withdrawn && (
                    <>
                      <p className="mt-2 text-muted-foreground">
                        You owe nothing, so your deposit is yours again.
                      </p>
                      <button
                        type="button"
                        onClick={() => void send(withdraw, me.deposit_amount)}
                        disabled={busy || !connected}
                        className="btn btn-pot mt-5 w-full"
                      >
                        {label(withdraw, `Take back ${money(me.deposit_amount, token)}`)}
                      </button>
                    </>
                  )}
                  {me?.deposit_withdrawn && (
                    <p className="mt-2 text-muted-foreground">
                      Your deposit is back in your wallet.
                    </p>
                  )}
                </>
              ) : late ? (
                <>
                  <h2 className={ACTION_TITLE}>Time to pay out cycle {circle.current_cycle}</h2>
                  {me && !paid && (
                    <p className="mt-2 font-semibold text-vermilion">
                      The cutoff passed before you paid.{" "}
                      {paidCount
                        ? myTurn
                          ? "It's your own pot, so you just get that much less and owe nothing."
                          : "Your share becomes a debt you can pay back here."
                        : "Nobody else did either, so this cycle starts again and you can pay then."}
                    </p>
                  )}
                  <p className="mt-2 text-muted-foreground">
                    {paidCount
                      ? `${paidCount} of ${total} paid, so ${money(collected, token)} goes to ${myTurn ? "you" : recipient}. Anyone can send it, member or not.`
                      : "Anyone can restart the cycle, member or not."}
                  </p>
                  {connected ? (
                    <button
                      type="button"
                      onClick={() =>
                        void send(close, collected, () => {
                          if (!paidCount) return;
                          setLastPayout({
                            recipient,
                            amount: money(collected, token),
                            cycle: circle.current_cycle,
                          });
                        })
                      }
                      disabled={busy}
                      className="btn btn-pot mt-5 w-full"
                    >
                      {label(close, paidCount ? "Send the payout" : "Start the cycle again")}
                    </button>
                  ) : (
                    <ConnectButton className="btn btn-pot mt-5 w-full" />
                  )}
                </>
              ) : paid ? (
                <>
                  <h2 className={`${ACTION_TITLE} flex gap-2.5 text-leaf`}>
                    <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0" />
                    Your {share} is in
                  </h2>
                  <p className="mt-2 text-muted-foreground">
                    Nothing to do until the cutoff. Then the pot goes to{" "}
                    {myTurn ? "you" : recipient}.
                  </p>
                </>
              ) : mustPay ? (
                <>
                  <h2 className={ACTION_TITLE}>{share} due before the cutoff</h2>
                  <p className="mt-2 text-muted-foreground">
                    {myTurn
                      ? "This cycle the pot comes to you, your own share included."
                      : `This cycle the pot goes to ${recipient}.`}
                  </p>
                  {connected ? (
                    <>
                      {debt === 0n && <TopUp {...gap} />}
                      <button
                        type="button"
                        onClick={() => void send(contribute, circle.contribution_amount)}
                        disabled={busy || (debt === 0n && gap.missing > 0n)}
                        className="btn btn-pot mt-5 w-full"
                      >
                        {label(contribute, "Pay my share")}
                      </button>
                    </>
                  ) : (
                    <ConnectButton className="btn btn-pot mt-5 w-full" />
                  )}
                </>
              ) : (
                <>
                  <h2 className={ACTION_TITLE}>You're watching this circle</h2>
                  <p className="mt-2 text-muted-foreground">
                    The connected account {address && truncateAddr(address)} has no seat here. If
                    you joined with another one, switch to it in your wallet and come back to this
                    page.
                  </p>
                </>
              )}
              {error && <Notice className="mt-4">{error}</Notice>}
            </div>

            {status === "Active" && (
              <dl className="stats border-t border-border sm:grid-cols-3">
                <div>
                  <dt>Each pays</dt>
                  <dd className="num">{share}</dd>
                </div>
                <div>
                  <dt>Cutoff in</dt>
                  <dd className="num">
                    {late
                      ? "Passed"
                      : now === null
                        ? "—"
                        : countdown(circle.cycle_deadline * 1000, now)}
                  </dd>
                </div>
                <div>
                  <dt>Paid</dt>
                  <dd className="num">
                    {paidCount} of {total}
                  </dd>
                </div>
              </dl>
            )}
          </div>

          {debt > 0n && (
            <div className="panel p-5 sm:p-6">
              <h2 className="flex gap-2.5 text-xl font-bold leading-tight text-vermilion">
                <TriangleAlert aria-hidden className="mt-0.5 size-6 shrink-0" />
                You owe the circle {money(debt, token)}
              </h2>
              <p className="mt-2 text-muted-foreground">
                You missed a cutoff. What you pay back goes straight to the member whose pot was
                short. Until then your {money(circle.deposit_amount, token)} deposit stays locked.
              </p>
              <TopUp {...gap} />
              <button
                type="button"
                onClick={() => void send(repay, debt)}
                disabled={busy || !connected || gap.missing > 0n}
                className="btn btn-danger mt-5 w-full"
              >
                {label(repay, `Pay back ${money(debt, token)}`)}
              </button>
            </div>
          )}

          {joined > 0 && (
            <div className="panel overflow-hidden">
              <h2 className="px-5 py-4 text-xl font-bold leading-tight sm:px-6">
                {status === "Active" ? "This cycle" : "Members"}
              </h2>
              <ol>
                {seats.slice(0, joined).map((seat, i) => {
                  const owes = circle.member_states.get(seat.id)?.debt ?? 0n;
                  return (
                    <li key={seat.id} className="rule flex items-center gap-3 px-5 py-3 sm:px-6">
                      <span
                        className="seat-number num"
                        data-turn={status === "Active" && i === turn ? "" : undefined}
                      >
                        {i + 1}
                      </span>
                      <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                        <span className="num truncate font-semibold" title={seat.id}>
                          {seat.name}
                        </span>
                        {status === "Active" && i === turn && (
                          <span className="tag tag-turn">Gets the pot</span>
                        )}
                        {owes > 0n && (
                          <span className="num text-sm font-semibold text-vermilion">
                            owes {money(owes, token)}
                          </span>
                        )}
                      </div>
                      {status === "Active" && <StatusPill status={seat.status} />}
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {connected &&
            circle.organizer === address &&
            (status === "Filling" || status === "Active") && (
              <CloseCircle circleId={circleId} circle={circle} disabled={busy} />
            )}
        </div>
      </PageScene>

      {lastPayout && (
        <Dialog label="Payout sent" onClose={dismissPayout} className="max-w-md text-center">
          <svg aria-hidden viewBox="-90 -78 180 92" className="block w-full bg-marigold">
            <PotSvg />
          </svg>
          <div className="px-6 pb-7 pt-6 sm:px-8">
            <p className="num text-muted-foreground">Cycle {lastPayout.cycle} is closed</p>
            <h2 className="mt-1 text-3xl font-bold leading-tight [overflow-wrap:anywhere]">
              {lastPayout.amount} went to{" "}
              {lastPayout.recipient === "You" ? "you" : lastPayout.recipient}
            </h2>
            <button type="button" onClick={dismissPayout} className="btn btn-kajal mt-6 w-full">
              Back to the circle
            </button>
          </div>
        </Dialog>
      )}
    </>
  );
}

const ACTION_TITLE = "text-2xl font-bold leading-tight";

const EmptyTable = () => (
  <Roundtable seats={freeSeats(6, false)} currentSeat={-1} size={544} showLabels={false} />
);

const PILLS = {
  paid: ["Paid", "tag-paid", Check],
  waiting: ["Waiting", "tag-wait", Clock],
  late: ["Late", "tag-late", TriangleAlert],
} as const;

function StatusPill({ status }: { status: SeatStatus }) {
  const [text, look, Icon] = PILLS[status];
  return (
    <span className={`tag ml-auto shrink-0 ${look}`}>
      <Icon aria-hidden className="size-3.5" />
      {text}
    </span>
  );
}
