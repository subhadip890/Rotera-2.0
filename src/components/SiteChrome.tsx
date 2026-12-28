import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { WalletButton } from "@/components/wallet/WalletButton";
import { ExplorerLink } from "@/components/circle/ExplorerLink";
import { Wordmark } from "@/components/world/Wordmark";
import { FeedbackWidget } from "@/components/feedback/FeedbackWidget";
import { CONTRACT_ID } from "@/lib/network";
import { hasSupabase } from "@/lib/supabase";

const LINKS = [
  { to: "/circle", label: "My circle" },
  { to: "/history", label: "Record" },
  { to: "/create", label: "Start a circle" },
] as const;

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
          <Wordmark className="h-5.5 text-marigold" />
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
          className="grid size-11 shrink-0 place-items-center rounded-xl border border-whitewash/25 md:hidden"
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden
            className="size-6"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          >
            <path d={open ? "M6 6l12 12M18 6L6 18" : "M4 7h16M4 12h16M4 17h16"} />
          </svg>
        </button>
      </div>
      <nav id="site-menu" aria-label="Main" hidden={!open} className="site-menu md:hidden">
        <ul>
          {LINKS.map((l) => (
            <li key={l.to}>
              <Link
                to={l.to}
                onClick={() => setOpen(false)}
                className="flex min-h-14 items-center text-xl font-semibold"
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
  return (
    <footer data-tone="kajal" className="site-footer relative z-1 bg-kajal text-whitewash">
      <div className="footer-row flex flex-col gap-x-10 gap-y-3 py-8 text-[0.9375rem] text-on-ground-soft items-start sm:flex-row sm:items-center">
        <p>Savings circles that run themselves.</p>
        <p className="sm:ml-auto">
          Stellar testnet · contract <ExplorerLink kind="contract" id={CONTRACT_ID} />
        </p>
        <a
          href="https://github.com/subhadip890/Rotera-2.0"
          target="_blank"
          rel="noopener noreferrer"
          className="link"
        >
          Source code
        </a>
        {hasSupabase && <FeedbackWidget />}
      </div>
    </footer>
  );
}
