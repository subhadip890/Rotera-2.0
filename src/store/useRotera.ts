import { create } from "zustand";
import { identifyUser, trackEvent } from "@/lib/posthog";
import { captureException } from "@/lib/sentry";
import { connectWallet, disconnectWallet, WalletCancelled } from "@/lib/wallet";

const ADDRESS_KEY = "rotera_connected_address";
const CIRCLE_KEY = "rotera_circle_id";
const GUIDE_KEY = "rotera_guide_done";

/** Storage can be switched off or full. The app works without it. */
function keep(store: "localStorage" | "sessionStorage", key: string, value: string | null) {
  try {
    if (value === null) window[store].removeItem(key);
    else window[store].setItem(key, value);
  } catch {
    // Then it is only remembered until the page closes.
  }
}

function recall(store: "localStorage" | "sessionStorage", key: string) {
  try {
    return window[store].getItem(key);
  } catch {
    return null;
  }
}

type Payout = { recipient: string; amount: string; cycle: number };

type RoteraStore = {
  wallet: "disconnected" | "connecting" | "connected" | "rejected";
  address: string | null;
  walletError: string | null;
  activeCircleId: string | null;
  lastPayout: Payout | null;
  onboardingDone: boolean;
  /** Picks up the last visit. Runs after hydration, so the server's page still matches. */
  restore: () => void;
  connect: () => Promise<void>;
  disconnect: () => void;
  setActiveCircleId: (id: string) => void;
  setLastPayout: (payout: Payout) => void;
  dismissPayout: () => void;
  finishOnboarding: () => void;
};

export const useRotera = create<RoteraStore>((set) => ({
  wallet: "disconnected",
  address: null,
  walletError: null,
  activeCircleId: null,
  lastPayout: null,
  onboardingDone: true,

  restore: () => {
    const address = recall("localStorage", ADDRESS_KEY);
    set({
      ...(address && { address, wallet: "connected" as const }),
      activeCircleId: recall("sessionStorage", CIRCLE_KEY),
      onboardingDone: recall("localStorage", GUIDE_KEY) !== null,
    });
  },

  connect: async () => {
    set({ wallet: "connecting", walletError: null });
    try {
      const { address, wallet } = await connectWallet();
      keep("localStorage", ADDRESS_KEY, address);
      set({ wallet: "connected", address });
      identifyUser(address);
      trackEvent("wallet_connected", { wallet });
    } catch (e) {
      if (e instanceof WalletCancelled) {
        set({ wallet: "disconnected" });
        return;
      }
      captureException(e, { context: "wallet_connect" });
      set({ wallet: "rejected", walletError: (e as Error).message });
    }
  },

  disconnect: () => {
    keep("localStorage", ADDRESS_KEY, null);
    keep("sessionStorage", CIRCLE_KEY, null);
    set({ wallet: "disconnected", address: null, activeCircleId: null, walletError: null });
    trackEvent("wallet_disconnected");
    void disconnectWallet();
  },

  setActiveCircleId: (id) => {
    keep("sessionStorage", CIRCLE_KEY, id);
    set({ activeCircleId: id });
  },

  setLastPayout: (payout) => set({ lastPayout: payout }),
  dismissPayout: () => set({ lastPayout: null }),

  finishOnboarding: () => {
    keep("localStorage", GUIDE_KEY, "1");
    set({ onboardingDone: true });
    trackEvent("onboarding_completed");
  },
}));
