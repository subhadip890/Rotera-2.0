import { useRotera } from "@/store/useRotera";

/** Opens the wallet picker. */
export function ConnectButton({ className }: { className: string }) {
  const wallet = useRotera((s) => s.wallet);
  const connect = useRotera((s) => s.connect);
  return (
    <button
      type="button"
      onClick={() => void connect()}
      disabled={wallet === "connecting"}
      className={className}
    >
      {wallet === "connecting" ? "Waiting for wallet…" : "Connect wallet"}
    </button>
  );
}
