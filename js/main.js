import { tag, render, useEffect } from "./core/dom.js";
import { usePathname } from "./core/router.js";
import { useAccount } from "./shell/providers.js";
import { Reminders } from "./shell/reminders.js";
import { ServiceWorker } from "./shell/service-worker.js";
import { Shell } from "./shell/shell.js";
import { WelcomeGate } from "./shell/welcome.js";
import { FeedbackProvider } from "./ui/feedback.js";
import { Academy } from "./features/academy/index.js";
import { Deen } from "./features/deen/index.js";
import { Growth } from "./features/growth/index.js";
import { Habits } from "./features/habits/index.js";
import { Journal } from "./features/journal/index.js";
import { Knowledge } from "./features/knowledge/index.js";
import { LindMind } from "./features/lindmind/index.js";
import { Mentor } from "./features/mentor/index.js";
import { Projects } from "./features/projects/index.js";
import { Settings } from "./features/settings/index.js";
import { Tasks } from "./features/tasks/index.js";
import { Today } from "./features/today/index.js";
import { Vision } from "./features/vision/index.js";
import { Wealth } from "./features/wealth/index.js";
import { I18nProvider, useT } from "./i18n/index.js";

const SCREENS = {
  today: Today, habits: Habits, tasks: Tasks, vision: Vision, academy: Academy, deen: Deen, wealth: Wealth, projects: Projects,
  mentor: Mentor, settings: Settings, journal: Journal, growth: Growth, lindmind: LindMind, knowledge: Knowledge,
};

function Screen() {
  const t = useT();
  const name = usePathname().slice(1);
  const Page = SCREENS[name] ?? Today;
  useEffect(() => { document.title = `${t.nav[name] ?? t.nav.today} | NARA OS`; }, [t, name]);
  return tag(Page, null);
}

function App() {
  const { account } = useAccount();
  return (tag(I18nProvider, { locale: account.locale },
    tag(FeedbackProvider, null,
      tag(WelcomeGate, null,
        tag(Shell, null,
          tag(Screen, null),
          tag(Reminders, null))),
      tag(ServiceWorker, null))));
}

render(tag(App, null), document.getElementById("app"));
