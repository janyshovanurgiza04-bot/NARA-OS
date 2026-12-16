import { addDays, daysBetween } from "../../lib/dates.js";
import { periodRate, periodStart, shiftPeriod } from "../../lib/periods.js";
import { Plus } from "../../core/icons.js";
import { Link } from "../../core/router.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { Button, CheckButton, Empty, Loaded, Section, PageHeader, Tabs, useTab } from "../../ui/kit.js";
import { HabitIcon, useHabitLogs, useToggleHabit } from "../habits/index.js";
import { TaskDialog, TaskItem } from "../tasks/items.js";
import { useT } from "../../i18n/index.js";
import { useRows } from "../../lib/data.js";

/** Plain rules over the user's own records. No AI involved. */
export function findInsights(d, now) {
  const out = [];
  const overdue = d.tasks.filter((t) => !t.completed_on && t.due_date && t.due_date < now).length;
  if (overdue)
    out.push({ kind: "overdue", n: overdue });
  for (const g of d.goals.filter((x) => !x.achieved_on && x.target_date)) {
    const left = daysBetween(now, g.target_date);
    if (left < 0)
      out.push({ kind: "lateGoal", name: g.title });
    else if (left <= 14)
      out.push({ kind: "nearGoal", name: g.title, n: left });
  }
  for (const p of d.projects.filter((x) => x.status === "active" && x.deadline)) {
    const left = daysBetween(now, p.deadline);
    if (left < 0)
      out.push({ kind: "lateProject", name: p.name });
    else if (left <= 14)
      out.push({ kind: "nearProject", name: p.name, n: left });
  }
  for (const h of d.habits.filter((x) => !x.archived)) {
    const days = d.logs.filter((l) => l.habit_id === h.id).map((l) => l.log_date).sort();
    const f = h.frequency;
    if (f !== "daily") {
      // The current week, month or quarter is still open, so only the finished one before it counts.
      const current = periodStart(now, f);
      const previous = shiftPeriod(current, f, -1);
      if (h.started_on <= previous && !days.some((x) => x >= previous))
        out.push({ kind: "missedPeriod", name: h.name });
      continue;
    }
    const last = days.at(-1) ?? addDays(h.started_on, -1);
    const missed = daysBetween(last, now) - 1; // today is not over yet
    if (missed >= 2)
      out.push({ kind: "habit", name: h.name, n: missed });
  }
  const due = d.cards.filter((c) => c.due_date <= now).length;
  if (due)
    out.push({ kind: "cards", n: due });
  for (const g of d.goals.filter((x) => !x.achieved_on))
    if (![...d.milestones, ...d.tasks].some((m) => m.goal_id === g.id) && !d.goals.some((x) => x.parent_id === g.id))
      out.push({ kind: "staleGoal", name: g.title });
  return out;
}

/** At most this many untimed tasks are suggested, so the plan stays realistic. */
export const FOCUS = 3;

/** A plan for today: fixed times first, then the few most pressing tasks, then habits that are still open. */
export function planDay(d, now) {
  const open = d.tasks.filter((t) => !t.completed_on && t.due_date && t.due_date <= now);
  const timed = open.filter((t) => t.due_date === now && t.start_time).sort((a, b) => a.start_time.localeCompare(b.start_time));
  const other = open.filter((t) => !timed.includes(t)).sort((a, b) => a.priority - b.priority || a.due_date.localeCompare(b.due_date));
  const habits = d.habits.filter((h) => {
    if (h.archived || h.started_on > now)
      return false;
    const start = periodStart(now, h.frequency);
    return !d.logs.some((l) => l.habit_id === h.id && l.log_date >= start && l.log_date <= now);
  });
  return { timed, focus: other.slice(0, FOCUS), rest: Math.max(0, other.length - FOCUS), habits };
}

/** The last seven days including today, from the user's own records. */
export function reviewWeek(d, now) {
  const from = addDays(now, -6);
  const within = (day) => day !== null && day >= from && day <= now;
  const rates = d.habits.filter((h) => !h.archived && h.frequency === "daily")
    .map((h) => ({ name: h.name, ...periodRate(d.logs.filter((l) => l.habit_id === h.id).map((l) => l.log_date), h.started_on, from, now, "daily") }))
    // Less than three days says nothing about a habit yet.
    .filter((h) => h.possible >= 3)
    .sort((a, b) => b.done / b.possible - a.done / a.possible);
  const weakest = rates.at(-1);
  return {
    done: d.tasks.filter((t) => within(t.completed_on)).length,
    open: d.tasks.filter((t) => !t.completed_on && t.due_date !== null && t.due_date < now),
    rates,
    strong: rates[0]?.done ? rates[0] : null,
    weak: weakest && weakest !== rates[0] && weakest.done < weakest.possible ? weakest : rates.length === 1 && !rates[0].done ? rates[0] : null,
    minutes: Math.round(d.sessions.filter((s) => within(s.studied_on)).reduce((n, s) => n + s.minutes, 0) + d.exercises.filter((e) => within(e.done_on)).reduce((n, e) => n + e.seconds / 60, 0)),
  };
}

export function DayPlan() {
  const t = useT();
  const now = useToday();
  const tasks = useRows("tasks");
  const habits = useRows("habits");
  const logs = useHabitLogs();
  const cards = useRows("flashcards", { order: [["due_date", true], ["updated_at", true]] });
  const toggle = useToggleHabit();
  const [adding, setAdding] = useState(false);
  return (tag(Section, { title: t.mentor.planTitle, action: tag(Button, { small: true, icon: Plus, onClick: () => setAdding(true) }, t.mentor.addTask) },
    tag("p", { className: "mb-4 text-sm text-muted" }, t.mentor.planHint),
    tag(Loaded, { of: [tasks, habits, logs, cards] }, () => {
      const plan = planDay({ tasks: tasks.data, habits: habits.data, logs: logs.data }, now);
      const due = cards.data.filter((c) => c.due_date <= now).length;
      const list = (title, items) => items.length > 0 && tag("div", null,
        tag("h3", { className: "font-semibold" }, title),
        tag("ul", null, items.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: x.due_date !== now }))));
      if (!plan.timed.length && !plan.focus.length && !plan.habits.length && !due)
        return tag(Empty, null, habits.data.some((h) => !h.archived) || tasks.data.some((x) => x.completed_on === now) ? t.mentor.planDone : t.mentor.planEmpty);
      return (tag("div", { className: "space-y-5" },
        list(t.mentor.planTimed, plan.timed),
        list(t.mentor.planFocus, plan.focus),
        plan.rest > 0 && tag("p", { className: "rounded-2xl bg-mint p-4 text-sm" }, t.mentor.planRest(plan.rest)),
        plan.habits.length > 0 && tag("div", null,
          tag("h3", { className: "font-semibold" }, t.mentor.planHabits),
          tag("ul", null, plan.habits.map((h) => (tag("li", { key: h.id, className: "flex items-center gap-3 border-t border-line py-2.5 first:border-t-0" },
            tag(CheckButton, { checked: false, label: h.name, disabled: toggle.busy, onClick: () => toggle.toggle(h.id, now, false) }),
            tag(HabitIcon, { icon: h.icon }),
            tag("span", { className: "min-w-0 break-words" }, h.name)))))),
        due > 0 && tag(Link, { href: "/lindmind?tab=cards", className: "inline-block font-semibold text-leaf underline underline-offset-4" }, t.mentor.planCards(due))));
    }),
    adding && tag(TaskDialog, { due: now, onClose: () => setAdding(false) })));
}

export function WeekReview() {
  const t = useT();
  const now = useToday();
  const tasks = useRows("tasks");
  const habits = useRows("habits");
  const logs = useHabitLogs();
  const sessions = useRows("study_sessions");
  const exercises = useRows("exercise_results", { order: [["done_on", true], ["created_at", true]] });
  return (tag(Section, { title: t.mentor.weekTitle },
    tag("p", { className: "mb-4 text-sm text-muted" }, t.mentor.reviewHint),
    tag(Loaded, { of: [tasks, habits, logs, sessions, exercises] }, () => {
      const r = reviewWeek({ tasks: tasks.data, habits: habits.data, logs: logs.data, sessions: sessions.data, exercises: exercises.data }, now);
      const possible = r.rates.reduce((n, h) => n + h.possible, 0);
      const figures = [[t.mentor.weekDone, r.done], [t.mentor.weekOpen, r.open.length], [t.mentor.weekStudy, t.common.minutes(r.minutes)]];
      if (possible)
        figures.push([t.mentor.weekHabits, `${Math.round((r.rates.reduce((n, h) => n + h.done, 0) / possible) * 100)}%`]);
      return (tag(Fragment, null,
        tag("dl", { className: "grid grid-cols-2 gap-3" }, figures.map(([label, value]) => tag("div", { key: label, className: "flex flex-col justify-between rounded-2xl bg-mint p-4" },
          tag("dt", { className: "text-sm text-muted" }, label),
          tag("dd", { className: "nums font-display text-2xl font-bold" }, value)))),
        tag("ul", { className: "mt-5 max-w-prose space-y-2" },
          r.strong && tag("li", null, t.mentor.weekStrong(r.strong.name, r.strong.done, r.strong.possible)),
          r.weak && tag("li", null, t.mentor.weekWeak(r.weak.name, r.weak.done, r.weak.possible)),
          tag("li", null, r.open.length ? t.mentor.weekMove : t.mentor.weekCalm),
          !r.minutes && tag("li", null, t.mentor.weekNoStudy)),
        r.open.length > 0 && tag("div", { className: "mt-5" },
          tag("h3", { className: "font-semibold" }, t.mentor.unfinished),
          tag("ul", null, r.open.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true }))))));
    })));
}

function Overview() {
  const t = useT();
  const now = useToday();
  const tasks = useRows("tasks");
  const cards = useRows("flashcards", { order: [["due_date", true], ["updated_at", true]] });
  const habits = useRows("habits");
  const logs = useRows("habit_logs", { order: [["log_date", true], ["id", true]] });
  const goals = useRows("goals");
  const milestones = useRows("goal_milestones");
  const projects = useRows("projects");
  const line = (i) => {
    switch (i.kind) {
      case "overdue": return [t.mentor.overdue(i.n), "/tasks?tab=all"];
      case "cards": return [t.mentor.dueCards(i.n), "/lindmind?tab=cards"];
      case "habit": return [t.mentor.missedHabit(i.name, i.n), "/habits"];
      case "missedPeriod": return [t.mentor.missedPeriod(i.name), "/habits"];
      case "lateProject": return [t.mentor.lateProject(i.name), "/projects"];
      case "nearProject": return [t.mentor.nearProject(i.name, i.n), "/projects"];
      case "lateGoal": return [t.mentor.lateGoal(i.name), "/vision"];
      case "nearGoal": return [t.mentor.nearGoal(i.name, i.n), "/vision"];
      case "staleGoal": return [t.mentor.staleGoal(i.name), "/vision"];
    }
  };
  return (tag(Section, { title: t.mentor.review },
    tag("p", { className: "mb-3 text-sm text-muted" }, t.mentor.reviewHint),
    tag(Loaded, { of: [tasks, cards, habits, logs, goals, milestones, projects] }, () => {
      const list = findInsights({ tasks: tasks.data, cards: cards.data, habits: habits.data, logs: logs.data, goals: goals.data, milestones: milestones.data, projects: projects.data }, now);
      if (!list.length)
        return tag("p", null, t.mentor.allGood);
      return tag("ul", null, list.map((i, n) => { const [text, href] = line(i); return tag("li", { key: n, className: "border-t border-line first:border-t-0" },
        tag(Link, { href: href, className: "block break-words py-3 hover:text-leaf" }, text)); }));
    })));
}

/** The chat needs an AI key kept on a server. This version has no server, so it says so instead of pretending. */
export function Mentor() {
  const t = useT();
  const [tab, setTab] = useTab(["plan", "week", "chat"]);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.mentor }),
    tag(Tabs, { labels: t.mentor.tabs, value: tab, onChange: setTab }),
    tag("div", { className: "grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start" },
      tab === "plan" ? tag(DayPlan, null) : tab === "week" ? tag(WeekReview, null) : tag(Section, { title: t.mentor.offTitle },
        tag("p", { className: "max-w-prose text-muted" }, t.mentor.offBody)),
      tag(Overview, null))));
}
