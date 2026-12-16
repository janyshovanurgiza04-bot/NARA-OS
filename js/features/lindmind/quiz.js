import { Check, X } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, Chips, cx, Empty, Loaded, Progress, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDay } from "../../i18n/format.js";
import { useRows, useSave } from "../../lib/data.js";
import { WORD_LANGS } from "../../lib/translation/index.js";
import { Speak } from "./word-dialog.js";

function shuffle(list, random) {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Four options from the learner's own words in the same language. Synonyms never appear as wrong answers. */
export function buildQuiz(words, size = 10, random = Math.random) {
  const answers = [...new Set(words.map((w) => w.translation))];
  if (answers.length < 4)
    return [];
  return shuffle(words, random).slice(0, size).map((w) => ({
    id: w.id, term: w.term, reading: w.reading, lang: w.lang, answer: w.translation,
    options: shuffle([w.translation, ...shuffle(answers.filter((a) => a !== w.translation), random).slice(0, 3)], random),
  }));
}

export function Quiz() {
  const t = useT();
  const now = useToday();
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const history = useRows("quizzes", { order: [["created_at", false]] });
  const save = useSave("quizzes");
  const { run } = useFeedback();
  const [lang, setLang] = useState();
  const [quiz, setQuiz] = useState(null);
  const [given, setGiven] = useState([]);
  const [finished, setFinished] = useState(false);
  const [at, setAt] = useState(0);
  const pool = (l) => (words.data ?? []).filter((w) => w.lang === l);
  const ready = WORD_LANGS.filter((l) => new Set(pool(l).map((w) => w.translation)).size >= 4);
  const chosen = lang && ready.includes(lang) ? lang : ready[0];
  const start = () => { setQuiz(buildQuiz(pool(chosen))); setGiven([]); setAt(0); setFinished(false); };
  const correct = given.filter((g) => g.given === g.answer).length;
  const finish = async () => {
    if (await run(() => save.mutateAsync({ lang: chosen, total: given.length, correct, taken_on: now, answers: given })))
      setFinished(true);
  };
  if (quiz && finished) {
    const wrong = given.filter((g) => g.given !== g.answer);
    return (tag(Section, { className: "max-w-xl" },
      tag("p", { className: "mb-3 font-display font-semibold text-xl" }, t.lindmind.result(correct, given.length)),
      tag(Progress, { value: (correct / given.length) * 100, label: t.growth.quiz }),
      wrong.length > 0 && (tag(Fragment, null,
        tag("h3", { className: "mb-1 mt-6 text-muted" }, t.lindmind.mistakes),
        tag("ul", null, wrong.map((g) => tag("li", { key: g.term, className: "border-t border-line py-2 first:border-t-0" },
          tag("span", { lang: chosen, className: "font-semibold" }, g.term),
          ": ",
          g.answer))))),
      tag("div", { className: "mt-6 flex gap-2" },
        tag(Button, { variant: "primary", onClick: start }, t.lindmind.again),
        tag(Button, { onClick: () => setQuiz(null) }, t.common.close))));
  }
  if (quiz) {
    const q = quiz[at];
    const answer = given[at];
    return (tag(Section, { className: "max-w-xl" },
      tag("p", { className: "nums mb-2 text-sm text-muted" }, t.lindmind.question(at + 1, quiz.length)),
      tag(Progress, { value: (given.length / quiz.length) * 100, label: t.lindmind.tabs.quiz }),
      tag("div", { className: "flex flex-col items-center gap-1 py-8 text-center" },
        tag("p", { lang: q.lang, className: "max-w-full break-words text-3xl font-semibold" }, q.term),
        q.reading && answer && tag("p", { lang: q.lang, className: "text-muted" }, q.reading),
        tag(Speak, { text: q.term, lang: q.lang })),
      tag("div", { className: "grid gap-2" }, q.options.map((o) => {
        const right = answer && o === q.answer;
        const mistaken = answer && o === answer.given && o !== q.answer;
        return (tag("button", { key: o, type: "button", disabled: Boolean(answer), onClick: () => setGiven([...given, { term: q.term, answer: q.answer, given: o }]), className: cx("flex min-h-12 items-center justify-between gap-3 rounded-2xl border px-4 py-2 text-left transition-colors", right ? "border-ok text-ok" : mistaken ? "border-danger text-danger" : "border-line-strong enabled:hover:border-leaf disabled:text-muted") },
          tag("span", { className: "min-w-0 break-words" }, o),
          right && tag(Check, { size: 18, "aria-hidden": true }),
          mistaken && tag(X, { size: 18, "aria-hidden": true })));
      })),
      tag("div", { className: "mt-4 flex min-h-11 items-center justify-between gap-3" },
        tag("p", { "aria-live": "polite", className: "min-w-0 break-words" }, answer && (answer.given === q.answer ? t.lindmind.correct : t.lindmind.wrong(q.answer))),
        answer && tag(Button, { variant: "primary", autoFocus: true, busy: save.isPending, onClick: () => (at + 1 < quiz.length ? setAt(at + 1) : finish()) }, at + 1 < quiz.length ? t.common.next : t.lindmind.finish))));
  }
  return (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
    tag(Section, null,
      tag(Loaded, { of: [words] }, () => !ready.length ? tag(Empty, null, t.lindmind.quizNeed) : (tag(Fragment, null,
        tag("p", { className: "mb-4 text-muted" }, t.lindmind.quizHint),
        tag(Chips, { label: t.lindmind.lang, value: chosen, onChange: setLang, options: ready.map((l) => [l, t.lindmind.langs[l]]) }),
        tag(Button, { variant: "primary", className: "mt-5", onClick: start }, t.lindmind.start))))),
    Boolean(history.data?.length) && (tag(Section, { title: t.lindmind.history },
      tag("ul", null, history.data.slice(0, 10).map((h) => (tag("li", { key: h.id, className: "nums flex justify-between gap-3 border-t border-line py-2 first:border-t-0" },
        tag("span", null,
          formatDay(h.taken_on, t),
          tag("span", { className: "text-muted" },
            ", ",
            t.lindmind.langs[h.lang])),
        tag("span", null,
          h.correct,
          " / ",
          h.total)))))))));
}
