import { ChevronLeft, ChevronRight, Plus } from "../../core/icons.js";
import { tag, useState, Fragment } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { cx, Empty, IconButton, Loaded, Section, Button, Chips, PageHeader, Progress, Tabs, useTab } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatFullDay, formatMonth } from "../../i18n/format.js";
import { useRows } from "../../lib/data.js";
import { addDays, addMonths, dayRange, monthEnd, monthStart, weekStart } from "../../lib/dates.js";
import { byTime, TaskDialog, TaskItem, AllTasks, QuickAdd } from "./items.js";
import { Link } from "../../core/router.js";
import { dayScore, WeekPills } from "../today/index.js";
import { AREAS } from "../../lib/schemas.js";

export function MonthNav({ month, onChange }) {
  const t = useT();
  return (tag("div", { className: "flex items-center gap-1" },
    tag(IconButton, { icon: ChevronLeft, label: t.common.prev, onClick: () => onChange(addMonths(month, -1)) }),
    tag("h2", { className: "min-w-36 text-center font-display font-semibold text-lg" }, formatMonth(month, t)),
    tag(IconButton, { icon: ChevronRight, label: t.common.next, onClick: () => onChange(addMonths(month, 1)) })));
}

export function Calendar() {
  const t = useT();
  const now = useToday();
  const tasks = useRows("tasks");
  const [month, setMonth] = useState(monthStart(now));
  const [selected, setSelected] = useState(now);
  const [adding, setAdding] = useState(false);
  const first = weekStart(month);
  const days = dayRange(first, addDays(weekStart(monthEnd(month)), 6));
  return (tag("div", { className: "grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start" },
    tag(Section, null,
      tag("div", { className: "mb-3 flex justify-center" },
        tag(MonthNav, { month: month, onChange: setMonth })),
      tag("div", { className: "grid grid-cols-7 text-center text-sm text-muted" }, t.weekdaysShort.map((d) => tag("span", { key: d, className: "py-2" }, d))),
      tag("div", { className: "grid grid-cols-7 gap-1" }, days.map((d) => {
        const list = tasks.data?.filter((x) => x.due_date === d) ?? [];
        const open = list.filter((x) => !x.completed_on).length;
        return (tag("button", { key: d, type: "button", "aria-pressed": d === selected, "aria-label": `${formatFullDay(d, t)}, ${t.today.tasks}: ${list.length}`, onClick: () => setSelected(d), className: cx("nums flex aspect-square max-h-16 w-full flex-col items-center justify-center gap-1 rounded-2xl border transition-colors", d === selected ? "border-leaf bg-sage" : "border-transparent hover:bg-mint", d.slice(0, 7) !== month.slice(0, 7) && "opacity-40", d === now && "font-bold text-leaf") },
          Number(d.slice(8)),
          tag("span", { className: "flex h-1.5 gap-0.5" }, list.slice(0, 3).map((x, i) => tag("i", { key: x.id, className: cx("size-1.5 rounded-full", i < open ? "bg-lime" : "bg-line-strong") })))));
      }))),
    tag(Section, { title: formatFullDay(selected, t), action: tag(IconButton, { icon: Plus, label: t.today.newTask, onClick: () => setAdding(true) }) },
      tag(Loaded, { of: [tasks] }, () => {
        const list = tasks.data.filter((x) => x.due_date === selected).sort(byTime);
        return list.length ? tag("ul", null, list.map((x) => tag(TaskItem, { key: x.id, task: x }))) : tag(Empty, null, t.today.emptyDay);
      })),
    adding && tag(TaskDialog, { due: selected, onClose: () => setAdding(false) })));
}

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Timed tasks as blocks: the longer the task, the taller its block. */
function Blocks({ tasks }) {
  return (tag("ol", null, tasks.map((x) => {
    const length = x.end_time ? minutes(x.end_time) - minutes(x.start_time) : 30;
    return (tag("li", { key: x.id, className: "flex gap-3" },
      tag("div", { className: "nums w-12 shrink-0 pt-3 text-right text-sm" },
        tag("p", { className: "font-semibold" }, x.start_time.slice(0, 5)),
        x.end_time && tag("p", { className: "text-muted" }, x.end_time.slice(0, 5))),
      tag("div", { "aria-hidden": true, className: "relative w-4 shrink-0" },
        tag("span", { className: "absolute inset-y-0 left-1/2 w-0.5 -translate-x-1/2 bg-sage" }),
        tag("span", { className: cx("absolute left-0 top-4 size-4 rounded-full border-4 border-surface", x.completed_on ? "bg-line-strong" : x.priority === 1 ? "bg-coral" : "bg-lime") })),
      tag("ul", { className: cx("mb-2 min-w-0 flex-1 rounded-2xl px-4 py-1", x.completed_on ? "bg-mint" : "bg-sage"), style: { minHeight: `${Math.min(13, 3.5 + length / 30)}rem` } },
        tag(TaskItem, { task: x, hideTime: true }))));
  })));
}

function Timeline() {
  const t = useT();
  const now = useToday();
  const [picked, setPicked] = useState(null);
  const day = picked ?? now;
  const [area, setArea] = useState("all");
  const tasks = useRows("tasks");
  return (tag(Loaded, { of: [tasks], rows: 6 }, () => {
    const used = AREAS.filter((a) => tasks.data.some((x) => x.area === a));
    const chosen = area !== "all" && used.includes(area) ? area : "all";
    const list = tasks.data.filter((x) => chosen === "all" || x.area === chosen);
    const own = list.filter((x) => x.due_date === day || (!x.due_date && x.completed_on === day)).sort(byTime);
    const late = day === now ? list.filter((x) => !x.completed_on && x.due_date && x.due_date < now).sort(byTime) : [];
    const timed = own.filter((x) => x.start_time), rest = own.filter((x) => !x.start_time);
    const done = own.filter((x) => x.completed_on).length;
    return (tag("div", { className: "grid gap-4" },
      tag(Section, null,
        tag("div", { className: "mb-4 flex items-center justify-between gap-2" },
          tag(IconButton, { icon: ChevronLeft, label: t.common.prev, onClick: () => setPicked(addDays(day, -7)) }),
          tag("h2", { className: "text-center font-display text-base font-semibold" }, formatFullDay(day, t)),
          tag(IconButton, { icon: ChevronRight, label: t.common.next, onClick: () => setPicked(addDays(day, 7)) })),
        tag(WeekPills, { selected: day, onSelect: setPicked, score: (d) => dayScore({ tasks: list, habits: [], logs: [] }, d) }),
        own.length > 0 && tag("div", { className: "mt-5" },
          tag("p", { className: "nums mb-2 text-sm text-muted" }, t.tasks.progress(done, own.length)),
          tag(Progress, { large: true, value: (done / own.length) * 100, label: t.today.progress }))),
      used.length > 0 && tag(Chips, { label: t.tasks.area, value: chosen, onChange: setArea, options: [["all", t.common.all], ...used.map((a) => [a, t.areas[a]])] }),
      tag(QuickAdd, { key: day, due: day }),
      late.length > 0 && tag(Section, { title: t.tasks.overdue },
        tag("ul", null, late.map((x) => tag(TaskItem, { key: x.id, task: x })))),
      tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
        tag(Section, { title: t.tasks.timed }, timed.length ? tag(Blocks, { tasks: timed }) : tag(Empty, null, t.tasks.emptyTimed)),
        tag(Section, { title: t.tasks.anytime }, rest.length ? tag("ul", null, rest.map((x) => tag(TaskItem, { key: x.id, task: x }))) : tag(Empty, null, t.tasks.emptyAnytime)))));
  }));
}

function ByProject() {
  const t = useT();
  const projects = useRows("projects");
  const tasks = useRows("tasks");
  const [adding, setAdding] = useState(null);
  return (tag(Loaded, { of: [projects, tasks] }, () => !projects.data.length ? tag(Section, null,
    tag(Empty, { action: tag(Link, { href: "/projects", className: "font-semibold text-leaf underline underline-offset-4" }, t.nav.projects) }, t.tasks.emptyProjects)) : (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
    projects.data.map((p) => {
      const own = tasks.data.filter((x) => x.project_id === p.id).sort((a, b) => Number(Boolean(a.completed_on)) - Number(Boolean(b.completed_on)) || byTime(a, b));
      const done = own.filter((x) => x.completed_on).length;
      return (tag(Section, { key: p.id, title: p.name, action: tag(Button, { small: true, icon: Plus, onClick: () => setAdding(p.id) }, t.common.add) }, own.length ? tag(Fragment, null,
        tag("p", { className: "nums mb-2 text-sm text-muted" }, t.tasks.progress(done, own.length)),
        tag(Progress, { value: (done / own.length) * 100, label: p.name }),
        tag("ul", { className: "mt-3" }, own.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true, hideProject: true })))) : tag(Empty, null, t.today.emptyAll)));
    }),
    adding && tag(TaskDialog, { project: adding, onClose: () => setAdding(null) })))));
}

export function Tasks() {
  const t = useT();
  const now = useToday();
  const [tab, setTab] = useTab(["timeline", "calendar", "projects", "all"]);
  const [adding, setAdding] = useState(false);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.tasks },
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setAdding(true) }, t.today.newTask)),
    tag(Tabs, { labels: t.tasks.tabs, value: tab, onChange: setTab }),
    tab === "timeline" && tag(Timeline, null),
    tab === "calendar" && tag(Calendar, null),
    tab === "projects" && tag(ByProject, null),
    tab === "all" && tag(AllTasks, null),
    adding && tag(TaskDialog, { due: now, onClose: () => setAdding(false) })));
}
