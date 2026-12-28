import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useRouterState,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type CSSProperties, type ReactNode } from "react";

import textFont from "@fontsource-variable/anek-latin/files/anek-latin-latin-wght-normal.woff2?url";
import titleFont from "@fontsource/shrikhand/files/shrikhand-latin-400-normal.woff2?url";
import appCss from "../styles.css?url";
import { captureException, initSentry } from "../lib/sentry";
import { initPostHog } from "../lib/posthog";
import { SiteHeader, SiteFooter } from "@/components/SiteChrome";
import { FeedbackWidget } from "@/components/feedback/FeedbackWidget";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { FilmPlayer } from "@/components/stage/film/FilmPlayer";
import { StageCanvas } from "@/components/stage/StageCanvas";
import { useStage } from "@/components/stage/store";
import { PageScene } from "@/components/world/PageScene";

function NotFoundComponent() {
  return (
    <PageScene
      tone="peacock"
      short
      picture={<EmptyTable404 />}
      title="Page not found"
      lead="The page you're looking for doesn't exist or has been moved."
    >
      <Link to="/" className="btn btn-pot">
        Go home
      </Link>
    </PageScene>
  );
}

/** 404 with the empty table standing in for the zero. */
function EmptyTable404() {
  const stools = Array.from({ length: 6 }, (_, i) => {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    return {
      x: Number((265 + Math.cos(a) * 82).toFixed(2)),
      y: Number((100 + Math.sin(a) * 82).toFixed(2)),
    };
  });
  return (
    <svg role="img" aria-label="404" viewBox="0 0 530 200" className="block w-full">
      <g
        fill="var(--marigold)"
        fontFamily="var(--font-display)"
        fontSize="170"
        textAnchor="middle"
        aria-hidden
      >
        <text x="85" y="158">
          4
        </text>
        <text x="438" y="158">
          4
        </text>
      </g>
      <g stroke="var(--kajal)" strokeWidth="4">
        {stools.map((s) => (
          <circle key={`${s.x}-${s.y}`} cx={s.x} cy={s.y} r="15" fill="var(--clay)" />
        ))}
        <circle cx="265" cy="100" r="58" fill="var(--rani)" />
        <circle cx="265" cy="100" r="43" fill="none" stroke="var(--marigold)" strokeWidth="5" />
        <circle cx="265" cy="100" r="22" fill="var(--whitewash)" />
      </g>
    </svg>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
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
        board="vermilion"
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
          "A fixed group, the same contribution each week, and one payout per cycle. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { property: "og:title", content: "Rotera — savings circles that run themselves" },
      { name: "twitter:title", content: "Rotera — savings circles that run themselves" },
      {
        property: "og:description",
        content:
          "A fixed group, the same contribution each week, and one payout per cycle. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
      {
        name: "twitter:description",
        content:
          "A fixed group, the same contribution each week, and one payout per cycle. Rotera keeps the circle you already trust and replaces the organizer with a contract on Stellar.",
      },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      // Asked for right away, so the first words are not set twice.
      ...[titleFont, textFont].map((href) => ({
        rel: "preload",
        as: "font",
        type: "font/woff2",
        href,
        crossOrigin: "anonymous" as const,
      })),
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

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const film = useStage((s) => s.film !== null);
  // Old and new page need names of their own to leave and arrive separately.
  const page = useRouterState({
    select: (s) => s.matches[s.matches.length - 1]?.routeId.replace(/\W+/g, "-") ?? "",
  });

  useEffect(() => {
    initSentry();
    initPostHog();
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <StageCanvas />
      {/* While the film plays it has the stage to itself. */}
      <div inert={film} className={film ? "invisible opacity-0" : undefined}>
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
        <FeedbackWidget />
      </div>
      <FilmPlayer />
    </QueryClientProvider>
  );
}
