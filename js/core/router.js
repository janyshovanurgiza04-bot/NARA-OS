/** Screens live after the "#" in the address (index.html#/tasks?tab=all), so any static host can serve them. */
import { tag, useSyncExternalStore } from "./dom.js";

const listeners = new Set();
const read = () => (location.hash.startsWith("#/") ? location.hash.slice(1) : "/today");
let current = read();
const refresh = (top) => {
  const before = current.split("?")[0];
  current = read();
  if (top && current.split("?")[0] !== before) scrollTo(0, 0);
  listeners.forEach((l) => l());
};
let clicked = false; // going back keeps the place on the page; following a link starts at the top
addEventListener("click", () => { clicked = true; setTimeout(() => { clicked = false; }, 100); }, true);
addEventListener("hashchange", () => refresh(clicked));

const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
export const useLocation = () => useSyncExternalStore(subscribe, () => current);
export const usePathname = () => useLocation().split("?")[0];
export const useSearchParams = () => new URLSearchParams(useLocation().split("?")[1] ?? "");
export function navigate(to) { history.pushState(null, "", `#${to}`); refresh(false); }
export const Link = ({ href, ...props }) => tag("a", { href: `#${href}`, ...props });
