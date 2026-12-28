import { RUNTIME } from "./beats";
import { cue } from "./store";

const watchers = new Set<(t: number) => void>();
/** Seconds between picture and sound that mean somebody moved the film. */
export const OUT_OF_STEP = 0.5;

/** The film's clock. Whoever moves it, the picture and the captions always show the same second. */
export const film = {
  /** The second of the music in the speakers, while there is music. */
  heard: null as (() => number | null) | null,
  at(t: number) {
    cue.film = Math.min(RUNTIME, Math.max(0, t));
    for (const tell of watchers) tell(cue.film);
  },
  /** Runs on by `dt` seconds, leaning towards the music so that picture and sound never part. */
  run(dt: number) {
    const t = cue.film + dt;
    const gap = (film.heard?.() ?? t) - t;
    film.at(t + (Math.abs(gap) < OUT_OF_STEP ? gap * 0.12 : 0));
  },
  watch(tell: (t: number) => void) {
    watchers.add(tell);
    return () => {
      watchers.delete(tell);
    };
  },
};
