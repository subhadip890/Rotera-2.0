import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  type ErrorComponentProps,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { ReactLenis, useLenis } from "lenis/react";
import { useEffect, type CSSProperties, type ReactNode } from "react";

import textFont from "@fontsource-variable/anek-latin/files/anek-latin-latin-wght-normal.woff2?url";
import appCss from "../styles.css?url";
import { captureException, initSentry } from "../lib/sentry";
import { initPostHog } from "../lib/posthog";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { useRotera } from "@/store/useRotera";
import { StageCanvas } from "@/components/stage/StageCanvas";
import { PageScene } from "@/components/world/PageScene";

function NotFoundComponent() {
  return (
    <PageScene tone="peacock" short title="Page not found" lead="There is nothing at this address.">
      <Link to="/" className="btn btn-pot">
        Go home
      </Link>
    </PageScene>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    captureException(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  // The stage went down with the page, so this one paints its own ground whatever happened before.
  return (
    <div data-tone="indigo" className="grid min-h-dvh grid-cols-[minmax(0,1fr)] bg-ground">
      <PageScene
        tone="indigo"
        short
        title="This page didn't load"
        lead="Something went wrong on our end. You can try refreshing or head back home."
      >
        <div className="flex flex-wrap justify-center gap-3">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="btn btn-pot"
          >
            Try again
          </button>
          <a href="/" className="btn btn-line">
            Go home
          </a>
        </div>
      </PageScene>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { name: "theme-color", content: "#0b5a63" },
      { title: "Rotera — savings circles that run themselves" },
      {
        name: "description",
        content:
          "A fixed group, the same contribution each cycle, and one payout per turn. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Rotera — savings circles that run themselves" },
      { name: "twitter:title", content: "Rotera — savings circles that run themselves" },
      {
        property: "og:description",
        content:
          "A fixed group, the same contribution each cycle, and one payout per turn. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
      {
        name: "twitter:description",
        content:
          "A fixed group, the same contribution each cycle, and one payout per turn. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Asked for right away, so the first words are not set twice.
      { rel: "preload", as: "font", type: "font/woff2", href: textFont, crossOrigin: "anonymous" },
      { rel: "icon", href: "/favicon.svg?v=rotera", type: "image/svg+xml" },
      { rel: "shortcut icon", href: "/favicon.ico?v=rotera" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

const SMOOTH = {
  anchors: true,
  allowNestedScroll: true,
  stopInertiaOnNavigate: true,
  lerp: 0.12,
};

/** The router moves the page itself on navigation. A glide still going on would pull it back. */
function StopGlide() {
  const router = useRouter();
  const lenis = useLenis();
  useEffect(() => router.subscribe("onRendered", () => lenis?.reset()), [router, lenis]);
  return null;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  // Old and new page need names of their own to leave and arrive separately.
  const page = useRouterState({
    select: (s) => s.matches[s.matches.length - 1]?.routeId.replace(/\W+/g, "-") ?? "",
  });

  useEffect(() => {
    initSentry();
    initPostHog();
    const { restore, followAccount } = useRotera.getState();
    restore();
    // The wallet's own window takes the focus, so it comes back after a switch.
    const follow = () => void followAccount();
    follow();
    window.addEventListener("focus", follow);
    return () => window.removeEventListener("focus", follow);
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <ReactLenis root options={SMOOTH} />
      <StopGlide />
      <StageCanvas />
      <div className="flex min-h-dvh flex-col">
        <SiteHeader />
        <main
          className="page grid flex-1 grid-cols-[minmax(0,1fr)]"
          style={{ "--page": `page${page}` } as CSSProperties}
        >
          {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
          <ErrorBoundary>
            <Outlet />
          </ErrorBoundary>
        </main>
        <SiteFooter />
      </div>
    </QueryClientProvider>
  );
}
