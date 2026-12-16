import { Download, Upload } from "../../core/icons.js";
import { tag, Fragment, useEffect, useRef, useState, useSyncExternalStore } from "../../core/dom.js";
import { exportBackup, readBackup, restoreBackup } from "../../core/database.js";
import { useAccount, useToday } from "../../shell/providers.js";
import { installStore } from "../../shell/service-worker.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, Chips, inputClass, PageHeader, Section } from "../../ui/kit.js";
import { LOCALES, useLocale } from "../../i18n/index.js";
import { formatDayYear } from "../../i18n/format.js";
import { toDay } from "../../lib/dates.js";
import { CURRENCIES } from "../../lib/money.js";
import { displayName } from "../../lib/schemas.js";

const LAST_BACKUP = "nara-os:last-backup";

/** Saves everything to a file, and brings it back from one. */
function Backup() {
  const { t } = useLocale();
  const now = useToday();
  const { run, confirm } = useFeedback();
  const input = useRef(null);
  const [last, setLast] = useState(localStorage.getItem(LAST_BACKUP));
  const download = () => run(async () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(exportBackup(), null, 1)], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `nara-os-backup-${now}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    localStorage.setItem(LAST_BACKUP, now);
    setLast(now);
  }, t.backup.exported);
  const restore = (file) => file && run(async () => {
    const backup = readBackup(await file.text()); // checked completely before anything is replaced
    const day = backup.exportedAt ? formatDayYear(toDay(new Date(backup.exportedAt)), t) : file.name;
    if (!(await confirm({ title: t.backup.confirmTitle, body: t.backup.confirmBody(day, backup.count), action: t.backup.confirmAction })))
      return;
    await run(async () => restoreBackup(backup), t.backup.imported);
  });
  return (tag(Section, { title: t.backup.title },
    tag("p", { className: "mb-4 text-muted" }, t.backup.body),
    tag("div", { className: "flex flex-wrap gap-2" },
      tag(Button, { variant: "primary", icon: Download, onClick: download }, t.backup.export),
      tag(Button, { icon: Upload, onClick: () => input.current.click() }, t.backup.import),
      tag("input", { ref: input, type: "file", accept: ".json,application/json", className: "sr-only", tabIndex: -1, "aria-label": t.backup.import, onChange: (e) => { restore(e.target.files[0]); e.target.value = ""; } })),
    tag("p", { className: "mt-3 text-sm text-muted" }, last ? t.backup.last(formatDayYear(last, t)) : t.backup.never)));
}

export function Settings() {
  const { t, locale } = useLocale();
  const { account, saveName, savePreferences } = useAccount();
  const { run, toast } = useFeedback();
  const [name, setName] = useState(account.name);
  useEffect(() => setName(account.name), [account.name]);
  const prompt = useSyncExternalStore(installStore.subscribe, installStore.get);
  const standalone = window.matchMedia("(display-mode: standalone)").matches;
  return (tag(Fragment, null,
    tag(PageHeader, { title: t.nav.settings }),
    tag("div", { className: "grid gap-4 lg:grid-cols-2" },
      tag(Section, { title: t.settings.profile },
        tag("form", { onSubmit: (e) => {
            e.preventDefault();
            const parsed = displayName.safeParse({ name });
            if (!parsed.success)
              return toast(t.errors.tooLong, "error");
            run(() => saveName(parsed.data.name), t.common.saved);
          } },
          tag("label", { htmlFor: "name", className: "mb-1.5 block text-sm text-muted" }, t.settings.name),
          tag("div", { className: "flex gap-2" },
            tag("input", { id: "name", value: name, onChange: (e) => setName(e.target.value), className: inputClass, autoComplete: "name" }),
            tag(Button, { type: "submit", variant: "primary" }, t.common.save)))),
      tag(Section, { title: t.settings.currency },
        tag(Chips, { label: t.settings.currency, options: CURRENCIES.map((c) => [c, c]), value: account.currency, onChange: (currency) => run(() => savePreferences({ currency }), t.common.saved) })),
      tag(Section, { title: t.settings.language },
        tag(Chips, { label: t.settings.language, options: Object.entries(LOCALES), value: locale, onChange: (l) => run(() => savePreferences({ locale: l })) }),
        tag("p", { className: "mt-3 text-sm text-muted" }, t.settings.lessonsNote)),
      tag(Backup, null),
      tag(Section, { title: t.settings.install }, standalone ? tag("p", { className: "text-muted" }, t.settings.installed)
        : prompt ? tag(Button, { variant: "primary", onClick: () => installStore.prompt() }, t.settings.installBtn)
          : tag("p", { className: "text-muted" }, t.settings.installHelp)))));
}
