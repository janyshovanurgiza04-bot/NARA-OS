import { z } from "../core/validate.js";
import { CURRENCIES, parseMoney } from "./money.js";
import { FREQUENCIES } from "./periods.js";
import { AYAHS } from "./quran.js";

export const AREAS = ["deen", "education", "languages", "finance", "health", "growth", "business", "creativity", "family"];
export const HABIT_ICONS = ["star", "quran", "language", "exercise", "water", "book", "journal", "heart"];

/** Forms hold strings; these schemas turn them into saved values. Messages are keys of t.errors. */
const text = (max) => z.string().trim().min(1, "required").max(max, "tooLong");
const optText = (max) => z.string().trim().max(max, "tooLong");
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "required");
const optional = z.string().transform((v) => v || null);
const area = z.enum(["", ...AREAS]).transform((v) => v || null);
const int = (min, max) => z.string().trim().regex(/^\d+$/, "number").transform(Number).refine((n) => n >= min && n <= max, "number");
const optInt = (min, max) => z.string().trim().refine((v) => v === "" || (/^\d+$/.test(v) && +v >= min && +v <= max), "number").transform((v) => (v ? Number(v) : null));

/** Converts a money field to minor units of the currency chosen in the same form. */
const toMinor = (value, currency, ctx, path, min = 1) => {
  const minor = parseMoney(value.trim() || (min === 0 ? "0" : ""), currency);
  if (minor === null || minor < min) {
    ctx.addIssue({ code: "custom", path: [path], message: "money" });
    return z.NEVER;
  }
  return minor;
};
const currency = z.enum(CURRENCIES);

export const task = z
  .object({ title: text(300), notes: optText(5000), due_date: optional, start_time: optional, end_time: optional, priority: int(1, 3), area, project_id: optional, goal_id: optional })
  .superRefine((v, ctx) => {
  if (v.start_time && !v.due_date)
    ctx.addIssue({ code: "custom", path: ["due_date"], message: "timeNeedsDate" });
  if (v.end_time && (!v.start_time || v.end_time <= v.start_time))
    ctx.addIssue({ code: "custom", path: ["end_time"], message: "timeOrder" });
});
export const habit = z.object({ name: text(120), frequency: z.enum(FREQUENCIES), icon: z.enum(HABIT_ICONS), duration_minutes: optInt(1, 1440), reminder_time: optional });
export const journal = z.object({ kind: z.enum(["daily", "gratitude", "reflection", "lesson", "deen"]), entry_date: day, title: optText(200), body: text(20000) });
export const goal = z
  .object({ title: text(200), description: optText(5000), horizon: z.enum(["year", "month", "week", "short", "long"]), year: z.string().trim(), target_date: optional, area, parent_id: optional })
  .transform((v, ctx) => {
  const isYear = v.horizon === "year";
  if (isYear && !/^20\d\d$/.test(v.year)) {
    ctx.addIssue({ code: "custom", path: ["year"], message: "number" });
    return z.NEVER;
  }
  return { ...v, year: isYear ? Number(v.year) : null };
});
export const milestone = z.object({ title: text(200) });
export const project = z.object({
  name: text(120), kind: z.enum(["app", "instagram", "youtube", "brand", "business", "other"]), status: z.enum(["idea", "active", "paused", "done"]),
  description: optText(5000), notes: optText(20000), deadline: optional,
});
export const projectMilestone = z.object({ title: text(200), due_date: optional });
export const gridCell = z.object({ text: optText(120) });

export const moneyEntry = z
  .object({ entry_date: day, amount: z.string(), currency, category: z.string(), note: optText(500) })
  .transform(({ amount, ...v }, ctx) => ({ ...v, amount_minor: toMinor(amount, v.currency, ctx, "amount") }));
export const amountOnly = (c) => z.object({ amount: z.string() }).transform((v, ctx) => ({ amount_minor: toMinor(v.amount, c, ctx, "amount") }));
export const savings = z
  .object({ name: text(120), currency, target: z.string(), saved: z.string(), target_date: optional })
  .transform(({ target, saved, ...v }, ctx) => ({
  ...v,
  target_minor: toMinor(target, v.currency, ctx, "target"),
  saved_minor: toMinor(saved, v.currency, ctx, "saved", 0),
}));
export const idea = z.object({ title: text(200), description: optText(5000), status: z.enum(["idea", "testing", "active", "dropped"]) });

export const word = z.object({
  lang: z.enum(["ky", "ja", "en", "ru", "tr"]), term: text(200), reading: optText(200), translation: text(500),
  explanation: optText(2000), example: optText(1000), example_translation: optText(1000), category_id: optional,
});
export const category = z.object({ name: text(60) });

export const session = z.object({ subject: z.enum(["ja", "en", "ru", "tr", "other"]), minutes: int(1, 1440), studied_on: day, note: optText(500) });
export const book = z
  .object({ title: text(300), author: optText(200), status: z.enum(["planned", "reading", "finished"]), total_pages: optInt(1, 100000), current_page: optInt(0, 100000) })
  .superRefine((v, ctx) => {
  if (v.total_pages && (v.current_page ?? 0) > v.total_pages)
    ctx.addIssue({ code: "custom", path: ["current_page"], message: "pages" });
})
  .transform((v) => ({ ...v, current_page: v.status === "finished" && v.total_pages ? v.total_pages : (v.current_page ?? 0) }));
export const note = z.object({ title: text(200), body: optText(20000), source: optText(500) });

export const reading = z
  .object({ read_on: day, surah: int(1, 114), from_ayah: int(1, 286), to_ayah: int(1, 286), note: optText(500) })
  .superRefine((v, ctx) => {
  const last = AYAHS[v.surah - 1];
  if (v.from_ayah > last)
    ctx.addIssue({ code: "custom", path: ["from_ayah"], message: "number" });
  if (v.to_ayah > last || v.to_ayah < v.from_ayah)
    ctx.addIssue({ code: "custom", path: ["to_ayah"], message: "number" });
});
export const dua = z.object({ title: text(200), arabic: optText(5000), transliteration: optText(5000), meaning: optText(5000), source: text(500) });
export const displayName = z.object({ name: optText(80) });
export const flag = z.string().transform((v) => v === "true");
