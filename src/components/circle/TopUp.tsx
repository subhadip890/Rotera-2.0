import { useState } from "react";
import { useBuyUsdc, type useUsdcGap } from "@/hooks/useSorobanQueries";
import { describeError, money } from "@/lib/soroban";
import { Notice } from "./Notice";

/** Turns XLM into the USDC a payment is short of, so nobody has to leave for an exchange. */
export function TopUp({ missing, price, quoting }: ReturnType<typeof useUsdcGap>) {
  const buy = useBuyUsdc();
  const [error, setError] = useState<string | null>(null);
  if (missing === 0n) return null;
  const amount = money(missing, "USDC");

  return (
    <div className="mt-5 rounded-xl border border-border bg-whitewash p-4">
      <p className="font-bold">Your wallet is {amount} short</p>
      {price ? (
        <>
          <p className="mt-1 text-muted-foreground">
            Swap some XLM for it on Stellar's own exchange. It takes one signature.
          </p>
          <button
            type="button"
            disabled={buy.isPending}
            onClick={() => {
              setError(null);
              buy.mutate(
                { amount: missing, price },
                { onError: (e) => setError(describeError(e)) },
              );
            }}
            className="btn btn-kajal mt-3 w-full"
          >
            {buy.isPending
              ? "Approve it in your wallet…"
              : `Swap ${price.toFixed(2)} XLM for ${amount}`}
          </button>
        </>
      ) : (
        <p className="mt-1 text-muted-foreground">
          {quoting ? (
            "Getting a price…"
          ) : (
            <>
              Nobody is selling that much on testnet right now. Get test USDC from{" "}
              <a
                href="https://faucet.circle.com"
                target="_blank"
                rel="noopener noreferrer"
                className="link"
              >
                Circle's faucet
              </a>
              .
            </>
          )}
        </p>
      )}
      {error && <Notice className="mt-3">{error}</Notice>}
    </div>
  );
}
