import { ImageUp, ScanText } from "../../core/icons.js";
import { tag, Fragment, useEffect, useRef, useState } from "../../core/dom.js";
import { Button, Chips, cx, Empty, inputClass, Progress, Section } from "../../ui/kit.js";
import { useT } from "../../i18n/index.js";
import { recognize, tokenize } from "../../lib/ocr.js";
import { targetOf, translate, OFFERED_LANGS } from "../../lib/translation/index.js";
import { WordDialog } from "./word-dialog.js";

/** The sentence around the chosen word becomes its example. */
export function sentenceAt(text, at) {
  const stop = /[。．.!?！？\n]/;
  let start = at;
  while (start > 0 && !stop.test(text[start - 1]))
    start--;
  let end = at;
  while (end < text.length && !stop.test(text[end]))
    end++;
  return text.slice(start, text[end] === "\n" ? end : end + 1).trim().slice(0, 1000);
}

const MAX_BYTES = 15 * 1024 * 1024;

export function Scan() {
  const t = useT();
  const input = useRef(null);
  const [lang, setLang] = useState("en");
  const [image, setImage] = useState(null);
  const [progress, setProgress] = useState(null);
  const [text, setText] = useState(null);
  const [error, setError] = useState(null);
  const [word, setWord] = useState(null);
  useEffect(() => () => { if (image)
    URL.revokeObjectURL(image.url); }, [image]);
  const choose = (file) => {
    if (!file)
      return;
    setError(null);
    if (!file.type.startsWith("image/") || file.size > MAX_BYTES)
      return setError(t.lindmind.notImage);
    setText(null);
    setImage({ file, url: URL.createObjectURL(file) });
  };
  const scan = async () => {
    if (!image)
      return;
    setError(null);
    setProgress({ stage: "prepare", value: 0 });
    try {
      const result = await recognize(image.file, lang, setProgress);
      if (result)
        setText(result);
      else
        setError(t.lindmind.noText);
    }
    catch (e) {
      console.error("OCR failed", e);
      setError(t.lindmind.scanError);
    }
    finally {
      setProgress(null);
    }
  };
  const pick = async (token, at) => {
    const example = sentenceAt(text, at);
    // Pre-fill the best match; every field stays editable and the other matches are listed in the dialog.
    const [best] = await translate(token, lang, targetOf(lang), []).catch(() => []);
    setWord({ ...best, term: best?.term ?? token, example });
  };
  const tokens = text ? tokenize(text, lang) : [];
  return (tag("div", { className: "grid gap-4 lg:grid-cols-2 lg:items-start" },
    tag(Section, null,
      tag("p", { className: "mb-2 text-sm text-muted" }, t.lindmind.scanLang),
      tag(Chips, { label: t.lindmind.scanLang, value: lang, onChange: setLang, options: OFFERED_LANGS.map((l) => [l, t.lindmind.langs[l]]) }),
      tag("input", { ref: input, type: "file", accept: "image/*", className: "sr-only", tabIndex: -1, "aria-label": t.lindmind.choose, onChange: (e) => { choose(e.target.files?.[0]); e.target.value = ""; } }),
      tag("div", { className: "my-4 flex flex-wrap gap-2", onDragOver: (e) => e.preventDefault(), onDrop: (e) => { e.preventDefault(); choose(e.dataTransfer.files[0]); } },
        tag(Button, { icon: ImageUp, variant: image ? "secondary" : "primary", disabled: Boolean(progress), onClick: () => input.current?.click() }, t.lindmind.choose),
        image && tag(Button, { icon: ScanText, variant: "primary", busy: Boolean(progress), onClick: scan }, t.lindmind.scan)),
      progress && (tag("div", { className: "mb-4", role: "status" },
        tag("p", { className: "mb-2 text-muted" }, progress.stage === "read" ? t.lindmind.scanning : t.lindmind.preparing),
        tag(Progress, { value: progress.value * 100, label: t.lindmind.scanning }))),
      error && tag("p", { role: "alert", className: "mb-4 text-danger" }, error),
      image ? tag("img", { src: image.url, alt: image.file.name, className: "max-h-96 rounded-2xl" }) : tag("p", { className: "max-w-prose text-muted" }, t.lindmind.scanHint)),
    tag(Section, { title: t.lindmind.text }, text === null ? tag(Empty, null, t.lindmind.pick) : (tag(Fragment, null,
      tag("textarea", { rows: 5, lang: lang, value: text, onChange: (e) => setText(e.target.value), "aria-label": t.lindmind.text, className: inputClass }),
      tag("p", { className: "my-3 text-sm text-muted" }, t.lindmind.textHint),
      tag("p", { lang: lang, className: "whitespace-pre-wrap break-words text-xl leading-loose" }, tokens.map((token, i) => {
        const at = tokens.slice(0, i).reduce((n, x) => n + x.text.length, 0);
        return token.word ? (tag("button", { key: i, type: "button", onClick: () => pick(token.text, at), className: cx("rounded px-0.5 underline decoration-line-strong underline-offset-8 transition-colors hover:bg-sage hover:text-leaf") }, token.text)) : tag("span", { key: i }, token.text);
      }))))),
    word && (tag(WordDialog, { onClose: () => setWord(null), initial: { lang, term: word.term, reading: word.reading ?? "", translation: word.translation ?? "", example: word.example } }))));
}
