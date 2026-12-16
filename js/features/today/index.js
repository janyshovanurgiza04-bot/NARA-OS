import { tag, Fragment, useState } from "../../core/dom.js";
import { Check } from "../../core/icons.js";
import { motion } from "../../core/motion.js";
import { useToday, useAccount } from "../../shell/providers.js";
import { cx, SPRING, Button, CheckButton, Empty, inputClass, Loaded, Progress, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatFullDay, formatDay } from "../../i18n/format.js";
import { addDays, dayRange, weekdayIndex, weekStart, daysBetween } from "../../lib/dates.js";
import { Link } from "../../core/router.js";
import { HabitIcon, useHabitLogs, useToggleHabit } from "../habits/index.js";
import { byTime, QuickAdd, TaskItem } from "../tasks/items.js";
import { useFeedback } from "../../ui/feedback.js";
import { Flame, Trophy, WinkingFace } from "../../ui/shapes.js";
import { useRows, useSave } from "../../lib/data.js";
import { bestStreak, periodStreak } from "../../lib/periods.js";

/** What was planned for a day and how much of it was done: tasks due (or finished) that day plus daily habits. */
export function dayScore({ tasks, habits, logs }, day) {
  const list = tasks.filter((t) => t.due_date === day || (t.completed_on === day && !t.due_date));
  const marked = new Set(logs.filter((l) => l.log_date === day).map((l) => l.habit_id));
  const daily = habits.filter((h) => !h.archived && h.frequency === "daily" && (h.started_on <= day || marked.has(h.id)));
  return { done: list.filter((t) => t.completed_on).length + daily.filter((h) => marked.has(h.id)).length, total: list.length + daily.length };
}

/** Monday to Sunday. Each pill fills with the share of that day's plan that is done. */
export function WeekPills({ selected, onSelect, score }) {
  const t = useT();
  const now = useToday();
  const first = weekStart(selected);
  return (tag("div", { className: "grid grid-cols-7 gap-1.5 sm:gap-2" }, dayRange(first, addDays(first, 6)).map((d) => {
    const { done, total } = score(d);
    const full = total > 0 && done === total;
    return (tag(motion.button, { key: d, type: "button", whileTap: { scale: 0.92 }, transition: SPRING, "aria-pressed": d === selected, "aria-label": `${formatFullDay(d, t)}: ${t.home.dayScore(done, total)}`, onClick: () => onSelect(d), className: cx("relative flex h-24 min-w-0 flex-col items-center justify-between overflow-hidden rounded-full bg-sage py-3", d === selected && "ring-2 ring-charcoal ring-offset-2 ring-offset-surface") },
      tag(motion.span, { "aria-hidden": true, className: "absolute inset-x-0 bottom-0 bg-lime", initial: { height: 0 }, animate: { height: total ? `${(done / total) * 100}%` : "0%" }, transition: { type: "spring", stiffness: 90, damping: 16 } }),
      tag("span", { className: "relative text-sm" }, t.weekdaysShort[weekdayIndex(d)]),
      tag("span", { className: cx("nums relative flex size-8 items-center justify-center rounded-full font-semibold", d === now && "bg-charcoal text-white") }, full ? tag(Check, { size: 17, strokeWidth: 3, "aria-hidden": true }) : Number(d.slice(8)))));
  })));
}

function Hero() {
  const t = useT();
  const now = useToday();
  const { account } = useAccount();
  const lines = t.home.lines;
  return (tag("header", { className: "relative mb-4 overflow-hidden rounded-card bg-lime p-5 sm:p-7" },
    tag(motion.svg, { "aria-hidden": true, viewBox: "0 0 100 50", className: "absolute -bottom-px right-[22%] hidden w-32 text-white/60 sm:block", animate: { y: [0, 18, 0], x: [0, -22, 0] }, transition: { duration: 4, repeat: Infinity, ease: "easeInOut" } },
      tag("path", { d: "M0 50a50 50 0 0 1 100 0z", fill: "currentColor" })),
    tag(motion.svg, { "aria-hidden": true, viewBox: "0 0 100 100", className: "absolute -bottom-5 right-[6%] w-20 text-coral sm:w-28", animate: { rotate: [0, 24, -10, 0], y: [0, -16, 0, 0] }, transition: { duration: 4.5, repeat: Infinity, ease: "easeInOut" } },
      tag("path", { d: "M50 16 88 82H12z", fill: "currentColor", stroke: "currentColor", strokeWidth: "20", strokeLinejoin: "round" })),
    tag(motion.span, { "aria-hidden": true, className: "absolute right-[36%] top-6 hidden size-4 sm:block rounded-full bg-white", animate: { y: [0, 30, 0], x: [0, 16, 0] }, transition: { duration: 3.2, repeat: Infinity, ease: "easeInOut" } }),
    tag(WinkingFace, { className: "absolute bottom-3 right-[15%] w-16 sm:right-[14%] sm:w-20" }),
    tag("div", { className: "relative flex items-start justify-between gap-4" },
      tag("div", { className: "min-w-0" },
        tag("h1", { className: "break-words font-display text-3xl font-bold leading-tight sm:text-4xl" }, t.today.hello(account.name)),
        tag("p", { className: "mt-1.5" }, formatFullDay(now, t))),
      tag(Link, { href: "/settings", "aria-label": t.settings.profile, className: "flex size-12 shrink-0 items-center justify-center rounded-full bg-charcoal font-display text-lg font-bold uppercase text-white" }, account.name.trim()[0] ?? "N")),
    tag("p", { className: "relative mt-6 max-w-[62%] text-lg leading-snug sm:max-w-md" }, lines[daysBetween("2026-01-01", now) % lines.length])));
}

/** Today's figures from the other modules. Zero means nothing was recorded yet. */
function Stats() {
  const t = useT();
  const now = useToday();
  const study = useRows("study_sessions", { eq: { studied_on: now } });
  const exercises = useRows("exercise_results", { eq: { done_on: now } });
  const reviews = useRows("flashcard_reviews", { eq: { reviewed_on: now } });
  const quran = useRows("quran_reading_logs", { eq: { read_on: now } });
  return (tag("div", { className: "rounded-card bg-sage p-5" },
    tag("h2", { className: "mb-2 text-sm" }, t.home.stats),
    tag(Loaded, { of: [study, exercises, reviews, quran], rows: 1 }, () => {
      const minutes = study.data.reduce((n, s) => n + s.minutes, 0) + Math.round(exercises.data.reduce((n, x) => n + x.seconds, 0) / 60);
      const rows = [[t.home.study, t.common.minutes(minutes)], [t.home.reviewed, String(reviews.data.length)], [t.home.ayahs, String(quran.data.reduce((n, l) => n + l.to_ayah - l.from_ayah + 1, 0))]];
      return tag("dl", null, rows.map(([k, v]) => tag("div", { key: k, className: "flex justify-between gap-2 py-0.5" },
        tag("dt", null, k),
        tag("dd", { className: "nums font-semibold" }, v))));
    })));
}

function Bento({ habits, logs }) {
  const t = useT();
  const now = useToday();
  const daily = habits.filter((h) => !h.archived && h.frequency === "daily");
  const done = daily.filter((h) => logs.some((l) => l.habit_id === h.id && l.log_date === now)).length;
  const days = logs.map((l) => l.log_date);
  const streak = periodStreak(days, now, "daily");
  const best = bestStreak(days, "daily");
  const share = daily.length ? done / daily.length : 0;
  return (tag("div", { className: "grid grid-cols-2 gap-3 sm:gap-4" },
    tag(Link, { href: "/habits", className: "rounded-card bg-charcoal p-5 text-white" },
      tag("p", { className: "text-sm" }, t.home.habitsDone),
      tag("div", { className: "mt-3 flex items-center gap-3" },
        tag("svg", { viewBox: "0 0 40 40", className: "size-14 shrink-0 -rotate-90", "aria-hidden": true, fill: "none", strokeWidth: "6", strokeLinecap: "round" },
          tag("circle", { cx: "20", cy: "20", r: "16", stroke: "#fff", strokeOpacity: ".18" }),
          share > 0 && tag(motion.circle, { cx: "20", cy: "20", r: "16", stroke: "#95C93D", initial: { pathLength: 0 }, animate: { pathLength: share }, transition: { type: "spring", stiffness: 60, damping: 15 } })),
        tag("p", { className: "nums font-display text-xl font-bold" },
          done,
          "/",
          daily.length))),
    tag("div", { className: "rounded-card bg-coral p-5" },
      tag("p", { className: "text-sm" }, t.home.streak),
      tag("div", { className: "mt-2 flex items-end gap-3" },
        tag(Flame, { lit: streak > 0, className: "h-16" }),
        tag("p", { className: "nums font-display text-3xl font-bold" }, streak)),
      !streak && tag("p", { className: "mt-2 text-sm leading-snug" }, t.home.streakNone)),
    tag(Stats, null),
    tag("div", { className: "rounded-card bg-surface p-5" },
      tag("p", { className: "text-sm text-muted" }, t.home.best),
      tag("div", { className: "mt-3 flex items-center gap-3" },
        tag(Trophy, { className: "h-14" }),
        tag("p", { className: "nums font-display text-lg font-bold" }, t.home.days(best))))));
}

function TaskBoard({ tasks }) {
  const t = useT();
  const now = useToday();
  const done = tasks.filter((x) => x.completed_on).length;
  const figures = [[t.home.total, tasks.length, "bg-charcoal"], [t.home.done, done, "bg-lime"], [t.home.remaining, tasks.length - done, "bg-coral"]];
  const upcoming = tasks.filter((x) => !x.completed_on && x.due_date && x.due_date > now).sort(byTime).slice(0, 4);
  return (tag(Section, { title: t.home.board, action: tag(Link, { href: "/tasks?tab=all", className: "text-sm font-semibold text-leaf underline-offset-4 hover:underline" }, t.home.all) },
    tag("dl", { className: "space-y-3" }, figures.map(([label, n, color]) => (tag("div", { key: label },
      tag("div", { className: "mb-1 flex justify-between" },
        tag("dt", null, label),
        tag("dd", { className: "nums font-semibold" }, n)),
      tag("div", { "aria-hidden": true, className: "h-3.5 overflow-hidden rounded-full bg-mint" },
        tag(motion.div, { className: cx("h-full rounded-full", color), initial: { width: 0 }, animate: { width: tasks.length ? `${(n / tasks.length) * 100}%` : "0%" }, transition: { type: "spring", stiffness: 80, damping: 17 } })))))),
    tag("h3", { className: "mb-1 mt-6 font-semibold" }, t.home.upcoming),
    upcoming.length ? tag("ul", null, upcoming.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true }))) : tag("p", { className: "text-muted" }, t.home.noUpcoming)));
}

function Reflection() {
  const t = useT();
  const now = useToday();
  const entries = useRows("journal_entries", { eq: { entry_date: now, kind: "reflection" } });
  return (tag(Section, { title: t.today.reflection },
    tag(Loaded, { of: [entries], rows: 1 }, () => tag(ReflectionForm, { key: entries.data[0]?.id ?? now, id: entries.data[0]?.id, initial: entries.data[0]?.body ?? "" }))));
}
function ReflectionForm({ id, initial }) {
  const t = useT();
  const now = useToday();
  const save = useSave("journal_entries");
  const { run } = useFeedback();
  const [body, setBody] = useState(initial);
  return (tag("form", { onSubmit: (e) => { e.preventDefault(); run(() => save.mutateAsync({ id, kind: "reflection", entry_date: now, body: body.trim() }), t.common.saved); } },
    tag("textarea", { rows: 3, maxLength: 20000, value: body, onChange: (e) => setBody(e.target.value), placeholder: t.today.reflectionHint, "aria-label": t.today.reflection, className: inputClass }),
    tag(Button, { type: "submit", small: true, className: "mt-2", busy: save.isPending, disabled: !body.trim() || body.trim() === initial }, t.today.saveReflection)));
}

export function Today() {
  const t = useT();
  const now = useToday();
  const [picked, setPicked] = useState(null);
  const day = picked ?? now; // follows midnight until a day is chosen
  const tasks = useRows("tasks");
  const habits = useRows("habits");
  const logs = useHabitLogs();
  const { toggle, busy } = useToggleHabit();
  return (tag(Fragment, null,
    tag(Hero, null),
    tag(Loaded, { of: [tasks, habits, logs], rows: 6 }, () => {
      const data = { tasks: tasks.data, habits: habits.data, logs: logs.data };
      const score = (d) => dayScore(data, d);
      const week = dayRange(weekStart(now), addDays(weekStart(now), 6)).map(score).reduce((a, b) => ({ done: a.done + b.done, total: a.total + b.total }));
      const selected = score(day);
      const daily = data.habits.filter((h) => !h.archived && h.frequency === "daily");
      const marked = new Set(data.logs.filter((l) => l.log_date === day).map((l) => l.habit_id));
      const list = data.tasks.filter((x) => x.due_date === day || (!x.due_date && x.completed_on === day) || (day === now && !x.completed_on && x.due_date && x.due_date < now)).sort(byTime);
      return (tag("div", { className: "grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start" },
        tag("div", { className: "stagger grid min-w-0 gap-4" },
          tag(Section, { title: t.home.dailyGoal, action: tag("span", { className: "nums text-sm text-muted" }, t.home.dayScore(selected.done, selected.total)) },
            tag(WeekPills, { selected: day, onSelect: setPicked, score: score }),
            tag("p", { className: "nums mb-2 mt-5 text-sm text-muted" }, week.total ? t.home.weekProgress(week.done, week.total) : t.home.weekEmpty),
            tag(Progress, { large: true, value: week.total ? (week.done / week.total) * 100 : 0, label: t.home.dailyGoal })),
          tag(Section, { title: day === now ? t.today.tasks : `${t.today.tasks}, ${formatDay(day, t)}` },
            tag(QuickAdd, { key: day, due: day }),
            list.length ? tag("ul", null, list.map((x) => tag(TaskItem, { key: x.id, task: x }))) : tag(Empty, null, day === now ? t.today.emptyTasks : t.today.emptyDay)),
          tag(TaskBoard, { tasks: data.tasks })),
        tag("div", { className: "stagger grid min-w-0 gap-4" },
          tag(Bento, { habits: data.habits, logs: data.logs }),
          tag(Section, { title: day === now ? t.today.habits : t.home.habitsFor(formatDay(day, t)), action: tag(Link, { href: "/habits", className: "text-sm font-semibold text-leaf underline-offset-4 hover:underline" }, t.home.all) }, daily.length ? tag("ul", null, daily.map((h) => (tag("li", { key: h.id, className: "flex items-center gap-3 border-t border-line py-2 first:border-t-0" },
            tag(HabitIcon, { icon: h.icon, className: "shrink-0 text-muted" }),
            tag("span", { className: "min-w-0 flex-1 break-words" }, h.name),
            tag(CheckButton, { checked: marked.has(h.id), disabled: busy || day > now, label: h.name, onClick: () => toggle(h.id, day, marked.has(h.id)) }))))) : tag(Empty, { action: tag(Link, { href: "/habits", className: "font-semibold text-leaf underline underline-offset-4" }, t.today.newHabit) }, t.today.emptyHabits)),
          tag(Reflection, null))));
    })));
}
