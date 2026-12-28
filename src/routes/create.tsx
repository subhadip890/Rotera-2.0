import { useId, useState, type FormEvent, type ReactNode } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Minus, Plus } from "lucide-react";
import { CopyLink } from "@/components/circle/CopyLink";
import { ExplorerLink } from "@/components/circle/ExplorerLink";
import { Notice } from "@/components/circle/Notice";
import { TopUp } from "@/components/circle/TopUp";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { ConnectButton } from "@/components/wallet/ConnectButton";
import { PageScene } from "@/components/world/PageScene";
import { useCreateCircle, useUsdcGap } from "@/hooks/useSorobanQueries";
import { TOKENS, type TokenCode } from "@/lib/network";
import { trackEvent } from "@/lib/posthog";
import { CADENCES, cadenceLabel, MAX_CYCLE, MIN_CYCLE, UNITS } from "@/lib/rotera";
import { freeSeats } from "@/lib/seats";
import { describeError, money, toUnits } from "@/lib/soroban";
import { useRotera } from "@/store/useRotera";

export const Route = createFileRoute("/create")({
  head: () => ({
    meta: [
      { title: "Start a circle — Rotera" },
      {
        name: "description",
        content:
          "Set the contribution, the schedule and the payout order, then send one invite link to your group. Save in USDC or XLM on Stellar.",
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

const CURRENCIES: Record<TokenCode, string> = {
  USDC: "Digital dollars",
  XLM: "Stellar's own coin",
};
const MIN_SEATS = 3;
const MAX_SEATS = 12;

function CreateCircle() {
  const connected = useRotera((s) => s.wallet === "connected");
  const address = useRotera((s) => s.address);
  const setActiveCircleId = useRotera((s) => s.setActiveCircleId);
  const create = useCreateCircle();

  const [name, setName] = useState("Sunday Six");
  const [amount, setAmount] = useState("20");
  const [token, setToken] = useState<TokenCode>("USDC");
  const [period, setPeriod] = useState<number | "own">(7 * UNITS.days);
  const [ownCount, setOwnCount] = useState("10");
  const [ownUnit, setOwnUnit] = useState<keyof typeof UNITS>("minutes");
  const [seats, setSeats] = useState(6);
  const [random, setRandom] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const id = useId();

  const share = /^\d*[.,]?\d*$/.test(amount.trim()) ? Number(amount.trim().replace(",", ".")) : NaN;
  const seconds = period === "own" ? Math.round(Number(ownCount) * UNITS[ownUnit]) : period;
  const periodOk = seconds >= MIN_CYCLE && seconds <= MAX_CYCLE;
  const units = share > 0 && share < 1e9 ? toUnits(share) : 0n;
  // Creating takes the first seat, and a seat locks a deposit.
  const deposit = units / 10n;
  const gap = useUsdcGap(connected ? address : null, deposit, token);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (create.isPending) return;
    // The deposit is a tenth of a share, and the contract counts in whole units.
    if (units < 10n) {
      setError("Enter how much each person pays, as a number above 0.");
      return;
    }
    if (!periodOk) {
      setError("Choose a period between 1 minute and 365 days.");
      return;
    }
    setError(null);
    trackEvent("circle_create_started", { seats, seconds, amount: share, token, random });
    try {
      const { circleId } = await create.mutateAsync({
        name: name.trim() || "My circle",
        contribution: units,
        cycleSeconds: seconds,
        memberCount: seats,
        payoutOrderType: random ? "RandomPending" : "Manual",
        token,
      });
      setActiveCircleId(circleId);
      // What comes next is much shorter than the form.
      window.scrollTo(0, 0);
    } catch (e) {
      setError(describeError(e));
    }
  }

  const made = create.data;

  return (
    <PageScene
      tone="marigold"
      title={made ? "Your circle is live" : "Start a circle"}
      lead={
        made
          ? "Send the link to your group. It starts by itself when the last seat is taken."
          : "Write down what your group already agreed. Nobody can change it afterwards, including you."
      }
      table={
        <Roundtable
          seats={freeSeats(seats).map((s, i) => (i ? s : { ...s, name: "You" }))}
          currentSeat={0}
          size={520}
          idle={false}
          caption={`${seats} seats at the table`}
        />
      }
    >
      {made ? (
        <div className="panel p-5 sm:p-7">
          <h2 className="text-2xl font-bold leading-tight [overflow-wrap:anywhere]">
            {create.variables.name}
          </h2>
          <p className="mt-1 text-muted-foreground">
            Circle #{made.circleId} · transaction <ExplorerLink kind="tx" id={made.txHash} />
          </p>
          <div className="mt-5">
            <CopyLink circleId={made.circleId} />
          </div>
          <p className="mt-5 text-muted-foreground">
            You have seat 1, so the first pot is yours.{" "}
            {random
              ? "The contract shuffles the others when the last seat is taken."
              : "The others follow in the order they join."}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link
              to="/circle"
              search={{ circleId: Number(made.circleId) }}
              className="btn btn-kajal"
            >
              Go to the circle
            </Link>
            <button type="button" onClick={() => create.reset()} className="btn btn-line">
              Start another
            </button>
          </div>
        </div>
      ) : (
        <form onSubmit={submit} className="panel overflow-hidden">
          <div className="grid gap-x-5 gap-y-6 p-5 sm:grid-cols-2 sm:p-7">
            <Field label="Circle name" htmlFor={`${id}-name`}>
              <input
                id={`${id}-name`}
                value={name}
                maxLength={40}
                onChange={(e) => setName(e.target.value)}
                className="input"
              />
            </Field>
            <Field label="Seats" htmlFor={`${id}-seats`}>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={seats === MIN_SEATS}
                  onClick={() => setSeats(seats - 1)}
                  className="btn btn-line size-12 shrink-0 p-0"
                  aria-label="Remove a seat"
                >
                  <Minus aria-hidden className="size-5" />
                </button>
                <output
                  id={`${id}-seats`}
                  className="num w-14 text-center text-2xl font-bold leading-none"
                >
                  {seats}
                </output>
                <button
                  type="button"
                  disabled={seats === MAX_SEATS}
                  onClick={() => setSeats(seats + 1)}
                  className="btn btn-line size-12 shrink-0 p-0"
                  aria-label="Add a seat"
                >
                  <Plus aria-hidden className="size-5" />
                </button>
              </div>
            </Field>

            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="font-semibold">Save in</legend>
              <div className="mt-1.5 grid grid-cols-2 gap-3">
                {(Object.keys(TOKENS) as TokenCode[]).map((code) => (
                  <label key={code} className="choice">
                    <input
                      type="radio"
                      name="token"
                      checked={token === code}
                      onChange={() => setToken(code)}
                      className="size-4.5 shrink-0 accent-kajal"
                    />
                    <span>
                      <span className="block font-bold leading-tight">{code}</span>
                      <span className="text-sm text-muted-foreground">{CURRENCIES[code]}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <Field label={`Each person pays (${token})`} htmlFor={`${id}-amount`}>
              <input
                id={`${id}-amount`}
                inputMode="decimal"
                autoComplete="off"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input num"
              />
            </Field>
            <fieldset className="min-w-0 sm:col-span-2">
              <legend className="font-semibold">Pay out every</legend>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {[...CADENCES, { seconds: "own" as const, label: "Custom" }].map((c) => (
                  <label key={c.seconds} className="choice min-h-11 py-2 font-semibold">
                    <input
                      type="radio"
                      name="period"
                      checked={period === c.seconds}
                      onChange={() => setPeriod(c.seconds)}
                      className="size-4 shrink-0 accent-kajal"
                    />
                    {c.label}
                  </label>
                ))}
              </div>
              {period === "own" && (
                <div className="mt-3 flex gap-3">
                  <input
                    type="number"
                    min={1}
                    step={1}
                    aria-label="Length of the period"
                    value={ownCount}
                    onChange={(e) => setOwnCount(e.target.value)}
                    className="input num w-28"
                  />
                  <select
                    aria-label="Unit of the period"
                    value={ownUnit}
                    onChange={(e) => setOwnUnit(e.target.value as keyof typeof UNITS)}
                    className="input w-36"
                  >
                    {Object.keys(UNITS).map((unit) => (
                      <option key={unit}>{unit}</option>
                    ))}
                  </select>
                </div>
              )}
              {periodOk && seconds < 4 * UNITS.minutes && (
                <p className="mt-2 text-muted-foreground">
                  Everybody has to pay within that time, starting when the last seat is taken. 4
                  minutes is easier for a test.
                </p>
              )}
            </fieldset>

            <label className="flex cursor-pointer gap-3 sm:col-span-2">
              <input
                type="checkbox"
                checked={random}
                onChange={(e) => setRandom(e.target.checked)}
                className="mt-1 size-4.5 shrink-0 accent-kajal"
              />
              <span>
                <span className="block font-semibold">Shuffle the payout order</span>
                <span className="text-muted-foreground">
                  {random
                    ? "You get the first pot. The contract draws the order of the others when the last seat is taken."
                    : "Off: you get the first pot, then the others in the order they join."}
                </span>
              </span>
            </label>
          </div>

          <div className="border-t border-border bg-secondary p-5 sm:p-7">
            <dl className="space-y-2">
              <Row k="Pot per cycle" v={money(units * BigInt(seats), token)} />
              <Row
                k="Full rotation"
                v={`${seats} cycles${periodOk ? ` · ${cadenceLabel(seconds).toLowerCase()}` : ""}`}
              />
              <Row k="Your deposit, locked today" v={money(deposit, token)} />
            </dl>
            <p className="mt-4 text-muted-foreground">
              Creating the circle takes seat 1 for you. The deposit comes back at the end.
            </p>
            <TopUp {...gap} />
            {error && <Notice className="mt-5">{error}</Notice>}
            {connected ? (
              <button
                type="submit"
                disabled={create.isPending || gap.missing > 0n}
                className="btn btn-pot mt-6 w-full"
              >
                {create.isPending ? "Approve it in your wallet…" : "Create circle"}
              </button>
            ) : (
              <ConnectButton className="btn btn-pot mt-6 w-full" />
            )}
          </div>
        </form>
      )}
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
  children: ReactNode;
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
      <dd className="num min-w-0 text-right font-bold [overflow-wrap:anywhere]">{v}</dd>
    </div>
  );
}
