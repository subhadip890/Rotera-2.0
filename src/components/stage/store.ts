import { useLayoutEffect, type RefObject } from "react";
import { create } from "zustand";
import type { TableProps } from "@/components/world/types";
import type { Tone } from "./tones";

/** "loading" until the first 3D frame is up. "off" when this visit gets the painted fallback. */
export type StageStatus = "loading" | "on" | "off";

type StageState = {
  status: StageStatus;
  /** Which set stands behind the page. */
  tone: Tone;
  /** What the page has on its table. */
  table: TableProps | null;
  /** The box on the page that table should fill. */
  slot: HTMLElement | null;
  /** Whose names stand on the table: the page's own circle, or the example circle of the story. */
  act: "live" | "story";
  /** Set while the film plays over the page. */
  film: { playing: boolean; sound: boolean } | null;
};

/** What the page asks of the stage. Presentation only: nothing here knows about the contract. */
export const useStage = create<StageState>(() => ({
  status: "loading",
  tone: "peacock",
  table: null,
  slot: null,
  act: "live",
  film: null,
}));

/** Read on every frame, so it stays outside React. */
export const cue = {
  /** Seconds into the story, from scroll. Null on every page but home. */
  story: null as number | null,
  /** A sheet of the page lies over the whole stage, so there is nothing to draw. */
  hidden: false,
  /** Seconds into the film while it plays. */
  film: 0,
  /** The second of the story on screen right now. The picture follows scroll a little softly. */
  now: 6,
};

const useIsoLayoutEffect = typeof window === "undefined" ? () => {} : useLayoutEffect;

/** Turns the stage to a set for as long as the page is up. */
export function useSet(tone: Tone) {
  useIsoLayoutEffect(() => {
    useStage.setState({ tone });
  }, [tone]);
}

/** Puts a table on the stage, inside the given box. */
export function useTable(table: TableProps, slot: RefObject<HTMLElement | null>) {
  useIsoLayoutEffect(() => {
    useStage.setState({ table, slot: slot.current });
  });
  useIsoLayoutEffect(() => {
    const own = slot.current;
    return () => {
      if (useStage.getState().slot === own) useStage.setState({ table: null, slot: null });
    };
  }, [slot]);
}
