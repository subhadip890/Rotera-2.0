import type { ReactNode } from "react";
import { useSet } from "@/components/stage/store";
import type { Tone } from "@/components/stage/tones";

type Props = {
  /** The set behind the page. */
  tone: Tone;
  title: ReactNode;
  lead?: ReactNode;
  /** Next to the title, e.g. a link or a circle picker. */
  action?: ReactNode;
  /** The page's table. It takes one side of a wide screen, and the top of a phone. */
  table?: ReactNode;
  /** The side of a wide screen the table takes. */
  side?: "left" | "right";
  /** The page says little: all of it goes on one card, level with the table. */
  short?: boolean;
  children: ReactNode;
};

/** People name their circle whatever they like. A long name gets smaller letters. */
const isLong = (title: ReactNode) => typeof title === "string" && title.length > 30;

/** Every inner page: its set, its table, and the words in front of them. */
export function PageScene({
  tone,
  title,
  lead,
  action,
  table,
  side = "right",
  short,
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
      <div data-tone="kajal" className="scene-sheet">
        <div className="scene-words">
          <div className="scene-head">
            <div className="min-w-0">
              <h1 className="scene-title" data-long={isLong(title) || undefined}>
                {title}
              </h1>
              {lead && <p className="scene-lead">{lead}</p>}
            </div>
            {action}
            {short && <div className="scene-body">{children}</div>}
          </div>
          {!short && <div className="scene-body">{children}</div>}
        </div>
      </div>
      {table && <div className="scene-stage">{table}</div>}
    </div>
  );
}
