import { FolderPlus, Plus, AppWindow, Briefcase, Camera, Clapperboard, Folder, UserRound } from "../../core/icons.js";
import { tag, useState, Fragment } from "../../core/dom.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, cx, Empty, IconButton, Loaded, RowActions, Section, CheckButton, PageHeader, Progress, Tabs, useTab } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import * as schemas from "../../lib/schemas.js";
import { useToday } from "../../shell/providers.js";
import { byTime, TaskDialog, TaskItem } from "../tasks/items.js";
import { formatDay, formatDayYear } from "../../i18n/format.js";

export function Ideas() {
  const t = useT();
  const ideas = useRows("business_ideas", { order: [["created_at", false]] });
  const save = useSave("business_ideas");
  const remove = useRemove("business_ideas");
  const createProject = useSave("projects");
  const { run, confirmRemove } = useFeedback();
  const [edit, setEdit] = useState(null);
  return (tag(Section, { title: t.wealth.tabs.ideas, action: tag(Button, { small: true, icon: Plus, onClick: () => setEdit({}) }, t.wealth.newIdea) },
    tag(Loaded, { of: [ideas] }, () => !ideas.data.length ? tag(Empty, null, t.wealth.emptyIdeas) : (tag("ul", null, ideas.data.map((x) => (tag("li", { key: x.id, className: "flex items-start gap-3 border-t border-line py-3 first:border-t-0" },
      tag("div", { className: "min-w-0 flex-1" },
        tag("p", { className: cx("break-words font-semibold", x.status === "dropped" && "text-muted") }, x.title),
        tag("p", { className: "text-sm text-leaf" }, t.wealth.statuses[x.status]),
        x.description && tag("p", { className: "mt-1 max-w-prose whitespace-pre-wrap break-words text-muted" }, x.description)),
      tag(IconButton, { icon: FolderPlus, label: `${t.projects.toProject}: ${x.title}`, className: "-my-1", disabled: createProject.isPending, onClick: () => run(() => createProject.mutateAsync({ name: x.title.slice(0, 120), description: x.description, kind: "business" }), t.projects.converted) }),
      tag(RowActions, { name: x.title, onEdit: () => setEdit({ idea: x }), onRemove: async () => { if (await confirmRemove(x.title))
          run(() => remove.mutateAsync({ id: x.id }), t.common.removed); } }))))))),
    edit && (tag(FormDialog, { title: edit.idea ? t.common.edit : t.wealth.newIdea, schema: schemas.idea, onClose: () => setEdit(null), defaults: { title: edit.idea?.title ?? "", description: edit.idea?.description ?? "", status: edit.idea?.status ?? "idea" }, fields: [
        { name: "title", label: t.wealth.ideaTitle },
        { name: "status", label: t.wealth.status, type: "select", options: Object.entries(t.wealth.statuses) },
        { name: "description", label: t.wealth.ideaBody, type: "textarea", optional: true },
      ], save: (v) => save.mutateAsync({ id: edit.idea?.id, ...v }) }))));
}

const ICONS = { app: AppWindow, instagram: Camera, youtube: Clapperboard, brand: UserRound, business: Briefcase, other: Folder };
const TEMPLATES = ["app", "instagram", "youtube", "brand"];

function ProjectDialog({ project, onClose }) {
  const t = useT();
  const save = useSave("projects");
  return (tag(FormDialog, { title: project ? t.common.edit : t.projects.newProject, schema: schemas.project, onClose: onClose, defaults: { name: project?.name ?? "", kind: project?.kind ?? "other", status: project?.status ?? "active", description: project?.description ?? "", notes: project?.notes ?? "", deadline: project?.deadline ?? "" }, fields: [
      { name: "name", label: t.projects.name },
      { name: "kind", label: t.projects.kind, type: "select", half: true, options: Object.entries(t.projects.kinds) },
      { name: "status", label: t.projects.status, type: "select", half: true, options: Object.entries(t.projects.statuses) },
      { name: "deadline", label: t.projects.deadline, type: "date", optional: true },
      { name: "description", label: t.projects.description, type: "textarea", optional: true },
      { name: "notes", label: t.projects.notes, type: "textarea", optional: true },
    ], save: (v) => save.mutateAsync({ id: project?.id, ...v }) }));
}

function ProjectCard({ project, milestones, tasks }) {
  const t = useT();
  const now = useToday();
  const remove = useRemove("projects");
  const saveStep = useSave("project_milestones");
  const removeStep = useRemove("project_milestones");
  const { run, confirmRemove } = useFeedback();
  const [dialog, setDialog] = useState(null);
  const steps = milestones.filter((m) => m.project_id === project.id).sort((a, b) => (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const own = tasks.filter((x) => x.project_id === project.id).sort((a, b) => Number(Boolean(a.completed_on)) - Number(Boolean(b.completed_on)) || byTime(a, b));
  const total = steps.length + own.length;
  const pct = total ? Math.round(((steps.filter((s) => s.done).length + own.filter((x) => x.completed_on).length) / total) * 100) : 0;
  const Icon = ICONS[project.kind];
  const late = (d) => d !== null && d < now;
  const step = typeof dialog === "object" ? dialog : null;
  return (tag("li", { className: "rounded-card bg-surface p-5 sm:p-6" },
    tag("div", { className: "flex items-start gap-3" },
      tag("span", { className: cx("flex size-12 shrink-0 items-center justify-center rounded-2xl", project.status === "active" ? "bg-lime" : "bg-sage") },
        tag(Icon, { size: 22, "aria-hidden": true })),
      tag("div", { className: "min-w-0 flex-1" },
        tag("h2", { className: "break-words font-display text-base font-semibold" }, project.name),
        tag("p", { className: "text-sm text-muted" },
          t.projects.kinds[project.kind],
          ", ",
          t.projects.statuses[project.status].toLowerCase()),
        project.deadline && tag("p", { className: cx("text-sm", late(project.deadline) && project.status !== "done" ? "text-danger" : "text-muted") },
          late(project.deadline) && project.status !== "done" ? t.projects.late : t.projects.deadline,
          ": ",
          formatDayYear(project.deadline, t))),
      tag(RowActions, { name: project.name, onEdit: () => setDialog("edit"), onRemove: async () => { if (await confirmRemove(project.name))
          run(() => remove.mutateAsync({ id: project.id }), t.common.removed); } })),
    project.description && tag("p", { className: "mt-3 whitespace-pre-wrap break-words" }, project.description),
    total ? tag("div", { className: "mt-4 flex items-center gap-3" },
      tag("div", { className: "flex-1" },
        tag(Progress, { large: true, value: pct, label: project.name })),
      tag("span", { className: "nums font-semibold" },
        pct,
        "%")) : tag("p", { className: "mt-4 text-sm text-muted" }, t.projects.noSteps),
    steps.length > 0 && (tag("div", { className: "mt-5" },
      tag("h3", { className: "font-semibold" }, t.projects.milestones),
      tag("ul", null, steps.map((s) => (tag("li", { key: s.id, className: "flex items-center gap-3 border-t border-line py-1.5 first:border-t-0" },
        tag(CheckButton, { checked: s.done, disabled: saveStep.isPending, label: s.title, onClick: () => run(() => saveStep.mutateAsync({ id: s.id, done: !s.done })) }),
        tag("div", { className: "min-w-0 flex-1" },
          tag("p", { className: cx("break-words", s.done && "text-muted line-through") }, s.title),
          s.due_date && tag("p", { className: cx("text-sm", late(s.due_date) && !s.done ? "text-danger" : "text-muted") }, formatDay(s.due_date, t))),
        tag(RowActions, { name: s.title, onEdit: () => setDialog({ step: s }), onRemove: async () => { if (await confirmRemove(s.title))
            run(() => removeStep.mutateAsync({ id: s.id }), t.common.removed); } }))))))),
    own.length > 0 && tag("div", { className: "mt-5" },
      tag("h3", { className: "font-semibold" }, t.projects.tasks),
      tag("ul", null, own.map((x) => tag(TaskItem, { key: x.id, task: x, showDate: true, hideProject: true })))),
    tag("div", { className: "mt-4 flex flex-wrap gap-2" },
      tag(Button, { small: true, icon: Plus, onClick: () => setDialog({}) }, t.projects.addMilestone),
      tag(Button, { small: true, icon: Plus, onClick: () => setDialog("task") }, t.projects.addTask)),
    tag("details", { className: "mt-3" },
      tag("summary", { className: "min-h-9 content-center text-sm text-muted" }, t.projects.notes),
      tag("p", { className: "whitespace-pre-wrap break-words rounded-2xl bg-mint p-4" }, project.notes || t.projects.noNotes)),
    dialog === "edit" && tag(ProjectDialog, { project: project, onClose: () => setDialog(null) }),
    dialog === "task" && tag(TaskDialog, { project: project.id, onClose: () => setDialog(null) }),
    step && (tag(FormDialog, { title: step.step ? t.common.edit : t.projects.addMilestone, schema: schemas.projectMilestone, onClose: () => setDialog(null), defaults: { title: step.step?.title ?? "", due_date: step.step?.due_date ?? "" }, fields: [{ name: "title", label: t.projects.name }, { name: "due_date", label: t.projects.deadline, type: "date", optional: true }], save: (v) => saveStep.mutateAsync({ id: step.step?.id, project_id: project.id, ...v }) }))));
}

function ProjectList() {
  const t = useT();
  const projects = useRows("projects");
  const milestones = useRows("project_milestones");
  const tasks = useRows("tasks");
  const save = useSave("projects");
  const { run } = useFeedback();
  return (tag(Loaded, { of: [projects, milestones, tasks] }, () => {
    const names = new Set(projects.data.map((p) => p.name.toLowerCase()));
    const missing = TEMPLATES.filter((k) => !names.has(t.projects.templateNames[k].toLowerCase()));
    return (tag(Fragment, null,
      !projects.data.length && tag(Section, { className: "mb-4" },
        tag(Empty, null, t.projects.empty)),
      missing.length > 0 && (tag("div", { className: "mb-5 flex flex-wrap items-center gap-2" },
        tag("p", { className: "mr-1 text-sm text-muted" }, t.projects.templates),
        missing.map((k) => tag(Button, { key: k, small: true, icon: ICONS[k], disabled: save.isPending, onClick: () => run(() => save.mutateAsync({ name: t.projects.templateNames[k], kind: k }), t.common.saved) }, t.projects.templateNames[k])))),
      tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, [...projects.data].sort((a, b) => Number(a.status === "done") - Number(b.status === "done")).map((p) => tag(ProjectCard, { key: p.id, project: p, milestones: milestones.data, tasks: tasks.data })))));
  }));
}

export function Projects() {
  const t = useT();
  const [tab, setTab] = useTab(["projects", "ideas"]);
  const [adding, setAdding] = useState(false);
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.projects }, tab === "projects" && tag(Button, { variant: "primary", icon: Plus, onClick: () => setAdding(true) }, t.projects.newProject)),
    tag(Tabs, { labels: t.projects.tabs, value: tab, onChange: setTab }),
    tab === "projects" ? tag(ProjectList, null) : tag(Ideas, null),
    adding && tag(ProjectDialog, { onClose: () => setAdding(false) })));
}
