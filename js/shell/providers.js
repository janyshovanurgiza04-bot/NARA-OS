import { useSyncExternalStore } from "../core/dom.js";
import { USER_ID } from "../core/database.js";
import { useRows, useUpsert } from "../lib/data.js";
import { today } from "../lib/dates.js";

/** The one person using this browser: name, language, currency. */
export function useAccount() {
  const profile = useRows("profiles").data?.[0];
  const preferences = useRows("user_preferences").data?.[0];
  const saveProfile = useUpsert("profiles", "user_id");
  const savePreferences = useUpsert("user_preferences", "user_id");
  return {
    account: {
      name: profile?.display_name ?? "",
      locale: preferences?.locale ?? "ky",
      currency: preferences?.currency ?? "JPY",
      onboarded: Boolean(preferences?.onboarded_at),
    },
    saveName: (display_name) => saveProfile.mutateAsync({ user_id: USER_ID, display_name }),
    savePreferences: (patch) => savePreferences.mutateAsync({ user_id: USER_ID, ...patch }),
  };
}

/** The user's current calendar day. Rolls over at midnight and when the app is reopened. */
const subscribeDay = (notify) => {
  const timer = setInterval(notify, 30_000);
  document.addEventListener("visibilitychange", notify);
  return () => { clearInterval(timer); document.removeEventListener("visibilitychange", notify); };
};
export const useToday = () => useSyncExternalStore(subscribeDay, today);
