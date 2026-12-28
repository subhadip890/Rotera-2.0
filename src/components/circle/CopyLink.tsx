import { useState } from "react";
import { copyToClipboard } from "@/lib/clipboard";
import { trackEvent } from "@/lib/posthog";

const LABEL = { ready: "Copy link", done: "Copied", failed: "Select it to copy" };

/** The invite link of a circle, ready to send. */
export function CopyLink({ circleId }: { circleId: string }) {
  const [state, setState] = useState<keyof typeof LABEL>("ready");
  // Only shown for a loaded circle, so there is always a window.
  const url = `${window.location.origin}/join/${circleId}`;
  return (
    <div className="flex flex-col gap-2.5 sm:flex-row">
      <input
        readOnly
        aria-label="Invite link"
        value={url}
        onFocus={(e) => e.target.select()}
        className="input num min-w-0 flex-1"
      />
      <button
        type="button"
        onClick={async () => {
          const copied = await copyToClipboard(url);
          setState(copied ? "done" : "failed");
          setTimeout(() => setState("ready"), 2000);
          if (copied) trackEvent("invite_copied", { circle_id: circleId });
        }}
        className="btn btn-pot shrink-0 sm:min-w-36"
      >
        <span aria-live="polite">{LABEL[state]}</span>
      </button>
    </div>
  );
}
