import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { markAxis, pageTurn } from "./components/world/turn";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    ...(pageTurn && { defaultViewTransition: pageTurn }),
  });

  if (pageTurn) router.subscribe("onRendered", () => markAxis("new"));

  return router;
};
