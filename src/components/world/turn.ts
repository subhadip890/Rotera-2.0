import { BEATS, beatAt } from "@/components/stage/beats";
import { cue, useStage } from "@/components/stage/store";
import { turnWay, type Tone } from "@/components/stage/tones";

type Place = { pathname: string; hash: string };
type Change = { fromLocation?: Place; toLocation: Place; pathChanged: boolean };

/** The set each page stands on: the tone its route gives to PageScene. */
const SETS: [path: string, tone: Tone][] = [
  ["/create", "marigold"],
  ["/join", "rani"],
  ["/history", "indigo"],
];

function setAt({ pathname, hash }: Place): Tone {
  if (pathname === "/") return BEATS.find((beat) => beat.id === hash)?.tone ?? "peacock";
  return SETS.find(([path]) => pathname.startsWith(path))?.[1] ?? "peacock";
}

/** Home shows a different set in every beat; the others keep theirs. */
const setNow = (from: Place): Tone =>
  from.pathname === "/" ? BEATS[beatAt(cue.now)]!.tone : setAt(from);

/** Height of the page that is in the middle of the window: the axis it turns about. */
export function markAxis(which: "old" | "new") {
  const main = document.querySelector("main");
  if (!main) return;
  const y = window.innerHeight / 2 - main.getBoundingClientRect().top;
  document.documentElement.style.setProperty(`--axis-${which}`, `${Math.round(y)}px`);
}

/**
 * Going to another page turns the stage one notch. The old panels leave with the old set and
 * the new ones come in with the new, on the side the stage says. See "Between pages" in
 * scene.css. Browsers that cannot name the direction just change the page.
 */
export const pageTurn =
  typeof window !== "undefined" &&
  window.CSS?.supports?.("selector(:active-view-transition-type(a))")
    ? {
        types: ({ fromLocation, toLocation, pathChanged }: Change): string[] | false => {
          if (!fromLocation || !pathChanged) return false;
          if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
          markAxis("old");
          const from = setNow(fromLocation);
          const to = setAt(toLocation);
          if (from === to || useStage.getState().status !== "on") return ["turn-none"];
          return [turnWay(from, to) > 0 ? "turn-next" : "turn-back"];
        },
      }
    : undefined;
