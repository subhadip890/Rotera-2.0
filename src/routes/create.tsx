import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Minus, Plus, TriangleAlert, Zap } from "lucide-react";
import { PageScene } from "@/components/world/PageScene";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { randomizeOrder } from "@/lib/rotera";
import { useCreateCircleMutation } from "@/hooks/useSorobanQueries";
import { useRotera } from "@/store/useRotera";
import { mapSorobanError } from "@/lib/soroban";
import { trackEvent } from "@/lib/posthog";
import { copyToClipboard } from "@/lib/clipboard";

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Start a circle — Rotera" },
      {
        name: "description",
        content:
          "Set the contribution, the schedule and the payout order, then send one invite link to your group. The order is locked once the circle is live.",
      },
      { property: "og:title", content: "Start a circle — Rotera" },
      {
        property: "og:description",
        content: "Set the amount, the schedule and a payout order everyone can verify.",
      },
    ],
  }),
  component: CreateCircle,
});

function CreateCircle() {
  const navigate = useNavigate();
  const { wallet, address, connect, setActiveCircleId } = useRotera();
  const connected = wallet === "connected";

  // Test-mode flag — set VITE_ENABLE_TEST_CYCLES=true for accelerated Testnet demo cycles.
  // When true: only test cycle options are shown (no misleading Weekly/Biweekly/Monthly labels).
  const IS_TEST_MODE = import.meta.env["VITE_ENABLE_TEST_CYCLES"] === "true";

  const [name, setName] = useState("Sunday Six");
  const [amount, setAmount] = useState("200");
  // Default to 30-second test cycle in test mode; Weekly label in production mode.
  const [cadence, setCadence] = useState(IS_TEST_MODE ? "30s" : "Weekly");
  const [memberCount, setMemberCount] = useState(6);
  const [seed, setSeed] = useState<number | null>(null);
  const [orderType, setOrderType] = useState<"Manual" | "RandomPending">("Manual");
  const [invite, setInvite] = useState<string | null>(null);
  const [realCircleId, setRealCircleId] = useState<string | null>(null);
  const [txHash, setTxHash] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState(false);

  const createCircleMutation = useCreateCircleMutation();

  const seats = Array.from({ length: memberCount }, (_, i) => ({
    id: String(i),
    name: `Seat ${i + 1}`,
    status: "waiting" as const,
  }));

  const parsedAmount = parseFloat(amount.trim());
  const potPerCycle = (isNaN(parsedAmount) || parsedAmount < 0 ? 0 : parsedAmount) * memberCount;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (isSubmitting || createCircleMutation.isPending) return;
    setError(null);

    if (!connected) {
      setError("Connect your Freighter wallet before creating a circle.");
      return;
    }

    const cleanAmount = parseFloat(amount.trim());
    if (isNaN(cleanAmount) || !isFinite(cleanAmount) || cleanAmount <= 0) {
      setError("Contribution amount must be greater than 0 XLM.");
      return;
    }

    if (memberCount < 3 || memberCount > 12) {
      setError("A circle needs between 3 and 12 members.");
      return;
    }

    const circleName = name.trim() || "My Circle";

    trackEvent("circle_create_started", {
      member_count: memberCount,
      cadence,
      amount: cleanAmount,
      order_type: orderType,
    });

    setIsSubmitting(true);
    try {
      const res = await createCircleMutation.mutateAsync({
        name: circleName,
        amount: cleanAmount,
        cadence,
        memberCount,
        payoutOrderType: orderType,
      });

      setRealCircleId(res.circleId);
      setTxHash(res.txHash);
      setActiveCircleId(res.circleId); // persist for dashboard use

      // Use the real on-chain circle ID in the invite URL
      const origin = typeof window !== "undefined" ? window.location.origin : "https://rotera.app";
      setInvite(`${origin}/join/${res.circleId}`);
    } catch (err: any) {
      setError(mapSorobanError(err));
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <PageScene
      tone="marigold"
      title="Start a circle"
      lead="Write down the agreement your group already made. Once the first person joins, the amount, the schedule and the order can't be changed by anyone — including you."
      table={
        <>
          <Roundtable seats={seats} currentSeat={0} size={520} idle={false} />
          <p className="plaque scene-sign">
            <span className="num">{memberCount}</span> seats at the table
          </p>
        </>
      }
    >
      <div className="space-y-5">
        {!connected && (
          <div className="plank flex flex-col gap-4 rounded-[1.25rem] bg-kajal p-5 text-whitewash [--focus:var(--marigold)] sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div className="min-w-0">
              <p className="text-xl font-bold leading-tight">Connect a wallet to create a circle</p>
              <p className="mt-1.5 text-whitewash/80">
                Freighter wallet required. Your wallet signs the on-chain create transaction.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void connect()}
              disabled={wallet === "connecting"}
              className="btn btn-line shrink-0"
            >
              {wallet === "connecting" ? "Waiting for Freighter…" : "Connect wallet"}
            </button>
          </div>
        )}

        <form onSubmit={submit} className="panel overflow-hidden">
          <div className="grid gap-x-5 gap-y-6 p-5 sm:grid-cols-2 sm:p-7">
            <Field label="Circle name" htmlFor="c-name">
              <input
                id="c-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </Field>
            <Field label="Contribution per person (XLM)" htmlFor="c-amount">
              <input
                id="c-amount"
                inputMode="decimal"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input num"
              />
            </Field>
            <Field label="How often" htmlFor="c-cadence">
              <select
                id="c-cadence"
                value={cadence}
                onChange={(e) => setCadence(e.target.value)}
                className="input"
              >
                {IS_TEST_MODE ? (
                  // ── Accelerated Test Mode ────────────────────────────────
                  // The current Testnet contract interprets all values <= 3600
                  // as seconds. These options are the ONLY honest choices.
                  // Weekly/Biweekly/Monthly labels are intentionally hidden to
                  // avoid misrepresenting the cycle duration.
                  <>
                    <option value="10s">10-second test cycle</option>
                    <option value="30s">30-second test cycle</option>
                    <option value="60s">60-second test cycle</option>
                    <option value="5min">5-minute test cycle</option>
                  </>
                ) : (
                  // ── Production Mode (future mainnet contract) ────────────
                  // These labels are shown only when test mode is disabled.
                  // A mainnet contract using cycle_duration_seconds: u64 would
                  // receive 604800 / 1209600 / 2592000 seconds directly.
                  <>
                    <option value="Weekly">Weekly (7 days)</option>
                    <option value="Every two weeks">Every two weeks (14 days)</option>
                    <option value="Monthly">Monthly (30 days)</option>
                  </>
                )}
              </select>
              {IS_TEST_MODE && (
                <p className="mt-2 flex gap-1.5 text-sm leading-snug text-muted-foreground">
                  <Zap aria-hidden className="mt-0.5 size-4 shrink-0 text-vermilion" />
                  Accelerated Testnet demo — cycles run in seconds, not days. Production cadences
                  require a mainnet contract redeployment.
                </p>
              )}
            </Field>
            <Field label="Seats" htmlFor="c-seats">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMemberCount((n) => Math.max(3, n - 1))}
                  className="btn btn-line size-12 shrink-0 p-0"
                  aria-label="Remove a seat"
                >
                  <Minus aria-hidden className="size-5" strokeWidth={2.75} />
                </button>
                <span id="c-seats" className="num w-14 text-center text-3xl font-bold leading-none">
                  {memberCount}
                </span>
                <button
                  type="button"
                  onClick={() => setMemberCount((n) => Math.min(12, n + 1))}
                  className="btn btn-line size-12 shrink-0 p-0"
                  aria-label="Add a seat"
                >
                  <Plus aria-hidden className="size-5" strokeWidth={2.75} />
                </button>
              </div>
            </Field>
          </div>

          <div className="rule mx-5 py-6 sm:mx-7">
            <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-1">
              <h2 className="text-xl font-bold">Payout order</h2>
              <div className="flex items-center gap-2">
                <label className="flex min-h-11 cursor-pointer items-center gap-2.5 font-semibold">
                  <input
                    type="checkbox"
                    checked={orderType === "RandomPending"}
                    onChange={(e) => setOrderType(e.target.checked ? "RandomPending" : "Manual")}
                    className="size-5 shrink-0 accent-kajal"
                  />
                  Randomize on-chain at activation
                </label>
              </div>
            </div>
            <p className="mt-1 text-muted-foreground">
              {orderType === "RandomPending"
                ? "Order will be deterministically shuffled using Stellar ledger data when the last seat is filled — verifiable on-chain."
                : "Seats are filled in join order. Share the invite link with members in your agreed payout sequence."}
            </p>

            {seed !== null && orderType === "Manual" && (
              <p className="num mt-3 rounded-xl bg-muted p-3 text-sm text-muted-foreground">
                Preview drawn with Fisher-Yates from seed {seed}. The binding order comes from the
                chain when the circle activates.
              </p>
            )}
          </div>

          <div className="border-t-2 border-kajal bg-secondary p-5 sm:p-7">
            <dl className="space-y-2">
              <Row k="Each person pays" v={`${Number(amount) || 0} XLM`} />
              <Row k="How often" v={cadence.toLowerCase()} />
              <Row k="Pot per cycle" v={`${potPerCycle.toLocaleString("en-US")} XLM`} />
              <Row k="Full rotation" v={`${memberCount} cycles`} />
              <Row
                k="Payout order"
                v={orderType === "RandomPending" ? "Randomised on-chain" : "Join order"}
              />
            </dl>

            {error && (
              <p
                role="alert"
                className="mt-5 flex gap-2.5 rounded-xl bg-whitewash p-3.5 font-medium text-vermilion"
              >
                <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
                <span className="min-w-0 break-words">{error}</span>
              </p>
            )}

            <button
              type="submit"
              disabled={createCircleMutation.isPending || isSubmitting || !connected}
              className="btn btn-pot mt-6 w-full"
            >
              {createCircleMutation.isPending || isSubmitting
                ? "Signing & creating circle on Stellar…"
                : "Create circle and get the invite link"}
            </button>
          </div>
        </form>

        {invite && realCircleId && (
          <div
            data-tone="leaf"
            className="plank rounded-[1.25rem] border-2 border-kajal bg-ground p-5 text-on-ground sm:p-7"
          >
            <h2 className="break-words font-display text-3xl leading-tight">
              {name} is live on Stellar Testnet
            </h2>
            <p className="mt-2 text-on-ground-soft">
              Send this link to your group. Each person claims their seat by connecting a wallet and
              joining.
            </p>
            <p className="num mt-4 break-all rounded-xl bg-whitewash px-4 py-3 text-lg font-semibold text-kajal">
              {invite}
            </p>
            {txHash && (
              <p className="num mt-2 text-sm text-on-ground-soft">
                Circle #{realCircleId} · tx{" "}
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
            )}
            <div className="mt-5 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={async () => {
                  if (!invite) return;
                  const ok = await copyToClipboard(invite);
                  if (ok) {
                    setCopied(true);
                    setCopyError(false);
                    trackEvent("invite_copied", {
                      circle_id: realCircleId,
                      source: "create_success",
                    });
                    setTimeout(() => setCopied(false), 1800);
                  } else {
                    setCopyError(true);
                    setTimeout(() => setCopyError(false), 3000);
                  }
                }}
                className="btn btn-pot min-w-44"
              >
                {copied
                  ? "Copied!"
                  : copyError
                    ? "Couldn't copy — please copy manually"
                    : "Copy invite link"}
              </button>
              <Link
                to="/join/$circleId"
                params={{ circleId: realCircleId! }}
                className="btn btn-line"
              >
                Open circle
              </Link>
            </div>
          </div>
        )}
      </div>
    </PageScene>
  );
}

function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <label htmlFor={htmlFor} className="block font-semibold">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted-foreground">{k}</dt>
      <dd className="num min-w-0 break-words text-right font-bold">{v}</dd>
    </div>
  );
}
