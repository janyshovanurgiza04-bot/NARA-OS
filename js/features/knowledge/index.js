import { useQuery } from "../../core/query.js";
import { BookmarkPlus, Plus } from "../../core/icons.js";
import { tag, Fragment, useMemo, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, CheckButton, Chips, Empty, IconButton, Loaded, Progress, SearchBox, Section, RowActions, PageHeader, Tabs, useTab } from "../../ui/kit.js";
import { Speak } from "../lindmind/word-dialog.js";
import { useT } from "../../i18n/index.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import { toHiragana } from "../../lib/japanese.js";
import { loadWords } from "../../lib/translation/index.js";
import { BarChart } from "../../ui/chart.js";
import { FormDialog } from "../../ui/form.js";
import { formatDay } from "../../i18n/format.js";
import { addDays, dayRange, weekdayIndex } from "../../lib/dates.js";
import { JAPANESE } from "../../lib/features.js";
import * as schemas from "../../lib/schemas.js";
import { Notes } from "../../ui/notes.js";

const LEVELS = ["N5", "N4", "N3", "N2", "N1"];
const PAGE = 40;

async function loadItems(kind) {
  const make = (i, more = "") => ({ ...i, search: toHiragana(`${i.head} ${i.reading} ${i.meaning} ${more}`.toLowerCase()) });
  if (kind === "word")
    return (await loadWords()).map(([w, r, lv, ky, en, ru]) => make({ key: `${w}|${r}`, level: lv, head: w, reading: r === w ? "" : r, meaning: ky }, `${en} ${ru}`));
  const res = await fetch(`./data/${kind}.json`);
  if (!res.ok)
    throw new Error(`fetch ${kind}.json ${res.status}`);
  if (kind === "kanji")
    return (await res.json()).map(([k, lv, on, kun, ky, en, ru, strokes]) => make({ key: k, level: lv, head: k, reading: [on, kun].filter(Boolean).join("、"), meaning: ky, extra: String(strokes) }, `${en} ${ru}`));
  return (await res.json()).map(([p, lv, form, ky, en, ru, ex, exKy]) => make({ key: p, level: lv, head: p, reading: "", meaning: ky, extra: form, example: ex.replace(/[[\]]/g, ""), exampleTr: exKy }, `${en} ${ru}`));
}

export function Jlpt() {
  const t = useT();
  const now = useToday();
  const [kind, setKind] = useState("word");
  const [level, setLevel] = useState("N5");
  const [query, setQuery] = useState("");
  const [hide, setHide] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const items = useQuery({ queryKey: ["jlpt", kind], queryFn: () => loadItems(kind) });
  const progress = useRows("learning_progress", { eq: { subject: "ja" } });
  const vocabulary = useRows("vocabulary", { order: [["created_at", false]] });
  const mark = useSave("learning_progress");
  const unmark = useRemove("learning_progress");
  const addWord = useSave("vocabulary");
  const { run } = useFeedback();
  const learned = useMemo(() => new Set(progress.data?.filter((p) => p.item_type === kind).map((p) => p.item_key)), [progress.data, kind]);
  const saved = useMemo(() => new Set(vocabulary.data?.filter((w) => w.lang === "ja").map((w) => w.term)), [vocabulary.data]);
  return (tag(Fragment, null,
    tag("div", { className: "mb-5 space-y-3" },
      tag(Chips, { label: t.knowledge.tabs.jlpt, value: kind, onChange: (k) => { setKind(k); setLimit(PAGE); }, options: ["word", "kanji", "grammar"].map((k) => [k, t.knowledge.types[k]]) }),
      tag(Chips, { label: t.knowledge.level, value: level, onChange: (l) => { setLevel(l); setLimit(PAGE); }, options: LEVELS.map((l) => [l, l]) }),
      tag(SearchBox, { value: query, onChange: (v) => { setQuery(v); setLimit(PAGE); }, label: t.knowledge.searchJlpt })),
    tag(Loaded, { of: [items, progress] }, () => {
      const inLevel = items.data.filter((i) => i.level === level);
      const known = inLevel.filter((i) => learned.has(i.key)).length;
      const q = toHiragana(query.trim().toLowerCase());
      const list = inLevel.filter((i) => i.search.includes(q) && !(hide && learned.has(i.key)));
      return (tag(Section, null,
        tag("div", { className: "mb-4" },
          tag("div", { className: "mb-2 flex flex-wrap items-center justify-between gap-2" },
            tag("p", { className: "nums" }, t.knowledge.learned(known, inLevel.length)),
            tag("label", { className: "flex min-h-9 items-center gap-2 text-sm text-muted" },
              tag("input", { type: "checkbox", checked: hide, onChange: (e) => setHide(e.target.checked), className: "size-4 accent-leaf" }),
              t.knowledge.hideLearned)),
          tag(Progress, { value: (known / inLevel.length) * 100, label: `${level} ${t.knowledge.types[kind]}` })),
        !list.length ? tag(Empty, null, t.common.notFound) : (tag("ul", null, list.slice(0, limit).map((i) => {
          const on = learned.has(i.key);
          return (tag("li", { key: i.key, className: "flex items-start gap-3 border-t border-line py-3" },
            tag(CheckButton, { checked: on, disabled: mark.isPending || unmark.isPending, label: `${on ? t.knowledge.unmark : t.knowledge.markLearned}: ${i.head}`, onClick: () => run(() => on ? unmark.mutateAsync({ subject: "ja", item_type: kind, item_key: i.key }) : mark.mutateAsync({ subject: "ja", item_type: kind, item_key: i.key, level, learned_on: now })) }),
            tag("div", { className: "min-w-0 flex-1" },
              tag("p", { className: "break-words" },
                tag("span", { lang: "ja", className: "text-lg font-semibold" }, i.head),
                " ",
                tag("span", { lang: "ja", className: "text-muted" }, i.reading)),
              tag("p", { className: "break-words" }, i.meaning),
              i.extra && tag("p", { className: "text-sm text-muted" }, kind === "kanji" ? t.knowledge.strokes(Number(i.extra)) : i.extra),
              i.example && tag("p", { className: "mt-1 text-sm" },
                tag("span", { lang: "ja" }, i.example),
                " ",
                tag("span", { className: "text-muted" }, i.exampleTr))),
            tag("div", { className: "-my-1 flex" },
              kind === "word" && tag(Speak, { text: i.reading || i.head, lang: "ja" }),
              kind !== "grammar" && !saved.has(i.head) && vocabulary.data && (tag(IconButton, { icon: BookmarkPlus, label: `${t.knowledge.toCards}: ${i.head}`, disabled: addWord.isPending, onClick: () => run(() => addWord.mutateAsync({ lang: "ja", term: i.head, reading: i.reading, translation: i.meaning }), t.knowledge.added) })))));
        }))),
        list.length > limit && tag(Button, { className: "mt-3 w-full", onClick: () => setLimit(limit + PAGE) }, t.knowledge.more)));
    })));
}

const ALL = ["ja", "en", "ru", "tr", "other"];
const SUBJECTS = ALL.filter((s) => JAPANESE || s !== "ja");

export function Study() {
  const t = useT();
  const now = useToday();
  const sessions = useRows("study_sessions", { order: [["studied_on", false], ["created_at", false]] });
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const save = useSave("study_sessions");
  const remove = useRemove("study_sessions");
  const { run, confirmRemove } = useFeedback();
  const [edit, setEdit] = useState(null);
  const [limit, setLimit] = useState(20);
  const minutes = (list) => list.reduce((n, s) => n + s.minutes, 0);
  return (tag(Fragment, null,
    tag(Button, { variant: "primary", icon: Plus, className: "mb-4", onClick: () => setEdit({}) }, t.knowledge.addSession),
    tag(Loaded, { of: [sessions, words] }, () => {
      const week = dayRange(addDays(now, -6), now);
      const recent = sessions.data.filter((s) => s.studied_on >= week[0] && s.studied_on <= now);
      return (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
        tag("div", { className: "grid min-w-0 gap-4" },
          tag(Section, null,
            tag("ul", null, SUBJECTS.map((s) => (tag("li", { key: s, className: "flex items-center justify-between gap-3 border-t border-line py-2 first:border-t-0" },
              tag("div", null,
                tag("p", null, t.knowledge.subjects[s]),
                s !== "other" && tag("p", { className: "nums text-sm text-muted" }, t.knowledge.words(words.data.filter((w) => w.lang === s).length))),
              tag("p", { className: "nums text-right" },
                t.common.minutes(minutes(recent.filter((x) => x.subject === s))),
                tag("span", { className: "block text-sm text-muted" }, t.knowledge.week))))))),
          recent.length > 0 && (tag(Section, null,
            tag(BarChart, { title: t.knowledge.weekMinutes, series: [t.growth.study], format: t.common.minutes, data: week.map((d) => ({ label: t.weekdaysShort[weekdayIndex(d)], detail: formatDay(d, t), values: [minutes(recent.filter((s) => s.studied_on === d))] })) })))),
        tag(Section, { title: t.knowledge.sessions },
          !sessions.data.length ? tag(Empty, null, t.knowledge.emptySessions) : (tag("ul", null, sessions.data.slice(0, limit).map((s) => {
            const name = `${t.knowledge.subjects[s.subject]}, ${t.common.minutes(s.minutes)}`;
            return (tag("li", { key: s.id, className: "flex items-start gap-3 border-t border-line py-2.5 first:border-t-0" },
              tag("div", { className: "min-w-0 flex-1" },
                tag("p", { className: "nums" }, name),
                tag("p", { className: "break-words text-sm text-muted" },
                  formatDay(s.studied_on, t),
                  s.note && `. ${s.note}`)),
              tag(RowActions, { name: name, onEdit: () => setEdit({ session: s }), onRemove: async () => { if (await confirmRemove(name))
                  run(() => remove.mutateAsync({ id: s.id }), t.common.removed); } })));
          }))),
          sessions.data.length > limit && tag(Button, { className: "mt-3 w-full", onClick: () => setLimit(limit + 20) }, t.knowledge.more))));
    }),
    edit && (tag(FormDialog, { title: edit.session ? t.common.edit : t.knowledge.addSession, schema: schemas.session, onClose: () => setEdit(null), defaults: { subject: edit.session?.subject ?? "en", minutes: edit.session ? String(edit.session.minutes) : "", studied_on: edit.session?.studied_on ?? now, note: edit.session?.note ?? "" }, fields: [
        { name: "subject", label: t.knowledge.subject, type: "select", options: ALL.filter((s) => SUBJECTS.includes(s) || s === edit.session?.subject).map((s) => [s, t.knowledge.subjects[s]]) },
        { name: "minutes", label: t.knowledge.minutesLabel, type: "number", half: true },
        { name: "studied_on", label: t.common.date, type: "date", half: true },
        { name: "note", label: t.common.note, optional: true },
      ], save: (v) => save.mutateAsync({ id: edit.session?.id, ...v }) }))));
}

const ORDER = ["reading", "planned", "finished"];

export function Books() {
  const t = useT();
  const books = useRows("books", { order: [["updated_at", false]] });
  const save = useSave("books");
  const remove = useRemove("books");
  const { run, confirmRemove } = useFeedback();
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const b = edit?.book;
  return (tag(Fragment, null,
    tag("div", { className: "mb-4 flex flex-col gap-2 sm:flex-row" },
      tag(SearchBox, { value: query, onChange: setQuery, label: t.common.search }),
      tag(Button, { variant: "primary", icon: Plus, className: "shrink-0", onClick: () => setEdit({}) }, t.knowledge.newBook)),
    tag(Loaded, { of: [books] }, () => {
      const q = query.trim().toLowerCase();
      const list = books.data.filter((x) => `${x.title} ${x.author}`.toLowerCase().includes(q));
      if (!list.length)
        return tag(Section, null,
          tag(Empty, null, q ? t.common.notFound : t.knowledge.emptyBooks));
      return (tag("div", { className: "grid gap-4" }, ORDER.map((s) => {
        const group = list.filter((x) => x.status === s);
        return group.length > 0 && (tag(Section, { key: s, title: t.knowledge.statuses[s] },
          tag("ul", null, group.map((x) => (tag("li", { key: x.id, className: "flex items-start gap-3 border-t border-line py-3 first:border-t-0" },
            tag("div", { className: "min-w-0 flex-1" },
              tag("p", { className: "break-words font-semibold" }, x.title),
              x.author && tag("p", { className: "break-words text-sm text-muted" }, x.author),
              x.total_pages && s !== "planned" && (tag("div", { className: "mt-2 max-w-md" },
                tag("p", { className: "nums mb-1 text-sm text-muted" }, t.knowledge.pageOf(x.current_page, x.total_pages)),
                tag(Progress, { value: (x.current_page / x.total_pages) * 100, label: x.title })))),
            tag(RowActions, { name: x.title, onEdit: () => setEdit({ book: x }), onRemove: async () => { if (await confirmRemove(x.title))
                run(() => remove.mutateAsync({ id: x.id }), t.common.removed); } })))))));
      })));
    }),
    edit && (tag(FormDialog, { title: b ? t.common.edit : t.knowledge.newBook, schema: schemas.book, onClose: () => setEdit(null), defaults: { title: b?.title ?? "", author: b?.author ?? "", status: b?.status ?? "reading", total_pages: b?.total_pages ? String(b.total_pages) : "", current_page: b ? String(b.current_page) : "" }, fields: [
        { name: "title", label: t.knowledge.bookTitle },
        { name: "author", label: t.knowledge.author, optional: true },
        { name: "status", label: t.knowledge.status, type: "select", options: ORDER.map((s) => [s, t.knowledge.statuses[s]]) },
        { name: "total_pages", label: t.knowledge.totalPages, type: "number", half: true, optional: true },
        { name: "current_page", label: t.knowledge.currentPage, type: "number", half: true, optional: true },
      ], save: (v) => save.mutateAsync({ id: b?.id, ...v }) }))));
}

const TABS = ["books", "notes", "study", "jlpt"].filter((k) => JAPANESE || k !== "jlpt");

export function Knowledge() {
  const t = useT();
  const [tab, setTab] = useTab(TABS);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.knowledge }),
    tag(Tabs, { labels: Object.fromEntries(TABS.map((k) => [k, t.knowledge.tabs[k]])), value: tab, onChange: setTab }),
    tab === "jlpt" && tag(Jlpt, null),
    tab === "study" && tag(Study, null),
    tab === "books" && tag(Books, null),
    tab === "notes" && tag(Notes, { area: "knowledge" })));
}
