import { tag, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, Loaded, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { useRows, useSave } from "../../lib/data.js";
import { schedule } from "../../lib/srs.js";
import { Speak } from "./word-dialog.js";

export function Cards({ lang }) {
  const t = useT();
  const now = useToday();
  const cards = useRows("flashcards", { order: [["due_date", true], ["updated_at", true]] });
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const save = useSave("flashcards");
  const { run } = useFeedback();
  const [shown, setShown] = useState(null);
  const [count, setCount] = useState(0);
  return (tag(Loaded, { of: [cards, words] }, () => {
    // A failed card keeps today's date, so it returns at the end of the queue.
    const inLang = new Set(words.data.filter((w) => !lang || w.lang === lang).map((w) => w.id));
    const due = cards.data.filter((c) => c.due_date <= now && inLang.has(c.vocabulary_id));
    const card = due[0];
    const word = card && words.data.find((w) => w.id === card.vocabulary_id);
    if (!card || !word)
      return (tag(Section, { className: "max-w-xl" },
        tag("p", { className: "font-display font-semibold text-xl" }, count ? t.lindmind.sessionDone(count) : t.lindmind.noneDue),
        tag("p", { className: "mt-2 text-muted" }, t.lindmind.noneDueHint)));
    const key = `${card.id}:${card.review_count}`;
    const open = shown === key;
    const grade = async (g) => {
      if (await run(() => save.mutateAsync({ id: card.id, ...schedule(card, g, now) })))
        setCount((n) => n + 1);
    };
    return (tag("div", { className: "max-w-xl" },
      tag("p", { className: "nums mb-3 text-muted", "aria-live": "polite" }, t.lindmind.due(due.length)),
      tag(Section, null,
        tag("div", { className: "flex min-h-64 flex-col items-center justify-center gap-3 py-6 text-center" },
          tag("p", { lang: word.lang, className: "max-w-full break-words text-4xl font-semibold" }, word.term),
          tag(Speak, { text: word.term, lang: word.lang }),
          open && (tag("div", { className: "max-w-full space-y-2 border-t border-line-strong pt-4" },
            word.reading && tag("p", { lang: word.lang, className: "text-lg text-muted" }, word.reading),
            tag("p", { className: "break-words text-2xl text-leaf" }, word.translation),
            word.explanation && tag("p", { className: "whitespace-pre-wrap break-words text-muted" }, word.explanation),
            word.example && tag("p", { className: "break-words" },
              tag("span", { lang: word.lang }, word.example),
              " ",
              tag("span", { className: "text-muted" }, word.example_translation))))),
        open ? (tag("div", { className: "grid grid-cols-2 gap-2 sm:grid-cols-4" }, t.lindmind.grades.map((label, g) => (tag(Button, { key: g, variant: g === 2 ? "primary" : "secondary", disabled: save.isPending, className: "h-auto flex-col gap-0! py-2", onClick: () => grade(g) },
          label,
          tag("span", { className: "nums text-xs font-normal opacity-80" }, t.lindmind.inDays(schedule(card, g, now).interval_days))))))) : tag(Button, { variant: "primary", className: "w-full", autoFocus: true, onClick: () => setShown(key) }, t.lindmind.show))));
  }));
}
