/** Error reports. Without a DSN nothing is downloaded and errors only go to the console. */
import { WalletCancelled } from "@/lib/wallet";

const DSN = import.meta.env.VITE_SENTRY_DSN;

let sentry: Promise<typeof import("@sentry/react")> | undefined;

export function initSentry() {
  if (!DSN || sentry) return;
  sentry = import("@sentry/react").then((client) => {
    client.init({
      dsn: DSN,
      integrations: [client.browserTracingIntegration()],
      tracesSampleRate: 0.2,
    });
    return client;
  });
}

export function captureException(error: unknown, context: Record<string, unknown> = {}) {
  // Somebody changing their mind is not an error.
  if (error instanceof WalletCancelled) return;
  if (sentry) void sentry.then((client) => client.captureException(error, { extra: context }));
  else console.error(error, context);
}
