import { JAPANESE } from "../features.js";
import { baseForms, toHiragana } from "../japanese.js";

export const WORD_LANGS = ["ja", "en", "ru", "tr", "ky"];
/** Languages offered for new words. Saved words in any language keep working. */
export const OFFERED_LANGS = WORD_LANGS.filter((l) => JAPANESE || l !== "ja");

const COLUMN = { ky: 3, en: 4, ru: 5 };
const isGloss = (l) => l in COLUMN;

const norm = (s) => toHiragana(s.normalize("NFKC").toLowerCase().replace(/ё/g, "е").trim());
/** "foot; leg (body)" → ["foot", "leg"]. The leading "to " of English verbs is optional. */
export const glossKeys = (gloss) => gloss.replace(/\([^)]*\)/g, " ").split(/[;,/]/).flatMap((part) => {
  const key = norm(part).replace(/[!?.]+$/, "").replace(/\s+/g, " ");
  return key.startsWith("to ") ? [key, key.slice(3)] : key ? [key] : [];
});

export function buildIndex(rows) {
  const index = { ja: new Map(), ky: new Map(), en: new Map(), ru: new Map() };
  const put = (map, key, row) => {
    const list = map.get(key);
    if (!list)
      map.set(key, [row]);
    else if (!list.includes(row))
      list.push(row);
  };
  for (const row of rows) {
    for (const form of `${row[0]};${row[1]}`.split(/[;；、]/))
      if (form.trim())
        put(index.ja, norm(form), row);
    for (const lang of ["ky", "en", "ru"])
      for (const key of glossKeys(row[COLUMN[lang]]))
        put(index[lang], key, row);
  }
  return index;
}

export function lookup(index, text, from, to) {
  if (from === "tr" || to === "tr" || from === to)
    return [];
  const keys = from === "ja" ? baseForms(text.normalize("NFKC").trim()).map(norm) : glossKeys(text);
  // An exact word beats a guessed base form, and easier words come first.
  const rows = [...new Set(keys.flatMap((k) => index[from].get(k) ?? []))].slice(0, 12);
  return rows.map((row) => ({
    term: from === "ja" ? row[0].split(/[;；]/)[0].trim() : text.trim(),
    reading: from === "ja" && row[1] !== row[0] ? row[1] : "",
    translation: isGloss(to) ? row[COLUMN[to]] : row[0],
    explanation: "",
    source: "dictionary",
    detail: from === "ja" ? row[2] : to === "ja" ? `${row[1]}, ${row[2]}` : `${row[0]}, ${row[2]}`,
  }));
}

let loading = null;
export function loadWords() {
  loading ??= fetch("./data/words.json").then((r) => {
    if (!r.ok)
      throw new Error(`fetch words.json ${r.status}`);
    return r.json();
  });
  loading.catch(() => { loading = null; }); // let the next call retry
  return loading;
}
let index = null;

/** Offline JLPT dictionary: Japanese, Kyrgyz, English and Russian in every direction. No key, no cost. */
export const dictionaryProvider = {
  id: "jlpt-dictionary",
  supports: (from, to) => from !== "tr" && to !== "tr" && from !== to,
  async translate(text, from, to) {
    index ??= buildIndex(await loadWords());
    return lookup(index, text, from, to);
  },
};

/** Asked in order. Add external services here. */
const PROVIDERS = [dictionaryProvider];

export async function translate(text, from, to, own) {
  const key = text.trim().toLowerCase();
  if (!key)
    return [];
  const mine = own.filter((w) => w.lang === from && w.term.toLowerCase() === key)
    .map((w) => ({ term: w.term, reading: w.reading, translation: w.translation, explanation: w.explanation, source: "own" }));
  const usable = PROVIDERS.filter((p) => p.supports(from, to));
  const settled = await Promise.allSettled(usable.map((p) => p.translate(text, from, to)));
  // One failing service must not hide the others, but if all fail the caller should know.
  const failed = settled.filter((s) => s.status === "rejected");
  if (failed.length && failed.length === usable.length && !mine.length)
    throw failed[0].reason;
  return [...mine, ...settled.flatMap((s) => (s.status === "fulfilled" ? s.value : []))];
}
/** Kyrgyz is the learner's language: Kyrgyz words are translated to English and everything else to Kyrgyz. */
export const targetOf = (lang) => (lang === "ky" ? "en" : "ky");
