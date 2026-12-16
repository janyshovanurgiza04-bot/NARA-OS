import { Check, X } from "../../core/icons.js";
import { motion } from "../../core/motion.js";
import { tag, useState } from "../../core/dom.js";
import { Button, cx, inputClass, Progress, Section } from "../../ui/kit.js";
import { Trophy } from "../../ui/shapes.js";
import { useT } from "../../i18n/index.js";
import { useRecord } from "./use-record.js";

/** Case, punctuation, spacing, ё/е and the shape of an apostrophe never make an answer wrong. Turkish has its own i. */
export const normalize = (s, lang) => s.normalize("NFC").toLocaleLowerCase(lang).replace(/[’‘`]/g, "'").replace(/ё/g, "е").replace(/[.,!?;:«»"“”…]/g, " ").replace(/\s+/g, " ").trim();

export const isCorrect = (exercise, given, lang) => exercise.answers.some((a) => normalize(a, lang) === normalize(given, lang));

export const PASS = 0.7;
/** A lesson counts as finished once its best attempt reaches 70%. */
export const finished = (results, kind) => new Set(results.filter((r) => r.kind === kind && r.total > 0 && r.correct / r.total >= PASS).map((r) => r.item_key));

/** One question at a time, checked on this device. The result is saved when the last one is answered. */
export function Exercises({ lang, kind, id, items }) {
  const t = useT();
  const { record, saving } = useRecord(lang, kind);
  const [at, setAt] = useState(0);
  const [given, setGiven] = useState("");
  const [checked, setChecked] = useState(false);
  const [right, setRight] = useState(0);
  const item = items[at];
  if (!item) {
    const passed = right / items.length >= PASS;
    return (tag(Section, null,
      tag("div", { className: "flex items-center gap-4", role: "status" },
        passed && tag(Trophy, { className: "size-16 shrink-0" }),
        tag("div", null,
          tag("p", { className: "font-display text-xl font-semibold" }, t.academy.result(right, items.length)),
          tag("p", { className: "mt-1 text-muted" }, passed ? t.academy.passed : t.academy.notPassed))),
      tag(Button, { className: "mt-4", onClick: () => { setAt(0); setGiven(""); setChecked(false); setRight(0); } }, t.academy.again)));
  }
  const ok = checked && isCorrect(item, given, lang);
  const check = () => { setChecked(true); if (isCorrect(item, given, lang))
    setRight((n) => n + 1); };
  const next = async () => {
    if (at + 1 === items.length && !(await record(id, right, items.length)))
      return;
    setAt(at + 1);
    setGiven("");
    setChecked(false);
  };
  return (tag(Section, null,
    tag("p", { className: "nums mb-2 text-sm text-muted" }, t.academy.question(at + 1, items.length)),
    tag(Progress, { value: ((at + Number(checked)) / items.length) * 100, label: t.academy.exercises }),
    tag("form", { className: "mt-5", onSubmit: (e) => { e.preventDefault(); if (checked)
        void next();
      else if (given.trim())
        check(); } },
      tag("p", { className: "mb-4 break-words text-lg font-semibold", id: `q-${id}` }, item.q),
      item.options ? (tag("div", { role: "radiogroup", "aria-labelledby": `q-${id}`, className: "grid gap-2" }, item.options.map((o) => {
        const answer = checked && isCorrect(item, o, lang);
        const wrong = checked && o === given && !answer;
        return (tag("button", { key: o, type: "button", role: "radio", "aria-checked": o === given, disabled: checked, onClick: () => setGiven(o), className: cx("flex min-h-12 items-center justify-between gap-3 rounded-2xl border-2 px-4 py-2 text-left transition-colors", answer ? "border-lime bg-lime/30" : wrong ? "border-danger" : o === given ? "border-charcoal bg-mint" : "border-line hover:border-line-strong") },
          tag("span", { className: "min-w-0 break-words" }, o),
          answer && tag(Check, { size: 18, "aria-hidden": true }),
          wrong && tag(X, { size: 18, className: "text-danger", "aria-hidden": true })));
      }))) : tag("input", { key: at, value: given, readOnly: checked, onChange: (e) => setGiven(e.target.value), placeholder: t.academy.typeHere, "aria-labelledby": `q-${id}`, autoCapitalize: "off", autoCorrect: "off", spellCheck: false, autoComplete: "off", className: inputClass }),
      tag("div", { "aria-live": "polite" }, checked && tag(motion.p, { initial: { opacity: 0, y: 6 }, animate: { opacity: 1, y: 0 }, className: cx("mt-4 break-words font-semibold", ok ? "text-leaf" : "text-danger") }, ok ? t.academy.right : t.academy.wrong(item.answers[0]))),
      tag(Button, { type: "submit", variant: "primary", busy: saving, disabled: !checked && !given.trim(), className: "mt-5 w-full sm:w-auto" }, !checked ? t.academy.check : at + 1 === items.length ? t.academy.finish : t.academy.next1))));
}
