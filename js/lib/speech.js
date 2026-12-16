const CODES = { ja: "ja-JP", en: "en-US", ru: "ru-RU", tr: "tr-TR", ky: "ky-KG" };

/** Voices load asynchronously in Chrome, so the first call may have to wait for them. */
function voices() {
  const ready = speechSynthesis.getVoices();
  if (ready.length)
    return Promise.resolve(ready);
  return new Promise((resolve) => {
    const done = () => resolve(speechSynthesis.getVoices());
    speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1000);
  });
}

/** Returns false when the device has no voice for the language, instead of reading it in the wrong accent. */
export async function speak(text, lang, rate = 0.9) {
  if (!("speechSynthesis" in window))
    return false;
  const voice = (await voices()).find((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang));
  if (!voice)
    return false;
  speechSynthesis.cancel();
  // Some Chrome voices go silent after about 15 seconds, so longer texts are queued sentence by sentence.
  for (const part of text.split(/(?<=[.!?])\s+/)) {
    const utterance = new SpeechSynthesisUtterance(part);
    utterance.voice = voice;
    utterance.lang = CODES[lang];
    utterance.rate = rate;
    speechSynthesis.speak(utterance);
  }
  return true;
}

export const stopSpeaking = () => { if ("speechSynthesis" in window)
  speechSynthesis.cancel(); };
