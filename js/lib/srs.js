import { addDays } from "./dates.js";

const QUALITY = [1, 3, 4, 5];
const MAX_INTERVAL = 3650;

export function schedule(card, grade, now) {
  const q = QUALITY[grade];
  const ease = Math.min(5, Math.max(1.3, card.ease + 0.1 - (5 - q) * (0.08 + (5 - q) * 0.02)));
  let interval;
  let repetitions = card.repetitions;
  let lapses = card.lapses;
  if (grade === 0) {
    // Due today again, so it comes back before the session ends.
    interval = 0;
    if (repetitions > 0)
      lapses++;
    repetitions = 0;
  }
  else {
    if (repetitions === 0)
      interval = grade === 3 ? 4 : 1;
    else if (repetitions === 1)
      interval = grade === 1 ? 3 : 6;
    else
      interval = Math.round(card.interval_days * (grade === 1 ? 1.2 : ease * (grade === 3 ? 1.3 : 1)));
    interval = Math.min(MAX_INTERVAL, Math.max(card.interval_days + (repetitions ? 1 : 0), interval));
    repetitions++;
  }
  return {
    ease: Math.round(ease * 100) / 100,
    interval_days: interval,
    repetitions,
    lapses,
    review_count: card.review_count + 1,
    due_date: addDays(now, interval),
    last_grade: grade,
    last_reviewed_on: now,
  };
}
