import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { WalletButton } from "@/components/wallet/WalletButton";
import { truncate } from "@/lib/rotera";

const CONTRACT_ID = import.meta.env.VITE_SOROBAN_CONTRACT_ID || "";

const LINKS = [
  { to: "/circle", label: "My circle" },
  { to: "/history", label: "History" },
  { to: "/create", label: "Start a circle" },
] as const;

function PotMark() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className="size-9 shrink-0">
      <path d="M10 8.5a3 2 0 0 1 6-1a3 2 0 0 1 6 1V11H10Z" fill="#ffc531" />
      <path d="M8 9.5H24L21.5 13C28 15.5 28 25.5 21 29H11C4 25.5 4 15.5 10.5 13Z" fill="#e0632f" />
      <path
        d="M5.8 20.5L9 16.8L12.5 20.5L16 16.8L19.5 20.5L23 16.8L26.2 20.5V23H5.8Z"
        fill="#fffefb"
      />
      <rect x="7" y="8.5" width="18" height="3.4" rx="1.7" fill="#f9ae1f" />
    </svg>
  );
}

export function SiteHeader() {
  const [open, setOpen] = useState(false);
  const header = useRef<HTMLElement>(null);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      toggle.current?.focus();
    };
    const onPress = (e: PointerEvent) => {
      if (!header.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPress);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPress);
    };
  }, [open]);

  return (
    <header ref={header} className="site-header">
      <div className="flex h-16 items-center gap-2 px-(--gutter) sm:gap-4">
        <Link to="/" className="flex min-h-11 items-center gap-2" onClick={() => setOpen(false)}>
          <PotMark />
          <span className="font-display text-2xl leading-none text-marigold max-[349px]:sr-only">
            Rotera
          </span>
        </Link>
        <nav aria-label="Main" className="ml-auto hidden shrink-0 items-center gap-1 md:flex">
          {LINKS.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="nav-link"
              activeProps={{ className: "nav-link-on" }}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto min-w-0 md:ml-1">
          <WalletButton />
        </div>
        <button
          ref={toggle}
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="site-menu"
          aria-label={open ? "Close menu" : "Open menu"}
          className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-whitewash/40 md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
          >
            <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
        </button>
      </div>
      <svg aria-hidden className="site-valance">
        <defs>
          <pattern id="valance" width="88" height="16" patternUnits="userSpaceOnUse">
            <path d="M0 0H22V4A11 11 0 0 1 0 4Z" fill="#f9ae1f" />
            <path d="M22 0H44V4A11 11 0 0 1 22 4Z" fill="#d11f66" />
            <path d="M44 0H66V4A11 11 0 0 1 44 4Z" fill="#fffefb" />
            <path d="M66 0H88V4A11 11 0 0 1 66 4Z" fill="#23894d" />
            <path
              d="M0 4A11 11 0 0 0 22 4A11 11 0 0 0 44 4A11 11 0 0 0 66 4A11 11 0 0 0 88 4"
              fill="none"
              stroke="#1c1226"
              strokeWidth="2"
            />
          </pattern>
        </defs>
        <rect width="100%" height="16" fill="url(#valance)" />
      </svg>
      <nav id="site-menu" aria-label="Main" hidden={!open} className="site-menu md:hidden">
        <ul>
          {LINKS.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-center font-display text-3xl"
                activeProps={{ className: "text-marigold" }}
              >
                {l.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

export function SiteFooter() {
  const displayContract = CONTRACT_ID.length > 10 ? truncate(CONTRACT_ID) : CONTRACT_ID;

  return (
    <footer data-tone="peacock" className="site-footer relative z-1 bg-kajal text-whitewash">
      <div className="footer-row flex flex-col gap-4 pb-24 pt-10 sm:flex-row sm:items-center sm:justify-between sm:pb-10">
        <div className="flex items-center gap-3">
          <PotMark />
          <p>Rotera — savings circles that run themselves.</p>
        </div>
        <p className="num text-[0.9375rem] text-on-ground-soft">
          Stellar testnet · contract {displayContract}
        </p>
      </div>
    </footer>
  );
}
