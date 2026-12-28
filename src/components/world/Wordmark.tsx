import { GLYPHS } from "./glyphs";

/** The name, drawn from the same outlines as the wooden letters on the stage. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="-30 -670 3620 690" role="img" aria-label="Rotera" className={className}>
      {GLYPHS.map(({ x, d }) => (
        <path key={x} transform={`translate(${x} 0) scale(1 -1)`} d={d} fill="currentColor" />
      ))}
    </svg>
  );
}
