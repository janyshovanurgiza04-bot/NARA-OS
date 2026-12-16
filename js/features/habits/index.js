import { Archive, ArchiveRestore, Bell, BookOpen, ChevronLeft, ChevronRight, Droplets, Dumbbell, Feather, Heart, Languages, MoonStar, Plus, Star } from "../../core/icons.js";
import { tag, Fragment, useState, useSyncExternalStore } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, CheckButton, cx, Empty, IconButton, Loaded, PageHeader, Progress, RowActions, Section, Tabs, useTab } from "../../ui/kit.js";
import { Flame } from "../../ui/shapes.js";
import { useT } from "../../i18n/index.js";
import { formatDay, formatMonth } from "../../i18n/format.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import { addDays, addMonths, dayRange, monthEnd, monthStart, weekdayIndex, weekStart } from "../../lib/dates.js";
import { bestStreak, FREQUENCIES, periodRate, periodStart, periodStreak, shiftPeriod } from "../../lib/periods.js";
import * as schemas from "../../lib/schemas.js";
const ICONS = { star: Star, quran: MoonStar, language: Languages, exercise: Dumbbell, water: Droplets, book: BookOpen, journal: Feather, heart: Heart };
const SUGGESTED = ["quran", "language", "exercise", "water", "book", "journal"];
export const HabitIcon = ({ icon, className }) => { const I = ICONS[icon] ?? Star; return tag(I, { size: 20, className: className, "aria-hidden": true }); };

/** Every screen asks for logs the same way, so they share one cached copy. */
export const useHabitLogs = () => useRows("habit_logs", { order: [["log_date", true], ["id", true]] });

/** Marks one day, or removes exactly that day. */
export function useToggleHabit() {
  const log = useSave("habit_logs");
  const unlog = useRemove("habit_logs");
  const { run } = useFeedback();
  return {
    busy: log.isPending || unlog.isPending,
    toggle: (habit_id, log_date, done) => run(() => (done ? unlog : log).mutateAsync({ habit_id, log_date })),
  };
}

function HabitDialog({ habit, preset, onClose }) {
  const t = useT();
  const now = useToday();
  const save = useSave("habits");
  return (tag(FormDialog, { title: habit ? t.common.edit : t.today.newHabit, schema: schemas.habit, onClose: onClose, defaults: {
      name: habit?.name ?? "", frequency: habit?.frequency ?? preset.frequency, icon: habit?.icon ?? "star",
      duration_minutes: habit?.duration_minutes ? String(habit.duration_minutes) : "", reminder_time: habit?.reminder_time?.slice(0, 5) ?? "",
    }, fields: [
      { name: "name", label: t.today.habitName, placeholder: t.today.habitPlaceholder },
      { name: "frequency", label: t.habits.frequency, type: "select", half: true, options: FREQUENCIES.map((f) => [f, t.habits.frequencies[f]]) },
      { name: "icon", label: t.habits.icon, type: "select", half: true, options: schemas.HABIT_ICONS.map((i) => [i, t.habits.icons[i]]) },
      { name: "duration_minutes", label: t.habits.duration, type: "number", optional: true },
      { name: "reminder_time", label: t.habits.reminder, type: "time", optional: true, hint: t.habits.reminderHint },
    ], save: (v) => save.mutateAsync({ id: habit?.id, ...v, ...(habit ? {} : { started_on: now }) }) }));
}

/** Month view of a habit. Tapping a day marks or clears it. */
function History({ habit, days }) {
  const t = useT();
  const now = useToday();
  const f = habit.frequency;
  const { toggle, busy } = useToggleHabit();
  const [month, setMonth] = useState(monthStart(now));
  const done = new Set(days);
  const span = { daily: 30, weekly: 12, monthly: 12, quarterly: 8 }[f];
  const rate = periodRate(days, habit.started_on, shiftPeriod(periodStart(now, f), f, 1 - span), now, f);
  const stats = [
    [t.habits.total, t.habits.times(days.length)], [t.habits.best, String(bestStreak(days, f))],
    [t.habits.rate, rate.possible ? `${Math.round((rate.done / rate.possible) * 100)}%` : "0%"],
  ];
  return (tag("div", { className: "pt-4" },
    tag("dl", { className: "mb-4 grid grid-cols-3 gap-2" }, stats.map(([k, v]) => tag("div", { key: k, className: "rounded-2xl bg-mint px-3 py-2" },
      tag("dt", { className: "text-sm text-muted" }, k),
      tag("dd", { className: "nums text-lg font-semibold" }, v)))),
    tag("div", { className: "flex items-center justify-between" },
      tag(IconButton, { icon: ChevronLeft, label: t.common.prev, onClick: () => setMonth(addMonths(month, -1)) }),
      tag("p", null, formatMonth(month, t)),
      tag(IconButton, { icon: ChevronRight, label: t.common.next, disabled: month >= monthStart(now), onClick: () => setMonth(addMonths(month, 1)) })),
    tag("div", { className: "grid grid-cols-7 gap-1 text-center text-sm" },
      t.weekdaysShort.map((d) => tag("span", { key: d, className: "text-muted" }, d)),
      dayRange(weekStart(month), monthEnd(month)).map((d) => d < month ? tag("span", { key: d }) : (tag("button", { key: d, type: "button", role: "checkbox", "aria-checked": done.has(d), "aria-label": `${habit.name}, ${formatDay(d, t)}, ${t.habits.history}`, disabled: busy || d > now, onClick: () => toggle(habit.id, d, done.has(d)), className: cx("nums mx-auto flex size-9 items-center justify-center rounded-full transition-colors", done.has(d) ? "bg-lime font-semibold" : d > now ? "text-muted/50" : "hover:bg-sage", d === now && "ring-2 ring-charcoal") }, Number(d.slice(8)))))),
    tag("p", { className: "mt-2 text-sm text-muted" }, t.habits.historyHint)));
}

function HabitCard({ habit, days }) {
  const t = useT();
  const now = useToday();
  const save = useSave("habits");
  const remove = useRemove("habits");
  const { toggle, busy } = useToggleHabit();
  const { run, confirmRemove } = useFeedback();
  const [editing, setEditing] = useState(false);
  const f = habit.frequency;
  const current = periodStart(now, f);
  const inPeriod = days.filter((d) => d >= current && d <= now).sort();
  const count = periodStreak(days, now, f);
  const done = new Set(days);
  // Unchecking a week or month removes its latest mark only, so a busy history is never wiped by one tap.
  const main = () => (inPeriod.length ? toggle(habit.id, f === "daily" ? now : inPeriod.at(-1), true) : toggle(habit.id, now, false));
  return (tag("li", { className: "rounded-card bg-surface p-5" },
    tag("div", { className: "flex items-start gap-3" },
      tag("span", { className: cx("flex size-11 shrink-0 items-center justify-center rounded-2xl transition-colors", inPeriod.length ? "bg-lime" : "bg-sage") },
        tag(HabitIcon, { icon: habit.icon })),
      tag("div", { className: "min-w-0 flex-1" },
        tag("p", { className: cx("break-words font-semibold", habit.archived && "text-muted") }, habit.name),
        tag("p", { className: "nums text-sm text-muted" }, [habit.duration_minutes && t.common.minutes(habit.duration_minutes), habit.reminder_time?.slice(0, 5), f !== "daily" && inPeriod.length > 1 && t.habits.times(inPeriod.length)].filter(Boolean).join(", ")),
        count > 1 && !habit.archived && tag("p", { className: "nums mt-0.5 flex items-center gap-1.5 text-sm" },
          tag(Flame, { lit: true, className: "h-4" }),
          t.habits.streaks[f](count))),
      !habit.archived && tag(CheckButton, { checked: inPeriod.length > 0, disabled: busy, label: habit.name, onClick: main })),
    !habit.archived && f === "daily" && (tag("div", { className: "mt-4 flex gap-1" }, dayRange(addDays(now, -6), now).map((d) => (tag("button", { key: d, type: "button", role: "checkbox", "aria-checked": done.has(d), disabled: busy, "aria-label": `${habit.name}, ${formatDay(d, t)}`, onClick: () => toggle(habit.id, d, done.has(d)), className: cx("flex h-9 min-w-0 flex-1 items-center justify-center rounded-full text-sm transition-colors", done.has(d) ? "bg-lime font-semibold" : "bg-mint text-muted hover:bg-sage") }, t.weekdaysShort[weekdayIndex(d)]))))),
    tag("div", { className: "mt-2 flex items-start justify-between gap-2" },
      tag("details", { className: "min-w-0 flex-1" },
        tag("summary", { className: "min-h-10 content-center text-sm text-muted" }, t.habits.history),
        tag(History, { habit: habit, days: days })),
      tag("div", { className: "flex" },
        tag(IconButton, { icon: habit.archived ? ArchiveRestore : Archive, label: `${habit.archived ? t.today.unarchive : t.today.archive}: ${habit.name}`, onClick: () => run(() => save.mutateAsync({ id: habit.id, archived: !habit.archived }), t.common.saved) }),
        tag("div", { className: "mt-1" },
          tag(RowActions, { name: habit.name, onEdit: () => setEditing(true), onRemove: async () => { if (await confirmRemove(habit.name))
              run(() => remove.mutateAsync({ id: habit.id }), t.common.removed); } })))),
    editing && tag(HabitDialog, { habit: habit, preset: { frequency: f }, onClose: () => setEditing(false) })));
}

const permission = () => ("Notification" in window ? Notification.permission : "denied");
function EnableReminders() {
  const t = useT();
  const [, refresh] = useState(0);
  const state = useSyncExternalStore(() => () => { }, permission, () => "granted");
  if (state === "granted")
    return null;
  if (state === "denied")
    return tag("p", { className: "mb-4 text-sm text-muted" }, t.habits.blocked);
  return tag(Button, { icon: Bell, className: "mb-4", onClick: async () => { await Notification.requestPermission(); refresh((n) => n + 1); } }, t.habits.enable);
}

export function Habits() {
  const t = useT();
  const now = useToday();
  const habits = useRows("habits");
  const logs = useHabitLogs();
  const save = useSave("habits");
  const { run } = useFeedback();
  const [f, setF] = useTab(FREQUENCIES);
  const [adding, setAdding] = useState(false);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.habits },
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setAdding(true) }, t.today.newHabit)),
    tag(Tabs, { labels: t.habits.frequencies, value: f, onChange: setF }),
    tag(Loaded, { of: [habits, logs] }, () => {
      const daysOf = (h) => logs.data.filter((l) => l.habit_id === h.id).map((l) => l.log_date);
      const card = (h) => tag(HabitCard, { key: h.id, habit: h, days: daysOf(h) });
      const active = habits.data.filter((h) => !h.archived && h.frequency === f);
      const archived = habits.data.filter((h) => h.archived && h.frequency === f);
      const from = periodStart(now, f);
      const done = active.filter((h) => daysOf(h).some((d) => d >= from && d <= now)).length;
      const names = new Set(habits.data.map((h) => h.name.toLowerCase()));
      const ideas = f === "daily" ? SUGGESTED.filter((s) => !names.has(t.habits.suggested[s].toLowerCase())) : [];
      return (tag(Fragment, null,
        active.length > 0 && (tag("div", { className: "mb-5 rounded-card bg-charcoal p-5 text-white" },
          tag("p", { className: "nums mb-3 font-semibold" }, t.habits.doneNow[f](done, active.length)),
          tag(Progress, { large: true, dark: true, value: (done / active.length) * 100, label: t.habits.rate }))),
        active.some((h) => h.reminder_time) && tag(EnableReminders, null),
        active.length ? tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, active.map(card)) : tag(Section, null,
          tag(Empty, null, t.habits.empty[f])),
        ideas.length > 0 && (tag(Section, { title: t.habits.suggestions, className: "mt-4" },
          tag("div", { className: "flex flex-wrap gap-2" }, ideas.map((s) => (tag(Button, { key: s, icon: ICONS[s], disabled: save.isPending, onClick: () => run(() => save.mutateAsync({ name: t.habits.suggested[s], icon: s, started_on: now }), t.common.saved) }, t.habits.suggested[s])))))),
        archived.length > 0 && tag("details", { className: "mt-6" },
          tag("summary", { className: "mb-3 text-muted" },
            t.today.archived,
            ": ",
            archived.length),
          tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, archived.map(card)))));
    }),
    adding && tag(HabitDialog, { preset: { frequency: f }, onClose: () => setAdding(false) })));
}
