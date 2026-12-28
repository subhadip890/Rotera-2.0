import { useEffect, useLayoutEffect, useState, type RefObject } from "react";
import { BEATS, beatAt, CURTAIN_UP, RUNTIME } from "@/components/stage/beats";
import { cue, useStage } from "@/components/stage/store";

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
const CALM = "(prefers-reduced-motion: reduce)";

/** The second each beat is about: the one picture it gets when motion is turned down. */
const STILL = [CURTAIN_UP, 13, 29.6, 34.5, 46, 56, 73, RUNTIME];

/** Scroll position, then the second of the story it stands for. */
type Key = [scroll: number, second: number];

function secondAt(keys: Key[], y: number) {
  let i = 0;
  while (i < keys.length - 2 && y >= keys[i + 1]![0]) i++;
  const [y0, t0] = keys[i]!;
  const [y1, t1] = keys[i + 1]!;
  const k = y1 > y0 ? Math.min(1, Math.max(0, (y - y0) / (y1 - y0))) : 1;
  return t0 + (t1 - t0) * k;
}

/**
 * Turns native scroll into the second of the story and hands it to the stage. A section with
 * data-from begins when its top crosses the middle of the window. React only hears about
 * whole beats, or small steps while it has to paint the table itself.
 */
export function useClock(root: RefObject<HTMLElement | null>, painted: boolean) {
  const [at, setAt] = useState({ beat: 0, second: CURTAIN_UP });

  useIsoLayoutEffect(() => {
    const story = root.current;
    if (!story) return;
    const calm = window.matchMedia(CALM);
    const sections = Array.from(story.querySelectorAll<HTMLElement>("[data-from]"));
    let keys: Key[] = [
      [0, CURTAIN_UP],
      [1, CURTAIN_UP],
    ];
    /** Where on the page the sheet starts to cover everything below the header, and its end. */
    let sheet: [from: number, end: number] = [Infinity, 0];

    const read = () => {
      const y = window.scrollY;
      const t = secondAt(keys, y);
      cue.hidden = y >= sheet[0] && y + window.innerHeight <= sheet[1];
      const beat = beatAt(t);
      const shown = calm.matches ? STILL[beat]! : t;
      cue.story = shown;
      const second = painted ? Math.round(shown * 2.5) / 2.5 : STILL[beat]!;
      setAt((old) => (old.beat === beat && old.second === second ? old : { beat, second }));
      if (!painted || calm.matches) return;
      const view = window.innerHeight;
      for (const el of sections) {
        const box = el.getBoundingClientRect();
        if (box.bottom > -view && box.top < view * 2)
          el.style.setProperty("--p", ((view - box.top - box.bottom) / 2 / view).toFixed(3));
      }
    };
    const measure = () => {
      const view = document.documentElement.clientHeight;
      const end = story.getBoundingClientRect().bottom + window.scrollY - view;
      keys = [
        [0, CURTAIN_UP],
        ...sections.map((el): Key => {
          const top = el.getBoundingClientRect().top + window.scrollY;
          return [top - view / 2, Number(el.dataset["from"])];
        }),
        [end, RUNTIME],
      ];
      const wallets = story.querySelector<HTMLElement>(".wallets")!;
      const { top, bottom } = wallets.getBoundingClientRect();
      const bar = parseFloat(getComputedStyle(wallets).scrollMarginTop);
      sheet = [top + window.scrollY - bar, bottom + window.scrollY];
      read();
    };

    measure();
    const size = new ResizeObserver(measure);
    size.observe(story);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", read, { passive: true });
    calm.addEventListener("change", read);
    return () => {
      size.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", read);
      calm.removeEventListener("change", read);
    };
  }, [root, painted]);

  useIsoLayoutEffect(
    () => () => {
      cue.story = null;
      cue.hidden = false;
    },
    [],
  );

  return at;
}

/** False once the real stage has faded in and the painted one can be taken down. */
export function usePainted() {
  const on = useStage((s) => s.status === "on");
  const [painted, setPainted] = useState(!on);
  useEffect(() => {
    const later = setTimeout(() => setPainted(!on), on ? 450 : 0);
    return () => clearTimeout(later);
  }, [on]);
  return painted || !on;
}
