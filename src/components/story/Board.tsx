import type { ReactNode } from "react";
import type { Tone } from "@/components/stage/tones";

/** A painted signboard on two ropes. The ropes run up out of the picture. */
export function Board({
  tone,
  className = "",
  children,
}: {
  tone: Tone;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div data-tone={tone} className={`board ${className}`}>
      <span aria-hidden className="board-rope" />
      <span aria-hidden className="board-rope" />
      <span aria-hidden className="board-side" />
      <div className="board-face">{children}</div>
      <span aria-hidden className="board-knot" />
      <span aria-hidden className="board-knot" />
    </div>
  );
}
