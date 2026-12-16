import { useEffect } from "../core/dom.js";
import { useFeedback } from "../ui/feedback.js";
import { useT } from "../i18n/index.js";
import { useRows } from "../lib/data.js";
import { periodStart } from "../lib/periods.js";
import { useToday } from "./providers.js";

/** Reminds about habits while the app is open. Delivering them to a closed app would need a push server. */
export function Reminders() {
  const t = useT();
  const now = useToday();
  const { toast } = useFeedback();
  const habits = useRows("habits");
  const logs = useRows("habit_logs", { order: [["log_date", true], ["id", true]] });
  useEffect(() => {
    if (!habits.data || !logs.data)
      return;
    const check = async () => {
      const clock = new Date();
      const minute = clock.getHours() * 60 + clock.getMinutes();
      for (const h of habits.data) {
        if (h.archived || !h.reminder_time)
          continue;
        const at = Number(h.reminder_time.slice(0, 2)) * 60 + Number(h.reminder_time.slice(3, 5));
        if (minute < at || minute > at + 60)
          continue;
        const from = periodStart(now, h.frequency);
        if (logs.data.some((l) => l.habit_id === h.id && l.log_date >= from))
          continue;
        const key = `reminded:${h.id}`;
        if (localStorage.getItem(key) === now)
          continue;
        localStorage.setItem(key, now);
        const text = t.habits.due(h.name);
        toast(text);
        if ("Notification" in window && Notification.permission === "granted")
          (await navigator.serviceWorker?.getRegistration())?.showNotification("NARA OS", { body: text, icon: "./icons/icon-192.png", tag: h.id });
      }
    };
    void check();
    const timer = setInterval(check, 30_000);
    return () => clearInterval(timer);
  }, [habits.data, logs.data, now, t, toast]);
  return null;
}
