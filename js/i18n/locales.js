import { en } from "./messages/en.js";
import { ja } from "./messages/ja.js";
import { ky } from "./messages/ky.js";
import { ru } from "./messages/ru.js";

/** Every language holds the same texts. Kyrgyz is the source: add a new text there first, then in the others. */
export const LOCALES = { ky: "Кыргызча", ja: "日本語", en: "English", ru: "Русский" };
export const MESSAGES = { ky, ja, en, ru };

export const toLocale = (value) => (value && Object.hasOwn(LOCALES, value) ? value : "ky");
