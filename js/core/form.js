/** Form state: values, errors and submitting. Errors appear after the first attempt to save and then follow every change. */
import { useRef, useState } from "./dom.js";

const errorsOf = (result) => {
  const errors = {};
  if (!result.success) for (const i of result.issues) errors[i.path[0]] ??= { message: i.message };
  return errors;
};

export function useForm({ schema, defaults }) {
  const [, again] = useState(0);
  const box = useRef({ values: { ...defaults }, errors: {}, tried: false, busy: false }).current;
  box.schema = schema;
  const refresh = () => again((n) => n + 1);
  const setValue = (name, value) => {
    box.values = { ...box.values, [name]: value };
    if (box.tried) box.errors = errorsOf(box.schema.safeParse(box.values));
    refresh();
  };
  return {
    values: box.values,
    errors: box.errors,
    busy: box.busy,
    setValue,
    /** Everything a field needs to take part in the form. */
    register: (name) => ({ name, value: box.values[name] ?? "", onChange: (e) => setValue(name, e.target.value) }),
    submit: (save) => async (e) => {
      e.preventDefault();
      if (box.busy) return;
      const el = e.target;
      const result = box.schema.safeParse(box.values);
      box.tried = true;
      box.errors = errorsOf(result);
      box.busy = result.success;
      refresh();
      if (!result.success) return el.querySelector(`[name="${Object.keys(box.errors)[0]}"]`)?.focus();
      try { await save(result.data); } finally { box.busy = false; refresh(); }
    },
  };
}
