import { addDays, addMonths, monthStart, weekStart } from "./dates.js";

export const FREQUENCIES = ["daily", "weekly", "monthly", "quarterly"];

/** First day of the day, week, month or quarter that contains `day`. */
export function periodStart(day, f) {
  if (f === "daily")
    return day;
  if (f === "weekly")
    return weekStart(day);
  if (f === "monthly")
    return monthStart(day);
  const month = Number(day.slice(5, 7));
  return addMonths(day, -((month - 1) % 3));
}
export const shiftPeriod = (start, f, n) => f === "daily" ? addDays(start, n) : f === "weekly" ? addDays(start, 7 * n) : addMonths(start, f === "monthly" ? n : 3 * n);

const starts = (days, f) => new Set([...days].map((d) => periodStart(d, f)));

/** Periods in a row up to now. The current one may still be open without breaking the streak. */
export function periodStreak(days, now, f) {
  const done = starts(days, f);
  let cursor = periodStart(now, f);
  if (!done.has(cursor))
    cursor = shiftPeriod(cursor, f, -1);
  let count = 0;
  for (; done.has(cursor); cursor = shiftPeriod(cursor, f, -1))
    count++;
  return count;
}

export function bestStreak(days, f) {
  let best = 0, run = 0, expected = "";
  for (const start of [...starts(days, f)].sort()) {
    run = start === expected ? run + 1 : 1;
    best = Math.max(best, run);
    expected = shiftPeriod(start, f, 1);
  }
  return best;
}

/** Periods from `from` to `to`, and how many of them contain a completed day. Never counts periods before the habit began. */
export function periodRate(days, startedOn, from, to, f) {
  const first = [startedOn, ...days].sort()[0]; // days filled in before the start date still count
  const done = starts(days, f);
  let possible = 0, completed = 0;
  for (let p = periodStart(first > from ? first : from, f); p <= to; p = shiftPeriod(p, f, 1)) {
    possible++;
    if (done.has(p))
      completed++;
  }
  return { possible, done: completed };
}
