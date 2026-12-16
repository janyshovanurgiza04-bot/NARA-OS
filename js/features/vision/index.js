import { Plus, ChevronLeft, ChevronRight } from "../../core/icons.js";
import { Link } from "../../core/router.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, CheckButton, Chips, cx, Empty, IconButton, inputClass, Loaded, Progress, RowActions, Section, PageHeader, Tabs, useTab } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDay, formatDayYear } from "../../i18n/format.js";
import { useRemove, useRows, useSave, useUpsert } from "../../lib/data.js";
import * as schemas from "../../lib/schemas.js";
import { addDays, monthEnd, weekStart } from "../../lib/dates.js";
import { byTime, TaskDialog, TaskItem } from "../tasks/items.js";

/** Steps, linked tasks and smaller goals count equally. With none of them, the value set by hand is used. */
export function goalProgress(goal, { milestones, tasks, goals }) {
  if (goal.achieved_on)
    return 100;
  const parts = [
    ...milestones.filter((m) => m.goal_id === goal.id).map((m) => m.done),
    ...tasks.filter((x) => x.goal_id === goal.id).map((x) => Boolean(x.completed_on)),
    ...goals.filter((g) => g.parent_id === goal.id).map((g) => Boolean(g.achieved_on)),
  ];
  return parts.length ? Math.round((parts.filter(Boolean).length / parts.length) * 100) : goal.progress;
}

const HORIZONS = ["year", "month", "week", "short", "long"];
/** Bigger goals come first. A goal can only belong to a bigger one, so loops are impossible. */
const SIZE = { long: 5, year: 4, short: 3, month: 2, week: 1 };
export const VISION_YEAR = 2027;

function GoalDialog({ goal, onClose }) {
  const t = useT();
  const now = useToday();
  const save = useSave("goals");
  const goals = useRows("goals");
  if (goals.isPending)
    return null; // the parent list must be ready before the form mounts
  const parents = (h) => (goals.data ?? []).filter((g) => g.id !== goal?.id && SIZE[g.horizon] > SIZE[h] && (!g.achieved_on || g.id === goal?.parent_id));
  return (tag(FormDialog, { title: goal ? t.common.edit : t.vision.newGoal, schema: schemas.goal, onClose: onClose, defaults: { title: goal?.title ?? "", description: goal?.description ?? "", horizon: goal?.horizon ?? "year", year: String(goal?.year ?? VISION_YEAR), target_date: goal?.target_date ?? "", area: goal?.area ?? "", parent_id: goal?.parent_id ?? "" }, fields: (v) => [
      { name: "title", label: t.vision.title },
      { name: "horizon", label: t.vision.horizon, type: "select", half: true, options: HORIZONS.map((h) => [h, t.vision.horizons[h]]) },
      ...(v.horizon === "year" ? [{ name: "year", label: t.vision.year, type: "number", half: true }] : []),
      { name: "area", label: t.vision.area9, type: "select", half: true, options: [["", t.vision.noArea], ...schemas.AREAS.map((a) => [a, t.areas[a]])] },
      { name: "target_date", label: t.vision.target, type: "date", half: true, optional: true },
      ...(parents(v.horizon).length ? [{ name: "parent_id", label: t.vision.parent, type: "select", options: [["", t.vision.noParent], ...parents(v.horizon).map((g) => [g.id, g.title])] }] : []),
      { name: "description", label: t.vision.description, type: "textarea", optional: true },
    ], save: (v) => save.mutateAsync({
      id: goal?.id, ...v,
      parent_id: parents(v.horizon).some((g) => g.id === v.parent_id) ? v.parent_id : null,
      // A month or week goal ends with its month or week unless another date is chosen.
      target_date: v.target_date ?? (v.horizon === "month" ? monthEnd(now) : v.horizon === "week" ? addDays(weekStart(now), 6) : null),
    }) }));
}

function GoalCard({ goal, milestones, tasks, goals }) {
  const t = useT();
  const now = useToday();
  const saveGoal = useSave("goals");
  const saveStep = useSave("goal_milestones");
  const removeGoal = useRemove("goals");
  const removeStep = useRemove("goal_milestones");
  const { run, confirmRemove, toast } = useFeedback();
  const [editing, setEditing] = useState(false);
  const [step, setStep] = useState("");
  const own = milestones.filter((m) => m.goal_id === goal.id);
  const actions = tasks.filter((x) => x.goal_id === goal.id).sort(byTime);
  const parent = goals.find((g) => g.id === goal.parent_id);
  const automatic = own.length || actions.length || goals.some((g) => g.parent_id === goal.id);
  const pct = goalProgress(goal, { milestones, tasks, goals });
  const [adding, setAdding] = useState(false);
  const [slider, setSlider] = useState(null);
  const commit = async () => {
    if (slider !== null && slider !== goal.progress)
      await run(() => saveGoal.mutateAsync({ id: goal.id, progress: slider }));
    setSlider(null);
  };
  const addStep = async (e) => {
    e.preventDefault();
    if (!step.trim())
      return;
    const parsed = schemas.milestone.safeParse({ title: step });
    if (!parsed.success)
      return toast(t.errors.tooLong, "error");
    if (await run(() => saveStep.mutateAsync({ goal_id: goal.id, ...parsed.data })))
      setStep("");
  };
  return (tag("li", { className: "rounded-card bg-surface p-5 sm:p-6" },
    tag("div", { className: "flex items-start justify-between gap-3" },
      tag("div", { className: "min-w-0" },
        tag("h3", { className: cx("break-words text-lg font-semibold", goal.achieved_on && "text-muted") }, goal.title),
        tag("p", { className: "text-sm text-muted" }, goal.achieved_on ? `${t.vision.achieved}: ${formatDay(goal.achieved_on, t)}` : goal.target_date && t.vision.due(formatDayYear(goal.target_date, t)))),
      tag(RowActions, { name: goal.title, onEdit: () => setEditing(true), onRemove: async () => { if (await confirmRemove(goal.title))
          run(() => removeGoal.mutateAsync({ id: goal.id }), t.common.removed); } })),
    (goal.area || parent) && tag("p", { className: "mt-2 flex flex-wrap items-center gap-2 text-sm" },
      goal.area && tag("span", { className: "rounded-full bg-sage px-2.5 py-0.5" }, t.areas[goal.area]),
      parent && tag("span", { className: "min-w-0 break-words text-muted" }, t.vision.partOf(parent.title))),
    goal.description && tag("p", { className: "mt-2 whitespace-pre-wrap break-words text-muted" }, goal.description),
    tag("div", { className: "my-4 flex items-center gap-3" },
      tag("div", { className: "flex-1" }, automatic || goal.achieved_on ? tag(Progress, { value: pct, label: `${t.vision.progress}: ${goal.title}` }) : (tag("input", { type: "range", min: 0, max: 100, step: 5, value: slider ?? goal.progress, "aria-label": `${t.vision.progress}: ${goal.title}`, onChange: (e) => setSlider(Number(e.target.value)), onPointerUp: commit, onKeyUp: commit, onBlur: commit, className: "h-6 w-full accent-leaf" }))),
      tag("span", { className: "nums w-12 text-right" },
        slider ?? pct,
        "%")),
    own.length > 0 && (tag("ul", { className: "mb-2" }, own.map((m) => (tag("li", { key: m.id, className: "flex items-center gap-3 py-1" },
      tag(CheckButton, { checked: m.done, label: m.title, disabled: saveStep.isPending, onClick: () => run(() => saveStep.mutateAsync({ id: m.id, done: !m.done })) }),
      tag("span", { className: cx("min-w-0 flex-1 break-words", m.done && "text-muted line-through") }, m.title),
      tag(RowActions, { name: m.title, onRemove: async () => { if (await confirmRemove(m.title))
          run(() => removeStep.mutateAsync({ id: m.id }), t.common.removed); } })))))),
    !goal.achieved_on && (tag("form", { onSubmit: addStep, className: "flex gap-1" },
      tag("input", { value: step, onChange: (e) => setStep(e.target.value), placeholder: t.vision.addMilestone, "aria-label": `${t.vision.addMilestone}: ${goal.title}`, className: inputClass }),
      tag(IconButton, { type: "submit", icon: Plus, label: t.common.add, disabled: saveStep.isPending, className: "size-11" }))),
    actions.length > 0 && tag("div", { className: "mt-4" },
      tag("h4", { className: "text-sm text-muted" }, t.vision.actions),
      tag("ul", null, actions.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true })))),
    tag("div", { className: "mt-3 flex flex-wrap gap-2" },
      !goal.achieved_on && tag(Button, { small: true, icon: Plus, onClick: () => setAdding(true) }, t.vision.addAction),
      tag(Button, { small: true, busy: saveGoal.isPending, onClick: () => run(() => saveGoal.mutateAsync({ id: goal.id, achieved_on: goal.achieved_on ? null : now }), t.common.saved) }, goal.achieved_on ? t.vision.reopen : t.vision.markAchieved)),
    adding && tag(TaskDialog, { goal: goal.id, due: now, onClose: () => setAdding(false) }),
    editing && tag(GoalDialog, { goal: goal, onClose: () => setEditing(false) })));
}

export function Goals() {
  const t = useT();
  const goals = useRows("goals");
  const milestones = useRows("goal_milestones");
  const tasks = useRows("tasks");
  const grid = useRows("goal_grid_cells", { eq: { year: VISION_YEAR }, order: [["block", true], ["cell", true]] });
  const main = grid.data?.find((c) => c.block === 4 && c.cell === 4)?.text;
  const [area, setArea] = useState("all");
  const [adding, setAdding] = useState(false);
  return (tag(Fragment, null,
    tag(Link, { href: "/vision?tab=grid", className: "mb-5 block rounded-card bg-charcoal p-5 text-white sm:p-6" },
      tag("p", { className: "text-sm text-white/80" }, t.vision.mainGoal(VISION_YEAR)),
      tag("p", { className: "mt-1 break-words font-display text-lg font-bold" }, main || t.vision.mainEmpty),
      tag("p", { className: "mt-3 font-semibold text-lime underline underline-offset-4" }, t.vision.openGrid)),
    tag("div", { className: "mb-5 flex flex-wrap items-center justify-between gap-3" },
      tag("p", { className: "text-muted" }, t.vision.autoProgress),
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setAdding(true) }, t.vision.newGoal)),
    tag(Loaded, { of: [goals, milestones, tasks] }, () => {
      if (!goals.data.length)
        return tag(Section, null,
          tag(Empty, null, t.vision.empty));
      const used = schemas.AREAS.filter((a) => goals.data.some((g) => g.area === a));
      const chosen = area !== "all" && used.includes(area) ? area : "all";
      const shown = goals.data.filter((g) => chosen === "all" || g.area === chosen);
      const years = [...new Set(shown.filter((g) => g.horizon === "year").map((g) => g.year))].sort();
      const groups = [
        ...years.map((y) => [t.vision.yearGoals(y), shown.filter((g) => g.horizon === "year" && g.year === y)]),
        [t.vision.horizons.month, shown.filter((g) => g.horizon === "month")],
        [t.vision.horizons.week, shown.filter((g) => g.horizon === "week")],
        [t.vision.horizons.short, shown.filter((g) => g.horizon === "short")],
        [t.vision.horizons.long, shown.filter((g) => g.horizon === "long")],
      ];
      return tag(Fragment, null,
        used.length > 0 && tag("div", { className: "mb-6" },
          tag(Chips, { label: t.vision.area9, value: chosen, onChange: setArea, options: [["all", t.vision.all], ...used.map((a) => [a, t.areas[a]])] })),
        groups.filter(([, list]) => list.length).map(([title, list]) => (tag("section", { key: title, className: "mb-8" },
          tag("h2", { className: "mb-3 font-display font-semibold text-xl" }, title),
          tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, [...list].sort((a, b) => Number(Boolean(a.achieved_on)) - Number(Boolean(b.achieved_on))).map((g) => tag(GoalCard, { key: g.id, goal: g, milestones: milestones.data, tasks: tasks.data, goals: goals.data })))))));
    }),
    adding && tag(GoalDialog, { onClose: () => setAdding(false) })));
}

const NINE = [0, 1, 2, 3, 4, 5, 6, 7, 8];
const CENTER = 4;
const cellSchema = schemas.gridCell.extend({ done: schemas.flag });

/** 9×9 goal chart. The centre of each outer block mirrors the matching cell of the centre block. */
export function GoalGrid() {
  const t = useT();
  const [year, setYear] = useState(VISION_YEAR);
  const cells = useRows("goal_grid_cells", { eq: { year }, order: [["block", true], ["cell", true]] });
  const save = useUpsert("goal_grid_cells", "user_id,year,block,cell");
  const { toast } = useFeedback();
  const [edit, setEdit] = useState(null);
  const [focus, setFocus] = useState(CENTER);
  const get = (block, cell) => cells.data?.find((c) => c.block === block && c.cell === cell);
  const source = (block, cell) => (block !== CENTER && cell === CENTER ? [CENTER, block] : [block, cell]);
  const order = (n) => (n > CENTER ? n : n + 1); // 1–8, skipping the centre
  const label = (block, cell) => block === CENTER && cell === CENTER ? t.vision.core
    : block === CENTER || cell === CENTER ? t.vision.area(order(block === CENTER ? cell : block))
      : t.vision.action(order(cell));
  const open = (block, cell) => {
    const [b, c] = source(block, cell);
    if (b !== CENTER && !get(CENTER, b)?.text)
      return toast(t.vision.areaFirst, "error");
    setEdit({ block: b, cell: c });
  };
  const block = (b, large) => (tag("div", { key: b, className: "grid grid-cols-3 gap-1 overflow-hidden rounded-card bg-surface p-2" }, NINE.map((c) => {
    const [sb, sc] = source(b, c);
    const data = get(sb, sc);
    const core = b === CENTER && c === CENTER;
    const area = (b === CENTER || c === CENTER) && !core;
    return (tag("button", { key: c, type: "button", onClick: () => open(b, c), "aria-label": `${label(b, c)}: ${data?.text || t.vision.editCell}${data?.done ? `, ${t.vision.cellDone}` : ""}`, className: cx("flex aspect-square min-w-0 rounded-xl items-center justify-center overflow-hidden p-1 text-center leading-tight transition-colors [overflow-wrap:anywhere]", large ? "text-sm" : "text-xs", core ? "bg-lime font-semibold text-text hover:bg-fresh" : area ? "bg-sage font-semibold text-leaf hover:bg-sage/70" : "bg-mint hover:bg-sage", data?.done && "underline decoration-leaf decoration-2 underline-offset-4") }, data?.text ? tag("span", { className: "line-clamp-5" }, data.text) : tag("span", { className: core ? "" : "text-muted" }, large || core ? label(b, c) : "")));
  })));
  const editing = edit && get(edit.block, edit.cell);
  const written = cells.data?.filter((c) => c.text) ?? [];
  // Each area is shown twice: in the centre block and in the middle of its own block.
  const filled = written.length + written.filter((c) => c.block === CENTER && c.cell !== CENTER).length;
  return (tag(Fragment, null,
    tag("div", { className: "mb-4 flex flex-wrap items-center justify-between gap-3" },
      tag("div", { className: "flex items-center", role: "group", "aria-label": t.vision.gridYear },
        tag(IconButton, { icon: ChevronLeft, label: t.common.prev, disabled: year <= 2000, onClick: () => setYear(year - 1) }),
        tag("h2", { className: "nums font-display font-semibold text-xl" }, year),
        tag(IconButton, { icon: ChevronRight, label: t.common.next, disabled: year >= 2100, onClick: () => setYear(year + 1) })),
      cells.data && tag("p", { className: "nums text-muted" },
        t.vision.filled(filled),
        ". ",
        t.vision.doneCount(written.filter((c) => c.done).length))),
    tag("p", { className: "mb-5 max-w-prose text-muted" }, t.vision.gridHelp),
    tag(Loaded, { of: [cells], rows: 6 }, () => (tag(Fragment, null,
      tag("div", { className: "hidden grid-cols-3 gap-2 md:grid" }, NINE.map((b) => block(b, false))),
      tag("div", { className: "md:hidden" },
        tag("div", { className: "mb-4 grid grid-cols-3 gap-1" }, NINE.map((b) => (tag("button", { key: b, type: "button", "aria-pressed": focus === b, onClick: () => setFocus(b), className: cx("min-h-11 truncate rounded-xl border px-1 text-xs", focus === b ? "border-leaf bg-sage text-leaf" : "border-line text-muted") }, b === CENTER ? t.vision.centerBlock : get(CENTER, b)?.text || t.vision.area(order(b)))))),
        block(focus, true))))),
    edit && (tag(FormDialog, { title: label(edit.block, edit.cell), schema: cellSchema, onClose: () => setEdit(null), defaults: { text: editing?.text ?? "", done: String(editing?.done ?? false) }, fields: [
        { name: "text", label: label(edit.block, edit.cell) },
        ...(edit.block !== CENTER ? [{ name: "done", label: t.vision.progress, type: "select", options: [["false", t.today.open], ["true", t.vision.cellDone]] }] : []),
      ], extra: (form) => edit.block === CENTER && edit.cell !== CENTER && (tag("div", { className: "mt-4" },
        tag("p", { className: "mb-2 text-sm text-muted" }, t.vision.suggestAreas),
        tag("div", { className: "flex flex-wrap gap-2" }, schemas.AREAS.map((a) => tag(Button, { key: a, small: true, onClick: () => form.setValue("text", t.areas[a]) }, t.areas[a]))))), save: (v) => save.mutateAsync({ year, ...edit, text: v.text, done: Boolean(v.text) && v.done }) }))));
}

export function Vision() {
  const t = useT();
  const [tab, setTab] = useTab(["goals", "grid"]);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.vision }),
    tag(Tabs, { labels: { goals: t.vision.tabs.goals, grid: t.vision.tabs.grid }, value: tab, onChange: setTab }),
    tab === "goals" ? tag(Goals, null) : tag(GoalGrid, null)));
}
