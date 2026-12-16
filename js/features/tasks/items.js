import { Plus, SlidersHorizontal } from "../../core/icons.js";
import { motion } from "../../core/motion.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { FormDialog } from "../../ui/form.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, CheckButton, Chips, cx, Empty, IconButton, inputClass, Loaded, RowActions, SearchBox, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatDay } from "../../i18n/format.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import * as schemas from "../../lib/schemas.js";

export const byTime = (a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
  (a.start_time ?? "99").localeCompare(b.start_time ?? "99") || a.priority - b.priority || a.created_at.localeCompare(b.created_at);

const RANK = { long: 0, year: 1, short: 2, month: 3, week: 4 };

export function TaskDialog({ task, due, project, goal, onClose }) {
  const t = useT();
  const save = useSave("tasks");
  const projects = useRows("projects");
  const goals = useRows("goals");
  // The selects need their options before the form mounts, or the saved choice would be lost.
  if ((projects.isPending || goals.isPending) && !projects.isError && !goals.isError)
    return null;
  const openGoals = (goals.data ?? []).filter((g) => !g.achieved_on || g.id === task?.goal_id).sort((a, b) => RANK[a.horizon] - RANK[b.horizon]);
  return (tag(FormDialog, { title: task ? t.common.edit : t.today.newTask, schema: schemas.task, onClose: onClose, defaults: {
      title: task?.title ?? "", notes: task?.notes ?? "", due_date: task ? (task.due_date ?? "") : (due ?? ""),
      start_time: task?.start_time?.slice(0, 5) ?? "", end_time: task?.end_time?.slice(0, 5) ?? "", priority: String(task?.priority ?? 2),
      area: task?.area ?? "", project_id: task?.project_id ?? project ?? "", goal_id: task?.goal_id ?? goal ?? "",
    }, fields: [
      { name: "title", label: t.today.title },
      { name: "due_date", label: t.today.due, type: "date", half: true, optional: true },
      { name: "priority", label: t.today.priority, type: "select", half: true, options: [1, 2, 3].map((p) => [String(p), t.today.priorities[p]]) },
      { name: "start_time", label: t.today.start, type: "time", half: true, optional: true },
      { name: "end_time", label: t.today.end, type: "time", half: true, optional: true },
      { name: "area", label: t.tasks.area, type: "select", options: [["", t.tasks.noArea], ...schemas.AREAS.map((a) => [a, t.areas[a]])] },
      ...(projects.data?.length ? [{ name: "project_id", label: t.tasks.project, type: "select", options: [["", t.tasks.noProject], ...projects.data.map((p) => [p.id, p.name])] }] : []),
      ...(openGoals.length ? [{ name: "goal_id", label: t.tasks.goal, type: "select", options: [["", t.tasks.noGoal], ...openGoals.map((g) => [g.id, g.title])] }] : []),
      { name: "notes", label: t.today.notes, type: "textarea", optional: true },
    ], save: (v) => save.mutateAsync({ id: task?.id, ...v }) }));
}

export function TaskItem({ task, showDate, hideProject, hideTime }) {
  const t = useT();
  const projects = useRows("projects");
  const now = useToday();
  const save = useSave("tasks");
  const remove = useRemove("tasks");
  const { run, confirmRemove } = useFeedback();
  const [editing, setEditing] = useState(false);
  const done = Boolean(task.completed_on);
  const late = !done && task.due_date !== null && task.due_date < now;
  const meta = [
    !hideTime && task.start_time && `${task.start_time.slice(0, 5)}${task.end_time ? `–${task.end_time.slice(0, 5)}` : ""}`,
    late ? `${t.today.overdue}: ${formatDay(task.due_date, t)}` : showDate && (task.due_date ? formatDay(task.due_date, t) : t.today.noDate),
    !hideProject && projects.data?.find((p) => p.id === task.project_id)?.name,
  ].filter(Boolean).join(", ");
  return (tag(motion.li, { layout: "position", className: "flex items-start gap-3 border-t border-line py-2.5 first:border-t-0" },
    tag(CheckButton, { checked: done, disabled: save.isPending, label: `${done ? t.today.markOpen : t.today.markDone}: ${task.title}`, onClick: () => run(() => save.mutateAsync({ id: task.id, completed_on: done ? null : now })) }),
    tag("div", { className: "min-w-0 flex-1 pt-0.5" },
      tag("p", { className: cx("break-words", done && "text-muted line-through") }, task.title),
      meta && tag("p", { className: cx("nums text-sm", late ? "text-danger" : "text-muted") }, meta),
      (task.area || (task.priority === 1 && !done)) && (tag("p", { className: "mt-1 flex flex-wrap gap-1.5 text-xs" },
        task.priority === 1 && !done && tag("span", { className: "rounded-full bg-coral px-2 py-0.5 font-semibold" }, t.today.priorities[1]),
        task.area && tag("span", { className: "rounded-full bg-sage px-2 py-0.5" }, t.areas[task.area]))),
      task.notes && tag("p", { className: "mt-1 whitespace-pre-wrap break-words text-sm text-muted" }, task.notes)),
    tag(RowActions, { name: task.title, onEdit: () => setEditing(true), onRemove: async () => { if (await confirmRemove(task.title))
        run(() => remove.mutateAsync({ id: task.id }), t.common.removed); } }),
    editing && tag(TaskDialog, { task: task, onClose: () => setEditing(false) })));
}

/** One line to add a task for a day. The second button opens every option. */
export function QuickAdd({ due }) {
  const t = useT();
  const save = useSave("tasks");
  const { run, toast } = useFeedback();
  const [title, setTitle] = useState("");
  const [full, setFull] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (!title.trim())
      return;
    const parsed = schemas.task.shape.title.safeParse(title);
    if (!parsed.success)
      return toast(t.errors.tooLong, "error");
    if (await run(() => save.mutateAsync({ title: parsed.data, due_date: due })))
      setTitle("");
  };
  return (tag("form", { onSubmit: submit, className: "mb-3 flex gap-1.5" },
    tag("input", { value: title, onChange: (e) => setTitle(e.target.value), placeholder: t.tasks.add, "aria-label": t.today.newTask, className: inputClass }),
    tag(IconButton, { type: "submit", icon: Plus, label: t.common.add, disabled: save.isPending, className: "size-11 bg-lime text-charcoal hover:bg-fresh" }),
    tag(IconButton, { icon: SlidersHorizontal, label: t.today.newTask, onClick: () => setFull(true), className: "size-11" }),
    full && tag(TaskDialog, { due: due, onClose: () => setFull(false) })));
}

export function AllTasks() {
  const t = useT();
  const tasks = useRows("tasks");
  const [view, setView] = useState("open");
  const [query, setQuery] = useState("");
  const [adding, setAdding] = useState(false);
  return (tag(Section, { action: tag(Fragment, null,
      tag(Chips, { label: t.today.tasks, options: [["open", t.today.open], ["done", t.today.done]], value: view, onChange: setView }),
      tag(Button, { small: true, icon: Plus, onClick: () => setAdding(true) }, t.today.newTask)) },
    tag(SearchBox, { value: query, onChange: setQuery, label: t.common.search }),
    tag("div", { className: "mt-3" },
      tag(Loaded, { of: [tasks] }, () => {
        const q = query.trim().toLowerCase();
        const list = tasks.data
          .filter((x) => Boolean(x.completed_on) === (view === "done") && `${x.title} ${x.notes}`.toLowerCase().includes(q))
          .sort(view === "open" ? byTime : (a, b) => b.completed_on.localeCompare(a.completed_on));
        return list.length ? tag("ul", null, list.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true }))) : tag(Empty, null, q ? t.common.notFound : t.today.emptyAll);
      })),
    adding && tag(TaskDialog, { onClose: () => setAdding(false) })));
}
