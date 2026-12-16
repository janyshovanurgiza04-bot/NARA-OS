/**
 * Everything the user saves, kept in this browser's localStorage. Each table is one JSON list under "nara-os:<table>".
 * The rules here (required fields, limits, unique rows, what is deleted together) apply to forms and to restored backups alike.
 */
import { toDay } from "../lib/dates.js";

const PREFIX = "nara-os:";
export const BACKUP_VERSION = 1;
const fail = (code, message) => Object.assign(new Error(message), { code });

// ---------- Column types: each takes a value and returns a clean one, or throws ----------
const column = (check, fallback) => ({ check, fallback });
const bad = (name) => { throw fail("invalid", `Invalid value in ${name}`); };
const text = (min, max, fallback = min ? undefined : "") => column((v, n) => (typeof v === "string" && v.trim().length >= min && v.length <= max ? v : bad(n)), fallback);
const oneOf = (list, fallback) => column((v, n) => (list.includes(v) ? v : bad(n)), fallback);
const whole = (min, max, fallback) => column((v, n) => (Number.isSafeInteger(v) && v >= min && v <= max ? v : bad(n)), fallback);
const decimal = (min, max, fallback) => column((v, n) => (typeof v === "number" && v >= min && v <= max ? v : bad(n)), fallback);
const yes = (fallback) => column((v, n) => (typeof v === "boolean" ? v : bad(n)), fallback);
const day = (fallback) => column((v, n) => (/^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v)) ? v : bad(n)), fallback);
const time = () => column((v, n) => (/^([01]\d|2[0-3]):[0-5]\d(:\d{2})?$/.test(v) ? v.slice(0, 5) : bad(n)), null);
const stamp = (fallback) => column((v, n) => (typeof v === "string" && !isNaN(new Date(v)) ? new Date(v).toISOString() : bad(n)), fallback);
const id = () => column((v, n) => (typeof v === "string" && /^[\w-]{1,64}$/.test(v) ? v : bad(n)), null);
const maybe = (c) => ({ ...c, check: (v, n) => (v === null ? null : c.check(v, n)), fallback: null });
const needed = (c) => ({ ...c, fallback: undefined });
const list = () => column((v, n) => (Array.isArray(v) ? v : bad(n)), () => []);

const CURRENCY = ["JPY", "USD", "KGS"], LANGS = ["ky", "ja", "en", "ru", "tr"];
const AREAS = ["deen", "education", "languages", "finance", "health", "growth", "business", "creativity", "family"];
const money = (min, fallback) => whole(min, 1_000_000_000_000, fallback);
const today = () => toDay(new Date());

/**
 * unique: rows that may exist only once. parent: rows deleted together with another row. clears: links emptied when their target is deleted.
 * rowless tables have no id: their unique columns identify them.
 */
const TABLES = {
  profiles: { rowless: true, unique: [["user_id"]], columns: { user_id: needed(id()), display_name: text(0, 80) } },
  user_preferences: { rowless: true, unique: [["user_id"]], columns: { user_id: needed(id()), locale: oneOf(["ky", "ja", "en", "ru"], "ky"), currency: oneOf(CURRENCY, "JPY"), onboarded_at: maybe(stamp()) } },
  tasks: {
    clears: { project_id: "projects", goal_id: "goals" },
    columns: { title: text(1, 300), notes: text(0, 5000), due_date: maybe(day()), start_time: maybe(time()), end_time: maybe(time()), priority: whole(1, 3, 2), completed_on: maybe(day()), area: maybe(oneOf(AREAS)), project_id: maybe(id()), goal_id: maybe(id()) },
    check: (r) => (!r.end_time || (r.start_time && r.end_time > r.start_time)) && (!r.start_time || r.due_date),
  },
  habits: { columns: { name: text(1, 120), started_on: day(today), archived: yes(false), frequency: oneOf(["daily", "weekly", "monthly", "quarterly"], "daily"), duration_minutes: maybe(whole(1, 1440)), reminder_time: maybe(time()), icon: oneOf(["star", "quran", "language", "exercise", "water", "book", "journal", "heart"], "star") } },
  habit_logs: { parent: ["habit_id", "habits"], unique: [["habit_id", "log_date"]], columns: { habit_id: needed(id()), log_date: day() } },
  goals: {
    clears: { parent_id: "goals" },
    columns: { title: text(1, 200), description: text(0, 5000), horizon: oneOf(["year", "month", "week", "short", "long"]), year: maybe(whole(2000, 2100)), target_date: maybe(day()), progress: whole(0, 100, 0), achieved_on: maybe(day()), area: maybe(oneOf(AREAS)), parent_id: maybe(id()) },
    check: (r) => (r.horizon !== "year" || r.year !== null) && (!r.parent_id || r.parent_id !== r.id),
  },
  goal_milestones: { parent: ["goal_id", "goals"], columns: { goal_id: needed(id()), title: text(1, 200), done: yes(false) } },
  goal_grid_cells: { rowless: true, unique: [["year", "block", "cell"]], columns: { year: whole(2000, 2100), block: whole(0, 8), cell: whole(0, 8), text: text(0, 120), done: yes(false) }, check: (r) => r.block === 4 || r.cell !== 4 },
  projects: { columns: { name: text(1, 120), kind: oneOf(["app", "instagram", "youtube", "brand", "business", "other"], "other"), status: oneOf(["idea", "active", "paused", "done"], "active"), description: text(0, 5000), notes: text(0, 20000), deadline: maybe(day()) } },
  project_milestones: { parent: ["project_id", "projects"], columns: { project_id: needed(id()), title: text(1, 200), due_date: maybe(day()), done: yes(false) } },
  journal_entries: { columns: { kind: oneOf(["daily", "gratitude", "reflection", "lesson", "deen"], "daily"), entry_date: day(), title: text(0, 200), body: text(1, 20000) } },
  income_entries: { columns: { entry_date: day(), amount_minor: money(1), currency: oneOf(CURRENCY), category: oneOf(["salary", "business", "freelance", "gift", "other"], "other"), note: text(0, 500) } },
  expense_entries: { columns: { entry_date: day(), amount_minor: money(1), currency: oneOf(CURRENCY), category: oneOf(["food", "housing", "transport", "education", "health", "family", "clothes", "charity", "fun", "other"], "other"), note: text(0, 500) } },
  budgets: { unique: [["kind", "month", "currency"]], columns: { kind: oneOf(["expense", "revenue"]), month: day(), currency: oneOf(CURRENCY), amount_minor: money(1) } },
  savings_goals: { columns: { name: text(1, 120), currency: oneOf(CURRENCY), target_minor: money(1), saved_minor: money(0, 0), target_date: maybe(day()) } },
  business_ideas: { columns: { title: text(1, 200), description: text(0, 5000), status: oneOf(["idea", "testing", "active", "dropped"], "idea") } },
  vocabulary_categories: { unique: [["name"]], columns: { name: text(1, 60) } },
  vocabulary: { clears: { category_id: "vocabulary_categories" }, unique: [["lang", "term"]], columns: { category_id: maybe(id()), lang: oneOf(LANGS), term: text(1, 200), reading: text(0, 200), translation: text(1, 500), explanation: text(0, 2000), example: text(0, 1000), example_translation: text(0, 1000) } },
  flashcards: { parent: ["vocabulary_id", "vocabulary"], unique: [["vocabulary_id"]], columns: { vocabulary_id: needed(id()), ease: decimal(1.3, 5, 2.5), interval_days: whole(0, 36500, 0), repetitions: whole(0, 1e6, 0), lapses: whole(0, 1e6, 0), review_count: whole(0, 1e6, 0), due_date: day(today), last_grade: maybe(whole(0, 3)), last_reviewed_on: maybe(day()) } },
  flashcard_reviews: { parent: ["flashcard_id", "flashcards"], columns: { flashcard_id: needed(id()), grade: whole(0, 3), reviewed_on: day() } },
  quizzes: { columns: { lang: maybe(oneOf(LANGS)), total: whole(1, 200), correct: whole(0, 200), taken_on: day(), answers: list() }, check: (r) => r.correct <= r.total },
  learning_progress: { unique: [["subject", "item_type", "item_key"]], columns: { subject: oneOf(["ja", "en", "ru", "tr"]), item_type: oneOf(["word", "kanji", "grammar"]), item_key: text(1, 200), level: maybe(oneOf(["N5", "N4", "N3", "N2", "N1"])), learned_on: day() } },
  study_sessions: { columns: { subject: oneOf(["ja", "en", "ru", "tr", "other"]), minutes: whole(1, 1440), studied_on: day(), note: text(0, 500) } },
  books: { columns: { title: text(1, 300), author: text(0, 200), status: oneOf(["planned", "reading", "finished"], "planned"), total_pages: maybe(whole(1, 100000)), current_page: whole(0, 1e6, 0) }, check: (r) => r.total_pages === null || r.current_page <= r.total_pages },
  notes: { columns: { area: oneOf(["knowledge", "deen"], "knowledge"), title: text(1, 200), body: text(0, 20000), source: text(0, 500) } },
  quran_reading_logs: { columns: { read_on: day(), surah: whole(1, 114), from_ayah: whole(1, 286), to_ayah: whole(1, 286), note: text(0, 500) }, check: (r) => r.to_ayah >= r.from_ayah },
  duas: { columns: { title: text(1, 200), arabic: text(0, 5000), transliteration: text(0, 5000), meaning: text(0, 5000), source: text(1, 500) } },
  dhikr_logs: { rowless: true, unique: [["phrase", "log_date"]], columns: { phrase: text(1, 120), log_date: day(), count: whole(0, 1_000_000, 0) } },
  prayer_logs: { rowless: true, unique: [["log_date", "prayer"]], columns: { log_date: day(), prayer: oneOf(["fajr", "dhuhr", "asr", "maghrib", "isha"]) } },
  worship_logs: { rowless: true, unique: [["log_date", "item"]], columns: { log_date: day(), item: oneOf(["quran", "morning", "evening", "dua", "charity", "fasting", "night", "knowledge"]) } },
  exercise_results: { columns: { lang: oneOf(["en", "ru", "tr"]), kind: oneOf(["grammar", "reading", "listening", "speaking"]), item_key: text(1, 80), correct: whole(0, 200, 0), total: whole(0, 200, 0), seconds: whole(0, 14400, 0), done_on: day() }, check: (r) => r.correct <= r.total },
};
export const TABLE_NAMES = Object.keys(TABLES);

// ---------- Reading ----------
const cache = new Map(); // table → { raw, rows, version }
let versions = 0;
const listeners = new Set();
export const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
const notify = () => listeners.forEach((l) => l());

/** The rows as last saved. Another tab may have written since, so the stored text is always compared first. */
function load(table) {
  const raw = localStorage.getItem(PREFIX + table);
  const known = cache.get(table);
  if (known && known.raw === raw) return known;
  let rows = [], error = null;
  if (raw !== null) {
    try { rows = JSON.parse(raw); if (!Array.isArray(rows)) throw new Error("not a list"); }
    catch (e) { rows = []; error = fail("damaged", `The saved "${table}" data cannot be read: ${e.message}`); } // kept as it is, never overwritten
  }
  const entry = { raw, rows, error, version: ++versions };
  cache.set(table, entry);
  return entry;
}
export const snapshot = (table) => cache.get(table) ?? load(table);
addEventListener("storage", (e) => {
  if (e.storageArea !== localStorage || (e.key !== null && !e.key.startsWith(PREFIX))) return;
  for (const t of TABLE_NAMES) if (cache.has(t)) load(t);
  notify();
});

// ---------- Writing ----------
/** All changes of one action are saved together. If one does not fit, the others are taken back. */
function commit(change) {
  const draft = new Map();
  const rows = (table) => {
    if (!draft.has(table)) {
      const entry = load(table);
      if (entry.error) throw entry.error;
      draft.set(table, entry.rows);
    }
    return draft.get(table);
  };
  const result = change({ rows, set: (table, next) => { rows(table); draft.set(table, next); } });
  store(new Map([...draft].filter(([t, next]) => next !== cache.get(t).rows)));
  return result;
}
function store(next) {
  const before = new Map([...next.keys()].map((t) => [t, localStorage.getItem(PREFIX + t)]));
  try { for (const [t, rows] of next) localStorage.setItem(PREFIX + t, JSON.stringify(rows)); }
  catch (e) {
    for (const t of next.keys()) localStorage.removeItem(PREFIX + t); // frees the room the old text needs
    for (const [t, raw] of before) if (raw !== null) localStorage.setItem(PREFIX + t, raw);
    throw fail("full", e.message);
  }
  for (const t of next.keys()) load(t);
  notify();
}

let lastStamp = 0;
/** Always later than the one before, so rows saved in the same moment keep their order. */
const now = () => new Date((lastStamp = Math.max(Date.now(), lastStamp + 1))).toISOString();
const newId = () => crypto.randomUUID?.() ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;

function clean(table, values, isNew) {
  const { columns, rowless, check } = TABLES[table];
  const out = {};
  if (!rowless) out.id = id().check(values.id ?? newId(), "id");
  for (const [name, c] of Object.entries(columns)) {
    let v = values[name];
    if (v === undefined) v = typeof c.fallback === "function" ? c.fallback() : c.fallback;
    out[name] = v === undefined ? bad(`${table}.${name}`) : c.check(v, `${table}.${name}`);
  }
  const at = isNew ? now() : undefined;
  out.created_at = stamp().check(values.created_at ?? at ?? now(), "created_at");
  out.updated_at = stamp().check(at ?? values.updated_at ?? out.created_at, "updated_at");
  if (check && !check(out)) bad(table);
  return out;
}
const same = (a, b, keys) => keys.every((k) => a[k] === b[k]);
function checkUnique(table, rows, row) {
  for (const keys of TABLES[table].unique ?? []) if (rows.some((r) => r !== row && same(r, row, keys))) throw fail("duplicate", `${table}: ${keys.join(", ")}`);
}
const checkParent = (table, tx, row) => {
  const [key, parent] = TABLES[table].parent ?? [];
  if (key && !tx.rows(parent).some((r) => r.id === row[key])) bad(`${table}.${key}`);
};

function addRow(tx, table, values) {
  const row = clean(table, values, true);
  checkParent(table, tx, row);
  checkUnique(table, tx.rows(table), row);
  tx.set(table, [...tx.rows(table), row]);
  if (table === "vocabulary") addRow(tx, "flashcards", { vocabulary_id: row.id }); // every word gets its card
  return row;
}
function changeRow(tx, table, old, values) {
  const row = { ...clean(table, { ...old, ...values }, false), created_at: old.created_at, updated_at: now() };
  const rows = tx.rows(table).map((r) => (r === old ? row : r));
  checkUnique(table, rows, row);
  tx.set(table, rows);
  if (table === "flashcards" && row.review_count > old.review_count) // every answer is remembered
    addRow(tx, "flashcard_reviews", { flashcard_id: row.id, grade: row.last_grade, reviewed_on: row.last_reviewed_on });
  return row;
}
function removeRows(tx, table, match) {
  const gone = tx.rows(table).filter(match);
  if (!gone.length) return;
  tx.set(table, tx.rows(table).filter((r) => !gone.includes(r)));
  const ids = new Set(gone.map((r) => r.id));
  for (const [name, { parent, clears }] of Object.entries(TABLES)) {
    if (parent?.[1] === table) removeRows(tx, name, (r) => ids.has(r[parent[0]]));
    for (const [key, target] of Object.entries(clears ?? {}))
      if (target === table && tx.rows(name).some((r) => ids.has(r[key]))) tx.set(name, tx.rows(name).map((r) => (ids.has(r[key]) ? { ...r, [key]: null } : r)));
  }
}

export const insert = (table, values) => commit((tx) => addRow(tx, table, values));
export const updateById = (table, rowId, values) => commit((tx) => {
  const old = tx.rows(table).find((r) => r.id === rowId);
  if (!old) throw fail("missing", `${table}: the row no longer exists`);
  return changeRow(tx, table, old, values);
});
/** Changes the row with the same key columns, or adds it. */
export const upsert = (table, values, keys) => commit((tx) => {
  const old = tx.rows(table).find((r) => same(r, values, keys));
  return old ? changeRow(tx, table, old, values) : addRow(tx, table, values);
});
export const removeWhere = (table, match) => {
  const keys = Object.keys(match);
  if (!keys.length) throw new Error("Refusing to delete without a filter");
  commit((tx) => removeRows(tx, table, (r) => same(r, match, keys)));
};
export const addDhikr = (phrase, log_date, by) => commit((tx) => {
  const old = tx.rows("dhikr_logs").find((r) => same(r, { phrase, log_date }, ["phrase", "log_date"]));
  return old ? changeRow(tx, "dhikr_logs", old, { count: old.count + by }) : addRow(tx, "dhikr_logs", { phrase, log_date, count: by });
});
export const addSavings = (rowId, amount) => commit((tx) => {
  const old = tx.rows("savings_goals").find((r) => r.id === rowId);
  if (!old) throw fail("missing", "savings_goals");
  return changeRow(tx, "savings_goals", old, { saved_minor: old.saved_minor + amount });
});

// ---------- Backup ----------
export const USER_ID = "me";
export function exportBackup() {
  const tables = {};
  for (const t of TABLE_NAMES) {
    const { rows, error } = load(t);
    if (error) throw error;
    tables[t] = rows;
  }
  return { app: "NARA OS", version: BACKUP_VERSION, exported_at: new Date().toISOString(), tables };
}
/** Checks the whole file before anything is touched. Returns the clean tables and how many entries they hold. */
export function readBackup(json) {
  let data;
  try { data = JSON.parse(json); } catch { throw fail("backup", "not JSON"); }
  if (data?.app !== "NARA OS" || !data.tables || typeof data.tables !== "object") throw fail("backup", "not a NARA OS backup");
  if (!(data.version <= BACKUP_VERSION)) throw fail("backup", "made by a newer version");
  const tables = new Map();
  try {
    for (const t of TABLE_NAMES) {
      const rows = data.tables[t] ?? [];
      if (!Array.isArray(rows)) bad(t);
      const single = t === "profiles" || t === "user_preferences";
      const ready = (single ? rows.slice(0, 1) : rows).map((r) => clean(t, single ? { ...r, user_id: USER_ID } : r, false));
      for (const keys of [...(TABLES[t].unique ?? []), ...(TABLES[t].rowless ? [] : [["id"]])])
        if (new Set(ready.map((r) => JSON.stringify(keys.map((k) => r[k])))).size !== ready.length) bad(t);
      tables.set(t, ready);
    }
    for (const t of TABLE_NAMES) {
      const { parent, clears } = TABLES[t];
      const has = (table) => new Set(tables.get(table).map((r) => r.id));
      if (parent) { const ids = has(parent[1]); if (tables.get(t).some((r) => !ids.has(r[parent[0]]))) bad(t); }
      for (const [key, target] of Object.entries(clears ?? {})) { const ids = has(target); tables.get(t).forEach((r) => { if (r[key] && !ids.has(r[key])) r[key] = null; }); }
    }
  } catch (e) { throw fail("backup", e.message); }
  const count = [...tables].filter(([t]) => t !== "profiles" && t !== "user_preferences").reduce((n, [, rows]) => n + rows.length, 0);
  return { tables, count, exportedAt: typeof data.exported_at === "string" ? data.exported_at : null };
}
/** Replaces everything with the backup. */
export const restoreBackup = ({ tables }) => store(tables);
