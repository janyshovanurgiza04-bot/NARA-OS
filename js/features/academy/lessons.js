import { ArrowLeft, Check, Eye, EyeOff, Play, Snail, Square } from "../../core/icons.js";
import { tag, Fragment, useEffect, useState } from "../../core/dom.js";
import { Button, cx, Loaded, Section } from "../../ui/kit.js";
import { COURSES } from "../../content/academy/index.js";
import { Speak } from "../lindmind/word-dialog.js";
import { useT } from "../../i18n/index.js";
import { useRows } from "../../lib/data.js";
import { speak, stopSpeaking } from "../../lib/speech.js";
import { finished, Exercises } from "./exercises.js";

function GrammarLesson({ lesson, lang }) {
  const t = useT();
  return (tag(Section, null,
    tag("div", { className: "max-w-prose space-y-3" }, lesson.explain.map((p) => tag("p", { key: p }, p))),
    tag("h3", { className: "mt-6 font-semibold" }, t.academy.examples),
    tag("ul", { className: "mt-2 space-y-2" }, lesson.examples.map(([text, ky]) => (tag("li", { key: text, className: "flex items-center justify-between gap-3 rounded-2xl bg-mint px-4 py-2.5" },
      tag("div", { className: "min-w-0" },
        tag("p", { lang: lang, className: "break-words font-semibold" }, text),
        tag("p", { className: "break-words text-muted" }, ky)),
      tag(Speak, { text: text, lang: lang })))))));
}

function Text({ item, lang, listening }) {
  const t = useT();
  const [shown, setShown] = useState(!listening);
  const [silent, setSilent] = useState(false);
  useEffect(() => stopSpeaking, []);
  const play = async (rate) => {
    const ok = await speak(item.text, lang, rate);
    setSilent(!ok);
    if (!ok)
      setShown(true); // without a voice the exercise is still possible as reading
  };
  return (tag(Section, null,
    listening && tag("p", { className: "mb-4 max-w-prose text-muted" }, t.academy.listenHint),
    tag("div", { className: "flex flex-wrap gap-2" },
      tag(Button, { variant: listening ? "primary" : "secondary", icon: Play, onClick: () => play(0.95) }, t.academy.play),
      tag(Button, { icon: Snail, onClick: () => play(0.65) }, t.academy.slow),
      tag(Button, { icon: Square, onClick: stopSpeaking }, t.academy.stop),
      listening && tag(Button, { icon: shown ? EyeOff : Eye, "aria-expanded": shown, onClick: () => setShown(!shown) }, shown ? t.academy.hideText : t.academy.showText)),
    silent && tag("p", { role: "alert", className: "mt-3 max-w-prose text-danger" }, t.academy.noVoice),
    shown && tag("p", { lang: lang, className: "mt-5 max-w-prose text-lg leading-relaxed" }, item.text),
    tag("h3", { className: "mt-6 font-semibold" }, t.academy.wordsHelp),
    tag("dl", { className: "mt-2 grid gap-2 sm:grid-cols-2" }, item.words.map(([term, ky]) => tag("div", { key: term, className: "rounded-2xl bg-mint px-4 py-2" },
      tag("dt", { lang: lang, className: "font-semibold" }, term),
      tag("dd", { className: "text-muted" }, ky))))));
}

export function Lessons({ lang, kind, open, onOpen }) {
  const t = useT();
  const results = useRows("exercise_results", { order: [["done_on", true], ["created_at", true]] });
  const list = COURSES[lang][kind];
  const item = list.find((l) => l.id === open);
  if (item)
    return (tag(Fragment, null,
      tag(Button, { small: true, icon: ArrowLeft, className: "mb-4", onClick: () => onOpen(null) }, t.academy.back),
      tag("h2", { className: "mb-4 font-display text-2xl font-bold" }, item.title),
      tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
        "explain" in item ? tag(GrammarLesson, { lesson: item, lang: lang }) : tag(Text, { item: item, lang: lang, listening: kind === "listening" }),
        tag(Exercises, { lang: lang, kind: kind, id: item.id, items: "explain" in item ? item.exercises : item.questions }))));
  return (tag(Loaded, { of: [results] }, () => {
    const mine = results.data.filter((r) => r.lang === lang && r.kind === kind);
    const done = finished(mine, kind);
    return (tag("ol", { className: "grid gap-3 sm:grid-cols-2" }, list.map((l, i) => {
      const tries = mine.filter((r) => r.item_key === l.id && r.total > 0);
      const best = tries.length ? Math.round(Math.max(...tries.map((r) => r.correct / r.total)) * 100) : null;
      return (tag("li", { key: l.id },
        tag("button", { type: "button", onClick: () => onOpen(l.id), className: "flex h-full w-full items-center gap-4 rounded-card bg-surface p-5 text-left transition-colors hover:bg-sage/60" },
          tag("span", { className: cx("flex size-11 shrink-0 items-center justify-center rounded-full font-semibold", done.has(l.id) ? "bg-lime" : "bg-sage") }, done.has(l.id) ? tag(Check, { size: 20, "aria-label": t.academy.done }) : i + 1),
          tag("span", { className: "min-w-0" },
            tag("span", { lang: kind === "reading" ? lang : undefined, className: "block break-words font-semibold" }, l.title),
            best !== null && tag("span", { className: "text-sm text-muted" }, t.academy.best(best))))));
    })));
  }));
}
