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

function parseRoute(hash: string): Route {
  const [page, id] = hash.replace(/^#\/?/, "").split("/");
  if (page === "workout" || page === "library" || page === "data") return { page };
  if ((page === "program" || page === "history") && id) return { page, id };
  return { page: "home" };
}

export const router = {
  get route(): Route {
    subscribe();
    return parseRoute(location.hash);
  },
};

export function routeHref(route: Route): string {
  if (route.page === "home") return "#/";
  return "id" in route ? `#/${route.page}/${route.id}` : `#/${route.page}`;
}

export function goTo(route: Route): void {
  location.hash = routeHref(route);
}
