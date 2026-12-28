import { useEffect, useState, type ReactNode } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "motion/react";
import { Check, CircleCheck, Clock, TriangleAlert } from "lucide-react";
import { PageScene } from "@/components/world/PageScene";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { PotSvg } from "@/components/world/TableSvg";
import { Onboarding } from "@/components/onboarding/Onboarding";
import { useRotera } from "@/store/useRotera";
import { countdown, formatAmount, formatCycleDuration, truncateAddr } from "@/lib/rotera";
import {
  useCircleState,
  useUserCircles,
  useContributeMutation,
  useCloseCycleMutation,
  useWithdrawDepositMutation,
  useRepayDebtMutation,
  stroopsToXlm,
} from "@/hooks/useSorobanQueries";
import { mapSorobanError } from "@/lib/soroban";
import { trackEvent } from "@/lib/posthog";
import { copyToClipboard } from "@/lib/clipboard";

export const Route = createFileRoute("/circle")({
  validateSearch: (search: Record<string, unknown>): { circleId?: string | undefined } => ({
    circleId: typeof search["circleId"] === "string" ? search["circleId"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Your circle | Rotera" },
      {
        name: "description",
        content:
          "Live view of your savings circle: this cycle's contribution, the countdown to cutoff, who has paid, whose turn is next, and one tap to pay your share.",
      },
      { property: "og:title", content: "Your circle | Rotera" },
      {
        property: "og:description",
        content:
          "Live view of your savings circle: contribution amount, countdown, paid status and payout turn.",
      },
    ],
  }),
  component: CircleDashboard,
});

function CircleDashboard() {
  const navigate = useNavigate();
  const {
    wallet,
    address,
    connect,
    activeCircleId,
    setActiveCircleId,
    lastPayout,
    dismissPayout,
    onboardingDone,
  } = useRotera();

  const { circleId } = Route.useSearch();
  const { data: userCircles } = useUserCircles(address);

  // Auto-resolve circle: query param -> Zustand activeCircleId -> latest user circle -> null
  const rawCircleId: string | null =
    circleId ||
    (activeCircleId
      ? activeCircleId
      : userCircles && userCircles.length > 0
        ? String(userCircles[userCircles.length - 1])
        : null);

  // Ensure effectiveCircleId is numeric or null
  const effectiveCircleId: string | null =
    rawCircleId && /^\d+$/.test(rawCircleId.trim()) ? rawCircleId.trim() : null;

  const [selectedCircleId, setSelectedCircleId] = useState<string | null>(effectiveCircleId);

  // Load real circle state from Soroban
  const { data: circle, isLoading, isError } = useCircleState(effectiveCircleId);

  // If effectiveCircleId changes, keep selectedCircleId and Zustand in sync
  useEffect(() => {
    if (effectiveCircleId && effectiveCircleId !== selectedCircleId) {
      setSelectedCircleId(effectiveCircleId);
    }
  }, [effectiveCircleId, selectedCircleId]);

  // Keep Zustand activeCircleId in sync with loaded circle
  useEffect(() => {
    if (circle && effectiveCircleId) {
      setActiveCircleId(effectiveCircleId);
    }
  }, [circle, effectiveCircleId, setActiveCircleId]);

  const contributeMutation = useContributeMutation();
  const closeCycleMutation = useCloseCycleMutation();
  const withdrawMutation = useWithdrawDepositMutation();
  const repayDebtMutation = useRepayDebtMutation();

  const [now, setNow] = useState<number | null>(null);
  const [payError, setPayError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Separate pending flag for close_cycle so it never blocks repay/pay buttons
  const [isClosing, setIsClosing] = useState(false);

  useEffect(() => {
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  if (!effectiveCircleId || (!circle && !isLoading)) {
    return (
      <PageScene
        tone="peacock"
        side="left"
        short
        title="No circles yet"
        lead={
          <p className="max-w-[48ch]">
            Create a circle or open the invite link someone sent you. Your circle data lives on
            Stellar — connect a wallet to see your circles.
          </p>
        }
        table={
          <Roundtable
            seats={[1, 2, 3, 4, 5, 6].map((n) => ({
              id: String(n),
              name: "",
              status: "waiting" as const,
            }))}
            currentSeat={-1}
            size={544}
            showLabels={false}
          />
        }
      >
        <div className="flex flex-wrap gap-3">
          <Link to="/create" className="btn btn-pot">
            Start a circle
          </Link>
          <Link to="/join" className="btn btn-line">
            Open an invite link
          </Link>
        </div>
        {isError && (
          <p className="mt-6 flex max-w-lg gap-2.5 rounded-xl bg-whitewash p-4 font-medium text-vermilion">
            <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
            Could not load circle from chain. Check your connection and contract configuration.
          </p>
        )}
      </PageScene>
    );
  }

  if (isLoading) {
    return (
      <PageScene
        tone="peacock"
        side="left"
        title="Loading circle from Stellar…"
        table={
          <div aria-hidden className="painted grid flex-1 place-items-center">
            <div className="aspect-square h-[70%] skeleton rounded-full" />
          </div>
        }
      >
        <div aria-hidden className="h-72 skeleton rounded-[1.25rem]" />
      </PageScene>
    );
  }

  if (!circle) return null;

  // Map on-chain members & seats to display format based on exact circle.member_count
  const seats = Array.from({ length: circle.member_count }, (_, i) => {
    if (i < circle.payout_order.length) {
      const addr = circle.payout_order[i] || "";
      const ms = addr ? circle.member_states.get(addr) : undefined;
      const cycleIdx = circle.current_cycle - 1;
      const currentCycleRecord = circle.cycles.length > cycleIdx ? circle.cycles[cycleIdx] : null;
      const paid =
        addr && currentCycleRecord ? (currentCycleRecord.contributions.get(addr) ?? false) : false;
      const isLate =
        !paid && now !== null && circle.cycle_deadline > 0 && now / 1000 > circle.cycle_deadline;
      const isDefaulted = ms ? ms.missed_cycles > 0 : false;

      const isMe = Boolean(address && addr === address);
      const name = isMe ? "You" : truncateAddr(addr);

      return {
        id: addr,
        name,
        address: truncateAddr(addr),
        status: paid
          ? ("paid" as const)
          : isLate || isDefaulted
            ? ("late" as const)
            : ("waiting" as const),
        onTime: ms ? circle.cycles.length - ms.missed_cycles : 0,
        lateCount: ms?.missed_cycles ?? 0,
        debt: ms?.debt ?? BigInt(0),
      };
    } else {
      return {
        id: `seat-${i}`,
        name: `Seat ${i + 1}`,
        address: `Seat ${i + 1}`,
        status: "waiting" as const,
        onTime: 0,
        lateCount: 0,
        debt: BigInt(0),
      };
    }
  });

  const members = seats.filter((s) => s.id && !s.id.startsWith("seat-"));
  // Guard currentSeat so it never goes negative: only compute when active/completed and current_cycle > 0
  const currentSeat =
    (circle.status === "Active" || circle.status === "Completed") && circle.current_cycle > 0
      ? (circle.current_cycle - 1) % circle.member_count
      : -1;
  const recipient = currentSeat >= 0 ? seats[currentSeat] : null;
  const isMyTurn = Boolean(recipient && recipient.id === address);
  const you = address ? members.find((m) => m.id === address) : null;
  const paidCount = members.filter((m) => m.status === "paid").length;

  const cutoffMs = circle.cycle_deadline * 1000; // convert from seconds
  const contributionXlm = stroopsToXlm(circle.contribution_amount);
  const expectedPotXlm = contributionXlm * circle.member_count;
  const collectedPotXlm = contributionXlm * paidCount;

  const cadenceLabel = formatCycleDuration(circle.cycle_length_days);

  async function handlePay() {
    if (isSubmitting || contributeMutation.isPending) return;
    if (wallet !== "connected") {
      setPayError(
        "Your wallet isn't connected. Connect it from the top right, then pay your share.",
      );
      return;
    }
    if (!effectiveCircleId) {
      setPayError("No active circle. Join or create a circle first.");
      return;
    }
    if (circle?.status !== "Active") {
      setPayError("This circle isn't active yet.");
      return;
    }
    setPayError(null);
    trackEvent("contribution_started", {
      circle_id: effectiveCircleId,
      cycle: circle!.current_cycle,
      amount_xlm: contributionXlm,
    });
    setIsSubmitting(true);
    try {
      await contributeMutation.mutateAsync({
        circleId: effectiveCircleId,
        cycleNumber: circle!.current_cycle,
        amountXlm: contributionXlm,
      });
    } catch (err: any) {
      setPayError(mapSorobanError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleCloseCycle() {
    if (isClosing || closeCycleMutation.isPending) return;
    if (wallet !== "connected") {
      setPayError("Connect your wallet to trigger cycle close.");
      return;
    }
    if (!effectiveCircleId) {
      setPayError("No active circle.");
      return;
    }
    setPayError(null);
    setIsClosing(true);
    try {
      await closeCycleMutation.mutateAsync({
        circleId: effectiveCircleId,
        cycleNumber: circle!.current_cycle,
        recipientName: recipient?.name ?? "Member",
        amountXlm: collectedPotXlm,
      });
    } catch (err: any) {
      setPayError(mapSorobanError(err));
    } finally {
      setIsClosing(false);
    }
  }

  async function handleWithdrawDeposit() {
    if (isSubmitting || withdrawMutation.isPending) return;
    if (wallet !== "connected") return;
    if (!effectiveCircleId) return;
    setPayError(null);
    setIsSubmitting(true);
    try {
      await withdrawMutation.mutateAsync({
        circleId: effectiveCircleId,
        depositAmountXlm: circle ? stroopsToXlm(circle.deposit_amount) : undefined,
      });
    } catch (err: any) {
      setPayError(mapSorobanError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleRepayDebt(amountStroops: bigint) {
    if (isSubmitting || repayDebtMutation.isPending) return;
    if (wallet !== "connected") return;
    if (!effectiveCircleId) return;
    if (amountStroops <= 0n) {
      setPayError("Repayment amount must be greater than 0.");
      return;
    }
    setPayError(null);
    setIsSubmitting(true);
    try {
      await repayDebtMutation.mutateAsync({
        circleId: effectiveCircleId,
        amountStroops,
      });
    } catch (err: any) {
      setPayError(mapSorobanError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  const deadlinePassed =
    now !== null && circle.cycle_deadline > 0 && now / 1000 > circle.cycle_deadline;

  return (
    <>
      {!onboardingDone && <Onboarding />}

      <PageScene
        tone="peacock"
        title={circle.name}
        lead={
          <p className="num">
            {circle.status === "Completed"
              ? "Completed"
              : circle.status === "Filling"
                ? `Filling (${circle.payout_order.length}/${circle.member_count} seats)`
                : `Cycle ${circle.current_cycle} of ${circle.member_count}`}{" "}
            · {cadenceLabel} · #{circleId}
          </p>
        }
        action={
          <Link to="/history" className="link inline-flex min-h-11 items-center">
            See the full record
          </Link>
        }
        side="left"
        table={
          <Roundtable
            seats={seats}
            currentSeat={currentSeat}
            size={600}
            caption={
              circle.status === "Filling"
                ? `Waiting for ${circle.member_count - circle.payout_order.length} more member${circle.member_count - circle.payout_order.length === 1 ? "" : "s"} to join`
                : circle.status === "Completed"
                  ? "Circle completed — all payouts done"
                  : `${isMyTurn ? "It's your turn" : `${recipient?.name ?? "The recipient"}`} · ${formatAmount(collectedPotXlm)} of ${formatAmount(expectedPotXlm)} XLM collected (${paidCount}/${circle.member_count} paid)`
            }
          />
        }
      >
        <div className="space-y-4">
          {/* Pay / Close / Withdraw / Filling panel */}
          <div className="panel overflow-hidden">
            <div className="p-5 sm:p-6">
              {circle.status === "Filling" ? (
                <div>
                  <h2 className={ACTION_TITLE}>Waiting for members</h2>
                  <p className="mt-2 text-muted-foreground">
                    Waiting for{" "}
                    <strong className="text-kajal">
                      {circle.member_count - circle.payout_order.length} more member
                      {circle.member_count - circle.payout_order.length === 1 ? "" : "s"}
                    </strong>{" "}
                    to join before the first cycle starts. Once all {circle.member_count} seats are
                    filled, the circle will activate automatically on Stellar.
                  </p>

                  {/* Invite link sharing */}
                  <div className="mt-5">
                    <p className="font-bold">Share invite link</p>
                    <div className="mt-2 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                      <input
                        readOnly
                        aria-label="Invite link"
                        value={`${typeof window !== "undefined" ? window.location.origin : ""}/join/${effectiveCircleId}`}
                        className="input num min-w-0 flex-1 select-all"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          const url = `${window.location.origin}/join/${effectiveCircleId}`;
                          const ok = await copyToClipboard(url);
                          if (ok) {
                            setCopied(true);
                            setCopyError(false);
                            trackEvent("invite_copied", {
                              circle_id: effectiveCircleId,
                              source: "dashboard_filling",
                            });
                            setTimeout(() => setCopied(false), 1800);
                          } else {
                            setCopyError(true);
                            setTimeout(() => setCopyError(false), 3000);
                          }
                        }}
                        className="btn btn-pot shrink-0 sm:min-w-40"
                      >
                        {copied ? "Copied!" : copyError ? "Couldn't copy" : "Copy link"}
                      </button>
                    </div>
                  </div>
                </div>
              ) : circle.status === "Completed" ? (
                <div>
                  <h2 className={ACTION_TITLE}>
                    This circle has completed all {circle.member_count} cycles.
                  </h2>
                  {you &&
                    you.debt === BigInt(0) &&
                    !circle.member_states.get(address || "")?.deposit_withdrawn && (
                      <>
                        <p className="mt-2 text-muted-foreground">
                          You can withdraw your {stroopsToXlm(circle.deposit_amount)} XLM deposit.
                        </p>
                        <button
                          onClick={() => void handleWithdrawDeposit()}
                          disabled={withdrawMutation.isPending || isSubmitting}
                          className="btn btn-pot mt-5 w-full"
                        >
                          {withdrawMutation.isPending || isSubmitting
                            ? "Processing…"
                            : "Withdraw deposit"}
                        </button>
                      </>
                    )}
                  {you && you.debt > BigInt(0) && (
                    <div className="rule mt-5 pt-5">
                      <DebtTitle>
                        You have {stroopsToXlm(you.debt)} XLM in outstanding debt
                      </DebtTitle>
                      <p className="mt-2 text-muted-foreground">
                        Your deposit is withheld until this debt is cleared. Repay on-chain to
                        release your {stroopsToXlm(circle.deposit_amount)} XLM deposit.
                      </p>
                      <button
                        onClick={() => void handleRepayDebt(you.debt)}
                        disabled={
                          repayDebtMutation.isPending || isSubmitting || wallet !== "connected"
                        }
                        className="btn btn-danger mt-5 w-full"
                      >
                        {repayDebtMutation.isPending || isSubmitting
                          ? "Approving in wallet…"
                          : `Repay ${stroopsToXlm(you.debt)} XLM debt`}
                      </button>
                    </div>
                  )}
                </div>
              ) : deadlinePassed ? (
                <div>
                  <h2 className={ACTION_TITLE}>
                    The cutoff has passed — ready to close cycle {circle.current_cycle}.
                  </h2>
                  <p className="mt-2 text-muted-foreground">
                    Any wallet can trigger this. Based on {paidCount} of {members.length} members
                    who have contributed, the contract will transfer approximately{" "}
                    <strong className="text-kajal">
                      {formatAmount(paidCount * contributionXlm)} XLM
                    </strong>{" "}
                    to {recipient?.name ?? "the recipient"}. The final amount is settled on-chain
                    when close_cycle executes.
                  </p>
                  <button
                    onClick={() => void handleCloseCycle()}
                    disabled={closeCycleMutation.isPending || isClosing}
                    className="btn btn-pot mt-5 w-full"
                  >
                    {closeCycleMutation.isPending || isClosing
                      ? "Executing close_cycle on Stellar…"
                      : `Close cycle and pay out ${recipient?.name ?? "the recipient"}`}
                  </button>
                </div>
              ) : you?.status === "paid" ? (
                <div>
                  <h2 className={`${ACTION_TITLE} flex gap-2.5 text-leaf`}>
                    <CircleCheck aria-hidden className="mt-0.5 size-6 shrink-0" />
                    <span className="min-w-0">
                      Your {formatAmount(contributionXlm)} XLM is in for this cycle.
                    </span>
                  </h2>
                  <p className="mt-2 text-muted-foreground">
                    Nothing else to do until{" "}
                    {isMyTurn ? "you are" : `${recipient?.name ?? "the recipient"} is`} paid out and
                    the ring turns.
                  </p>
                  {deadlinePassed && (
                    <button
                      onClick={() => void handleCloseCycle()}
                      disabled={closeCycleMutation.isPending || isClosing}
                      className="btn btn-pot mt-5 w-full"
                    >
                      {closeCycleMutation.isPending || isClosing
                        ? "Executing close_cycle on Stellar…"
                        : `Close cycle and pay out ${recipient?.name ?? "the recipient"}`}
                    </button>
                  )}
                </div>
              ) : (
                <div>
                  <h2 className={ACTION_TITLE}>
                    {formatAmount(contributionXlm)} XLM due before the cutoff
                  </h2>
                  <p className="mt-2 text-muted-foreground">
                    {isMyTurn
                      ? "It goes into your own payout this cycle — the contract holds it until close."
                      : `Goes straight to ${recipient?.name ?? "the recipient"}'s payout when the cycle closes.`}
                  </p>
                  <button
                    onClick={() => void handlePay()}
                    disabled={
                      contributeMutation.isPending || isSubmitting || wallet !== "connected"
                    }
                    className="btn btn-pot mt-5 w-full"
                  >
                    {contributeMutation.isPending || isSubmitting
                      ? "Approve it in your wallet…"
                      : "Pay my share"}
                  </button>
                  {wallet !== "connected" && (
                    <p className="mt-3 text-center text-muted-foreground">
                      Connect your wallet to pay.
                    </p>
                  )}
                </div>
              )}

              {payError && (
                <p
                  role="alert"
                  className="mt-4 flex gap-2.5 rounded-xl bg-vermilion/10 p-3.5 font-medium text-vermilion"
                >
                  <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
                  <span className="min-w-0 break-words">{payError}</span>
                </p>
              )}
            </div>

            <dl className="divide-y divide-border border-t-2 border-kajal bg-secondary sm:grid sm:grid-cols-[1fr_1.25fr_1.5fr] sm:divide-x sm:divide-y-0">
              <Stat label="Your share" value={`${formatAmount(contributionXlm)} XLM`} />
              <Stat
                label={
                  circle.status === "Filling"
                    ? "Status"
                    : deadlinePassed
                      ? "Deadline passed"
                      : "Cutoff in"
                }
                value={
                  circle.status === "Filling"
                    ? "Waiting for seats"
                    : deadlinePassed
                      ? "Pending close"
                      : now === null || circle.cycle_deadline === 0
                        ? "—"
                        : countdown(cutoffMs, now)
                }
              />
              <Stat
                label={circle.status === "Filling" ? "Seats filled" : "Collected pot"}
                value={
                  circle.status === "Filling"
                    ? `${circle.payout_order.length} of ${circle.member_count}`
                    : `${formatAmount(collectedPotXlm)} / ${formatAmount(expectedPotXlm)} XLM`
                }
              />
            </dl>
          </div>

          {/* ── Debt Repay Panel — shown for Active AND Completed when current user has debt ── */}
          {/* Contract repay_debt() has NO status requirement — Active members can repay debt */}
          {you && you.debt > BigInt(0) && wallet === "connected" && circle.status === "Active" && (
            <div className="panel p-5 sm:p-6">
              <DebtTitle>You have {stroopsToXlm(you.debt)} XLM outstanding debt</DebtTitle>
              <p className="mt-2 text-muted-foreground">
                You missed a contribution this cycle. Repay on-chain to clear the debt. Your deposit
                is withheld until it is cleared.
              </p>
              <button
                id="repay-debt-active-btn"
                onClick={() => void handleRepayDebt(you.debt)}
                disabled={repayDebtMutation.isPending || isSubmitting}
                className="btn btn-danger mt-5 w-full"
              >
                {repayDebtMutation.isPending || isSubmitting
                  ? "Approving in wallet…"
                  : `Repay ${stroopsToXlm(you.debt)} XLM debt`}
              </button>
            </div>
          )}

          {/* Member list */}
          <div className="panel overflow-hidden">
            <h2 className="px-5 pb-3 pt-4 text-xl font-bold sm:px-6">
              {circle.status === "Filling" ? "Joined members" : "This cycle"}
            </h2>
            <ul>
              {members.map((m, i) => (
                <li key={m.id} className="rule flex items-center gap-3 px-5 py-3 sm:px-6">
                  <span
                    className={`num grid size-9 shrink-0 place-items-center rounded-full border-2 border-kajal text-sm font-bold ${
                      i === currentSeat && currentSeat >= 0 ? "bg-marigold" : "bg-whitewash"
                    }`}
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="num truncate font-semibold" title={m.id}>
                      {m.name}
                    </span>
                    {m.id === address && <span className="tag bg-sky text-kajal">you</span>}
                    {i === currentSeat && currentSeat >= 0 && (
                      <span className="tag tag-turn">their turn</span>
                    )}
                    {m.debt > BigInt(0) && (
                      <span className="num text-sm font-semibold text-vermilion">
                        {stroopsToXlm(m.debt)} XLM debt
                      </span>
                    )}
                  </div>
                  <StatusPill status={m.status} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      </PageScene>

      {/* Payout modal */}
      <AnimatePresence>
        {lastPayout && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-kajal/75 p-4"
          >
            <motion.div
              initial={{ scale: 0.94, y: 10 }}
              animate={{ scale: 1, y: 0 }}
              transition={{ duration: 0.32, ease: "easeOut" }}
              role="dialog"
              aria-modal="true"
              data-tone="marigold"
              className="max-h-full w-full max-w-md overflow-y-auto rounded-[1.75rem] border-2 border-kajal bg-ground text-center text-on-ground"
            >
              <PayoutPot />
              <div className="px-6 pb-8 pt-5 sm:px-8">
                <p className="num font-semibold text-on-ground-soft">
                  Cycle {lastPayout.cycle} closed
                </p>
                <p
                  className="mt-2 whitespace-nowrap font-display leading-none"
                  style={{ fontSize: fitAmount(formatAmount(lastPayout.amount)) }}
                >
                  <span className="num">{formatAmount(lastPayout.amount)}</span>
                </p>
                <p className="mt-2 text-xl font-bold">XLM</p>
                <h2 className="mt-5 break-words text-2xl font-bold leading-tight">
                  {lastPayout.recipient} received this cycle's payout
                </h2>
                <p className="mt-2 text-on-ground-soft">
                  The ring has turned. Funds moved on Stellar — check the history for the
                  transaction.
                </p>
                <button onClick={dismissPayout} className="btn btn-pot on-ground mt-6 w-full">
                  Back to the circle
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

const ACTION_TITLE = "text-2xl font-bold leading-tight";

function DebtTitle({ children }: { children: ReactNode }) {
  return (
    <p className="flex gap-2.5 text-xl font-bold leading-tight text-vermilion">
      <TriangleAlert aria-hidden className="mt-0.5 size-6 shrink-0" />
      <span className="min-w-0">{children}</span>
    </p>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 px-5 py-3 sm:block sm:px-4 sm:py-4 sm:first:pl-6">
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="num text-balance text-right text-xl font-bold leading-tight sm:mt-1 sm:text-left">
        {value}
      </dd>
    </div>
  );
}

function StatusPill({ status }: { status: "paid" | "waiting" | "late" }) {
  const map = {
    paid: ["Paid", "tag-paid", Check],
    waiting: ["Waiting", "tag-wait", Clock],
    late: ["Late", "tag-late", TriangleAlert],
  } as const;
  const [text, cls, Icon] = map[status];
  return (
    <span className={`tag ml-auto shrink-0 ${cls}`}>
      <Icon aria-hidden className="size-3.5" strokeWidth={2.75} />
      {text}
    </span>
  );
}

/** Shrinks long amounts so the number stays on one line inside the dialog. */
const fitAmount = (text: string) =>
  `min(4.5rem, calc((min(100vw, 30rem) - 5.5rem) / ${(text.length * 0.62).toFixed(2)}))`;

/** The full pot, with the coins on their way out. */
function PayoutPot() {
  return (
    <svg aria-hidden viewBox="0 0 400 180" className="block w-full border-b-2 border-kajal bg-rani">
      <path d="M0 180 V146 H400 V180 Z" fill="var(--peacock)" />
      <path d="M0 146 H400" stroke="var(--kajal)" strokeWidth="4" />
      <g fill="var(--marigold)" stroke="var(--kajal)">
        {[
          [98, 58],
          [138, 30],
          [264, 26],
          [306, 62],
          [62, 108],
          [342, 112],
        ].map(([x, y]) => (
          <g key={`${x}-${y}`}>
            <circle cx={x} cy={y} r="13" strokeWidth="4" />
            <circle cx={x} cy={y} r="5.5" fill="none" strokeWidth="2.5" />
          </g>
        ))}
      </g>
      <g transform="translate(200 162) scale(2.15)">
        <PotSvg />
      </g>
    </svg>
  );
}
