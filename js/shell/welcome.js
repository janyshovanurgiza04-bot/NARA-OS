import { motion } from "../core/motion.js";
import { tag, useState } from "../core/dom.js";
import { useFeedback } from "../ui/feedback.js";
import { SPRING } from "../ui/kit.js";
import { Shapes, WinkingFace } from "../ui/shapes.js";
import { useT } from "../i18n/index.js";
import { useAccount } from "./providers.js";

/** Shown once. A failed save never locks anyone out; it would only show the screen again next time. */
export function WelcomeGate({ children }) {
  const t = useT();
  const { account, savePreferences } = useAccount();
  const { run } = useFeedback();
  const [started, setStarted] = useState(false);
  if (account.onboarded || started)
    return children;
  const start = async () => {
    await run(() => savePreferences({ onboarded_at: new Date().toISOString() }));
    setStarted(true);
  };
  return (tag("main", { className: "relative flex min-h-dvh flex-col items-center justify-center overflow-hidden bg-lime px-6 py-12 text-center" },
    tag(Shapes, null),
    tag(motion.div, { initial: { scale: 0.6, rotate: -12 }, animate: { scale: 1, rotate: 0 }, transition: { type: "spring", stiffness: 160, damping: 11 } },
      tag(WinkingFace, { className: "size-44 sm:size-52" })),
    tag("p", { className: "relative mt-8 font-display text-lg font-bold" }, "NARA OS"),
    tag("h1", { className: "relative mt-3 max-w-md font-display text-4xl font-extrabold leading-tight sm:text-5xl" }, t.welcome.title),
    tag("p", { className: "relative mt-4 max-w-xs text-lg" }, t.welcome.body),
    tag(motion.button, { type: "button", onClick: start, whileTap: { scale: 0.94 }, whileHover: { scale: 1.03 }, transition: SPRING, className: "relative mt-10 min-h-16 w-full max-w-xs rounded-full bg-charcoal font-display text-lg font-semibold text-white" }, t.welcome.start)));
}
