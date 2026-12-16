import { Volume2 } from "../../core/icons.js";
import { useQuery } from "../../core/query.js";
import { tag, useEffect, useState } from "../../core/dom.js";
import { useFeedback } from "../../ui/feedback.js";
import { FormDialog } from "../../ui/form.js";
import { IconButton } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { useRows, useSave } from "../../lib/data.js";
import * as schemas from "../../lib/schemas.js";
import { speak } from "../../lib/speech.js";
import { OFFERED_LANGS, targetOf, translate, WORD_LANGS } from "../../lib/translation/index.js";

export function Speak({ text, lang }) {
  const t = useT();
  const { toast } = useFeedback();
  const l = lang;
  return (tag(IconButton, { icon: Volume2, label: `${t.lindmind.listen}: ${text}`, onClick: async () => { if (!(await speak(text, l)))
      toast(t.lindmind.noVoice(t.lindmind.langs[l]), "error"); } }));
}

function Suggestions({ form }) {
  const t = useT();
  const own = useRows("vocabulary", { order: [["created_at", false]] });
  const [term, lang] = [form.values.term, form.values.lang];
  const [debounced, setDebounced] = useState(term);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(term), 300);
    return () => clearTimeout(timer);
  }, [term]);
  const target = targetOf(lang);
  const found = useQuery({
    queryKey: ["translate", debounced, lang, own.version],
    queryFn: () => translate(debounced, lang, target, own.data ?? []),
    enabled: Boolean(debounced.trim()),
  });
  if (!debounced.trim() || !found.data)
    return found.isError ? tag("p", { className: "mt-4 text-sm text-danger" }, t.errors.offline) : null;
  return (tag("div", { className: "mt-4", "aria-live": "polite" },
    tag("p", { className: "mb-2 text-sm text-muted" }, found.data.length ? t.lindmind.suggestions : t.lindmind.noSuggestion),
    tag("ul", { className: "max-h-48 space-y-1 overflow-y-auto" }, found.data.map((s, i) => (tag("li", { key: i },
      tag("button", { type: "button", className: "w-full rounded-2xl bg-mint px-3 py-2 text-left hover:text-leaf", onClick: () => {
          const set = (name, value) => form.setValue(name, value);
          set("term", s.term);
          set("translation", s.translation);
          if (s.reading)
            set("reading", s.reading);
          if (s.explanation)
            set("explanation", s.explanation);
        } },
        tag("span", { className: "block break-words" },
          s.term !== debounced.trim() && `${s.term}: `,
          s.translation),
        tag("span", { className: "text-sm text-muted" }, [s.reading, s.detail, s.source === "own" ? t.lindmind.sourceOwn : t.lindmind.sourceDict].filter(Boolean).join(", ")))))))));
}

export function WordDialog({ word, initial, onClose }) {
  const t = useT();
  const save = useSave("vocabulary");
  const categories = useRows("vocabulary_categories", { order: [["name", true]] });
  if (!categories.data && !categories.isError)
    return null; // the select needs its options before the form mounts
  return (tag(FormDialog, { title: word ? t.common.edit : t.lindmind.newWord, schema: schemas.word, onClose: onClose, defaults: {
      lang: word?.lang ?? "en", term: word?.term ?? "", reading: word?.reading ?? "", translation: word?.translation ?? "",
      explanation: word?.explanation ?? "", example: word?.example ?? "", example_translation: word?.example_translation ?? "", category_id: word?.category_id ?? "", ...initial,
    }, fields: (v) => [
      { name: "lang", label: t.lindmind.lang, type: "select", half: true, options: WORD_LANGS.filter((l) => OFFERED_LANGS.includes(l) || l === word?.lang).map((l) => [l, t.lindmind.langs[l]]) },
      { name: "category_id", label: t.lindmind.category, type: "select", half: true, options: [["", t.lindmind.noCategory], ...(categories.data ?? []).map((c) => [c.id, c.name])] },
      { name: "term", label: t.lindmind.term, half: true, lang: v.lang },
      { name: "reading", label: t.lindmind.reading, half: true, optional: true, lang: v.lang },
      { name: "translation", label: t.lindmind.translation },
      { name: "explanation", label: t.lindmind.explanation, type: "textarea", optional: true },
      { name: "example", label: t.lindmind.example, optional: true, lang: v.lang },
      { name: "example_translation", label: t.lindmind.exampleTr, optional: true },
    ], extra: (form) => tag(Suggestions, { form: form }), save: (v) => save.mutateAsync({ id: word?.id, ...v }) }));
}
