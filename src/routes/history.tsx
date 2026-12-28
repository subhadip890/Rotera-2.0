import { useState, useEffect } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Check, Coins, TriangleAlert } from "lucide-react";
import { PageScene } from "@/components/world/PageScene";
import { PrintedBorder } from "@/components/world/PrintedBorder";
import { formatAmount, formatCycleDuration, truncateAddr } from "@/lib/rotera";
import {
  useCircleState,
  useUserCircles,
  useSupabaseCircleEvents,
  stroopsToXlm,
} from "@/hooks/useSorobanQueries";
import { useRotera } from "@/store/useRotera";

export const Route = createFileRoute("/history")({
  head: () => ({
    meta: [
      { title: "Circle history — Rotera" },
      {
        name: "description",
        content:
          "The rotation unrolled: who received each pot, when it went out, and how reliably every member has paid their share.",
      },
      { property: "og:title", content: "Circle history — Rotera" },
      {
        property: "og:description",
        content: "Every payout and every member's contribution record, in order.",
      },
    ],
  }),
  component: History,
});

function History() {
  const { activeCircleId: storedCircleId, address, setActiveCircleId } = useRotera();
  const { data: userCircles } = useUserCircles(address);

  // Auto-resolve effective circle ID: stored active ID -> latest user circle -> null
  const defaultCircleId =
    storedCircleId ||
    (userCircles && userCircles.length > 0 ? String(userCircles[userCircles.length - 1]) : "");

  const [selectedCircleId, setSelectedCircleId] = useState<string>(defaultCircleId);

  // Keep selectedCircleId in sync when userCircles loads or activeCircleId changes
  useEffect(() => {
    if (storedCircleId) {
      setSelectedCircleId(storedCircleId);
    } else if (userCircles && userCircles.length > 0) {
      setSelectedCircleId(String(userCircles[userCircles.length - 1]));
    }
  }, [storedCircleId, userCircles]);

  const effectiveCircleId = selectedCircleId || defaultCircleId || "";
  const isNumericId = /^\d+$/.test(effectiveCircleId.trim());

  // Load state from Stellar Testnet contract (only when effectiveCircleId is numeric)
  const {
    data: circle,
    isLoading,
    isError,
  } = useCircleState(isNumericId ? effectiveCircleId.trim() : null);

  // Load event audit log from Supabase
  const { data: supabaseEvents } = useSupabaseCircleEvents(
    isNumericId ? effectiveCircleId.trim() : null,
  );

  // Auto-update activeCircleId in store when valid circle is loaded
  useEffect(() => {
    if (circle && effectiveCircleId) {
      setActiveCircleId(effectiveCircleId);
    }
  }, [circle, effectiveCircleId, setActiveCircleId]);

  if (isLoading) {
    return (
      <PageScene tone="indigo" title="Loading history from Stellar Testnet…">
        <div aria-hidden className="min-h-[50svh] space-y-6">
          <div className="h-40 skeleton rounded-[1.25rem]" />
          <div className="h-64 skeleton rounded-[1.25rem]" />
        </div>
      </PageScene>
    );
  }

  if (!circle && !isLoading) {
    return (
      <PageScene
        tone="indigo"
        title="Nothing to show yet"
        lead="Once a circle has closed its first cycle, every payout shows up here in order."
        action={
          <div className="flex flex-wrap gap-3">
            <Link to="/create" className="btn btn-pot on-ground">
              Start a circle
            </Link>
            <Link to="/join" className="btn btn-line">
              Open an invite link
            </Link>
          </div>
        }
      >
        {/* An empty record: the printed strip with its turns still blank. */}
        <div aria-hidden className="panel overflow-hidden">
          <PrintedBorder />
          <div className="grid grid-cols-3 divide-x-2 divide-dashed divide-input sm:grid-cols-6">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="grid h-36 place-items-center max-sm:nth-[n+4]:hidden">
                <span className="size-14 rounded-full border-[3px] border-dashed border-input" />
              </div>
            ))}
          </div>
        </div>
      </PageScene>
    );
  }

  if (!circle) return null;

  const contributionXlm = stroopsToXlm(circle.contribution_amount);

  // Map members to display format
  const members = circle.payout_order.map((addr) => {
    const ms = circle.member_states.get(addr);
    const onTimeCycles = circle.cycles.filter((c) => {
      return c.contributions.get(addr) === true;
    }).length;
    return {
      addr,
      name: truncateAddr(addr),
      onTime: onTimeCycles,
      lateCount: ms?.missed_cycles ?? 0,
      debt: ms?.debt ?? BigInt(0),
      receivedPayout: ms?.has_received_payout ?? false,
    };
  });

  // Closed cycles = history
  const closedCycles = circle.cycles.filter((c) => c.closed);

  const cadenceLabel = formatCycleDuration(circle.cycle_length_days);

  return (
    <PageScene
      /* Header & Circle Selector */
      tone="indigo"
      title={<>{circle.name} — the record</>}
      lead={
        <p className="num">
          Circle #{effectiveCircleId} · {circle.member_count} members · {cadenceLabel} ·{" "}
          {circle.payout_order_type === "RandomPending"
            ? "Randomized using Stellar ledger data"
            : "Manual join order"}
        </p>
      }
      action={
        /* Dropdown to switch between circles — only shown when the wallet has circles */
        userCircles &&
        userCircles.length > 0 && (
          <div className="flex items-center gap-2.5">
            <label htmlFor="circle-select-active" className="font-semibold">
              Circle:
            </label>
            <select
              id="circle-select-active"
              value={effectiveCircleId}
              onChange={(e) => {
                const newId = e.target.value;
                setSelectedCircleId(newId);
                setActiveCircleId(newId);
              }}
              className="input num w-auto min-w-36 border-kajal font-semibold"
            >
              {userCircles.map((id) => (
                <option key={id} value={String(id)}>
                  Circle #{id}
                </option>
              ))}
            </select>
          </div>
        )
      }
    >
      {/* Unrolled ring timeline */}
      <div className="panel overflow-hidden">
        <PrintedBorder />
        <ol
          tabIndex={0}
          aria-label="Payout turns, in order"
          className={`flex gap-0.5 overflow-x-auto overscroll-x-contain -outline-offset-4 ${
            circle.payout_order.length > 7 ? "lg:grid lg:grid-cols-6" : ""
          }`}
        >
          {circle.payout_order.map((addr, i) => {
            const done = i < circle.current_cycle - 1;
            const current = i === circle.current_cycle - 1;
            const name = truncateAddr(addr);
            return (
              <li
                key={addr}
                className={`flex min-w-36 flex-1 flex-col items-center px-3 pb-4 pt-5 text-center shadow-[0_0_0_1px_var(--kajal)] ${
                  current
                    ? "bg-marigold [scroll-initial-target:nearest]"
                    : done
                      ? "bg-[#d8f0df]"
                      : ""
                }`}
              >
                <span
                  className={`grid size-12 place-items-center rounded-full border-[3px] ${
                    current
                      ? "border-kajal bg-kajal text-marigold"
                      : done
                        ? "border-leaf bg-leaf text-whitewash"
                        : "border-dashed border-input"
                  }`}
                >
                  {current ? (
                    <Coins aria-hidden className="size-6" />
                  ) : done ? (
                    <Check aria-hidden className="size-6" strokeWidth={3} />
                  ) : null}
                </span>
                <span className="num mt-3 text-lg font-bold leading-tight">Cycle {i + 1}</span>
                <span
                  title={addr}
                  className={`num mt-0.5 text-sm ${current ? "font-bold" : "text-muted-foreground"}`}
                >
                  {name}
                </span>
                <span className="mt-1 text-sm font-semibold">
                  {current
                    ? circle.status === "Completed"
                      ? "Last turn"
                      : "This cycle"
                    : done
                      ? "Closed"
                      : "To come"}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        {/* Payout history from chain */}
        <section className="panel overflow-hidden">
          <h2 className={SECTION_TITLE}>Payouts</h2>
          {closedCycles.length === 0 ? (
            <p className="max-w-[48ch] px-5 pb-6 text-lg text-muted-foreground">
              No cycles have closed yet. Payouts will appear here after each cycle closes.
            </p>
          ) : (
            <ul className="divide-y-[1.5px] divide-border border-t-2 border-kajal">
              {closedCycles.map((c) => {
                const amountXlm = stroopsToXlm(c.amount_paid_out);
                const dateStr =
                  c.closed_at > 0
                    ? new Date(c.closed_at * 1000).toLocaleDateString("en-GB", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })
                    : "—";
                const paidCount = Array.from(c.contributions.values()).filter(Boolean).length;
                const missedCount = circle.member_count - paidCount;
                const recipientName = truncateAddr(c.recipient);

                return (
                  <li
                    key={c.cycle_number}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 px-5 py-4"
                  >
                    <span className="num truncate text-lg font-bold" title={c.recipient}>
                      {recipientName}
                    </span>
                    <span className="num text-right text-lg font-bold">
                      {formatAmount(amountXlm)} XLM
                    </span>
                    <span className="num text-muted-foreground">Cycle {c.cycle_number}</span>
                    <span className="num text-right text-muted-foreground">{dateStr}</span>
                    {missedCount > 0 && (
                      <p className="col-span-2 mt-2 flex gap-2 text-sm font-medium text-vermilion">
                        <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                        <span>
                          {missedCount} member{missedCount > 1 ? "s" : ""} missed — pot reduced by{" "}
                          {formatAmount(missedCount * contributionXlm)} XLM.
                        </span>
                      </p>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Member reliability table */}
        <section className="panel overflow-hidden">
          <h2 id="reliability-title" className={SECTION_TITLE}>
            Who pays on time
          </h2>
          <div
            role="region"
            aria-labelledby="reliability-title"
            tabIndex={0}
            className="overflow-x-auto overscroll-x-contain -outline-offset-4"
          >
            <table className="w-full text-left">
              <thead>
                <tr className={HEAD_ROW}>
                  <th scope="col" className={TH}>
                    Member
                  </th>
                  <th scope="col" className={TH}>
                    On time
                  </th>
                  <th scope="col" className={TH}>
                    Missed
                  </th>
                  <th scope="col" className={TH}>
                    Debt
                  </th>
                  <th scope="col" className={TH}>
                    Wallet
                  </th>
                </tr>
              </thead>
              <tbody>
                {members.map((m) => (
                  <tr key={m.addr} className={BODY_ROW}>
                    <td className={`${TD} font-bold`} title={m.addr}>
                      {m.name}
                    </td>
                    <td className={TD}>{m.onTime}</td>
                    <td
                      className={`${TD} ${m.lateCount > 0 ? "font-bold text-vermilion" : "text-muted-foreground"}`}
                    >
                      {m.lateCount}
                    </td>
                    <td
                      className={`${TD} ${m.debt > BigInt(0) ? "font-bold text-vermilion" : "text-muted-foreground"}`}
                    >
                      {m.debt > BigInt(0) ? `${stroopsToXlm(m.debt)} XLM` : "—"}
                    </td>
                    <td className={`${TD} text-sm text-muted-foreground`} title={m.addr}>
                      {truncateAddr(m.addr)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Supabase Event Audit Log */}
      {supabaseEvents && supabaseEvents.length > 0 && (
        <section className="panel mt-6 overflow-hidden">
          <h2 id="audit-title" className={SECTION_TITLE}>
            Supabase Audit Log
          </h2>
          <p className="-mt-2 px-5 pb-4 text-muted-foreground">
            On-chain circle actions recorded in Supabase database.
          </p>
          <div
            role="region"
            aria-labelledby="audit-title"
            tabIndex={0}
            className="overflow-x-auto overscroll-x-contain -outline-offset-4"
          >
            <table className="w-full text-left">
              <thead>
                <tr className={HEAD_ROW}>
                  <th scope="col" className={TH}>
                    Event
                  </th>
                  <th scope="col" className={TH}>
                    Wallet
                  </th>
                  <th scope="col" className={TH}>
                    Tx Hash
                  </th>
                  <th scope="col" className={TH}>
                    Time
                  </th>
                </tr>
              </thead>
              <tbody>
                {supabaseEvents.map((evt, idx) => (
                  <tr key={evt.id || idx} className={BODY_ROW}>
                    <td className={TD}>
                      <span className="inline-block font-bold lowercase first-letter:uppercase">
                        {evt.event_type.replace(/_/g, " ").toUpperCase()}
                      </span>
                    </td>
                    <td
                      className={`${TD} text-muted-foreground`}
                      title={evt.wallet_address ?? undefined}
                    >
                      {evt.wallet_address ? truncateAddr(evt.wallet_address) : "—"}
                    </td>
                    <td className={TD}>
                      {evt.tx_hash ? (
                        <a
                          href={`https://stellar.expert/explorer/testnet/tx/${evt.tx_hash}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={evt.tx_hash}
                          className="link -my-3 inline-block py-3"
                        >
                          {evt.tx_hash.slice(0, 8)}…
                        </a>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className={`${TD} text-muted-foreground`}>
                      {evt.created_at ? new Date(evt.created_at).toLocaleString() : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Chain info */}
      <p
        data-tone="kajal"
        className="num mt-6 w-fit max-w-[80ch] rounded-[1.25rem] bg-ground px-5 py-4 text-on-ground-soft"
      >
        All circle state on this page is read live from the Stellar Testnet smart contract. Circle #
        {effectiveCircleId} · contract{" "}
        <a
          href={`https://stellar.expert/explorer/testnet/contract/${import.meta.env.VITE_SOROBAN_CONTRACT_ID}`}
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          {(import.meta.env.VITE_SOROBAN_CONTRACT_ID || "").slice(0, 8)}…
        </a>
      </p>
    </PageScene>
  );
}

const SECTION_TITLE = "px-5 pb-3 pt-5 font-display text-3xl leading-tight";
const HEAD_ROW = "border-y-2 border-kajal bg-secondary text-sm text-muted-foreground";
const BODY_ROW = "border-b-[1.5px] border-border last:border-0";
const TH =
  "whitespace-nowrap px-1.5 py-3 font-semibold first:pl-4 last:pr-4 sm:px-3 sm:first:pl-5 sm:last:pr-5";
const TD =
  "num whitespace-nowrap px-1.5 py-3 first:pl-4 last:pr-4 sm:px-3 sm:first:pl-5 sm:last:pr-5";
