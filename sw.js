/**
 * Keeps the whole app on the device, so it opens without internet. Saved data is not here: it lives in localStorage.
 * After changing any file, raise VERSION. Otherwise people who already opened the app keep the old copy.
 */
const VERSION = "nara-static-1";
const FILES = [
  "./",
  "./css/app.css",
  "./data/grammar.json",
  "./data/kanji.json",
  "./data/words.json",
  "./fonts/golos-cyrillic-ext.woff2",
  "./fonts/golos-cyrillic.woff2",
  "./fonts/golos-latin-ext.woff2",
  "./fonts/golos-latin.woff2",
  "./fonts/rubik-cyrillic-ext.woff2",
  "./fonts/rubik-cyrillic.woff2",
  "./fonts/rubik-latin-ext.woff2",
  "./fonts/rubik-latin.woff2",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/maskable-512.png",
  "./index.html",
  "./js/content/academy/en.js",
  "./js/content/academy/index.js",
  "./js/content/academy/ru.js",
  "./js/content/academy/tr.js",
  "./js/content/academy/vocabulary.js",
  "./js/core/database.js",
  "./js/core/dom.js",
  "./js/core/form.js",
  "./js/core/icons.js",
  "./js/core/motion.js",
  "./js/core/query.js",
  "./js/core/router.js",
  "./js/core/validate.js",
  "./js/features/academy/exercises.js",
  "./js/features/academy/index.js",
  "./js/features/academy/lessons.js",
  "./js/features/academy/speaking.js",
  "./js/features/academy/use-record.js",
  "./js/features/deen/index.js",
  "./js/features/deen/worship.js",
  "./js/features/growth/index.js",
  "./js/features/habits/index.js",
  "./js/features/journal/index.js",
  "./js/features/knowledge/index.js",
  "./js/features/lindmind/cards.js",
  "./js/features/lindmind/index.js",
  "./js/features/lindmind/quiz.js",
  "./js/features/lindmind/scan.js",
  "./js/features/lindmind/word-dialog.js",
  "./js/features/lindmind/words.js",
  "./js/features/mentor/index.js",
  "./js/features/projects/index.js",
  "./js/features/settings/index.js",
  "./js/features/tasks/index.js",
  "./js/features/tasks/items.js",
  "./js/features/today/index.js",
  "./js/features/vision/index.js",
  "./js/features/wealth/index.js",
  "./js/i18n/format.js",
  "./js/i18n/index.js",
  "./js/i18n/locales.js",
  "./js/i18n/messages/en.js",
  "./js/i18n/messages/ja.js",
  "./js/i18n/messages/ky.js",
  "./js/i18n/messages/ru.js",
  "./js/lib/data.js",
  "./js/lib/dates.js",
  "./js/lib/features.js",
  "./js/lib/japanese.js",
  "./js/lib/money.js",
  "./js/lib/ocr.js",
  "./js/lib/periods.js",
  "./js/lib/quran.js",
  "./js/lib/schemas.js",
  "./js/lib/speech.js",
  "./js/lib/srs.js",
  "./js/lib/translation/index.js",
  "./js/main.js",
  "./js/shell/providers.js",
  "./js/shell/reminders.js",
  "./js/shell/service-worker.js",
  "./js/shell/shell.js",
  "./js/shell/welcome.js",
  "./js/ui/chart.js",
  "./js/ui/feedback.js",
  "./js/ui/form.js",
  "./js/ui/kit.js",
  "./js/ui/notes.js",
  "./js/ui/shapes.js",
  "./manifest.webmanifest",
];

// "reload" skips the browser's own cache, so every version is built from files of the same age.
self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("nara-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  event.respondWith(answer(request));
});
async function answer(request) {
  const cache = await caches.open(VERSION);
  const hit = await cache.match(request.mode === "navigate" ? "./" : request, { ignoreSearch: true });
  if (hit) return hit;
  const response = await fetch(request); // the text-recognition files are large, so they are kept only once they are used
  if (response.ok && response.status === 200) await cache.put(request, response.clone());
  return response;
}
