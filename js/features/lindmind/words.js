import { Plus, Tags } from "../../core/icons.js";
import { tag, Fragment, useState } from "../../core/dom.js";
import { Dialog, useFeedback } from "../../ui/feedback.js";
import { Button, Chips, Empty, inputClass, Loaded, RowActions, SearchBox, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { useRemove, useRows, useSave } from "../../lib/data.js";
import { toHiragana } from "../../lib/japanese.js";
import * as schemas from "../../lib/schemas.js";
import { WORD_LANGS } from "../../lib/translation/index.js";
import { Speak, WordDialog } from "./word-dialog.js";

const PAGE = 50;
const fold = (s) => toHiragana(s.normalize("NFKC").toLowerCase());

function Categories({ onClose }) {
  const t = useT();
  const categories = useRows("vocabulary_categories", { order: [["name", true]] });
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const save = useSave("vocabulary_categories");
  const remove = useRemove("vocabulary_categories");
  const { run, confirmRemove, toast } = useFeedback();
  const [name, setName] = useState("");
  const [editing, setEditing] = useState(null);
  const submit = async (e) => {
    e.preventDefault();
    const parsed = schemas.category.safeParse({ name });
    if (!parsed.success)
      return toast(name.trim() ? t.errors.tooLong : t.errors.required, "error");
    if (await run(() => save.mutateAsync({ id: editing ?? undefined, ...parsed.data }), t.common.saved)) {
      setName("");
      setEditing(null);
    }
  };
  return (tag(Dialog, { title: t.lindmind.categories, onClose: onClose },
    tag("form", { onSubmit: submit, className: "flex gap-2" },
      tag("input", { value: name, onChange: (e) => setName(e.target.value), placeholder: t.lindmind.newCategory, "aria-label": t.lindmind.newCategory, className: inputClass }),
      tag(Button, { type: "submit", variant: "primary", busy: save.isPending }, editing ? t.common.save : t.common.add)),
    tag(Loaded, { of: [categories] }, () => !categories.data.length ? tag(Empty, null, t.lindmind.emptyCategories) : (tag("ul", { className: "mt-3" }, categories.data.map((c) => (tag("li", { key: c.id, className: "flex items-center gap-3 border-t border-line py-2 first:border-t-0" },
      tag("span", { className: "min-w-0 flex-1 break-words" }, c.name),
      tag("span", { className: "nums text-sm text-muted" }, t.lindmind.count(words.data?.filter((w) => w.category_id === c.id).length ?? 0)),
      tag(RowActions, { name: c.name, onEdit: () => { setEditing(c.id); setName(c.name); }, onRemove: async () => { if (await confirmRemove(c.name))
          run(() => remove.mutateAsync({ id: c.id }), t.common.removed); } })))))))));
}

export function Words() {
  const t = useT();
  const words = useRows("vocabulary", { order: [["created_at", false]] });
  const categories = useRows("vocabulary_categories", { order: [["name", true]] });
  const remove = useRemove("vocabulary");
  const { run, confirmRemove } = useFeedback();
  const [query, setQuery] = useState("");
  const [lang, setLang] = useState("all");
  const [category, setCategory] = useState("all");
  const [limit, setLimit] = useState(PAGE);
  const [edit, setEdit] = useState(null);
  const [manage, setManage] = useState(false);
  return (tag(Fragment, null,
    tag("div", { className: "mb-4 flex flex-wrap gap-2" },
      tag(Button, { variant: "primary", icon: Plus, onClick: () => setEdit({}) }, t.lindmind.newWord),
      tag(Button, { icon: Tags, onClick: () => setManage(true) }, t.lindmind.categories)),
    tag(Section, null,
      tag("div", { className: "mb-3 space-y-3" },
        tag("div", { className: "flex flex-col gap-2 sm:flex-row" },
          tag(SearchBox, { value: query, onChange: (v) => { setQuery(v); setLimit(PAGE); }, label: t.lindmind.search }),
          Boolean(categories.data?.length) && (tag("select", { value: category, onChange: (e) => setCategory(e.target.value), "aria-label": t.lindmind.category, className: `${inputClass} sm:w-56` },
            tag("option", { value: "all" },
              t.lindmind.category,
              ": ",
              t.common.all),
            tag("option", { value: "" }, t.lindmind.noCategory),
            categories.data.map((c) => tag("option", { key: c.id, value: c.id }, c.name))))),
        tag(Chips, { label: t.lindmind.lang, value: lang, onChange: setLang, options: [["all", t.common.all], ...WORD_LANGS.map((l) => [l, t.lindmind.langs[l]])] })),
      tag(Loaded, { of: [words, categories] }, () => {
        const q = fold(query.trim());
        const list = words.data.filter((w) => (lang === "all" || w.lang === lang) && (category === "all" || (w.category_id ?? "") === category) &&
          fold(`${w.term}\n${w.reading}\n${w.translation}\n${w.explanation}\n${w.example}`).includes(q));
        if (!list.length)
          return tag(Empty, null, words.data.length ? t.common.notFound : t.lindmind.empty);
        return (tag(Fragment, null,
          tag("p", { className: "nums text-sm text-muted" }, t.lindmind.count(list.length)),
          tag("ul", null, list.slice(0, limit).map((w) => (tag("li", { key: w.id, className: "flex items-start gap-2 border-t border-line py-3 first:border-t-0" },
            tag("div", { className: "min-w-0 flex-1" },
              tag("p", { className: "break-words" },
                tag("span", { lang: w.lang, className: "text-lg font-semibold" }, w.term),
                w.reading && tag("span", { lang: w.lang, className: "ml-2 text-muted" }, w.reading)),
              tag("p", { className: "break-words" }, w.translation),
              w.explanation && tag("p", { className: "mt-1 max-w-prose whitespace-pre-wrap break-words text-sm text-muted" }, w.explanation),
              w.example && tag("p", { className: "mt-1 break-words text-sm text-muted" },
                tag("span", { lang: w.lang, className: "text-text" }, w.example),
                w.example_translation && ` ${w.example_translation}`),
              tag("p", { className: "mt-1 text-sm text-muted" }, [t.lindmind.langs[w.lang], categories.data.find((c) => c.id === w.category_id)?.name].filter(Boolean).join(", "))),
            tag("div", { className: "-my-1 flex" },
              tag(Speak, { text: w.term, lang: w.lang })),
            tag(RowActions, { name: w.term, onEdit: () => setEdit({ word: w }), onRemove: async () => { if (await confirmRemove(w.term))
                run(() => remove.mutateAsync({ id: w.id }), t.common.removed); } }))))),
          list.length > limit && tag(Button, { className: "mt-3 w-full", onClick: () => setLimit(limit + PAGE) }, t.knowledge.more)));
      })),
    edit && tag(WordDialog, { word: edit.word, initial: edit.word || lang === "all" ? undefined : { lang }, onClose: () => setEdit(null) }),
    manage && tag(Categories, { onClose: () => setManage(false) })));
}
