/** Checks form values: schemas are chains such as z.string().trim().min(1, "required"). Messages are keys of the translated errors. */
const NEVER = Symbol("never");

class Schema {
  constructor(steps = []) { this.steps = steps; }
  with(step) { const copy = Object.create(Object.getPrototypeOf(this)); return Object.assign(copy, this, { steps: [...this.steps, step] }); }
  base(value) { return value; }
  /** Runs the steps in order and stops at the first one that finds a problem. */
  read(value, path, issues) {
    const before = issues.length;
    let out = this.base(value, path, issues);
    for (const step of this.steps) {
      if (issues.length > before) return NEVER;
      out = step(out, (issue) => issues.push({ path: [...path, ...(issue.path ?? [])], message: issue.message }));
    }
    return out;
  }
  transform(f) { return this.with((v, add) => f(v, { addIssue: add })); }
  superRefine(f) { return this.with((v, add) => { f(v, { addIssue: add }); return v; }); }
  refine(ok, message) { return this.with((v, add) => { if (!ok(v)) add({ message }); return v; }); }
  safeParse(value) {
    const issues = [];
    const data = this.read(value, [], issues);
    return issues.length ? { success: false, issues } : { success: true, data };
  }
}
class Str extends Schema {
  base(v, path, issues) { if (typeof v !== "string") issues.push({ path, message: "required" }); return v; }
  trim() { return this.with((v) => v.trim()); }
  min(n, message) { return this.refine((v) => v.length >= n, message); }
  max(n, message) { return this.refine((v) => v.length <= n, message); }
  regex(r, message) { return this.refine((v) => r.test(v), message); }
}
class Enum extends Schema {
  base(v, path, issues) { if (!this.values.includes(v)) issues.push({ path, message: "invalid" }); return v; }
}
class Obj extends Schema {
  base(v, path, issues) { return Object.fromEntries(Object.entries(this.shape).map(([k, s]) => [k, s.read(v?.[k], [...path, k], issues)])); }
  extend(shape) { return Object.assign(new Obj(), { shape: { ...this.shape, ...shape } }); }
}
export const z = {
  NEVER,
  string: () => new Str(),
  enum: (values) => Object.assign(new Enum(), { values }),
  object: (shape) => Object.assign(new Obj(), { shape }),
};
