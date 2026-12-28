import { truncateAddr } from "@/lib/rotera";
import { useRotera } from "@/store/useRotera";
import { ConnectButton } from "./ConnectButton";

const SMALL = "btn btn-sm whitespace-nowrap max-sm:px-3.5";

export function WalletButton() {
  const { wallet, address, disconnect, walletError } = useRotera();

  if (wallet === "connected" && address) {
    return (
      <div className="flex items-center gap-3">
        <p className="hidden items-center gap-2 text-[0.9375rem] text-whitewash/80 lg:flex">
          <span className="size-2 rounded-full bg-[#6fbf5a]" aria-hidden />
          Testnet <span className="num text-whitewash">{truncateAddr(address)}</span>
        </p>
        <button type="button" onClick={disconnect} className={`${SMALL} btn-ghost`}>
          Disconnect
        </button>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-3">
      {walletError && (
        <p
          role="alert"
          className="hidden max-w-[16rem] truncate text-[0.9375rem] text-[#ffc9ba] sm:block"
          title={walletError}
        >
          {walletError}
        </p>
      )}
      <ConnectButton className={`${SMALL} btn-pot`} />
    </div>
  );
}
