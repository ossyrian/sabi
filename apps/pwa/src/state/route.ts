import { createSubscriber } from "svelte/reactivity";

export type Route =
  | { readonly page: "home" }
  | { readonly page: "workout" }
  | { readonly page: "library" }
  | { readonly page: "data" }
  | { readonly page: "program"; readonly id: string }
  | { readonly page: "history"; readonly id: string };

const subscribe = createSubscriber((update) => {
  addEventListener("hashchange", update);
  return () => {
    removeEventListener("hashchange", update);
  };
});

const PLAIN_PAGES = ["workout", "library", "data"] as const;
const DETAIL_PAGES = ["program", "history"] as const;

function parseRoute(hash: string): Route {
  const [name, ...ids] = hash.replace(/^#\/?/, "").split("/");
  const [route = { page: "home" }] = [
    ...PLAIN_PAGES.map((page) => ({ page })),
    ...ids.filter(Boolean).flatMap((id) => DETAIL_PAGES.map((page) => ({ page, id }))),
  ].filter(({ page }) => page === name);
  return route;
}

export const router = {
  get route(): Route {
    subscribe();
    return parseRoute(location.hash);
  },
};

function routePath(route: Route): string {
  return "id" in route ? `${route.page}/${route.id}` : route.page;
}

export function routeHref(route: Route): string {
  return route.page === "home" ? "#/" : `#/${routePath(route)}`;
}

export function goTo(route: Route): void {
  location.hash = routeHref(route);
}
