/** The six painted sets, in the order the story visits them. They stand in a ring round the table. */
export const TONES = ["peacock", "rani", "marigold", "vermilion", "leaf", "indigo"] as const;
export type Tone = (typeof TONES)[number];

/** Wall and floor paint. The same colours as --ground and --ground-deep in styles.css. */
export const PAINT: Record<Tone, { wall: string; floor: string }> = {
  peacock: { wall: "#0b5a63", floor: "#07434a" },
  rani: { wall: "#c2185b", floor: "#9b0f46" },
  marigold: { wall: "#f9ae1f", floor: "#e8930a" },
  vermilion: { wall: "#b8330f", floor: "#8f240a" },
  leaf: { wall: "#1c7440", floor: "#125a2f" },
  indigo: { wall: "#25246e", floor: "#191850" },
};

/** Which way the stage turns between two sets: 1 brings the next one in from the right. */
export const turnWay = (from: Tone, to: Tone): 1 | -1 =>
  (TONES.indexOf(to) - TONES.indexOf(from) + TONES.length) % TONES.length <= 3 ? 1 : -1;
