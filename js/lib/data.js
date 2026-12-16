import { useCallback, useSyncExternalStore } from "../core/dom.js";
import { insert, removeWhere, snapshot, subscribe, updateById, upsert } from "../core/database.js";

/** Filtered copies of a table, kept until the table changes, so every screen asking the same thing gets the same list. */
const views = new WeakMap();

const smaller = (a, b) => (a === b ? 0 : a === null ? 1 : b === null ? -1 : a < b ? -1 : 1); // empty values come last

function view(snap, f) {
  if (!views.has(snap))
    views.set(snap, new Map());
  const known = views.get(snap), key = JSON.stringify(f);
  if (known.has(key))
    return known.get(key);
  const all = (o, test) => (r) => Object.entries(o ?? {}).every(([k, v]) => test(r[k], v));
  const rows = snap.rows.filter((r) => all(f.eq, (a, b) => a === b)(r) && all(f.gte, (a, b) => a !== null && a >= b)(r) && all(f.lte, (a, b) => a !== null && a <= b)(r));
  const order = f.order ?? [["created_at", true]];
  rows.sort((a, b) => {
    for (const [k, ascending] of order) {
      const x = a[k] ?? null, y = b[k] ?? null, way = smaller(x, y);
      if (way)
        return ascending || x === null || y === null ? way : -way;
    }
    return 0;
  });
  known.set(key, rows);
  return rows;
}

/** filter: { eq, gte, lte, order: [[column, ascending], …] } */
export function useRows(table, filter = {}) {
  const snap = useSyncExternalStore(subscribe, () => snapshot(table));
  return { data: snap.error ? undefined : view(snap, filter), isPending: false, isError: Boolean(snap.error), error: snap.error, refetch: () => location.reload(), version: snap.version };
}

/** Saving is immediate, so nothing here ever waits; the functions return promises to keep every screen's code the same. */
/** Adds a row when there is no id, changes it when there is one. */
export function useSave(table) {
  return { isPending: false, mutateAsync: useCallback(async ({ id, ...values }) => (id ? updateById(table, id, values) : insert(table, values)), [table]) };
}
export function useUpsert(table, keys) {
  return { isPending: false, mutateAsync: useCallback(async (values) => upsert(table, values, keys.split(",")), [table, keys]) };
}
/** Deletes by any exact match, e.g. { id } or { habit_id, log_date }. */
export function useRemove(table) {
  return { isPending: false, mutateAsync: useCallback(async (match) => removeWhere(table, match), [table]) };
}

/** What went wrong, as a key of t.errors. */
export function errorKind(error) {
  const known = { duplicate: "duplicate", invalid: "invalid", missing: "unknown", full: "full", damaged: "damaged", backup: "backup" };
  if (error?.code in known)
    return known[error.code];
  if (!navigator.onLine || error?.message?.includes("fetch"))
    return "offline";
  return "unknown";
}
