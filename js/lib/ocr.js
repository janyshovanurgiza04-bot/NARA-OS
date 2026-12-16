const TESSERACT = { ja: "jpn", en: "eng", ru: "rus", tr: "tur", ky: "kir" };

/** Runs entirely in the browser. Only the language model file is downloaded; the image never leaves the device. */
export async function recognize(image, lang, onProgress) {
  const { default: { createWorker, OEM } } = await import("../../ocr/tesseract.esm.min.js");
  const worker = await createWorker(TESSERACT[lang], OEM.LSTM_ONLY, {
    workerPath: new URL("./ocr/worker.min.js", document.baseURI).href,
    corePath: new URL("./ocr/tesseract-core-simd-lstm.wasm.js", document.baseURI).href,
    workerBlobURL: false,
    logger: (m) => onProgress({ stage: m.status === "recognizing text" ? "read" : "prepare", value: m.progress }),
  });
  try {
    const { data } = await worker.recognize(image);
    return tidy(data.text, lang);
  }
  finally {
    await worker.terminate();
  }
}

const CJK = "[\\u3000-\\u30ff\\u3400-\\u9fff\\uff00-\\uffef]";
/** Tesseract puts spaces between Japanese characters. */
export function tidy(text, lang) {
  const out = lang === "ja" ? text.replace(new RegExp(`(?<=${CJK})[ \\t]+(?=${CJK})`, "g"), "") : text;
  return out.replace(/\n{3,}/g, "\n\n").trim();
}
export function tokenize(text, lang) {
  if (typeof Intl.Segmenter === "undefined")
    return (text.match(/[\p{L}\p{M}\p{N}'’-]+|[^\p{L}\p{M}\p{N}'’-]+/gu) ?? []).map((s) => ({ text: s, word: /[\p{L}\p{N}]/u.test(s) }));
  return [...new Intl.Segmenter(lang, { granularity: "word" }).segment(text)].map((s) => ({ text: s.segment, word: Boolean(s.isWordLike) }));
}
