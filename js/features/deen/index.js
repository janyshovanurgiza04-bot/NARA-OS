import { ExternalLink, Plus } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { Notes } from "../../ui/notes.js";
import { useToday } from "../../shell/providers.js";
import { BarChart } from "../../ui/chart.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, Chips, cx, Empty, Loaded, PageHeader, Progress, RowActions, SearchBox, Section, Tabs, useTab } from "../../ui/kit.js";
import { Entries } from "../journal/index.js";
import { useLocale, useT } from "../../i18n/index.js";
import { formatDay } from "../../i18n/format.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import { addDays, dayRange, weekdayIndex } from "../../lib/dates.js";
import { AYAHS, coveredAyahs, SURAHS, TOTAL_AYAHS } from "../../lib/quran.js";
import * as schemas from "../../lib/schemas.js";
import { addDhikr } from "../../core/database.js";

import { Worship } from "./worship.js";
const size = (l) => l.to_ayah - l.from_ayah + 1;

function Quran() {
  const { t, locale } = useLocale();
  const now = useToday();
  const logs = useRows("quran_reading_logs", { order: [["read_on", false], ["created_at", false]] });
  const save = useSave("quran_reading_logs");
  const remove = useRemove("quran_reading_logs");
  const { run, confirmRemove } = useFeedback();
  const [edit, setEdit] = useState(null);
  const [limit, setLimit] = useState(20);
  const last = logs.data?.[0];
  // Continue where the last reading stopped.
  const next = !last ? { surah: 1, from: 1 } : last.to_ayah < AYAHS[last.surah - 1] ? { surah: last.surah, from: last.to_ayah + 1 } : { surah: (last.surah % 114) + 1, from: 1 };
  const l = edit?.log;
  return (tag(Fragment, null,
    tag(Loaded, { of: [logs] }, () => {
      const covered = coveredAyahs(logs.data);
      const week = dayRange(addDays(now, -6), now);
      return (tag(Fragment, null,
        tag(Button, { variant: "primary", icon: Plus, className: "mb-4", onClick: () => setEdit({}) }, t.deen.addReading),
        tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
          tag("div", { className: "grid min-w-0 gap-4" },
            tag(Section, { title: t.deen.coverage },
              tag("p", { className: "nums mb-3" }, t.deen.covered(covered, TOTAL_AYAHS)),
              tag(Progress, { value: (covered / TOTAL_AYAHS) * 100, label: t.deen.coverage })),
            logs.data.some((x) => x.read_on >= week[0]) && (tag(Section, null,
              tag(BarChart, { title: t.deen.week, series: [t.deen.tabs.quran], format: t.deen.ayahs, data: week.map((d) => ({ label: t.weekdaysShort[weekdayIndex(d)], detail: formatDay(d, t), values: [logs.data.filter((x) => x.read_on === d).reduce((n, x) => n + size(x), 0)] })) })))),
          tag(Section, { title: t.deen.log },
            !logs.data.length ? tag(Empty, null, t.deen.emptyLog) : (tag("ul", null, logs.data.slice(0, limit).map((x) => {
              const name = `${x.surah}. ${SURAHS[locale][x.surah - 1]}, ${x.from_ayah}–${x.to_ayah}`;
              return (tag("li", { key: x.id, className: "flex items-start gap-2 border-t border-line py-2.5 first:border-t-0" },
                tag("div", { className: "min-w-0 flex-1" },
                  tag("p", { className: "nums" }, name),
                  tag("p", { className: "nums break-words text-sm text-muted" },
                    formatDay(x.read_on, t),
                    ", ",
                    t.deen.ayahs(size(x)),
                    x.note && `. ${x.note}`)),
                tag("a", { href: `https://quran.com/${x.surah}/${x.from_ayah}-${x.to_ayah}`, target: "_blank", rel: "noreferrer", "aria-label": `${t.deen.read}: ${name}`, title: t.deen.read, className: "-my-1 flex size-10 shrink-0 items-center justify-center text-muted hover:text-leaf" },
                  tag(ExternalLink, { size: 17, "aria-hidden": true })),
                tag(RowActions, { name: name, onEdit: () => setEdit({ log: x }), onRemove: async () => { if (await confirmRemove(name))
                    run(() => remove.mutateAsync({ id: x.id }), t.common.removed); } })));
            }))),
            logs.data.length > limit && tag(Button, { className: "mt-3 w-full", onClick: () => setLimit(limit + 20) }, t.knowledge.more)))));
    }),
    edit && (tag(FormDialog, { title: l ? t.common.edit : t.deen.addReading, schema: schemas.reading, onClose: () => setEdit(null), defaults: { read_on: l?.read_on ?? now, surah: String(l?.surah ?? next.surah), from_ayah: String(l?.from_ayah ?? next.from), to_ayah: l ? String(l.to_ayah) : "", note: l?.note ?? "" }, fields: (v) => [
        { name: "surah", label: t.deen.surah, type: "select", options: SURAHS[locale].map((s, i) => [String(i + 1), `${i + 1}. ${s}`]), hint: t.deen.ayahRange(AYAHS[Number(v.surah) - 1]) },
        { name: "from_ayah", label: t.deen.from, type: "number", half: true },
        { name: "to_ayah", label: t.deen.to, type: "number", half: true },
        { name: "read_on", label: t.common.date, type: "date" },
        { name: "note", label: t.common.note, optional: true },
      ], save: (v) => save.mutateAsync({ id: l?.id, ...v }) }))));
}

const PRAYERS = ["fajr", "dhuhr", "asr", "maghrib", "isha"];
function Prayer() {
  const t = useT();
  const now = useToday();
  const week = dayRange(addDays(now, -6), now);
  const logs = useRows("prayer_logs", { gte: { log_date: week[0] }, order: [["log_date", true], ["prayer", true]] });
  const add = useSave("prayer_logs");
  const remove = useRemove("prayer_logs");
  const { run } = useFeedback();
  return (tag(Section, { className: "max-w-2xl" },
    tag(Loaded, { of: [logs], rows: 5 }, () => {
      const done = new Set(logs.data.map((l) => `${l.log_date}:${l.prayer}`));
      return (tag(Fragment, null,
        tag("p", { className: "mb-1" }, t.deen.prayerHint),
        tag("p", { className: "nums mb-4 text-muted" }, t.deen.prayedWeek(done.size, 35)),
        tag("table", { className: "w-full table-fixed text-center" },
          tag("thead", null,
            tag("tr", { className: "text-sm text-muted" },
              tag("th", { className: "w-1/4" },
                tag("span", { className: "sr-only" }, t.deen.tabs.prayer)),
              week.map((d) => tag("th", { key: d, className: cx("pb-2 font-normal", d === now && "text-leaf") }, t.weekdaysShort[weekdayIndex(d)])))),
          tag("tbody", null, PRAYERS.map((p) => (tag("tr", { key: p, className: "border-t border-line" },
            tag("th", { className: "py-1 text-left font-normal" }, t.deen.prayers[p]),
            week.map((d) => {
              const on = done.has(`${d}:${p}`);
              return (tag("td", { key: d },
                tag("button", { type: "button", role: "checkbox", "aria-checked": on, "aria-label": `${t.deen.prayers[p]}, ${formatDay(d, t)}`, disabled: add.isPending || remove.isPending, onClick: () => run(() => on ? remove.mutateAsync({ log_date: d, prayer: p }) : add.mutateAsync({ log_date: d, prayer: p })), className: "flex h-11 w-full items-center justify-center" },
                  tag("span", { className: cx("size-5 rounded-full border transition-colors", on ? "border-leaf bg-lime" : d === now ? "border-leaf" : "border-line-strong") }))));
            }))))))));
    })));
}

const PHRASES = ["subhanallah", "alhamdulillah", "allahuakbar", "istighfar", "tahlil"];
function Dhikr() {
  const t = useT();
  const now = useToday();
  const filter = { eq: { log_date: now } };
  const logs = useRows("dhikr_logs", filter);
  const remove = useRemove("dhikr_logs");
  const { run, confirm } = useFeedback();
  const [phrase, setPhrase] = useState("subhanallah");
  const count = (p) => logs.data?.find((l) => l.phrase === p)?.count ?? 0;
  const tap = () => run(async () => addDhikr(phrase, now, 1));
  return (tag("div", { className: "max-w-xl" },
    tag(Chips, { label: t.deen.tabs.dhikr, value: phrase, onChange: setPhrase, options: PHRASES.map((p) => [p, t.deen.phrases[p]]) }),
    tag(Loaded, { of: [logs] }, () => (tag("div", { className: "mt-6 flex flex-col items-center gap-5" },
      tag("button", { type: "button", onClick: tap, "aria-label": `${t.deen.phrases[phrase]}. ${t.deen.tapCount}`, className: "flex size-64 select-none touch-manipulation flex-col items-center justify-center rounded-full border-2 border-leaf bg-surface transition-colors active:bg-sage" },
        tag("span", { className: "nums text-6xl font-semibold", "aria-live": "polite" }, count(phrase)),
        tag("span", { className: "mt-2 max-w-48 text-center text-muted" }, t.deen.phrases[phrase])),
      tag("p", { className: "text-sm text-muted" }, t.deen.tapCount),
      tag(Button, { small: true, disabled: !count(phrase), onClick: async () => {
          if (await confirm({ title: t.deen.resetDhikr, body: t.deen.resetDhikrBody, action: t.deen.reset }))
            run(() => remove.mutateAsync({ phrase, log_date: now }));
        } }, t.deen.reset),
      logs.data.length > 0 && (tag(Section, { title: t.deen.todayCount, className: "w-full" },
        tag("ul", null, PHRASES.filter((p) => count(p)).map((p) => tag("li", { key: p, className: "nums flex justify-between border-t border-line py-2 first:border-t-0" },
          tag("span", null, t.deen.phrases[p]),
          tag("span", null, count(p))))))))))));
}

function Duas() {
  const t = useT();
  const duas = useRows("duas");
  const save = useSave("duas");
  const remove = useRemove("duas");
  const { run, confirmRemove } = useFeedback();
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  const d = edit?.dua;
  return (tag(Fragment, null,
    tag("p", { className: "mb-4 max-w-prose text-muted" }, t.deen.duaNote),
    tag("div", { className: "mb-4 flex flex-col gap-2 sm:flex-row" },
      tag(SearchBox, { value: query, onChange: setQuery, label: t.common.search }),
      tag(Button, { variant: "primary", icon: Plus, className: "shrink-0", onClick: () => setEdit({}) }, t.deen.newDua)),
    tag(Loaded, { of: [duas] }, () => {
      const q = query.trim().toLowerCase();
      const list = duas.data.filter((x) => `${x.title} ${x.transliteration} ${x.meaning} ${x.arabic}`.toLowerCase().includes(q));
      if (!list.length)
        return tag(Section, null,
          tag(Empty, null, q ? t.common.notFound : t.deen.emptyDuas));
      return (tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, list.map((x) => (tag("li", { key: x.id, className: "min-w-0 rounded-card bg-surface p-5 sm:p-6" },
        tag("div", { className: "flex items-start justify-between gap-3" },
          tag("h3", { className: "min-w-0 break-words text-lg font-semibold" }, x.title),
          tag(RowActions, { name: x.title, onEdit: () => setEdit({ dua: x }), onRemove: async () => { if (await confirmRemove(x.title))
              run(() => remove.mutateAsync({ id: x.id }), t.common.removed); } })),
        x.arabic && tag("p", { dir: "rtl", lang: "ar", className: "my-3 whitespace-pre-wrap break-words text-2xl leading-loose" }, x.arabic),
        x.transliteration && tag("p", { className: "whitespace-pre-wrap break-words text-leaf" }, x.transliteration),
        x.meaning && tag("p", { className: "mt-2 whitespace-pre-wrap break-words" }, x.meaning),
        tag("p", { className: "mt-3 break-words text-sm text-muted" },
          t.deen.source,
          ": ",
          x.source))))));
    }),
    edit && (tag(FormDialog, { title: d ? t.common.edit : t.deen.newDua, schema: schemas.dua, onClose: () => setEdit(null), defaults: { title: d?.title ?? "", arabic: d?.arabic ?? "", transliteration: d?.transliteration ?? "", meaning: d?.meaning ?? "", source: d?.source ?? "" }, fields: [
        { name: "title", label: t.deen.duaTitle },
        { name: "arabic", label: t.deen.arabic, type: "textarea", optional: true, dir: "rtl", lang: "ar" },
        { name: "transliteration", label: t.deen.translit, type: "textarea", optional: true },
        { name: "meaning", label: t.deen.meaning, type: "textarea", optional: true },
        { name: "source", label: t.deen.source, hint: t.deen.sourceHint },
      ], save: (v) => save.mutateAsync({ id: d?.id, ...v }) }))));
}

export function Deen() {
  const t = useT();
  const [tab, setTab] = useTab(["worship", "quran", "prayer", "dhikr", "duas", "notes", "reflect"]);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.deen }),
    tag(Tabs, { labels: t.deen.tabs, value: tab, onChange: setTab }),
    tab === "worship" && tag(Worship, null),
    tab === "quran" && tag(Quran, null),
    tab === "prayer" && tag(Prayer, null),
    tab === "dhikr" && tag(Dhikr, null),
    tab === "duas" && tag(Duas, null),
    tab === "notes" && tag(Notes, { area: "deen" }),
    tab === "reflect" && tag(Entries, { only: "deen" })));
}
