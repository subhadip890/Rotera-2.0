import { useId } from "react";

/** A block-printed band. Colours come from the surrounding data-tone. */
export function PrintedBorder({ className = "" }: { className?: string }) {
  const id = useId();
  return (
    <svg aria-hidden className={`block h-10 w-full ${className}`}>
      <defs>
        <pattern id={id} width="64" height="40" patternUnits="userSpaceOnUse">
          <rect width="64" height="40" fill="var(--kajal)" />
          <path d="M0 40 L16 12 L32 40 L48 12 L64 40 Z" fill="var(--marigold)" />
          <circle cx="32" cy="12" r="5" fill="var(--rani)" />
          <circle cx="0" cy="12" r="5" fill="var(--whitewash)" />
          <circle cx="64" cy="12" r="5" fill="var(--whitewash)" />
          <circle cx="16" cy="29" r="3.5" fill="var(--kajal)" />
          <circle cx="48" cy="29" r="3.5" fill="var(--kajal)" />
          <rect width="64" height="3" fill="var(--marigold)" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
