import { TriangleAlert } from "lucide-react";

/** Something went wrong, in words. Addresses in it can be followed. */
export function Notice({ children, className = "" }: { children: string; className?: string }) {
  return (
    <p role="alert" className={`notice ${className}`}>
      <TriangleAlert aria-hidden className="mt-0.5 size-5 shrink-0" />
      <span className="min-w-0 [overflow-wrap:anywhere]">
        {children.split(/(https:\/\/\S+)/).map((part, i) =>
          i % 2 ? (
            <a key={i} href={part} target="_blank" rel="noopener noreferrer" className="link">
              {part}
            </a>
          ) : (
            part
          ),
        )}
      </span>
    </p>
  );
}
