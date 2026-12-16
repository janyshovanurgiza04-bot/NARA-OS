/** Small, dictionary-checked deinflection: it proposes base forms, and the dictionary decides which exist. */
const ROWS = {
  い: "う", き: "く", ぎ: "ぐ", し: "す", ち: "つ", に: "ぬ", び: "ぶ", み: "む", り: "る",
  わ: "う", か: "く", が: "ぐ", さ: "す", た: "つ", な: "ぬ", ば: "ぶ", ま: "む", ら: "る",
  え: "う", け: "く", げ: "ぐ", せ: "す", て: "つ", ね: "ぬ", べ: "ぶ", め: "む", れ: "る",
};
const TAILS = [
  "ませんでした", "なかった", "ました", "ません", "ている", "ていた", "でいる", "られる", "ます", "ない",
  "たい", "かった", "くない", "した", "して", "った", "って", "んだ", "んで", "いた", "いて", "いだ", "いで", "た", "て",
];

export function baseForms(word) {
  const out = new Set([word]);
  const stems = new Set([word]);
  for (const tail of TAILS) {
    if (word.length > tail.length && word.endsWith(tail)) {
      const stem = word.slice(0, -tail.length);
      stems.add(stem);
      // Keep the sound change: 行った → 行っ, 読んで → 読ん, 書いた → 書い
      if (/^[っんい]/.test(tail))
        stems.add(stem + tail[0]);
      if (tail === "かった" || tail === "くない")
        out.add(stem + "い");
      if (tail === "した" || tail === "して")
        out.add(stem + "する").add(stem + "す");
    }
  }
  for (const stem of stems) {
    out.add(stem).add(stem + "る").add(stem + "する");
    const head = stem.slice(0, -1);
    const last = stem.at(-1);
    if (!head)
      continue;
    if (ROWS[last])
      out.add(head + ROWS[last]);
    if (last === "っ")
      for (const c of "うつるく")
        out.add(head + c);
    if (last === "ん")
      for (const c of "むぶぬ")
        out.add(head + c);
    if (last === "い")
      out.add(head + "く");
    if (last === "く")
      out.add(head + "い");
    if (stem.endsWith("かっ"))
      out.add(stem.slice(0, -2) + "い");
  }
  return [...out];
}

export const toHiragana = (s) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
