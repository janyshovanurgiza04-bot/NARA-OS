import { tag, Fragment, useState, useSyncExternalStore } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { BarChart } from "../../ui/chart.js";
import { Button, Loaded, Progress, Section, Chips, IconButton, PageHeader, Tabs, useTab } from "../../ui/kit.js";
import { Flame } from "../../ui/shapes.js";
import { COURSES, vocabulary, ACADEMY_LANGS } from "../../content/academy/index.js";
import { useT } from "../../i18n/index.js";
import { formatDay } from "../../i18n/format.js";
import { useRows, useSave } from "../../lib/data.js";
import { addDays, dayRange, weekdayIndex } from "../../lib/dates.js";
import { periodStreak } from "../../lib/periods.js";
import { finished, normalize } from "./exercises.js";
import { BookmarkCheck, BookmarkPlus, Plus } from "../../core/icons.js";
import { Link } from "../../core/router.js";
import { useFeedback } from "../../ui/feedback.js";
import { Cards } from "../lindmind/cards.js";
import { Speak, WordDialog } from "../lindmind/word-dialog.js";
import { Lessons } from "./lessons.js";
import { Speaking } from "./speaking.js";

const KINDS = ["grammar", "reading", "listening"];

/** Everything here is counted from saved exercises, study sessions, reviews and words. */
export function AcademyProgress({ lang, onOpen }) {
  const t = useT();
  const now = useToday();
  const results = useRows("exercise_results", { order: [["done_on", true], ["created_at", true]] });
  const sessions = useRows("study_sessions", { eq: { subject: lang } });
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const cards = useRows("flashcards", { order: [["due_date", true], ["updated_at", true]] });
  const reviews = useRows("flashcard_reviews", { order: [["reviewed_on", true], ["id", true]] });
  return (tag(Loaded, { of: [results, sessions, words, cards, reviews], rows: 5 }, () => {
    const mine = results.data.filter((r) => r.lang === lang);
    const own = new Set(words.data.filter((w) => w.lang === lang).map((w) => w.id));
    const ownCards = cards.data.filter((c) => own.has(c.vocabulary_id));
    const cardIds = new Set(ownCards.map((c) => c.id));
    const streak = periodStreak([...mine.map((r) => r.done_on), ...sessions.data.map((s) => s.studied_on), ...reviews.data.filter((r) => cardIds.has(r.flashcard_id)).map((r) => r.reviewed_on)], now, "daily");
    const minutes = (d) => Math.round(mine.filter((r) => r.done_on === d).reduce((n, r) => n + r.seconds, 0) / 60) + sessions.data.filter((s) => s.studied_on === d).reduce((n, s) => n + s.minutes, 0);
    const done = Object.fromEntries(KINDS.map((k) => [k, finished(mine, k)]));
    const scored = mine.filter((r) => r.total > 0);
    const asked = scored.reduce((n, r) => n + r.total, 0);
    const right = scored.reduce((n, r) => n + r.correct, 0);
    const all = KINDS.reduce((n, k) => n + COURSES[lang][k].length, 0);
    const complete = KINDS.reduce((n, k) => n + done[k].size, 0);
    const next = KINDS.flatMap((k) => COURSES[lang][k].filter((l) => !done[k].has(l.id)).map((l) => ({ k, l })))[0];
    const tile = "flex min-w-0 flex-col justify-between gap-3 rounded-card p-5";
    return (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
      tag("div", { className: "grid grid-cols-2 gap-4" },
        tag("div", { className: `${tile} bg-coral` },
          tag("p", null, t.academy.streak),
          tag("p", { className: "flex items-center gap-2 font-display text-2xl font-bold" },
            tag(Flame, { lit: streak > 0, className: "size-9" }),
            t.home.days(streak))),
        tag("div", { className: `${tile} bg-charcoal text-white` },
          tag("p", null, t.academy.today),
          tag("p", { className: "font-display text-2xl font-bold" }, t.common.minutes(minutes(now)))),
        tag("div", { className: `${tile} bg-surface` },
          tag("p", null, t.academy.words),
          tag("p", { className: "font-display text-2xl font-bold" },
            own.size,
            tag("span", { className: "block font-sans text-sm font-normal text-muted" }, t.academy.wordsDetail(ownCards.filter((c) => c.interval_days >= 21).length)))),
        tag("div", { className: `${tile} bg-sage` },
          tag("p", null, t.academy.accuracy),
          tag("p", { className: "font-display text-2xl font-bold" }, asked ? `${Math.round((right / asked) * 100)}%` : tag("span", { className: "font-sans text-base font-normal" }, t.academy.noAccuracy)))),
      tag("div", { className: "space-y-4" },
        tag(Section, { title: t.academy.next },
          tag("p", { className: "break-words" }, next ? t.academy.nextLesson(next.l.title) : t.academy.allDone),
          next && tag(Button, { variant: "primary", className: "mt-4", onClick: () => onOpen(next.k, next.l.id) }, t.academy.open)),
        tag(Section, { title: t.academy.lessons },
          tag("p", { className: "nums mb-2" },
            complete,
            " / ",
            all),
          tag(Progress, { large: true, value: (complete / all) * 100, label: t.academy.lessons }),
          tag("dl", { className: "mt-4" }, KINDS.map((k) => tag("div", { key: k, className: "flex justify-between border-t border-line py-2 first:border-t-0" },
            tag("dt", null, t.academy.tabs[k]),
            tag("dd", { className: "nums" },
              done[k].size,
              " / ",
              COURSES[lang][k].length)))))),
      tag(Section, { className: "lg:col-span-2" },
        tag(BarChart, { title: t.academy.week, series: [t.academy.week], format: t.common.minutes, data: dayRange(addDays(now, -6), now).map((d) => ({ label: t.weekdaysShort[weekdayIndex(d)], detail: formatDay(d, t), values: [minutes(d)] })) }),
        tag("p", { className: "mt-3 text-sm text-muted" }, t.academy.timeNote))));
  }));
}

export function Vocabulary({ lang }) {
  const t = useT();
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const save = useSave("vocabulary");
  const { run } = useFeedback();
  const themes = vocabulary(lang);
  const [theme, setTheme] = useState(themes[0].id);
  const [adding, setAdding] = useState(false);
  const [review, setReview] = useState(false);
  const [saving, setSaving] = useState(false);
  const list = themes.find((x) => x.id === theme).words;
  const keep = async (items) => {
    setSaving(true);
    await run(async () => {
      for (const w of items)
        await save.mutateAsync({ lang, term: w.term, translation: w.translation, example: w.example, example_translation: w.exampleKy });
    }, t.common.saved);
    setSaving(false);
  };
  return (tag(Loaded, { of: [words] }, () => {
    const own = words.data.filter((w) => w.lang === lang);
    const saved = new Set(own.map((w) => normalize(w.term, lang)));
    const missing = list.filter((w) => !saved.has(normalize(w.term, lang)));
    return (tag(Fragment, null,
      tag("div", { className: "mb-5 flex flex-wrap items-center gap-2" },
        tag("p", { className: "mr-2 font-semibold" }, t.academy.myWords(own.length)),
        own.length > 0 && tag(Button, { small: true, variant: "dark", "aria-expanded": review, onClick: () => setReview(!review) }, review ? t.academy.hideReview : t.academy.review),
        tag(Button, { small: true, icon: Plus, onClick: () => setAdding(true) }, t.academy.addOwn),
        tag(Link, { href: "/lindmind", className: "px-2 text-sm font-semibold text-leaf underline underline-offset-4" }, t.academy.manage)),
      review && tag("div", { className: "mb-6" },
        tag(Cards, { lang: lang })),
      tag("div", { className: "mb-4 flex flex-wrap items-center justify-between gap-3" },
        tag(Chips, { label: t.academy.tabs.vocabulary, value: theme, onChange: setTheme, options: themes.map((x) => [x.id, x.title]) }),
        tag(Button, { small: true, icon: missing.length ? BookmarkPlus : BookmarkCheck, disabled: !missing.length, busy: saving, onClick: () => keep(missing) }, missing.length ? t.academy.saveAll : t.academy.allSaved)),
      tag("ul", { className: "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" }, list.map((w) => {
        const has = saved.has(normalize(w.term, lang));
        return (tag("li", { key: w.term, className: "rounded-card bg-surface p-5" },
          tag("div", { className: "flex items-start gap-1" },
            tag("div", { className: "min-w-0 flex-1" },
              tag("p", { lang: lang, className: "break-words font-display text-lg font-semibold" }, w.term),
              tag("p", { className: "break-words text-leaf" }, w.translation)),
            tag(Speak, { text: w.term, lang: lang }),
            tag(IconButton, { icon: has ? BookmarkCheck : BookmarkPlus, label: `${has ? t.academy.savedWord : t.academy.saveWord}: ${w.term}`, disabled: has || saving, onClick: () => keep([w]), className: has ? "bg-lime text-charcoal disabled:opacity-100" : undefined })),
          tag("p", { lang: lang, className: "mt-3 break-words" }, w.example),
          tag("p", { className: "break-words text-sm text-muted" }, w.exampleKy)));
      })),
      adding && tag(WordDialog, { initial: { lang }, onClose: () => setAdding(false) })));
  }));
}

const TABS = ["progress", "vocabulary", "grammar", "speaking", "listening", "reading"];

/** The chosen language is remembered on this device. */
const KEY = "nara-academy-lang";
const listeners = new Set();
const subscribe = (f) => { listeners.add(f); return () => { listeners.delete(f); }; };
const read = () => ACADEMY_LANGS.find((l) => l === localStorage.getItem(KEY)) ?? "en";
const choose = (l) => { localStorage.setItem(KEY, l); listeners.forEach((f) => f()); };

export function Academy() {
  const t = useT();
  const lang = useSyncExternalStore(subscribe, read, () => "en");
  const [tab, setTab] = useTab(TABS);
  const [open, setOpen] = useState(null);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.academy },
      tag(Chips, { label: t.academy.lang, value: lang, onChange: (l) => { setOpen(null); choose(l); }, options: ACADEMY_LANGS.map((l) => [l, t.academy.langs[l]]) })),
    tag(Tabs, { labels: t.academy.tabs, value: tab, onChange: (k) => { setOpen(null); setTab(k); } }),
    tag("div", { key: `${lang}-${tab}` },
      tab === "progress" && tag(AcademyProgress, { lang: lang, onOpen: (kind, id) => { setTab(kind); setOpen(id); } }),
      tab === "vocabulary" && tag(Vocabulary, { lang: lang }),
      tab === "speaking" && tag(Speaking, { lang: lang }),
      (tab === "grammar" || tab === "listening" || tab === "reading") && tag(Lessons, { lang: lang, kind: tab, open: open, onOpen: setOpen }))));
}
