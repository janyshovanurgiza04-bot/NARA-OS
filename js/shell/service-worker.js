import { useEffect } from "../core/dom.js";
let deferred = null;
const listeners = new Set();
const emit = () => listeners.forEach((l) => l());

export const installStore = {
  subscribe: (l) => { listeners.add(l); return () => { listeners.delete(l); }; },
  get: () => deferred,
  async prompt() {
    await deferred?.prompt();
    deferred = null;
    emit();
  },
};

export function ServiceWorker() {
  useEffect(() => {
    const onPrompt = (e) => { e.preventDefault(); deferred = e; emit(); };
    const onInstalled = () => { deferred = null; emit(); };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator)
      navigator.serviceWorker.register("./sw.js").catch((e) => console.error("Service worker failed", e));
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}
