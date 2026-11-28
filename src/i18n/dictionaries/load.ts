import type { Locale } from "../config";
import type { Dictionary } from "./en";

/** Each language is its own chunk, loaded on the server only for the page being rendered. */
export const dictionaries: Record<Locale, () => Promise<Dictionary>> = {
  en: () => import("./en").then((m) => m.default),
  ja: () => import("./ja").then((m) => m.default),
  ko: () => import("./ko").then((m) => m.default),
  "zh-hans": () => import("./zh-hans").then((m) => m.default),
  "zh-hant": () => import("./zh-hant").then((m) => m.default),
};

export function getDictionary(locale: Locale) {
  return dictionaries[locale]();
}

export type { Dictionary };
