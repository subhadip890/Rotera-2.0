import type { Seat } from "@/components/roundtable/Roundtable";

/** Where the camera stands. Every field is damped towards, never jumped to. */
export type TableView = {
  /** Degrees round the table. 0 looks at it from the front. */
  az?: number;
  /** Degrees above the table. */
  el?: number;
  zoom?: number;
  /** Seat to look at, and how far to go towards it (0 to 1). */
  focus?: number;
  pull?: number;
  /** Part of the canvas the table should fill: x, y, width, height as fractions. */
  frame?: [number, number, number, number];
  /** Pixels along the bottom that belong to the plaque. Names that fall there are hidden. */
  foot?: number;
};

export type TableProps = {
  seats: Seat[];
  currentSeat: number;
  showLabels?: boolean;
  idle?: boolean;
  view?: TableView;
  /** 0 is day, 1 is lamplight. */
  night?: number;
  /** How full the pot is, 0 to 1. Defaults to the share of seats that have paid. */
  fill?: number;
};
