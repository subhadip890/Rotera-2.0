import { RUNTIME } from "@/components/stage/beats";
import { useStage } from "@/components/stage/store";

const LENGTH = `${Math.floor(RUNTIME / 60)}:${String(RUNTIME % 60).padStart(2, "0")}`;

/** Runs the whole story as a film. Only there once the stage that plays it is up. */
export function PlayFilm() {
  return (
    <button
      type="button"
      className="film-open"
      onClick={() => useStage.setState({ film: { playing: true, sound: true } })}
    >
      <svg viewBox="0 0 32 32" aria-hidden>
        <circle cx="16" cy="16" r="14.5" fill="none" stroke="var(--marigold)" strokeWidth="3" />
        <path d="M12.5 9.5L23 16L12.500 22.500Z" fill="var(--marigold)" />
      </svg>
      <span>
        Play the film <span className="num">{LENGTH}</span>
      </span>
    </button>
  );
}
