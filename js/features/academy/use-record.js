import { useCallback, useEffect, useRef } from "../../core/dom.js";
import { useToday } from "../../shell/providers.js";
import { useFeedback } from "../../ui/feedback.js";
import { useSave } from "../../lib/data.js";

/** Longer than this without finishing an exercise is a forgotten tab, not study. */
const MAX_SECONDS = 1800;

/** Saves a finished exercise with the time it was actually on screen since the last save. */
export function useRecord(lang, kind) {
  const now = useToday();
  const save = useSave("exercise_results");
  const { run } = useFeedback();
  const total = useRef(0);
  const since = useRef(null);
  useEffect(() => {
    const tick = () => {
      if (since.current !== null)
        total.current += Date.now() - since.current;
      since.current = document.hidden ? null : Date.now();
    };
    tick();
    document.addEventListener("visibilitychange", tick);
    return () => { document.removeEventListener("visibilitychange", tick); since.current = null; };
  }, []);
  const { mutateAsync } = save;
  const record = useCallback(async (item_key, correct = 0, questions = 0, message) => {
    const at = Date.now();
    const ms = total.current + (since.current === null ? 0 : at - since.current);
    const ok = await run(() => mutateAsync({ lang, kind, item_key, correct, total: questions, seconds: Math.min(MAX_SECONDS, Math.round(ms / 1000)), done_on: now }), message);
    // Time is cleared only when it was saved, so a failed save can be repeated without losing it.
    if (ok) {
      total.current = 0;
      since.current = document.hidden ? null : at;
    }
    return ok;
  }, [run, mutateAsync, lang, kind, now]);
  return { record, saving: save.isPending };
}
