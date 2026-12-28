import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { MessageCircle, TriangleAlert } from "lucide-react";
import { submitFeedbackToSupabase } from "@/lib/supabase";
import { trackEvent } from "@/lib/posthog";
import { useRotera } from "@/store/useRotera";

export function FeedbackWidget() {
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [rating, setRating] = useState<number | null>(null);
  const [note, setNote] = useState("");
  const { address } = useRotera();

  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rating === null) return;
    setSubmitting(true);
    setError(null);

    try {
      const ok = await submitFeedbackToSupabase({
        wallet_address: address,
        rating,
        comment: note.trim(),
        page: window.location.pathname,
      });

      if (!ok) {
        throw new Error("Could not submit feedback at this time. Please check network connection.");
      }

      trackEvent("feedback_submitted", {
        rating,
        has_note: note.trim().length > 0,
        page: window.location.pathname,
      });

      setSent(true);
    } catch (err: any) {
      console.warn("[Feedback Submit Notice]:", err?.message || err);
      setError(err?.message || "Could not submit feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="feedback-open btn btn-line btn-sm fixed bottom-[calc(1rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 max-sm:size-11 max-sm:p-0"
      >
        <MessageCircle aria-hidden className="size-5" />
        <span className="max-sm:sr-only">Feedback</span>
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="feedback-panel panel fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] right-[calc(1rem+env(safe-area-inset-right))] z-40 max-h-[calc(100dvh-6rem)] w-[min(21rem,calc(100vw-2rem))] overflow-y-auto p-5 shadow-[0_16px_40px_-12px_rgb(28_18_38/0.55)]"
            role="dialog"
            aria-label="Send feedback"
          >
            {sent ? (
              <div>
                <p className="text-xl font-bold leading-tight">Thanks — that's logged.</p>
                <p className="mt-2 text-muted-foreground">
                  We read every note while the testnet build is live.
                </p>
                <button
                  onClick={() => {
                    setOpen(false);
                    setSent(false);
                    setRating(null);
                    setNote("");
                  }}
                  className="btn btn-line btn-sm mt-4"
                >
                  Close
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit}>
                <p className="text-xl font-bold leading-tight">How's Rotera working for you?</p>
                <div className="mt-4 flex justify-between">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setRating(n)}
                      aria-label={`Rate ${n} out of 5`}
                      aria-pressed={rating === n}
                      className={`num size-12 cursor-pointer rounded-full border-2 text-lg font-bold transition-colors duration-150 ${
                        rating === n
                          ? "border-kajal bg-marigold"
                          : "border-input hover:border-kajal hover:bg-sky"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
                <label htmlFor="fb-note" className="mt-4 block font-semibold">
                  Anything else? (optional)
                </label>
                <textarea
                  id="fb-note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={3}
                  className="input mt-1.5 placeholder:text-muted-foreground"
                  placeholder="The countdown was confusing…"
                />
                {error && (
                  <p className="mt-2 flex gap-2 text-sm font-medium text-vermilion">
                    <TriangleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
                    <span className="min-w-0 break-words">{error}</span>
                  </p>
                )}
                <div className="mt-4 flex gap-2">
                  <button
                    type="submit"
                    disabled={rating === null || submitting}
                    className="btn btn-sm btn-kajal min-w-28"
                  >
                    {submitting ? "Sending…" : "Send"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="btn btn-sm border-transparent hover:bg-secondary"
                  >
                    Not now
                  </button>
                </div>
              </form>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
