import { forwardRef } from "react";
import { clip } from "./dolls/layout";
import type { TableProps } from "./types";

export function Mark({ status }: { status: "paid" | "waiting" | "late" }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className="seat-mark" data-status={status}>
      <circle cx="8" cy="8" r="7.5" />
      {status === "paid" && <path d="M4.4 8.3l2.5 2.5 4.8-5.2" />}
      {status === "late" && <path d="M8 3.8v5M8 11.9v.1" />}
      {status === "waiting" && <path d="M5 8h6" />}
    </svg>
  );
}

/** Name plates. The 3D table moves them itself, every frame, without React. */
export const SeatLabels = forwardRef<
  HTMLDivElement,
  Pick<TableProps, "seats" | "currentSeat" | "showLabels">
>(function SeatLabels({ seats, currentSeat, showLabels }, ref) {
  return (
    <div ref={ref} aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      {showLabels &&
        seats.map((seat, i) => (
          <span key={seat.id} className="seat-label" data-turn={i === currentSeat || undefined}>
            <Mark status={seat.status} />
            <span className="seat-full">{clip(seat.name, 14)}</span>
            <span className="seat-short num">{i + 1}</span>
          </span>
        ))}
    </div>
  );
});
