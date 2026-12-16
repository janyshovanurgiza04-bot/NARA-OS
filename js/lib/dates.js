const pad = (n) => String(n).padStart(2, "0");

export const toDay = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const fromDay = (day) => {
  const [y, m, d] = day.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const today = () => toDay(new Date());
export const addDays = (day, n) => {
  const d = fromDay(day);
  d.setDate(d.getDate() + n);
  return toDay(d);
};
export const monthStart = (day) => `${day.slice(0, 7)}-01`;
export const addMonths = (day, n) => {
  const d = fromDay(monthStart(day));
  d.setMonth(d.getMonth() + n);
  return toDay(d);
};
export const monthEnd = (day) => addDays(addMonths(day, 1), -1);
/** 0 = Monday … 6 = Sunday */
export const weekdayIndex = (day) => (fromDay(day).getDay() + 6) % 7;
export const weekStart = (day) => addDays(day, -weekdayIndex(day));
export const daysBetween = (from, to) => Math.round((fromDay(to).getTime() - fromDay(from).getTime()) / 86_400_000);
export const dayRange = (from, to) => Array.from({ length: Math.max(0, daysBetween(from, to) + 1) }, (_, i) => addDays(from, i));

/** Consecutive days ending today, or yesterday if today is not done yet. */
export function streak(days, now) {
  const done = new Set(days);
  let cursor = done.has(now) ? now : addDays(now, -1);
  let count = 0;
  while (done.has(cursor)) {
    count++;
    cursor = addDays(cursor, -1);
  }
  return count;
}
