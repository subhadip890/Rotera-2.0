import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { useCloseCircle } from "@/hooks/useSorobanQueries";
import { hasPaid } from "@/lib/seats";
import { truncateAddr } from "@/lib/rotera";
import { describeError, money, type OnChainCircle } from "@/lib/soroban";
import { Notice } from "./Notice";

/** Ends the circle for everybody. Only shown to the person who started it. */
export function CloseCircle({
  circleId,
  circle,
  disabled,
}: {
  circleId: string;
  circle: OnChainCircle;
  disabled: boolean;
}) {
  const close = useCloseCircle();
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { token, payout_order: members } = circle;
  const paid = members.filter((m) => hasPaid(circle, m)).length;
  const gotPot = members.filter((m) => circle.member_states.get(m)?.has_received_payout);
  const repaid = [...circle.member_states.values()].some(
    (m) => circle.contribution_amount * BigInt(m.missed_cycles) > m.debt,
  );
  const noPot = members.filter((m) => !gotPot.includes(m));
  const names = (list: string[]) =>
    list.map((m) => (m === circle.organizer ? "you" : truncateAddr(m))).join(", ");

  async function confirm() {
    setError(null);
    try {
      await close.mutateAsync({ circleId, amount: 0n, token });
    } catch (e) {
      setError(describeError(e));
    }
  }

  return (
    <div className="panel flex flex-wrap items-center justify-between gap-x-5 gap-y-3 p-5 sm:p-6">
      <p className="text-muted-foreground">You started this circle, so you can end it.</p>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setAsking(true)}
        className="btn btn-line text-vermilion"
      >
        Close circle
      </button>

      {asking && (
        <Dialog label="Close this circle" onClose={() => setAsking(false)} className="max-w-lg">
          <div className="p-6 sm:p-8">
            <h2 className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">
              Close {circle.name}?
            </h2>
            <p className="mt-3 text-muted-foreground">
              It ends for everybody and can't be opened again. In the same transaction the contract
              sends back:
            </p>
            <ul className="mt-3 list-disc space-y-2 pl-5 marker:text-rani">
              <li>
                the {money(circle.deposit_amount, token)} deposit to{" "}
                {members.length === 1 ? "you" : `each of the ${members.length} members`}
              </li>
              {paid > 0 && (
                <li>
                  the {money(circle.contribution_amount, token)} share to{" "}
                  {paid === 1 ? "the one member" : `the ${paid} members`} who paid this cycle
                </li>
              )}
              {repaid && <li>each repaid debt to the member whose pot was short of it</li>}
            </ul>
            {gotPot.length > 0 && (
              <div className="mt-5 rounded-xl border border-vermilion p-4">
                <p className="font-bold text-vermilion">Some pots have already gone out</p>
                <p className="num mt-1 [overflow-wrap:anywhere]">
                  Got a pot and keeps it: {names(gotPot)}.
                </p>
                <p className="num mt-1 [overflow-wrap:anywhere]">
                  Will never get one: {names(noPot)}. What they paid into earlier cycles does not
                  come back.
                </p>
              </div>
            )}
            {error && <Notice className="mt-5">{error}</Notice>}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={close.isPending}
                onClick={() => void confirm()}
                className="btn btn-danger"
              >
                {close.isPending ? "Approve it in your wallet…" : "Close and refund"}
              </button>
              <button type="button" onClick={() => setAsking(false)} className="btn btn-line">
                Keep it open
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
