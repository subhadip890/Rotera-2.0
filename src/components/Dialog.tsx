import { useEffect, useRef, type ReactNode } from "react";
import { useLenis } from "lenis/react";

/** A native modal dialog: the browser keeps focus inside and closes it on Escape. */
export function Dialog({
  label,
  onClose,
  className = "",
  children,
}: {
  label: string;
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const lenis = useLenis();

  useEffect(() => dialog.current?.showModal(), []);
  // The page behind it stays where it is.
  useEffect(() => {
    lenis?.stop();
    return () => lenis?.start();
  }, [lenis]);

  return (
    <dialog
      ref={dialog}
      aria-label={label}
      onClose={onClose}
      data-lenis-prevent
      className={`dialog ${className}`}
    >
      {children}
    </dialog>
  );
}
