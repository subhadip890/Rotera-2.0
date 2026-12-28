import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { PageScene } from "@/components/world/PageScene";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { useRotera } from "@/store/useRotera";
import { formatCycleDuration, truncateAddr } from "@/lib/rotera";
import { useJoinCircleMutation, useCircleState, stroopsToXlm } from "@/hooks/useSorobanQueries";
import { mapSorobanError } from "@/lib/soroban";
import { trackEvent } from "@/lib/posthog";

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
  const navigate = useNavigate();
  const { circleId } = Route.useParams();
  const { wallet, address, connect, setActiveCircleId } = useRotera();
  const joinMutation = useJoinCircleMutation();
  const [error, setError] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [joined, setJoined] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const connected = wallet === "connected";
  const isInvalidCircleId = !/^\d+$/.test(circleId?.trim() || "");

  // Load real circle data from chain
  const { data: circle, isLoading, isError } = useCircleState(isInvalidCircleId ? null : circleId);

  async function handleTakeSeat() {
    if (isSubmitting || joinMutation.isPending) return;
    setError(null);

    if (!connected) {
      setError("Connect your wallet first.");
      return;
    }

    if (isInvalidCircleId) {
      setError("Invalid circle ID in invite link.");
      return;
    }

    trackEvent("circle_join_started", {
      circle_id: circleId,
    });

    setIsSubmitting(true);
    try {
      const depositXlm = circle ? stroopsToXlm(circle.deposit_amount) : undefined;
      const res = await joinMutation.mutateAsync({ circleId, depositAmountXlm: depositXlm });
      setTxHash(res.txHash);
      setJoined(true);
      setActiveCircleId(circleId); // persist for dashboard use
    } catch (err: any) {
      setError(mapSorobanError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  // Build seats for Roundtable from chain data based on circle.member_count
  const seats = circle
    ? Array.from({ length: circle.member_count }, (_, i) => {
        if (i < circle.payout_order.length) {
          const addr = circle.payout_order[i] || "";
          const isMe = Boolean(address && addr === address);
          const name = isMe ? "You" : truncateAddr(addr);
          return {
            id: addr,
            name,
            status: "waiting" as const,
          };
        } else {
          return {
            id: `seat-${i}`,
            name: `Seat ${i + 1}`,
            status: "waiting" as const,
          };
        }
      })
    : Array.from({ length: 6 }, (_, i) => ({
        id: `seat-${i}`,
        name: `Seat ${i + 1}`,
        status: "waiting" as const,
      }));

  // Figure out which seat the current user would occupy
  const userSeatIndex = circle ? circle.payout_order.findIndex((a) => a === address) : -1;
  const currentSeat = userSeatIndex >= 0 ? userSeatIndex : (circle?.payout_order.length ?? 0);

  const contributionXlm = circle ? stroopsToXlm(circle.contribution_amount) : null;

  const totalSeats = circle?.member_count ?? 6;
  const seatsAvailable = circle ? totalSeats - circle.payout_order.length : 0;
  const isFull = circle?.status === "Active" || circle?.status === "Completed";
  const alreadyJoined = address ? circle?.payout_order.includes(address) : false;

  return (
    <PageScene
      tone="rani"
      title={circle ? `Join ${circle.name}` : `Invite · circle #${circleId}`}
      lead={
        circle && (
          <>
            <p>
              {totalSeats} people, {totalSeats} cycles, one payout each. Read the agreement below —
              after you join, none of it can change.
            </p>
            <p className="num mt-1">Invite · circle #{circleId}</p>
          </>
        )
      }
      table={
        <Roundtable
          seats={seats}
          currentSeat={currentSeat}
          size={520}
          caption={
            isFull
              ? "Circle is full"
              : `${seatsAvailable} seat${seatsAvailable !== 1 ? "s" : ""} available`
          }
        />
      }
    >
      <div className="space-y-5">
        {isLoading && (
          <div>
            <div className="h-80 skeleton rounded-[1.25rem]" />
          </div>
        )}

        {isError && (
          <div className="panel p-5 sm:p-6">
            <p className="flex gap-2.5 text-xl font-bold leading-tight text-vermilion">
              <TriangleAlert aria-hidden className="mt-0.5 size-6 shrink-0" />
              Circle not found
            </p>
            <p className="mt-2 text-muted-foreground">
              Make sure the invite link is correct and that the contract is deployed to Testnet.
            </p>
          </div>
        )}

        {circle && (
          <div className="panel overflow-hidden">
            <div className="p-5 sm:p-7">
              <h2 className="text-2xl font-bold leading-tight">What you're agreeing to</h2>
              <ul className="mt-2">
                {[
                  `You pay ${contributionXlm} XLM every cycle before the cutoff.`,
                  `There are ${totalSeats} seats — ${seatsAvailable} still available.`,
                  `If you miss the cutoff, your contribution is recorded as missed and an on-chain debt is tracked against your account.`,
                  `You can't leave once the first payout has gone out — your seat stays in the rotation.`,
                  circle.payout_order_type === "RandomPending"
                    ? "Payout order is deterministically shuffled using Stellar ledger data when all seats are filled — verifiable on-chain."
                    : "Payout order is set in join sequence — first to join receives first.",
                ].map((t) => (
                  <li
                    key={t}
                    className="flex gap-3.5 border-b-[1.5px] border-border py-3.5 text-lg leading-snug last:border-0 last:pb-0"
                  >
                    <span
                      aria-hidden
                      className="mt-[0.45em] size-2.5 shrink-0 rounded-full bg-rani"
                    />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
            </div>

            <dl className="divide-y divide-border border-t-2 border-kajal bg-secondary sm:grid sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <Row k="Contribution" v={`${contributionXlm} XLM`} />
              <Row k="Cycle length" v={formatCycleDuration(circle.cycle_length_days)} />
              <Row k="Seats left" v={`${seatsAvailable} of ${totalSeats}`} />
            </dl>

            {!joined && (
              <div className="border-t-2 border-kajal p-5 sm:p-7">
                {isFull ? (
                  <p className="flex gap-2.5 text-xl font-bold leading-tight text-vermilion">
                    <TriangleAlert aria-hidden className="mt-0.5 size-6 shrink-0" />
                    This circle is full — no seats available.
                  </p>
                ) : alreadyJoined ? (
                  <p className="flex gap-2.5 text-xl font-bold leading-tight text-leaf">
                    <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0" />
                    <span className="min-w-0">
                      You're already in this circle. The circle activates when all {totalSeats}{" "}
                      seats are filled.
                    </span>
                  </p>
                ) : connected ? (
                  <>
                    <p className="text-xl font-bold leading-tight">
                      Wallet connected — a seat is waiting for you.
                    </p>
                    <p className="mt-2 text-muted-foreground">
                      Joining requires a small deposit (
                      {circle ? stroopsToXlm(circle.deposit_amount) : "—"} XLM) held by the contract
                      until the circle completes.
                    </p>

                    <button
                      onClick={() => void handleTakeSeat()}
                      disabled={joinMutation.isPending || isSubmitting}
                      className="btn btn-pot mt-5 w-full"
                    >
                      {joinMutation.isPending || isSubmitting
                        ? "Signing join transaction…"
                        : "Take a seat"}
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-xl font-bold leading-tight">
                      Connect a wallet to claim your seat
                    </p>
                    <p className="mt-2 text-muted-foreground">
                      Freighter wallet required. Nothing leaves your wallet until you approve the
                      deposit.
                    </p>
                    <button
                      onClick={() => void connect()}
                      disabled={wallet === "connecting"}
                      className="btn btn-pot mt-5 w-full"
                    >
                      {wallet === "connecting" ? "Waiting for Freighter…" : "Connect wallet"}
                    </button>
                    <p className="mt-4 text-muted-foreground">
                      No wallet yet?{" "}
                      <Link to="/" hash="wallets" className="link text-kajal">
                        Read how wallets work first
                      </Link>
                      .
                    </p>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="flex gap-2.5 rounded-xl bg-whitewash p-4 font-medium text-vermilion"
          >
            <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            <span className="min-w-0 break-words">{error}</span>
          </p>
        )}

        {joined && txHash && (
          <div
            data-tone="leaf"
            className="plank rounded-[1.25rem] border-2 border-kajal bg-ground p-5 text-on-ground sm:p-7"
          >
            <p className="font-display text-3xl leading-tight">You've joined the circle!</p>
            <p className="mt-2 text-on-ground-soft">
              Your deposit is locked in the contract. You'll be notified when the circle activates.
            </p>
            <p className="num mt-2 text-sm text-on-ground-soft">
              tx{" "}
              <a
                href={`https://stellar.expert/explorer/testnet/tx/${txHash}`}
                target="_blank"
                rel="noopener noreferrer"
                title={txHash}
                className="link"
              >
                {txHash.slice(0, 8)}…{txHash.slice(-6)}
              </a>
            </p>
            <button
              type="button"
              onClick={() => void navigate({ to: `/circle` })}
              className="btn btn-pot mt-5"
            >
              Go to my circle
            </button>
          </div>
        )}

        {circle && circle.payout_order.length > 0 && (
          <div className="panel overflow-hidden">
            <p className="px-5 pb-3 pt-4 text-xl font-bold sm:px-7">
              Members so far ({circle.payout_order.length}/{totalSeats})
            </p>
            <ul>
              {circle.payout_order.map((addr, i) => (
                <li key={addr} className="rule flex items-center gap-3 px-5 py-3 sm:px-7">
                  <span className="num grid size-9 shrink-0 place-items-center rounded-full border-2 border-kajal text-sm font-bold">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span className="num truncate font-semibold" title={addr}>
                    {truncateAddr(addr)}
                  </span>
                  {addr === address && <span className="tag ml-auto bg-sky text-kajal">You</span>}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </PageScene>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-3 sm:block sm:px-7 sm:py-4">
      <dt className="text-sm text-muted-foreground">{k}</dt>
      <dd className="num text-right text-xl font-bold leading-tight sm:mt-1 sm:text-left">{v}</dd>
    </div>
  );
}
