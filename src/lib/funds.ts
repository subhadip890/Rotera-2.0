/** USDC for people who only hold XLM: one signature opens the trustline and buys what is missing. */
import { HORIZON_URL, NETWORK_PASSPHRASE, USDC_ISSUER } from "@/lib/network";
import { chain, fromUnits, signAndSend, sourceAccount } from "@/lib/soroban";
import { walletAddress } from "@/lib/wallet";

/** Room for the price to move between the quote and the ledger. */
const SLIPPAGE = 1.02;

type Balance = { asset_code?: string; asset_issuer?: string; balance: string };

/** USDC in the wallet, in units, or null while it has no trustline. */
export async function usdcBalance(address: string): Promise<bigint | null> {
  const res = await fetch(`${HORIZON_URL}/accounts/${address}`);
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("Can't read this wallet's balance right now.");
  const { balances } = (await res.json()) as { balances: Balance[] };
  const line = balances.find((b) => b.asset_code === "USDC" && b.asset_issuer === USDC_ISSUER);
  return line ? BigInt(line.balance.replace(".", "")) : null;
}

/** What `amount` USDC costs in XLM on the Stellar exchange, or null when nobody sells that much. */
export async function quoteUsdc(amount: bigint): Promise<number | null> {
  const query = new URLSearchParams({
    source_assets: "native",
    destination_asset_type: "credit_alphanum4",
    destination_asset_code: "USDC",
    destination_asset_issuer: USDC_ISSUER,
    destination_amount: fromUnits(amount).toFixed(7),
  });
  const res = await fetch(`${HORIZON_URL}/paths/strict-receive?${query}`);
  if (!res.ok) throw new Error("Can't get a price right now.");
  const { _embedded } = (await res.json()) as {
    _embedded: { records: { source_amount: string; path: unknown[] }[] };
  };
  // Direct offers only, so the transaction needs no path of its own.
  const direct = _embedded.records.filter((r) => r.path.length === 0);
  return direct.length ? Math.min(...direct.map((r) => Number(r.source_amount))) : null;
}

/** Buys exactly `amount` USDC with at most `price` XLM plus slippage. */
export async function buyUsdc(amount: bigint, price: number) {
  const address = await walletAddress();
  const on = await chain();
  const { sdk } = on;
  const usdc = new sdk.Asset("USDC", USDC_ISSUER);
  const tx = new sdk.TransactionBuilder(await sourceAccount(on, address), {
    fee: "10000",
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(sdk.Operation.changeTrust({ asset: usdc }))
    .addOperation(
      sdk.Operation.pathPaymentStrictReceive({
        sendAsset: sdk.Asset.native(),
        sendMax: (price * SLIPPAGE).toFixed(7),
        destination: address,
        destAsset: usdc,
        destAmount: fromUnits(amount).toFixed(7),
        path: [],
      }),
    )
    .setTimeout(300)
    .build();
  return signAndSend(on, tx, address);
}
