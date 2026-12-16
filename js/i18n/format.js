import { fromDay, weekdayIndex } from "../lib/dates.js";

/** Browsers ship incomplete Kyrgyz date data, so names and word order come from our own messages. */
const year = (day) => Number(day.slice(0, 4));
const month = (day) => fromDay(day).getMonth();
const withWeekday = (day, text, t) => t.dates.full(text, t.weekdays[weekdayIndex(day)]);
export const formatDay = (day, t) => t.dates.day(Number(day.slice(8)), month(day));
export const formatDayYear = (day, t) => t.dates.dayYear(Number(day.slice(8)), month(day), year(day));
export const formatFullDay = (day, t) => withWeekday(day, formatDay(day, t), t);
export const formatFullDayYear = (day, t) => withWeekday(day, formatDayYear(day, t), t);
export const formatMonth = (day, t) => t.dates.month(year(day), month(day));
