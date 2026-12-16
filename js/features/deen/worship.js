import { tag } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { CheckButton, cx, Loaded, Progress, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDay } from "../../i18n/format.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import { addDays, dayRange, weekdayIndex } from "../../lib/dates.js";
import { coveredAyahs, TOTAL_AYAHS } from "../../lib/quran.js";

const ITEMS = ["quran", "morning", "evening", "dua", "charity", "fasting", "night", "knowledge"];

/** Today's checklist with the last seven days, and what has been learned so far. Nothing is ticked automatically. */
export function Worship() {
  const t = useT();
  const now = useToday();
  const week = dayRange(addDays(now, -6), now);
  const logs = useRows("worship_logs", { gte: { log_date: week[0] }, order: [["log_date", true], ["item", true]] });
  const readings = useRows("quran_reading_logs", { order: [["read_on", false], ["created_at", false]] });
  const notes = useRows("notes", { eq: { area: "deen" } });
  const duas = useRows("duas");
  const add = useSave("worship_logs");
  const remove = useRemove("worship_logs");
  const { run } = useFeedback();
  return (tag(Loaded, { of: [logs, readings, notes, duas], rows: 6 }, () => {
    const on = (day, item) => logs.data.some((l) => l.log_date === day && l.item === item);
    const covered = coveredAyahs(readings.data);
    return (tag("div", { className: "grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start" },
      tag(Section, { title: t.deen.worshipTitle },
        tag("p", { className: "mb-3 max-w-prose text-sm text-muted" }, t.deen.worshipHint),
        tag("ul", null, ITEMS.map((item) => {
          const done = on(now, item);
          return (tag("li", { key: item, className: "flex items-center gap-4 border-t border-line py-3 first:border-t-0" },
            tag(CheckButton, { checked: done, label: t.deen.worshipItems[item], disabled: add.isPending || remove.isPending, onClick: () => run(() => (done ? remove.mutateAsync({ log_date: now, item }) : add.mutateAsync({ log_date: now, item }))) }),
            tag("span", { className: "min-w-0 flex-1 break-words" }, t.deen.worshipItems[item]),
            tag("span", { className: "flex shrink-0 gap-1", "aria-hidden": true }, week.map((d) => tag("span", { key: d, className: cx("size-2.5 rounded-full", on(d, item) ? "bg-lime" : "bg-sage") })))));
        }))),
      tag("div", { className: "space-y-4" },
        tag(Section, { title: t.deen.worshipWeek },
          tag("ol", { className: "grid grid-cols-7 gap-1.5" }, week.map((d) => {
            const n = logs.data.filter((l) => l.log_date === d).length;
            return tag("li", { key: d, "aria-label": `${formatDay(d, t)}: ${t.deen.worshipCount(n)}`, className: cx("flex flex-col items-center rounded-full py-3 text-sm", n ? "bg-lime" : "bg-sage") },
              tag("span", null, t.weekdaysShort[weekdayIndex(d)]),
              tag("span", { className: "nums font-semibold" }, n));
          }))),
        tag(Section, { title: t.deen.progressTitle },
          tag("p", { className: "nums mb-2" }, t.deen.covered(covered, TOTAL_AYAHS)),
          tag(Progress, { large: true, value: (covered / TOTAL_AYAHS) * 100, label: t.deen.progressQuran }),
          tag("dl", { className: "mt-4" },
            tag("div", { className: "flex justify-between border-t border-line py-2" },
              tag("dt", null, t.deen.progressNotes),
              tag("dd", { className: "nums font-semibold" }, notes.data.length)),
            tag("div", { className: "flex justify-between border-t border-line py-2" },
              tag("dt", null, t.deen.progressDuas),
              tag("dd", { className: "nums font-semibold" }, duas.data.length)))))));
  }));
}
