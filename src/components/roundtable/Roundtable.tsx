import { useRef } from "react";
import type { SeatStatus } from "@/lib/rotera";
import { useTable } from "@/components/stage/store";
import { describeTable } from "@/components/world/describe";
import { TableSvg } from "@/components/world/TableSvg";

export type Seat = {
  id: string;
  name: string;
  status: SeatStatus;
};

type Props = {
  seats: Seat[];
  currentSeat: number;
  size?: number;
  idle?: boolean;
  showLabels?: boolean;
  className?: string;
  caption?: string;
};

/**
 * The table of the page. It holds a place for the one on the stage and tells it what is true;
 * the painted table stands in until the real one is up.
 */
export function Roundtable({
  seats,
  currentSeat,
  size = 320,
  idle = true,
  showLabels = true,
  className = "",
  caption,
}: Props) {
  const slot = useRef<HTMLDivElement>(null);
  const table = { seats, currentSeat, showLabels, idle };
  useTable(table, slot);
  return (
    <figure className={`roundtable ${className}`}>
      <div
        ref={slot}
        role="img"
        aria-label={describeTable(seats, currentSeat)}
        className="roundtable-slot"
      >
        <TableSvg {...table} className="painted" style={{ width: size }} />
      </div>
      {caption && <figcaption className="plaque num">{caption}</figcaption>}
    </figure>
  );
}
