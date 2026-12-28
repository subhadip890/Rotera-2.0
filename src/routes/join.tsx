import { useState } from "react";
import {
  createFileRoute,
  Link,
  Outlet,
  useChildMatches,
  useNavigate,
} from "@tanstack/react-router";
import { Notice } from "@/components/circle/Notice";
import { Roundtable } from "@/components/roundtable/Roundtable";
import { PageScene } from "@/components/world/PageScene";
import { freeSeats } from "@/lib/seats";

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
  return useChildMatches().length > 0 ? <Outlet /> : <OpenInvite />;
}

function OpenInvite() {
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);

  return (
    <PageScene
      tone="rani"
      title="Open your invite"
      lead="Paste the link you were sent, or type the number of the circle."
      short
      table={
        <Roundtable seats={freeSeats(6, false)} currentSeat={-1} size={512} showLabels={false} />
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const typed = String(new FormData(e.currentTarget).get("invite"));
          // The number at the end of a link, or on its own.
          const circleId = /(\d+)\/?\s*$/.exec(typed)?.[1];
          if (circleId) void navigate({ to: "/join/$circleId", params: { circleId } });
          else setError("That doesn't end in a circle number. An invite looks like …/join/16.");
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            name="invite"
            aria-label="Invite link or circle number"
            autoComplete="off"
            required
            placeholder="…/join/16"
            className="input num min-w-0 flex-1"
          />
          <button type="submit" className="btn btn-pot shrink-0">
            Open
          </button>
        </div>
        {error && <Notice className="mt-3">{error}</Notice>}
      </form>
      <p className="mt-5 text-on-ground-soft">
        Nobody invited you?{" "}
        <Link to="/create" className="link text-on-ground">
          Start your own circle
        </Link>
      </p>
    </PageScene>
  );
}
