import { useState, type FormEvent } from "react";
import { Notice } from "@/components/circle/Notice";
import { Dialog } from "@/components/Dialog";
import { trackEvent } from "@/lib/posthog";
import { submitFeedbackToSupabase } from "@/lib/supabase";
import { useRotera } from "@/store/useRotera";

/** A link in the footer that opens a short form. */
export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className="link cursor-pointer">
        Feedback
      </button>
      {open && <FeedbackForm onClose={() => setOpen(false)} />}
    </>
  );
}

function FeedbackForm({ onClose }: { onClose: () => void }) {
  const address = useRotera((s) => s.address);
  const [rating, setRating] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const [state, setState] = useState<"writing" | "sending" | "failed" | "sent">("writing");

  async function send(e: FormEvent) {
    e.preventDefault();
    if (rating === null) return;
    setState("sending");
    const page = window.location.pathname;
    const ok = await submitFeedbackToSupabase({
      wallet_address: address,
      rating,
      comment: note.trim(),
      page,
    });
    setState(ok ? "sent" : "failed");
    if (ok) trackEvent("feedback_submitted", { rating, page });
  }

  return (
    <Dialog label="Send feedback" onClose={onClose} className="max-w-sm p-6">
      {state === "sent" ? (
        <>
          <h2 className="text-xl font-bold leading-tight">Thanks, we got it</h2>
          <button type="button" onClick={onClose} className="btn btn-kajal mt-5 w-full">
            Close
          </button>
        </>
      ) : (
        <form onSubmit={(e) => void send(e)}>
          <h2 className="text-xl font-bold leading-tight">How is Rotera working for you?</h2>
          <div className="mt-4 flex justify-between gap-2">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setRating(n)}
                aria-label={`Rate ${n} out of 5`}
                aria-pressed={rating === n}
                className={`btn num h-12 min-w-0 flex-1 p-0 ${rating === n ? "btn-pot" : "btn-line"}`}
              >
                {n}
              </button>
            ))}
          </div>
          <label htmlFor="feedback-note" className="mt-4 block font-semibold">
            Anything else? (optional)
          </label>
          <textarea
            id="feedback-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={3}
            className="input mt-1.5"
          />
          {state === "failed" && (
            <Notice className="mt-3">That didn't go through. Please try again.</Notice>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="submit"
              disabled={rating === null || state === "sending"}
              className="btn btn-kajal flex-1"
            >
              {state === "sending" ? "Sending…" : "Send"}
            </button>
            <button type="button" onClick={onClose} className="btn btn-line">
              Not now
            </button>
          </div>
        </form>
      )}
    </Dialog>
  );
}
