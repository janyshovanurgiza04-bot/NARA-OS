import { tag, createContext, useContext, useEffect } from "../core/dom.js";
import { MESSAGES, toLocale } from "./locales.js";

export { LOCALES } from "./locales.js";

const Ctx = createContext({ t: MESSAGES.ky, locale: "ky" });

export function I18nProvider({ locale: saved, children }) {
  const locale = toLocale(saved);
  useEffect(() => { document.documentElement.lang = locale; }, [locale]);
  return tag(Ctx.Provider, { value: VALUES[locale] }, children);
}
const VALUES = Object.fromEntries(Object.entries(MESSAGES).map(([locale, t]) => [locale, { locale, t }]));
export const useT = () => useContext(Ctx).t;
export const useLocale = () => useContext(Ctx);
