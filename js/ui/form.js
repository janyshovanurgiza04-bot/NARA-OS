import { tag } from "../core/dom.js";
import { useForm } from "../core/form.js";
import { useT } from "../i18n/index.js";
import { useFeedback, Dialog } from "./feedback.js";
import { Button, cx, inputClass } from "./kit.js";

/**
 * Labelled, validated fields. Messages are keys of t.errors.
 * A field: { name, label, type?, options?, placeholder?, hint?, optional?, half?, dir?, lang?, autoComplete? }
 */
export function Fields({ form, fields }) {
  const t = useT();
  return (tag("div", { className: "grid grid-cols-2 gap-x-3 gap-y-4" }, fields.map((f) => {
    const error = form.errors[f.name]?.message;
    const id = `field-${f.name}`;
    const common = {
      id, dir: f.dir, lang: f.lang, placeholder: f.placeholder, className: inputClass,
      "aria-invalid": error ? true : undefined,
      "aria-describedby": error || f.hint ? `${id}-help` : undefined,
      ...form.register(f.name),
    };
    return (tag("div", { key: f.name, className: cx("min-w-0", f.half ? "col-span-1" : "col-span-2") },
      tag("label", { htmlFor: id, className: "mb-1.5 block text-sm text-muted" },
        f.label,
        f.optional && tag("span", { className: "opacity-70" },
          " (",
          t.common.optional,
          ")")),
      f.type === "textarea" ? tag("textarea", { rows: 4, ...common })
        : f.type === "select" ? (tag("select", { ...common }, f.options.map(([v, l]) => tag("option", { key: v, value: v }, l)))) : tag("input", { ...common, autoComplete: f.autoComplete ?? "off", type: f.type === "money" || f.type === "number" || !f.type ? "text" : f.type, inputMode: f.type === "money" ? "decimal" : f.type === "number" ? "numeric" : undefined }),
      (error || f.hint) && (tag("p", { id: `${id}-help`, className: cx("mt-1 text-sm", error ? "text-danger" : "text-muted") }, error ? t.errors[error] ?? t.errors.invalid : f.hint))));
  })));
}

/** Every create and edit form in the app: typed values in, checked values out, closes only after a successful save. */
export function FormDialog({ title, schema, defaults, fields, save, onClose, extra }) {
  const t = useT();
  const { run } = useFeedback();
  const form = useForm({ schema, defaults });
  return (tag(Dialog, { title: title, onClose: onClose },
    tag("form", { noValidate: true, onSubmit: form.submit(async (v) => { if (await run(() => save(v), t.common.saved))
        onClose(); }) },
      tag(Fields, { form: form, fields: typeof fields === "function" ? fields(form.values) : fields }),
      extra?.(form),
      tag("div", { className: "mt-6 flex justify-end gap-2" },
        tag(Button, { onClick: onClose }, t.common.cancel),
        tag(Button, { type: "submit", variant: "primary", busy: form.busy }, t.common.save)))));
}
