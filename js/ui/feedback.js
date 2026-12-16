import { X } from "../core/icons.js";
import { tag, createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "../core/dom.js";
import { useT } from "../i18n/index.js";
import { errorKind } from "../lib/data.js";
import { Button, cx, IconButton } from "./kit.js";

export function Dialog({ title, onClose, children }) {
  const ref = useRef(null);
  const t = useT();
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog.open)
      dialog.showModal();
    return () => dialog.close();
  }, []);
  return (tag("dialog", { ref: ref, "aria-label": title, onCancel: (e) => { e.preventDefault(); onClose(); }, onMouseDown: (e) => e.target === ref.current && onClose(), className: "dialog-in m-auto max-h-[92dvh] w-[min(34rem,calc(100vw-1.5rem))] overflow-y-auto rounded-card bg-surface p-0 text-text" },
    tag("div", { className: "p-5 sm:p-6" },
      tag("div", { className: "mb-4 flex items-start justify-between gap-4" },
        tag("h2", { className: "font-display text-lg font-semibold" }, title),
        tag(IconButton, { icon: X, label: t.common.close, onClick: onClose, className: "-mr-2 -mt-1" })),
      children)));
}
const Ctx = createContext(null);
export const useFeedback = () => useContext(Ctx);

export function FeedbackProvider({ children }) {
  const t = useT();
  const [message, setMessage] = useState(null);
  const [ask, setAsk] = useState(null);
  useEffect(() => {
    if (!message)
      return;
    const timer = setTimeout(() => setMessage(null), message.tone === "error" ? 6000 : 2500);
    return () => clearTimeout(timer);
  }, [message]);
  const toast = useCallback((text, tone = "ok") => setMessage({ text, tone, id: Date.now() }), []);
  const confirm = useCallback((q) => new Promise((resolve) => setAsk({ ...q, resolve })), []);
  const value = useMemo(() => ({
    toast,
    confirm,
    confirmRemove: (name) => confirm({ title: t.common.confirmTitle, body: t.common.confirmBody(name), action: t.common.remove }),
    run: async (action, success) => {
      try {
        await action();
        if (success)
          toast(success);
        return true;
      }
      catch (error) {
        toast(t.errors[errorKind(error)], "error");
        return false;
      }
    },
  }), [toast, confirm, t]);
  const answer = (ok) => { ask?.resolve(ok); setAsk(null); };
  return (tag(Ctx.Provider, { value: value },
    children,
    ask && (tag(Dialog, { title: ask.title, onClose: () => answer(false) },
      tag("p", { className: "mb-6 text-muted" }, ask.body),
      tag("div", { className: "flex justify-end gap-2" },
        tag(Button, { onClick: () => answer(false), autoFocus: true }, t.common.cancel),
        tag(Button, { variant: "danger", onClick: () => answer(true) }, ask.action)))),
    tag("div", { "aria-live": "polite", className: "pointer-events-none fixed inset-x-0 bottom-20 z-50 flex justify-center px-4 lg:bottom-8" }, message && (tag("div", { key: message.id, popover: "manual", ref: (el) => { if (el && !el.matches(":popover-open"))
        el.showPopover(); }, className: cx("dialog-in pointer-events-none fixed inset-x-0 bottom-24 top-auto m-auto w-fit max-w-[calc(100vw-2rem)] rounded-full px-5 py-3 font-semibold lg:bottom-8", message.tone === "error" ? "bg-coral text-charcoal" : "bg-charcoal text-white") }, message.text)))));
}
