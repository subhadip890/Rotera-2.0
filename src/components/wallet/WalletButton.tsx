import { useRotera } from "@/store/useRotera";
import { truncate } from "@/lib/rotera";

const SMALL = "btn btn-sm whitespace-nowrap max-sm:px-3.5";

export function WalletButton() {
  const { wallet, address, connect, disconnect, walletError } = useRotera();

  if (wallet === "connected" && address) {
    return (
      <div className="flex items-center gap-2">
        <div className="hidden min-h-11 items-center gap-2 rounded-full border-2 border-whitewash/40 px-3.5 text-[0.9375rem] text-whitewash lg:flex">
          <span className="size-2 rounded-full bg-[#6fbf5a]" aria-hidden />
          <span>testnet</span>
          <span className="num">{truncate(address)}</span>
        </div>
        <button type="button" onClick={disconnect} className={`${SMALL} btn-line`}>
          Disconnect
        </button>
      </div>
    );
  }

  if (wallet === "rejected" && walletError) {
    return (
      <div className="flex items-center gap-2">
        <span
          className="hidden min-w-0 max-w-[200px] truncate text-[0.9375rem] text-[#ffc9ba] sm:block"
          title={walletError}
        >
          {walletError}
        </span>
        <button
          type="button"
          onClick={() => void connect()}
          className={`${SMALL} btn-danger`}
          title={walletError}
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => void connect()}
      disabled={wallet === "connecting"}
      className={`${SMALL} btn-pot`}
    >
      {wallet === "connecting" ? "Waiting for Freighter…" : "Connect wallet"}
    </button>
  );
}
