import { Pencil, Trash2 } from "../core/icons.js";
import { motion } from "../core/motion.js";
import { navigate, usePathname, useSearchParams } from "../core/router.js";
import { tag, Fragment, useId, useState } from "../core/dom.js";
import { useT } from "../i18n/index.js";
import { errorKind } from "../lib/data.js";

export const cx = (...parts) => parts.filter(Boolean).join(" ");

/** A quick spring on press, shared by everything that can be tapped. */
export const SPRING = { type: "spring", stiffness: 520, damping: 22 };

const VARIANTS = {
  primary: "bg-lime text-charcoal hover:bg-fresh font-semibold",
  dark: "bg-charcoal text-white hover:bg-charcoal/85 font-semibold",
  secondary: "border border-line-strong bg-surface text-text hover:border-charcoal",
  ghost: "text-muted hover:text-text",
  danger: "border border-danger/60 text-danger hover:border-danger",
};
export function Button({ variant = "secondary", small, icon: Icon, busy, className, children, ...rest }) {
  return (tag(motion.button, { whileTap: { scale: 0.94 }, transition: SPRING, type: "button", ...rest, disabled: rest.disabled || busy, "aria-busy": busy, className: cx("inline-flex items-center justify-center gap-2 rounded-full transition-colors disabled:opacity-50", small ? "min-h-9 px-4 text-sm" : "min-h-11 px-5", VARIANTS[variant], className) },
    Icon && tag(Icon, { size: small ? 15 : 17, "aria-hidden": true }),
    children));
}

export function IconButton({ icon: Icon, label, className, ...rest }) {
  return (tag(motion.button, { whileTap: { scale: 0.85 }, transition: SPRING, type: "button", title: label, "aria-label": label, ...rest, className: cx("inline-flex size-10 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-sage hover:text-text disabled:opacity-40", className) },
    tag(Icon, { size: 17, "aria-hidden": true })));
}

export function RowActions({ name, onEdit, onRemove }) {
  const t = useT();
  return (tag("div", { className: "-my-1 -mr-2 flex shrink-0" },
    onEdit && tag(IconButton, { icon: Pencil, label: `${t.common.edit}: ${name}`, onClick: onEdit }),
    onRemove && tag(IconButton, { icon: Trash2, label: `${t.common.remove}: ${name}`, onClick: onRemove, className: "hover:text-danger" })));
}

export function PageHeader({ title, detail, children }) {
  return (tag("header", { className: "mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4" },
    tag("div", { className: "min-w-0" },
      tag("h1", { className: "font-display text-2xl font-bold leading-tight sm:text-4xl" }, title),
      detail && tag("p", { className: "mt-1 text-muted" }, detail)),
    children && tag("div", { className: "flex flex-wrap gap-2" }, children)));
}

export function Section({ title, action, children, className }) {
  return (tag("section", { className: cx("min-w-0 rounded-card bg-surface p-5 sm:p-6", className) },
    (title || action) && (tag("div", { className: "mb-3 flex min-h-9 items-center justify-between gap-3" },
      title && tag("h2", { className: "font-display text-lg font-semibold" }, title),
      action)),
    children));
}

/** The current tab lives in the URL, so reload and back keep the user's place. */
export function useTab(keys) {
  const path = usePathname();
  const value = useSearchParams().get("tab");
  const set = (k) => navigate(k === keys[0] ? path : `${path}?tab=${k}`);
  return [value && keys.includes(value) ? value : keys[0], set];
}

export function Tabs({ labels, value, onChange }) {
  const id = useId();
  return (tag("nav", { className: "-mx-4 mb-6 flex gap-1 overflow-x-auto px-4 sm:mx-0 sm:px-0" }, Object.keys(labels).map((k) => (tag("button", { key: k, type: "button", "aria-current": k === value ? "page" : undefined, onClick: () => onChange(k), className: cx("relative min-h-11 shrink-0 rounded-full px-4 transition-colors", k === value ? "font-semibold text-white" : "text-muted hover:text-text") },
    k === value && tag(motion.span, { layoutId: id, transition: SPRING, className: "absolute inset-0 rounded-full bg-charcoal" }),
    tag("span", { className: "relative" }, labels[k]))))));
}

export function Chips({ options, value, onChange, label }) {
  return (tag("div", { role: "group", "aria-label": label, className: "flex flex-wrap gap-2" }, options.map(([k, text]) => (tag(motion.button, { key: k, type: "button", whileTap: { scale: 0.94 }, transition: SPRING, "aria-pressed": k === value, onClick: () => onChange(k), className: cx("min-h-9 rounded-full px-4 text-sm transition-colors", k === value ? "bg-lime font-semibold text-charcoal" : "bg-sage text-text hover:bg-sage/70") }, text)))));
}

const SPARKS = Array.from({ length: 8 }, (_, i) => ({ x: Math.round(Math.cos((i * Math.PI) / 4) * 26), y: Math.round(Math.sin((i * Math.PI) / 4) * 26), color: ["bg-lime", "bg-coral", "bg-charcoal"][i % 3] }));

export function CheckButton({ checked, label, onClick, disabled }) {
  const [taps, setTaps] = useState(0); // sparks fly only for a tap here, never for items already done on load
  return (tag("button", { type: "button", role: "checkbox", "aria-checked": checked, "aria-label": label, onClick: () => { if (!checked)
      setTaps(taps + 1); onClick(); }, disabled: disabled, className: "relative -m-2 flex size-11 shrink-0 items-center justify-center" },
    checked && taps > 0 && tag("span", { key: taps, "aria-hidden": true, className: "pointer-events-none absolute left-1/2 top-1/2" }, SPARKS.map((s, i) => (tag(motion.span, { key: i, className: cx("absolute -ml-1 -mt-1 size-2 rounded-full", s.color), initial: { x: 0, y: 0, opacity: 1 }, animate: { x: s.x, y: s.y, opacity: 0 }, transition: { duration: 0.6, ease: "easeOut" } })))),
    tag(motion.span, { initial: false, animate: { scale: checked ? [1, 1.45, 1] : 1 }, transition: { duration: 0.3 }, className: cx("flex size-6 items-center justify-center rounded-full border-2 transition-colors", checked ? "border-lime bg-lime text-charcoal" : "border-line-strong bg-surface hover:border-leaf") },
      tag("svg", { viewBox: "0 0 24 24", className: "size-4", fill: "none", stroke: "currentColor", strokeWidth: 4, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true },
        tag(motion.path, { d: "M5 13l4.5 4.5L19 7.5", initial: false, animate: { pathLength: checked ? 1 : 0, opacity: checked ? 1 : 0 }, transition: { duration: 0.22, delay: checked ? 0.05 : 0 } })))));
}

export function Progress({ value, label, over, large, dark }) {
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  return (tag("div", { role: "progressbar", "aria-valuenow": pct, "aria-valuemin": 0, "aria-valuemax": 100, "aria-label": label, className: cx("overflow-hidden rounded-full", large ? "h-3.5" : "h-2", dark ? "bg-white/20" : "bg-sage") },
    tag(motion.div, { className: cx("h-full rounded-full", over ? "bg-coral" : "bg-lime"), initial: { width: 0 }, animate: { width: `${pct}%` }, transition: { type: "spring", stiffness: 90, damping: 18 } })));
}

export const Empty = ({ children, action }) => (tag("div", { className: "flex flex-col items-start gap-4 py-4 text-muted" },
  tag("p", { className: "max-w-prose" }, children),
  action));

export function Skeleton({ rows = 3 }) {
  const t = useT();
  return (tag("div", { role: "status", "aria-label": t.common.loading, className: "space-y-3 py-2" }, Array.from({ length: rows }, (_, i) => tag("div", { key: i, className: "skeleton h-10 rounded-2xl bg-sage" }))));
}
/** One place for loading and error states. Children render only when every query has data. */
export function Loaded({ of, children, rows }) {
  const t = useT();
  const failed = of.find((q) => q.isError);
  if (failed)
    return (tag("div", { role: "alert", className: "py-4" },
      tag("p", { className: "font-semibold" }, t.errors.title),
      tag("p", { className: "mb-4 text-muted" }, t.errors[errorKind(failed.error)]),
      tag(Button, { small: true, onClick: () => of.forEach((q) => q.isError && q.refetch()) }, t.common.retry)));
  if (of.some((q) => q.isPending))
    return tag(Skeleton, { rows: rows });
  return tag(Fragment, null, children());
}

export const inputClass = "w-full min-h-11 rounded-2xl border border-line-strong bg-surface px-4 py-2 text-base text-text placeholder:text-muted/80 focus:border-charcoal focus:outline-none focus:ring-1 focus:ring-charcoal aria-invalid:border-danger";

export function SearchBox({ value, onChange, label }) {
  return tag("input", { type: "search", value: value, onChange: (e) => onChange(e.target.value), placeholder: label, "aria-label": label, className: inputClass });
}
