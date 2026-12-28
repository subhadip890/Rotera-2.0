/** Product analytics. Without a key nothing is downloaded and nothing is sent. */
const KEY = import.meta.env.VITE_POSTHOG_KEY;
const HOST = import.meta.env.VITE_POSTHOG_HOST || "https://us.i.posthog.com";

const load = () => import("posthog-js").then((m) => m.default);
let posthog: ReturnType<typeof load> | undefined;

export function initPostHog() {
  if (!KEY || posthog) return;
  posthog = load().then((client) => {
    client.init(KEY, { api_host: HOST, autocapture: true, capture_pageview: true });
    return client;
  });
}

export function trackEvent(name: string, properties?: Record<string, unknown>) {
  void posthog?.then((client) => client.capture(name, properties));
}

export function identifyUser(walletAddress: string) {
  void posthog?.then((client) => client.identify(walletAddress));
}
