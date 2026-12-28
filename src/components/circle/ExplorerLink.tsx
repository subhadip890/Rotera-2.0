import { explorerUrl } from "@/lib/network";
import { truncateAddr } from "@/lib/rotera";

/** A transaction or contract, on the public explorer. */
export function ExplorerLink({ kind, id }: { kind: "tx" | "contract"; id: string }) {
  return (
    <a
      href={explorerUrl(kind, id)}
      target="_blank"
      rel="noopener noreferrer"
      title={id}
      className="link num"
    >
      {truncateAddr(id)}
    </a>
  );
}
