import { Mic, Square } from "../../core/icons.js";
import { tag, Fragment, useEffect, useRef, useState, useSyncExternalStore } from "../../core/dom.js";
import { useFeedback } from "../../ui/feedback.js";
import { Button, inputClass, Section } from "../../ui/kit.js";
import { COURSES } from "../../content/academy/index.js";
import { Speak } from "../lindmind/word-dialog.js";
import { useT } from "../../i18n/index.js";
import { useRecord } from "./use-record.js";
const recognition = () => {
  const w = window;
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};
const CODES = { en: "en-US", ru: "ru-RU", tr: "tr-TR" };
const never = () => () => { };

function MicButton({ lang, onText }) {
  const t = useT();
  const { toast } = useFeedback();
  const supported = useSyncExternalStore(never, () => Boolean(recognition()), () => false);
  const [on, setOn] = useState(false);
  const current = useRef(null);
  useEffect(() => () => current.current?.abort(), []);
  if (!supported)
    return null;
  const start = () => {
    const r = new (recognition())();
    current.current = r;
    r.lang = CODES[lang];
    r.onresult = (e) => onText(Array.from(e.results, (x) => x[0].transcript).join(" "));
    r.onerror = (e) => { if (e.error !== "aborted" && e.error !== "no-speech")
      toast(t.academy.micError, "error"); };
    r.onend = () => setOn(false);
    try {
      r.start();
      setOn(true);
    }
    catch {
      toast(t.academy.micError, "error");
    }
  };
  return tag(Button, { icon: on ? Square : Mic, variant: on ? "dark" : "secondary", onClick: () => (on ? current.current?.stop() : start()) }, on ? t.academy.micStop : t.academy.mic);
}

function Practice({ lang }) {
  const t = useT();
  const prompts = COURSES[lang].speaking;
  const { record, saving } = useRecord(lang, "speaking");
  const [at, setAt] = useState(0);
  const [answer, setAnswer] = useState("");
  const [sample, setSample] = useState(false);
  const p = prompts[at];
  const next = async () => {
    // Skipping a question is not practice, so only answered ones are saved.
    if (answer.trim() && !(await record(p.id)))
      return;
    setAt((at + 1) % prompts.length);
    setAnswer("");
    setSample(false);
  };
  return (tag(Section, { title: t.academy.partner, className: "max-w-2xl" },
    tag("p", { className: "mb-5 text-muted" }, t.academy.speakOff),
    tag("div", { className: "flex items-start justify-between gap-3 rounded-2xl bg-mint p-4" },
      tag("div", { className: "min-w-0" },
        tag("p", { lang: lang, className: "break-words text-lg font-semibold" }, p.q),
        tag("p", { className: "text-muted" }, p.ky)),
      tag(Speak, { text: p.q, lang: lang })),
    tag("textarea", { rows: 4, maxLength: 2000, lang: lang, value: answer, onChange: (e) => setAnswer(e.target.value), placeholder: t.academy.answer, "aria-label": t.academy.answer, className: `${inputClass} mt-4` }),
    sample && tag("div", { className: "mt-4 flex items-start justify-between gap-3 rounded-2xl bg-sage p-4" },
      tag("div", { className: "min-w-0" },
        tag("p", { className: "text-sm text-muted" }, t.academy.sampleTitle),
        tag("p", { lang: lang, className: "break-words font-semibold" }, p.sample),
        tag("p", { className: "text-muted" }, p.sampleKy)),
      tag(Speak, { text: p.sample, lang: lang })),
    tag("div", { className: "mt-4 flex flex-wrap gap-2" },
      tag(MicButton, { key: p.id, lang: lang, onText: (x) => setAnswer((a) => `${a} ${x}`.trim()) }),
      !sample && tag(Button, { onClick: () => setSample(true) }, t.academy.sample),
      tag(Button, { variant: "primary", busy: saving, onClick: next }, t.academy.nextQuestion))));
}

export function Speaking({ lang }) {
  const t = useT();
  return (tag(Fragment, null,
    tag(Practice, { lang: lang }),
    tag("p", { className: "mt-3 max-w-prose text-sm text-muted" }, t.academy.micNote)));
}
