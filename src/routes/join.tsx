import { createFileRoute, Link, Outlet, useChildMatches } from "@tanstack/react-router";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { PageScene } from "@/components/world/PageScene";

export const Route = createFileRoute("/join")({
  head: () => ({
    meta: [
      { title: "Join a circle — Rotera" },
      {
        name: "description",
        content:
          "Claim your seat in a savings circle by opening the invite link your circle organiser sent you.",
      },
    ],
  }),
  component: JoinLayout,
});

function JoinLayout() {
  const childMatches = useChildMatches();

  if (childMatches.length > 0) {
    return <Outlet />;
  }

  const host = typeof window !== "undefined" ? window.location.host : "rotera.app";

  return (
    <PageScene
      tone="rani"
      title="Open your invite link"
      lead="Your circle organiser sent you a link that looks like:"
      short
      table={
        /* Artwork only: no circle is loaded on this page. */
        <div aria-hidden className="flex min-h-0 flex-1 flex-col">
          <Roundtable seats={EMPTY_TABLE} currentSeat={-1} size={512} showLabels={false} />
        </div>
      }
    >
      <p className="num break-all rounded-xl border-2 border-kajal bg-whitewash px-4 py-3 text-xl font-semibold text-muted-foreground sm:text-2xl">
        {host}/join/<span className="font-bold text-rani">1</span>
      </p>
      <p className="mt-4 max-w-[48ch] text-lg text-on-ground-soft">
        Open that link to see the circle details and claim your seat.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/create" className="btn btn-pot">
          Start your own circle
        </Link>
        <Link to="/" hash="how-it-works" className="btn btn-line">
          Learn how it works
        </Link>
      </div>
    </PageScene>
  );
}

const EMPTY_TABLE = [1, 2, 3, 4, 5, 6].map((n) => ({
  id: String(n),
  name: "",
  status: "waiting" as const,
}));
