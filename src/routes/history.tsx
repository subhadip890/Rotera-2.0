import type { ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Coins } from "lucide-react";
import { CirclePicker } from "@/components/circle/CirclePicker";
import { ExplorerLink } from "@/components/circle/ExplorerLink";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { PageScene } from "@/components/world/PageScene";
import { useCircleHistory, useCircleState, useUserCircles } from "@/hooks/useSorobanQueries";
import { CONTRACT_ID } from "@/lib/network";
import { cadenceLabel, truncateAddr } from "@/lib/rotera";
import { money, type OnChainCircle } from "@/lib/soroban";
import { useRotera } from "@/store/useRotera";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Circle record — Rotera" },
      {
        name: "description",
        content:
          "The rotation unrolled: who received each pot, when it went out, and how reliably every member has paid their share.",
      },
      { property: "og:title", content: "Circle record — Rotera" },
      {
        property: "og:description",
        content: "Every payout and every member's contribution record, in order.",
      },
    ],
  }),
  component: History,
});

function History() {
  const { wallet, address, activeCircleId, setActiveCircleId } = useRotera();
  const { data: mine } = useUserCircles(address);
  const circleId = activeCircleId ?? mine?.at(-1)?.toString() ?? null;
  const { data: circle, isLoading, isError } = useCircleState(circleId);
  const history = useCircleHistory(circleId, circle);

  if (isLoading) {
    return (
      <PageScene tone="indigo" title="Reading the record…">
        <div aria-hidden className="min-h-[50svh] space-y-5">
          <div className="skeleton h-40 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      </PageScene>
    );
  }

  if (!circle || !circleId) {
    return (
      <PageScene
        tone="indigo"
        short
        title={isError ? "Can't reach Stellar" : "No record yet"}
        lead={
          isError
            ? "We couldn't read this circle. Check your connection and try again."
            : "Once you're in a circle, every payout shows up here in order."
        }
      >
        <div className="flex flex-wrap justify-center gap-3">
          {wallet !== "connected" && <ConnectButton className="btn btn-pot" />}
          <Link to="/create" className="btn btn-line">
            Start a circle
          </Link>
        </div>
      </PageScene>
    );
  }

  return (
    <PageScene
      tone="indigo"
      title={circle.name}
      lead={
        <span className="num">
          Record of circle #{circleId} · {circle.member_count} seats ·{" "}
          {cadenceLabel(circle.cycle_seconds)} ·{" "}
          {circle.payout_order_type === "RandomPending" ? "shuffled order" : "order of joining"}
          {circle.status === "Closed" && " · closed early"}
        </span>
      }
      action={<CirclePicker value={circleId} onPick={setActiveCircleId} />}
    >
      <Turns circle={circle} />
      <div className="mt-5 grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-2">
        <Payouts circle={circle} />
        <Members circle={circle} />
      </div>
      <div className="mt-5">
        {history.data ? (
          <Table title="Transactions" head={["What", "Wallet", "Amount", "Transaction", "When"]}>
            {history.data.map((move) => (
              <tr key={move.hash}>
                <td className="font-semibold">{move.what}</td>
                <td title={move.wallet}>{truncateAddr(move.wallet)}</td>
                <td>{move.amount ? money(move.amount, circle.token) : "—"}</td>
                <td>
                  <ExplorerLink kind="tx" id={move.hash} />
                </td>
                <td>
                  {move.at.toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
                </td>
              </tr>
            ))}
          </Table>
        ) : history.isError ? (
          <section className="panel p-5">
            <h2 className="text-xl font-bold">Transactions</h2>
            <p className="mt-1 text-muted-foreground">
              We couldn't read them from Stellar just now. We'll keep trying.
            </p>
          </section>
        ) : (
          <div aria-hidden className="skeleton h-64 rounded-2xl" />
        )}
      </div>
      <p className="chain-note mt-5">
        Read live from contract <ExplorerLink kind="contract" id={CONTRACT_ID} /> on Stellar
        testnet.
      </p>
    </PageScene>
  );
}

/** The ring unrolled: one stop per seat, in payout order. */
function Turns({ circle }: { circle: OnChainCircle }) {
  if (circle.payout_order.length === 0) return null;
  return (
    <div className="panel overflow-hidden">
      <ol tabIndex={0} aria-label="Payout turns, in order" className="turns">
        {circle.payout_order.map((member, i) => {
          const closed = circle.cycles[i]?.closed ?? false;
          const current = !closed && circle.status === "Active" && i === circle.current_cycle - 1;
          return (
            <li key={member} data-state={closed ? "closed" : current ? "now" : undefined}>
              <span className="turn-mark">
                {closed ? (
                  <Check aria-hidden className="size-5" />
                ) : current ? (
                  <Coins aria-hidden className="size-5" />
                ) : null}
              </span>
              <span className="num mt-2.5 font-bold leading-tight">Cycle {i + 1}</span>
              <span className="num text-sm text-muted-foreground" title={member}>
                {truncateAddr(member)}
              </span>
              <span className="mt-1 text-sm font-semibold">
                {closed
                  ? "Paid out"
                  : current
                    ? "Now"
                    : circle.status === "Closed"
                      ? "Not paid out"
                      : "To come"}
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function Payouts({ circle }: { circle: OnChainCircle }) {
  const closed = circle.cycles.filter((c) => c.closed);
  if (closed.length === 0) {
    return (
      <section className="panel p-5">
        <h2 className="text-xl font-bold">Payouts</h2>
        <p className="mt-1 text-muted-foreground">
          {circle.status === "Closed"
            ? "The circle was closed before the first one."
            : "The first one shows up when a cycle closes."}
        </p>
      </section>
    );
  }
  return (
    <Table title="Payouts" head={["Cycle", "To", "Pot", "Missed", "Date"]}>
      {closed.map((c) => {
        const missed = circle.member_count - [...c.contributions.values()].filter(Boolean).length;
        return (
          <tr key={c.cycle_number}>
            <td>{c.cycle_number}</td>
            <td title={c.recipient}>{truncateAddr(c.recipient)}</td>
            <td className="font-semibold">{money(c.amount_paid_out, circle.token)}</td>
            <td className={missed ? "font-semibold text-vermilion" : undefined}>{missed || "—"}</td>
            <td>
              {new Date(c.closed_at * 1000).toLocaleDateString("en-GB", {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </td>
          </tr>
        );
      })}
    </Table>
  );
}

function Members({ circle }: { circle: OnChainCircle }) {
  return (
    <Table title="Who pays on time" head={["Member", "Paid", "Missed", "Owes", "Got the pot"]}>
      {circle.payout_order.map((member) => {
        const state = circle.member_states.get(member);
        const paid = circle.cycles.filter((c) => c.contributions.get(member)).length;
        const owes = state?.debt ?? 0n;
        const missed = state?.missed_cycles ?? 0;
        return (
          <tr key={member}>
            <td title={member} className="font-semibold">
              {truncateAddr(member)}
            </td>
            <td>{paid}</td>
            <td className={missed ? "font-semibold text-vermilion" : undefined}>{missed || "—"}</td>
            <td className={owes ? "font-semibold text-vermilion" : undefined}>
              {owes ? money(owes, circle.token) : "—"}
            </td>
            <td>
              {state?.has_received_payout ? "Yes" : circle.status === "Closed" ? "No" : "Not yet"}
            </td>
          </tr>
        );
      })}
    </Table>
  );
}

function Table({ title, head, children }: { title: string; head: string[]; children: ReactNode }) {
  return (
    <section className="panel overflow-hidden">
      <h2 className="px-5 py-4 text-xl font-bold leading-tight">{title}</h2>
      <div role="region" aria-label={title} tabIndex={0} className="overflow-x-auto">
        <table className="record num">
          <thead>
            <tr>
              {head.map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>{children}</tbody>
        </table>
      </div>
    </section>
  );
}
