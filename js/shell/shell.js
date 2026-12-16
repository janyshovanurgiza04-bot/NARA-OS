import { BookOpen, Briefcase, CheckSquare, Feather, Home, Languages, MoreHorizontal, Moon, Repeat2, ScanText, Settings, Sparkles, Target, TrendingUp, Wallet } from "../core/icons.js";
import { motion } from "../core/motion.js";
import { Link, usePathname } from "../core/router.js";
import { tag, useState } from "../core/dom.js";
import { Dialog } from "../ui/feedback.js";
import { cx, SPRING } from "../ui/kit.js";
import { WinkingFace } from "../ui/shapes.js";
import { useT } from "../i18n/index.js";
import { useAccount } from "./providers.js";
const MAIN = [
  ["today", Home], ["habits", Repeat2], ["tasks", CheckSquare], ["vision", Target], ["academy", Languages],
  ["deen", Moon], ["wealth", Wallet], ["projects", Briefcase], ["mentor", Sparkles],
];
const EXTRA = [["journal", Feather], ["lindmind", ScanText], ["knowledge", BookOpen], ["growth", TrendingUp]];
const MOBILE = ["today", "habits", "tasks", "academy"];

export function Shell({ children }) {
  const t = useT();
  const path = usePathname();
  const { account } = useAccount();
  const [more, setMore] = useState(false);
  const isActive = (k) => path === `/${k}`;
  const inBar = (k) => MOBILE.includes(k);
  const moreActive = !MOBILE.some(isActive);
  const link = (k, Icon, id) => (tag(Link, { key: k, href: `/${k}`, onClick: () => setMore(false), "aria-current": isActive(k) ? "page" : undefined, className: cx("relative flex min-h-11 items-center gap-3 rounded-full px-4 transition-colors", isActive(k) ? "font-semibold text-charcoal" : "text-muted hover:bg-sage/60 hover:text-text") },
    isActive(k) && tag(motion.span, { layoutId: id, transition: SPRING, className: "absolute inset-0 rounded-full bg-lime" }),
    tag(Icon, { size: 18, className: "relative shrink-0", "aria-hidden": true }),
    tag("span", { className: "relative min-w-0" }, t.nav[k])));
  const tab = "relative flex min-h-16 min-w-0 flex-1 flex-col items-center justify-center gap-1 text-xs transition-colors";
  const pill = tag(motion.span, { layoutId: "tab", transition: SPRING, className: "absolute inset-x-[14%] top-1.5 h-8 rounded-full bg-lime" });
  return (tag("div", { className: "min-h-dvh lg:pl-64" },
    tag("aside", { className: "fixed inset-y-0 left-0 hidden w-64 flex-col overflow-y-auto bg-surface px-3 py-6 lg:flex" },
      tag(Link, { href: "/today", className: "mb-6 flex items-center gap-2.5 px-3 font-display text-lg font-bold" },
        tag(WinkingFace, { className: "size-9 rounded-full bg-lime p-0.5" }),
        "NARA OS"),
      tag("nav", { "aria-label": t.nav.main, className: "flex flex-1 flex-col gap-0.5" },
        MAIN.map(([k, I]) => link(k, I, "side")),
        tag("p", { className: "px-4 pb-1 pt-5 text-sm text-muted" }, t.nav.extra),
        EXTRA.map(([k, I]) => link(k, I, "side")),
        tag("div", { className: "mt-auto pt-4" },
          tag(Link, { href: "/settings", "aria-current": isActive("settings") ? "page" : undefined, className: cx("flex min-h-12 items-center gap-3 rounded-full px-2 transition-colors", isActive("settings") ? "bg-lime font-semibold" : "hover:bg-sage/60") },
            tag("span", { className: "flex size-9 shrink-0 items-center justify-center rounded-full bg-sage font-semibold uppercase", "aria-hidden": true }, account.name.trim()[0] ?? tag(Settings, { size: 17 })),
            tag("span", { className: "min-w-0" },
              tag("span", { className: "block truncate" }, account.name || t.nav.settings),
              account.name && tag("span", { className: "block text-sm font-normal text-muted" }, t.nav.settings)))))),
    tag("main", { className: "mx-auto max-w-6xl px-4 pb-32 pt-[max(1.25rem,env(safe-area-inset-top))] sm:px-6 lg:px-10 lg:pb-12 lg:pt-10" },
      tag(motion.div, { key: path, initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 }, transition: { duration: 0.2 } }, children)),
    tag("nav", { "aria-label": t.nav.main, className: "fixed inset-x-0 bottom-0 z-40 flex rounded-t-card bg-surface px-1 pb-[env(safe-area-inset-bottom)] shadow-[0_-2px_16px_rgb(20_22_20/0.08)] lg:hidden" },
      MAIN.filter(([k]) => inBar(k)).map(([k, Icon]) => (tag(Link, { key: k, href: `/${k}`, "aria-current": isActive(k) ? "page" : undefined, className: cx(tab, isActive(k) ? "font-semibold text-charcoal" : "text-muted") },
        isActive(k) && pill,
        tag(Icon, { size: 20, className: "relative", "aria-hidden": true }),
        tag("span", { className: "relative max-w-full truncate" }, t.nav.short[k])))),
      tag("button", { type: "button", onClick: () => setMore(true), "aria-haspopup": "dialog", className: cx(tab, moreActive ? "font-semibold text-charcoal" : "text-muted") },
        moreActive && pill,
        tag(MoreHorizontal, { size: 20, className: "relative", "aria-hidden": true }),
        tag("span", { className: "relative" }, t.nav.more))),
    more && (tag(Dialog, { title: t.nav.main, onClose: () => setMore(false) },
      tag("div", { className: "grid grid-cols-2 gap-1" }, [...MAIN.filter(([k]) => !inBar(k)), ...EXTRA, ["settings", Settings]].map(([k, I]) => link(k, I, "more")))))));
}
