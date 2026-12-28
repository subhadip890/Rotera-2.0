import type { SwkAppTheme } from "@creit.tech/stellar-wallets-kit/types";
import { NETWORK_PASSPHRASE } from "@/lib/network";

/** The person closed the picker or said no in the wallet. Nothing went wrong. */
export class WalletCancelled extends Error {
  constructor() {
    super("Transaction cancelled.");
    this.name = "WalletCancelled";
  }
}

const THEME: SwkAppTheme = {
  background: "#fffefb",
  "background-secondary": "#e9f1f0",
  "foreground-strong": "#1c1226",
  foreground: "#1c1226",
  "foreground-secondary": "#574c66",
  primary: "#0b5a63",
  "primary-foreground": "#ffffff",
  transparent: "rgba(0, 0, 0, 0)",
  lighter: "#fffefb",
  light: "#e9f1f0",
  "light-gray": "#d5cfdc",
  gray: "#574c66",
  danger: "#bc2f12",
  border: "#d5cfdc",
  shadow: "0 24px 60px -12px rgba(28, 18, 38, 0.5)",
  "border-radius": "1rem",
  "font-family": '"Anek Latin Variable", system-ui, sans-serif',
};

async function openKit() {
  const kit = import("@creit.tech/stellar-wallets-kit/sdk");
  // Only wallets that sign for the network we ask for. LOBSTR, for one, always signs for mainnet.
  const modules = await Promise.all([
    import("@creit.tech/stellar-wallets-kit/modules/varial").then((m) => new m.VarialModule()),
    import("@creit.tech/stellar-wallets-kit/modules/metamask").then((m) => new m.MetaMaskModule()),
    import("@creit.tech/stellar-wallets-kit/modules/xbull").then((m) => new m.xBullModule()),
    import("@creit.tech/stellar-wallets-kit/modules/albedo").then((m) => new m.AlbedoModule()),
    import("@creit.tech/stellar-wallets-kit/modules/hana").then((m) => new m.HanaModule()),
    import("@creit.tech/stellar-wallets-kit/modules/rabet").then((m) => new m.RabetModule()),
  ]);
  const { StellarWalletsKit } = await kit;
  StellarWalletsKit.init({
    modules,
    network: NETWORK_PASSPHRASE as NonNullable<
      Parameters<typeof StellarWalletsKit.init>[0]["network"]
    >,
    theme: THEME,
    authModal: { showInstallLabel: true, hideUnsupportedWallets: false },
  });
  return StellarWalletsKit;
}

let opened: ReturnType<typeof openKit> | undefined;
/** The wallets are only downloaded once somebody wants to connect one. */
const kit = () => (opened ??= openKit());

/** Wallets throw plain objects and each has its own words for "no". */
function asError(e: unknown): Error {
  const message = (e as { message?: string } | null)?.message ?? String(e);
  return /clos|cancel|reject|declin|denied/i.test(message)
    ? new WalletCancelled()
    : new Error(message);
}

/** Lets the person pick a wallet. Returns the address and the wallet's name. */
export async function connectWallet(): Promise<{ address: string; wallet: string }> {
  try {
    const wallets = await kit();
    const { address } = await wallets.authModal();
    return { address, wallet: wallets.selectedModule.productName };
  } catch (e) {
    throw asError(e);
  }
}

export async function disconnectWallet() {
  await (await kit()).disconnect();
}

/** The connected address, or a new connection when the wallet was forgotten since the last visit. */
export async function walletAddress(): Promise<string> {
  const wallets = await kit();
  try {
    void wallets.selectedModule;
    return (await wallets.getAddress()).address;
  } catch {
    return (await connectWallet()).address;
  }
}

/**
 * The account chosen in the wallet right now, if it is another one than before. Only Varial can
 * tell without opening a window, and only for accounts this site was allowed to see.
 */
export async function switchedAccount(before: string): Promise<string | null> {
  try {
    const wallets = await kit();
    if (wallets.selectedModule.productId !== "varial") return null;
    const { address } = await wallets.selectedModule.getAddress({ skipRequestAccess: true });
    if (address === before) return null;
    return (await wallets.fetchAddress()).address;
  } catch {
    return null;
  }
}

/** Returns the signed envelope as base64 XDR. */
export async function signTransaction(xdr: string, address: string): Promise<string> {
  try {
    const signed = await (
      await kit()
    ).signTransaction(xdr, { networkPassphrase: NETWORK_PASSPHRASE, address });
    return signed.signedTxXdr;
  } catch (e) {
    throw asError(e);
  }
}
