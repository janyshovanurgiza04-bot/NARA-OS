import { Plus } from "../core/icons.js";
import { tag, Fragment, useState } from "../core/dom.js";
import { useFeedback } from "./feedback.js";
import { FormDialog } from "./form.js";
import { Button, Empty, Loaded, RowActions, SearchBox, Section } from "./kit.js";
import { useT } from "../i18n/index.js";
import { useRemove, useRows, useSave } from "../lib/data.js";
import * as schemas from "../lib/schemas.js";

/** Notes shared by Knowledge and Deen; each area only sees its own. */
export function Notes({ area }) {
  const t = useT();
  const notes = useRows("notes", { eq: { area }, order: [["updated_at", false]] });
  const save = useSave("notes");
  const remove = useRemove("notes");
  const { run, confirmRemove } = useFeedback();
  const [query, setQuery] = useState("");
  const [edit, setEdit] = useState(null);
  return (tag(Fragment, null,
    tag("div", { className: "mb-4 flex flex-col gap-2 sm:flex-row" },
      tag(SearchBox, { value: query, onChange: setQuery, label: t.knowledge.searchNotes }),
      tag(Button, { variant: "primary", icon: Plus, className: "shrink-0", onClick: () => setEdit({}) }, t.knowledge.newNote)),
    tag(Loaded, { of: [notes] }, () => {
      const q = query.trim().toLowerCase();
      const list = notes.data.filter((n) => `${n.title} ${n.body} ${n.source}`.toLowerCase().includes(q));
      if (!list.length)
        return tag(Section, null,
          tag(Empty, null, q ? t.common.notFound : t.knowledge.emptyNotes));
      return (tag("ul", { className: "grid items-start gap-4 lg:grid-cols-2" }, list.map((n) => (tag("li", { key: n.id, className: "min-w-0 rounded-2xl border border-line bg-surface p-4 sm:p-5" },
        tag("div", { className: "flex items-start justify-between gap-3" },
          tag("h3", { className: "min-w-0 break-words text-lg font-semibold" }, n.title),
          tag(RowActions, { name: n.title, onEdit: () => setEdit({ note: n }), onRemove: async () => { if (await confirmRemove(n.title))
              run(() => remove.mutateAsync({ id: n.id }), t.common.removed); } })),
        n.body && tag("p", { className: "mt-2 whitespace-pre-wrap break-words" }, n.body),
        n.source && tag("p", { className: "mt-3 break-words text-sm text-muted" },
          t.knowledge.noteSource,
          ": ",
          n.source))))));
    }),
    edit && (tag(FormDialog, { title: edit.note ? t.common.edit : t.knowledge.newNote, schema: schemas.note, onClose: () => setEdit(null), defaults: { title: edit.note?.title ?? "", body: edit.note?.body ?? "", source: edit.note?.source ?? "" }, fields: [
        { name: "title", label: t.knowledge.noteTitle },
        { name: "body", label: t.knowledge.noteBody, type: "textarea", optional: true },
        { name: "source", label: t.knowledge.noteSource, optional: true },
      ], save: (v) => save.mutateAsync({ id: edit.note?.id, area, ...v }) }))));
}
