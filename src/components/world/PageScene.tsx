import type { ReactNode } from "react";
import { useSet } from "@/components/stage/store";
import type { Tone } from "@/components/stage/tones";
import { Board } from "@/components/story/Board";
import { PrintedBorder } from "./PrintedBorder";

export type { Tone };

type Props = {
  /** The set behind the page. */
  tone: Tone;
  /** Paint of the signboard the title hangs on, and of the whole sheet on a phone. */
  board?: Tone;
  title: ReactNode;
  lead?: ReactNode;
  /** Sits on the signboard with the title, e.g. a link or a circle picker. */
  action?: ReactNode;
  /** The page's table. It takes one side of a wide screen, and the top of a phone. */
  table?: ReactNode;
  /** The side of a wide screen the table takes. */
  side?: "left" | "right";
  /** The page says little: all of it goes on the signboard, level with the table. */
  short?: boolean;
  /** Painted on the signboard above the title. */
  picture?: ReactNode;
  children: ReactNode;
};

/** The board always stands out from the set it hangs in front of. */
const BOARD: Record<Tone, Tone> = {
  peacock: "indigo",
  rani: "peacock",
  marigold: "indigo",
  vermilion: "peacock",
  leaf: "rani",
  indigo: "marigold",
};

/** People name their circle whatever they like. A long name gets smaller letters. */
const isLong = (title: ReactNode) => typeof title === "string" && title.length > 30;

/** Every inner page: its set, its table, and the words in front of them. */
export function PageScene({
  tone,
  board = BOARD[tone],
  title,
  lead,
  action,
  table,
  side = "right",
  short,
  picture,
  children,
}: Props) {
  useSet(tone);
  return (
    <div
      data-tone={tone}
      data-table={table ? side : undefined}
      data-short={short || undefined}
      className="scene"
    >
      <div aria-hidden className="scene-ground painted" />
      <div data-tone={board} className="scene-sheet">
        {table && <PrintedBorder className="scene-edge" />}
        <div className="scene-words">
          <Board tone={board} className="scene-head">
            {picture && <div className="scene-picture">{picture}</div>}
            <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <div className="min-w-0 max-w-3xl">
                <h1 className="scene-title" data-long={isLong(title) || undefined}>
                  {title}
                </h1>
                {lead && <div className="scene-lead">{lead}</div>}
              </div>
              {action}
            </div>
            {short && <div className="scene-body">{children}</div>}
          </Board>
          {!short && <div className="scene-body">{children}</div>}
        </div>
      </div>
      {table && <div className="scene-stage">{table}</div>}
      <PrintedBorder className="scene-end" />
    </div>
  );
}
