import { ChevronLeft, ChevronRight } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { BarChart } from "../../ui/chart.js";
import { Chips, Empty, IconButton, Loaded, PageHeader, Progress, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDay, formatMonth } from "../../i18n/format.js";
import { useRows } from "../../lib/data.js";
import { addDays, addMonths, dayRange, monthEnd, monthStart, toDay, weekdayIndex, weekStart } from "../../lib/dates.js";
import { JAPANESE } from "../../lib/features.js";
import { periodRate } from "../../lib/periods.js";

/** Weekly and monthly reports, computed from what the user recorded. Nothing is estimated. */
export function Growth() {
  const t = useT();
  const now = useToday();
  const [period, setPeriod] = useState("week");
  const [offset, setOffset] = useState(0);
  const start = period === "week" ? addDays(weekStart(now), offset * 7) : addMonths(now, offset);
  const end = period === "week" ? addDays(start, 6) : monthEnd(start);
  const before = period === "week" ? addDays(start, -7) : addMonths(start, -1);
  const range = (column) => ({ gte: { [column]: before }, lte: { [column]: end }, order: [[column, true], ["created_at", true]] });
  const tasks = useRows("tasks", range("completed_on"));
  const habits = useRows("habits");
  const logs = useRows("habit_logs", range("log_date"));
  const exercises = useRows("exercise_results", range("done_on"));
  const study = useRows("study_sessions", range("studied_on"));
  const reviews = useRows("flashcard_reviews", range("reviewed_on"));
  const quizzes = useRows("quizzes", range("taken_on"));
  const journal = useRows("journal_entries", range("entry_date"));
  const learned = useRows("learning_progress", range("learned_on"));
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const days = dayRange(start, end);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.growth }),
    tag("div", { className: "mb-6 flex flex-wrap items-center justify-between gap-3" },
      tag(Chips, { label: t.nav.growth, value: period, onChange: (p) => { setPeriod(p); setOffset(0); }, options: [["week", t.growth.week], ["month", t.growth.month]] }),
      tag("div", { className: "flex items-center" },
        tag(IconButton, { icon: ChevronLeft, label: t.common.prev, onClick: () => setOffset(offset - 1) }),
        tag("h2", { className: "min-w-40 text-center font-display font-semibold text-lg" }, period === "month" ? formatMonth(monthStart(start), t) : `${formatDay(start, t)} – ${formatDay(end, t)}`),
        tag(IconButton, { icon: ChevronRight, label: t.common.next, disabled: offset >= 0, onClick: () => setOffset(offset + 1) }))),
    tag(Loaded, { of: [tasks, habits, logs, exercises, study, reviews, quizzes, journal, learned, words], rows: 6 }, () => {
      const split = (list, day) => ({ cur: list.filter((x) => day(x) >= start && day(x) <= end), prev: list.filter((x) => day(x) < start && day(x) >= before) });
      const T = split(tasks.data, (x) => x.completed_on);
      const S = split([
        ...study.data.map((x) => ({ day: x.studied_on, minutes: x.minutes })),
        ...exercises.data.map((x) => ({ day: x.done_on, minutes: x.seconds / 60 })),
      ], (x) => x.day);
      const R = split(reviews.data, (x) => x.reviewed_on);
      const Q = split(quizzes.data, (x) => x.taken_on);
      const J = split(journal.data, (x) => x.entry_date);
      const L = split(learned.data, (x) => x.learned_on);
      const W = split(words.data, (x) => toDay(new Date(x.created_at)));
      const minutes = (l) => Math.round(l.reduce((n, x) => n + x.minutes, 0));
      const accuracy = (l) => l.length ? `${Math.round((l.reduce((n, x) => n + x.correct, 0) / l.reduce((n, x) => n + x.total, 0)) * 100)}%` : null;
      // A habit is only judged in a report at least as long as its own rhythm.
      const fits = period === "week" ? ["daily", "weekly"] : ["daily", "weekly", "monthly"];
      const perHabit = habits.data.filter((h) => !h.archived && fits.includes(h.frequency)).map((h) => ({ h, ...periodRate(logs.data.filter((l) => l.habit_id === h.id).map((l) => l.log_date), h.started_on, start, end < now ? end : now, h.frequency) })).filter((x) => x.possible > 0);
      const possible = perHabit.reduce((n, x) => n + x.possible, 0);
      const done = perHabit.reduce((n, x) => n + x.done, 0);
      if (![T, S, R, Q, J, L, W].some((x) => x.cur.length) && !done)
        return tag(Section, null,
          tag(Empty, null, t.growth.noData));
      const figure = (label, value, prev) => value !== null && (tag("div", { key: label, className: "flex items-baseline justify-between gap-4 border-t border-line py-2.5 first:border-t-0" },
        tag("dt", null, label),
        tag("dd", { className: "nums text-right text-lg font-semibold" },
          value,
          prev !== undefined && prev !== null && tag("span", { className: "block text-sm font-normal text-muted" }, t.growth.prev(String(prev))))));
      const chart = (title, values, format) => (tag(BarChart, { title: title, series: [title], format: format, data: days.map((d) => ({ label: period === "week" ? t.weekdaysShort[weekdayIndex(d)] : String(Number(d.slice(8))), detail: formatDay(d, t), values: [values(d)] })) }));
      return (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
        tag(Section, { title: t.growth.productivity },
          tag("dl", null,
            figure(t.growth.tasksDone, T.cur.length, T.prev.length),
            figure(t.growth.habitRate, possible ? `${Math.round((done / possible) * 100)}%` : null),
            figure(t.growth.entries, J.cur.length, J.prev.length))),
        tag(Section, { title: t.growth.learning },
          tag("dl", null,
            figure(t.growth.study, t.common.minutes(minutes(S.cur)), t.common.minutes(minutes(S.prev))),
            figure(t.growth.reviews, R.cur.length, R.prev.length),
            figure(t.growth.newWords, W.cur.length, W.prev.length),
            (JAPANESE || L.cur.length + L.prev.length > 0) && figure(t.growth.learned, L.cur.length, L.prev.length),
            figure(t.growth.quiz, accuracy(Q.cur), accuracy(Q.prev)))),
        tag(Section, null, chart(t.growth.perDayTasks, (d) => T.cur.filter((x) => x.completed_on === d).length)),
        tag(Section, null, chart(t.growth.perDayStudy, (d) => minutes(S.cur.filter((x) => x.day === d)), t.common.minutes)),
        perHabit.length > 0 && (tag(Section, { title: t.growth.habitTable, className: "lg:col-span-2" },
          tag("ul", { className: "grid gap-x-8 gap-y-4 sm:grid-cols-2" }, perHabit.map((x) => (tag("li", { key: x.h.id },
            tag("p", { className: "mb-1.5 flex justify-between gap-3" },
              tag("span", { className: "min-w-0 break-words" }, x.h.name),
              tag("span", { className: "nums shrink-0 text-muted" }, x.h.frequency === "daily" ? t.growth.habitDays(x.done, x.possible) : t.growth.habitTimes(x.done, x.possible))),
            tag(Progress, { value: (x.done / x.possible) * 100, label: x.h.name })))))))));
    })));
}
