/**
 * Everything the app reads from and sends to Stellar. Transactions are built, simulated,
 * signed by the person's own wallet, sent, and waited for.
 */
import type { rpc, Transaction, xdr } from "@stellar/stellar-sdk";
import { trackEvent } from "@/lib/posthog";
import { captureException } from "@/lib/sentry";
import { recordCircleEventToSupabase, type CircleEventRecord } from "@/lib/supabase";
import {
  CONTRACT_ID,
  NETWORK_PASSPHRASE,
  RPC_URL,
  tokenCode,
  TOKENS,
  type TokenCode,
} from "@/lib/network";
import { signTransaction, walletAddress } from "@/lib/wallet";

interface OnChainMember {
  /** What the contract keeps for this member. In a closed circle: the whole refund. */
  deposit_amount: bigint;
  missed_cycles: number;
  debt: bigint;
  has_received_payout: boolean;
  deposit_withdrawn: boolean;
}

interface OnChainCycle {
  cycle_number: number;
  recipient: string;
  amount_paid_out: bigint;
  closed: boolean;
  closed_at: number;
  contributions: Map<string, boolean>;
}

export interface OnChainCircle {
  name: string;
  /** Who started it. Has seat 1, and is the only one who can close it. */
  organizer: string;
  contribution_amount: bigint;
  deposit_amount: bigint;
  /** How long one cycle runs. */
  cycle_seconds: number;
  member_count: number;
  /** Closed: the organizer ended it early. */
  status: "Filling" | "Active" | "Completed" | "Closed";
  current_cycle: number;
  /** Unix seconds. */
  cycle_deadline: number;
  payout_order_type: "Manual" | "RandomPending";
  payout_order: string[];
  member_states: Map<string, OnChainMember>;
  cycles: OnChainCycle[];
  /** Code of the token this circle saves in. */
  token: string;
}

/** The SDK is large, so it is only downloaded once something needs the chain. */
export async function chain() {
  const sdk = await import("@stellar/stellar-sdk");
  return { sdk, server: new sdk.rpc.Server(RPC_URL) };
}
type Chain = Awaited<ReturnType<typeof chain>>;

// ─── Reading ────────────────────────────────────────────────────────────────

/** Any valid address will do as the source of a call that is only simulated. */
const NOBODY = "GAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWHF";

async function read({ sdk, server }: Chain, method: string, ...args: xdr.ScVal[]) {
  const tx = new sdk.TransactionBuilder(new sdk.Account(NOBODY, "0"), {
    fee: sdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(new sdk.Contract(CONTRACT_ID).call(method, ...args))
    .setTimeout(60)
    .build();
  const answer = await server.simulateTransaction(tx);
  if (sdk.rpc.Api.isSimulationError(answer)) throw new Error(answer.error);
  return sdk.scValToNative(answer.result!.retval);
}

const circleArg = ({ sdk }: Chain, id: string | number) =>
  sdk.nativeToScVal(BigInt(id), { type: "u64" });

/** Circles from `create_circle_with_duration` keep their length under a key of its own. */
async function cycleSeconds(on: Chain, id: string | number, legacy: number) {
  const { sdk, server } = on;
  const key = sdk.xdr.ScVal.scvVec([sdk.xdr.ScVal.scvSymbol("CircleDuration"), circleArg(on, id)]);
  const { entries } = await server.getLedgerEntries(
    sdk.xdr.LedgerKey.contractData(
      new sdk.xdr.LedgerKeyContractData({
        contract: new sdk.Address(CONTRACT_ID).toScAddress(),
        key,
        durability: sdk.xdr.ContractDataDurability.persistent,
      }),
    ),
  );
  const stored = entries[0]?.val;
  if (stored?.type === "contractData") return Number(sdk.scValToNative(stored.contractData.val));
  // `create_circle` takes numbers up to 3600 as seconds and larger ones as days.
  return legacy <= 3600 ? legacy : legacy * 86_400;
}

/** The circle as the contract has it, or null when there is no such circle. */
export async function getCircleStateOnChain(id: string | number): Promise<OnChainCircle | null> {
  if (!/^\d+$/.test(String(id).trim())) return null;
  const on = await chain();
  // The contract's own structure, as the SDK decodes it.
  let raw: any;
  let seconds: number;
  try {
    raw = await read(on, "get_circle", circleArg(on, id));
    seconds = await cycleSeconds(on, id, raw.cycle_length_days);
  } catch (e) {
    if (/Error\(Contract, #10\)/.test(String(e))) return null;
    throw e;
  }
  return {
    name: new TextDecoder().decode(raw.name),
    organizer: raw.organizer,
    contribution_amount: raw.contribution_amount,
    deposit_amount: raw.deposit_amount,
    cycle_seconds: seconds,
    member_count: raw.member_count,
    status: raw.status[0],
    current_cycle: raw.current_cycle,
    cycle_deadline: Number(raw.cycle_deadline),
    payout_order_type: raw.payout_order_type[0],
    payout_order: raw.payout_order,
    member_states: new Map(Object.entries(raw.member_states)),
    cycles: raw.cycles.map((c: Record<string, never>) => ({
      ...(c as object),
      closed_at: Number(c["closed_at"]),
      contributions: new Map(Object.entries(c["contributions"]!)),
    })),
    token: tokenCode(raw.xlm_token),
  };
}

/** IDs of every circle this wallet started or joined, oldest first. */
export async function getMemberCirclesOnChain(address: string): Promise<number[]> {
  const on = await chain();
  const ids: bigint[] = await read(on, "get_member_circles", new on.sdk.Address(address).toScVal());
  return ids.map(Number);
}

// ─── Sending ────────────────────────────────────────────────────────────────

/** The account a transaction starts from. A new testnet wallet gets its free test XLM first. */
export async function sourceAccount({ server }: Chain, address: string) {
  try {
    return await server.getAccount(address);
  } catch (e) {
    if (!/not found/i.test(String(e)) || !NETWORK_PASSPHRASE.startsWith("Test SDF")) throw e;
    return await server.fundAddress(address).then(() => server.getAccount(address));
  }
}

/** Has the wallet sign, sends it, and waits until it is in a ledger. */
export async function signAndSend({ sdk, server }: Chain, tx: Transaction, address: string) {
  const signed = await signTransaction(tx.toXDR(), address);
  const sent = await server.sendTransaction(
    sdk.TransactionBuilder.fromXDR(signed, NETWORK_PASSPHRASE),
  );
  if (sent.status === "ERROR" || sent.status === "TRY_AGAIN_LATER") {
    throw new Error("Stellar did not accept the transaction. Please try again.");
  }
  const done = await server.pollTransaction(sent.hash, {
    attempts: 40,
    sleepStrategy: () => 1000,
  });
  if (done.status === "FAILED") throw new Error(`The transaction failed. Hash: ${sent.hash}`);
  if (done.status === "NOT_FOUND") {
    throw new Error(`Transaction confirmation timed out. Hash: ${sent.hash}`);
  }
  return { hash: sent.hash, done: done as rpc.Api.GetSuccessfulTransactionResponse };
}

/**
 * Simulates, and adds the limits and fee the transaction needs. With some room: when several
 * members pay in the same moment, the circle has grown by the time the later ones are applied,
 * and exact limits would make those fail.
 */
async function prepare({ sdk, server }: Chain, tx: Transaction) {
  const answer = await server.simulateTransaction(tx);
  if (sdk.rpc.Api.isSimulationError(answer)) throw new Error(answer.error);
  const { resources, resourceFee } = answer.transactionData.build();
  const more = (n: number) => Math.ceil(n * 1.25);
  answer.transactionData
    .setResources(
      more(resources.instructions),
      more(resources.diskReadBytes),
      more(resources.writeBytes) + 2000,
    )
    .setResourceFee(more(Number(resourceFee)) + 50_000);
  return sdk.rpc.assembleTransaction(tx, answer).build();
}

/** Calls the contract as the connected wallet. */
async function invoke(method: string, args: (on: Chain, me: xdr.ScVal) => xdr.ScVal[]) {
  const address = await walletAddress();
  const on = await chain();
  const { sdk } = on;
  const tx = new sdk.TransactionBuilder(await sourceAccount(on, address), {
    fee: "100000", // the most to bid for a place in the ledger: 0.01 XLM
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(
      new sdk.Contract(CONTRACT_ID).call(method, ...args(on, new sdk.Address(address).toScVal())),
    )
    .setTimeout(300)
    .build();
  let ready: Transaction;
  try {
    ready = await prepare(on, tx);
  } catch (e) {
    captureException(e, { context: "simulate", method });
    throw e;
  }
  const { hash, done } = await signAndSend(on, ready, address);
  return { address, hash, value: done.returnValue && sdk.scValToNative(done.returnValue) };
}

/** Keeps a copy for the record page. The chain is what counts, so nobody waits for this. */
function log(
  event_type: CircleEventRecord["event_type"],
  circleId: string | number,
  { address, hash }: { address: string; hash: string },
  amount: bigint,
  token: string,
) {
  const circle_id = String(circleId);
  trackEvent(event_type, { circle_id, amount: fromUnits(amount), token, tx_hash: hash });
  void recordCircleEventToSupabase({
    circle_id,
    event_type,
    wallet_address: address,
    amount_xlm: fromUnits(amount),
    tx_hash: hash,
    details: { token },
  });
}

export async function submitCreateCircle(terms: {
  name: string;
  contribution: bigint;
  cycleSeconds: number;
  memberCount: number;
  payoutOrderType: "Manual" | "RandomPending";
  token: TokenCode;
}): Promise<{ circleId: string; txHash: string }> {
  const sent = await invoke("create_circle_with_duration", ({ sdk }, me) => [
    me,
    sdk.xdr.ScVal.scvBytes(new TextEncoder().encode(terms.name) as Buffer),
    sdk.nativeToScVal(terms.contribution, { type: "i128" }),
    sdk.nativeToScVal(BigInt(terms.cycleSeconds), { type: "u64" }),
    sdk.nativeToScVal(terms.memberCount, { type: "u32" }),
    sdk.xdr.ScVal.scvVec([sdk.xdr.ScVal.scvSymbol(terms.payoutOrderType)]),
    new sdk.Address(TOKENS[terms.token]).toScVal(),
  ]);
  const circleId = String(sent.value);
  log("circle_created", circleId, sent, terms.contribution, terms.token);
  return { circleId, txHash: sent.hash };
}

/** The calls that only need to know who and which circle. */
const forCircle =
  (method: string, event: CircleEventRecord["event_type"]) =>
  async (circleId: string | number, amount: bigint, token: string) => {
    const sent = await invoke(method, (on, me) => [me, circleArg(on, circleId)]);
    log(event, circleId, sent, amount, token);
    return { txHash: sent.hash };
  };

/** Takes a seat and locks the deposit. */
export const submitJoinCircle = forCircle("join_circle", "circle_joined");
/** Pays this cycle's share. */
export const submitContribute = forCircle("contribute", "contribution");
/** Pays out the pot and moves on. Any wallet may do this once the cutoff has passed. */
export const submitCloseCycle = forCircle("close_cycle", "cycle_closed");
/** Ends the circle and refunds everything it still holds. Only for its organizer. */
export const submitCloseCircle = forCircle("close_circle", "circle_closed");
/** Takes the deposit back after the last cycle. */
export const submitWithdrawDeposit = forCircle("withdraw_deposit", "deposit_withdrawn");

/** Pays back a missed share. The contract refuses more than is owed. */
export async function submitRepayDebt(circleId: string | number, amount: bigint, token: string) {
  const sent = await invoke("repay_debt", (on, me) => [
    me,
    circleArg(on, circleId),
    on.sdk.nativeToScVal(amount, { type: "i128" }),
  ]);
  log("debt_repaid", circleId, sent, amount, token);
  return { txHash: sent.hash };
}

// ─── Amounts and errors ─────────────────────────────────────────────────────

/** XLM and USDC both have seven decimals on Stellar. */
const UNIT = 10_000_000;
export const fromUnits = (units: bigint) => Number(units) / UNIT;
export const toUnits = (amount: number) => BigInt(Math.round(amount * UNIT));
/** "1,200 USDC" */
export const money = (units: bigint, token: string) =>
  `${fromUnits(units).toLocaleString("en-US", { maximumFractionDigits: 7 })} ${token}`;

/** `RoteraError` in contracts/rosca/src/errors.rs. */
const CONTRACT_ERRORS: Record<number, string> = {
  1: "The contribution is too small.",
  2: "Member count must be between 3 and 12.",
  3: "Cycle duration must be greater than 0.",
  4: "Repayment amount must be greater than 0.",
  5: "Repayment amount exceeds your outstanding debt.",
  6: "You have no outstanding debt on this circle.",
  10: "Circle not found on the contract.",
  11: "This circle is no longer accepting new members.",
  12: "This circle isn't running.",
  13: "This circle has already completed all cycles.",
  14: "This circle is full — all seats are taken.",
  15: "Circle is still running. Deposits can only be withdrawn after completion.",
  16: "This circle is already closed.",
  20: "Your wallet is not a member of this circle.",
  21: "You have already joined this circle.",
  22: "You've already paid for this cycle.",
  23: "Your wallet is not a member of this circle.",
  24: "Only the person who started this circle can close it.",
  30: "Cycle cutoff deadline has not passed yet.",
  31: "This cycle's contribution deadline has passed.",
  40: "You have outstanding debt. Repay your debt before withdrawing your deposit.",
  41: "Your deposit has already been withdrawn.",
};

/** Says in one plain sentence what went wrong. */
export function describeError(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  // The token has error numbers of its own, so its words come before the contract's numbers.
  if (/trustline/i.test(text)) return "Your wallet does not hold this token yet. Get some first.";
  if (
    /balance is not sufficient|resulting balance|not within the allowed range|insufficient/i.test(
      text,
    )
  )
    return "Your wallet does not have enough for this payment and the network fee.";
  const known = CONTRACT_ERRORS[Number(/Error\(Contract, #(\d+)\)/.exec(text)?.[1])];
  if (known) return known;
  if (/transaction failed/i.test(text))
    return "Stellar turned it down, usually because somebody else was a moment faster. No money moved except the network fee. Please try again.";
  if (/timed out/i.test(text)) {
    const hash = /Hash: (\w+)/.exec(text)?.[1] ?? "";
    return `Sent, but Stellar is slow to confirm it. Look up ${hash.slice(0, 12)}… on stellar.expert before you try again.`;
  }
  if (/failed to fetch|network ?error|econnrefused/i.test(text))
    return "Can't reach Stellar right now. Check your internet connection.";
  return text.replace(/^\w*Error:\s*/, "").slice(0, 220);
}
