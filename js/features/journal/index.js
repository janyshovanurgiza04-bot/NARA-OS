import { Plus } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { Button, Chips, Empty, Loaded, PageHeader, RowActions, SearchBox } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { formatFullDay, formatFullDayYear } from "../../i18n/format.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import * as schemas from "../../lib/schemas.js";
const KINDS = ["daily", "gratitude", "reflection", "lesson", "deen"];

function EntryDialog({ entry, kind, onClose }) {
  const t = useT();
  const now = useToday();
  const save = useSave("journal_entries");
  return (tag(FormDialog, { title: entry ? t.common.edit : t.journal.newEntry, schema: schemas.journal, onClose: onClose, defaults: { kind: entry?.kind ?? kind, entry_date: entry?.entry_date ?? now, title: entry?.title ?? "", body: entry?.body ?? "" }, fields: [
      { name: "kind", label: t.journal.kind, type: "select", half: true, options: KINDS.map((k) => [k, t.journal.kinds[k]]) },
      { name: "entry_date", label: t.common.date, type: "date", half: true },
      { name: "title", label: t.journal.title, optional: true },
      { name: "body", label: t.journal.body, type: "textarea", placeholder: t.journal.hint },
    ], save: (v) => save.mutateAsync({ id: entry?.id, ...v }) }));
}

/** The whole journal, or with `only` the entries of one kind (used for Deen reflections). */
export function Entries({ only }) {
  const t = useT();
  const entries = useRows("journal_entries", { order: [["entry_date", false], ["created_at", false]] });
  const remove = useRemove("journal_entries");
  const { run, confirmRemove } = useFeedback();
  const [kind, setKind] = useState(only ?? "all");
  const [query, setQuery] = useState("");
  const [dialog, setDialog] = useState(null);
  return (tag(Fragment, null,
    only ? tag("div", { className: "mb-4 max-w-2xl" },
      tag("p", { className: "mb-3 text-muted" }, t.deen.reflectHint),
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setDialog({}) }, t.journal.newEntry))
      : tag(PageHeader, { title: t.nav.journal },
        tag(Button, { variant: "primary", icon: Plus, onClick: () => setDialog({}) }, t.journal.newEntry)),
    tag("div", { className: "mb-6 max-w-2xl space-y-3" },
      tag(SearchBox, { value: query, onChange: setQuery, label: t.journal.search }),
      !only && tag(Chips, { label: t.journal.kind, value: kind, onChange: setKind, options: [["all", t.common.all], ...KINDS.map((k) => [k, t.journal.kinds[k]])] })),
    tag(Loaded, { of: [entries] }, () => {
      const q = query.trim().toLowerCase();
      const list = entries.data.filter((e) => (kind === "all" || e.kind === kind) && `${e.title} ${e.body}`.toLowerCase().includes(q));
      if (!list.length)
        return tag(Empty, null, only && !q ? t.deen.emptyReflect : entries.data.length ? t.common.notFound : t.journal.empty);
      return (tag("ol", { className: "max-w-2xl space-y-3" }, list.map((e) => {
        const name = e.title || formatFullDay(e.entry_date, t);
        return (tag("li", { key: e.id, className: "rounded-card bg-surface p-5 sm:p-6" },
          tag("div", { className: "flex items-start justify-between gap-3" },
            tag("div", { className: "min-w-0" },
              e.title && tag("h2", { className: "break-words font-display font-semibold text-lg" }, e.title),
              tag("p", { className: "text-sm text-muted" },
                formatFullDayYear(e.entry_date, t),
                ". ",
                t.journal.kinds[e.kind])),
            tag(RowActions, { name: name, onEdit: () => setDialog({ entry: e }), onRemove: async () => { if (await confirmRemove(name))
                run(() => remove.mutateAsync({ id: e.id }), t.common.removed); } })),
          tag("p", { className: "mt-2 whitespace-pre-wrap break-words leading-relaxed" }, e.body)));
      })));
    }),
    dialog && tag(EntryDialog, { entry: dialog.entry, kind: kind === "all" ? "daily" : kind, onClose: () => setDialog(null) })));
}

export const Journal = () => tag(Entries, null);
