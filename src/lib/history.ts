/** Everything that was ever sent to a circle, read from the ledger through Horizon. */
import { CONTRACT_ID, HORIZON_URL } from "@/lib/network";
import { chain, toUnits, type OnChainCircle } from "@/lib/soroban";

/** The contract's functions, as people read them. */
const MOVES: Record<string, string> = {
  create_circle: "Circle started",
  create_circle_with_duration: "Circle started",
  join_circle: "Seat taken",
  contribute: "Share paid",
  close_cycle: "Pot paid out",
  repay_debt: "Debt paid back",
  withdraw_deposit: "Deposit taken back",
  close_circle: "Circle closed",
};

export interface CircleMove {
  what: string;
  /** Who sent it. For a payout: who received it. */
  wallet: string;
  /** What moved between the wallets and the contract, in token units. */
  amount: bigint;
  hash: string;
  at: Date;
}

interface Operation {
  type: string;
  created_at: string;
  transaction_hash: string;
  source_account: string;
  parameters?: { value: string }[];
  asset_balance_changes?: { from?: string; to?: string; amount: string }[];
}

/** What this wallet has sent or was paid since then, newest first. */
async function operationsSince(address: string, since: number) {
  const found: Operation[] = [];
  let url = `${HORIZON_URL}/accounts/${address}/operations?order=desc&limit=200`;
  for (;;) {
    const res = await fetch(url);
    if (!res.ok) throw new Error("Can't read the transactions right now.");
    const page = await res.json();
    const records: Operation[] = page._embedded.records;
    found.push(...records.filter((op) => Date.parse(op.created_at) >= since));
    if (records.length < 200 || found.length % 200) return found;
    url = page._links.next.href;
  }
}

/**
 * Horizon can't be asked for a contract, so the members' transactions are put together. A payout
 * is listed with whoever received it too, so those that somebody outside the circle sent are in.
 */
export async function circleHistory(id: string, circle: OnChainCircle): Promise<CircleMove[]> {
  const { sdk } = await chain();
  const contract = new sdk.Address(CONTRACT_ID).toScVal().toXDR("base64");
  const circleId = sdk.nativeToScVal(BigInt(id), { type: "u64" }).toXDR("base64");
  const started = circle.created_at * 1000;
  // Whoever starts a circle has a seat, so the organizer is among the members.
  const lists = await Promise.all(
    circle.payout_order.map((member) => operationsSince(member, started)),
  );

  const moves: CircleMove[] = [];
  // One transaction can be listed with several members.
  const operations = new Map(lists.flat().map((op) => [op.transaction_hash, op]));
  for (const op of operations.values()) {
    if (op.type !== "invoke_host_function" || op.parameters?.[0]?.value !== contract) continue;
    const method = String(
      sdk.scValToNative(sdk.xdr.ScVal.fromXDR(op.parameters[1]!.value, "base64")),
    );
    const what = MOVES[method];
    if (!what) continue;
    // The ID is only known after a circle was created, so that call is found by its moment.
    const mine = method.startsWith("create")
      ? op.source_account === circle.organizer && Date.parse(op.created_at) === started
      : op.parameters[3]?.value === circleId;
    if (!mine) continue;

    const out = /^(close|withdraw)/.test(method);
    const moved = (op.asset_balance_changes ?? []).filter(
      (c) => (out ? c.from : c.to) === CONTRACT_ID,
    );
    const payout = method === "close_cycle";
    moves.push({
      what: payout && !moved.length ? "Cycle started again" : what,
      wallet: (payout && moved[0]?.to) || op.source_account,
      amount: moved.reduce((sum, c) => sum + toUnits(Number(c.amount)), 0n),
      hash: op.transaction_hash,
      at: new Date(op.created_at),
    });
  }

  return moves.sort((a, b) => b.at.getTime() - a.at.getTime());
}
