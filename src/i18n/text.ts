import type { Locale } from "./config";

/** Plural forms of one text, keyed by Intl.PluralRules category. Japanese only needs `other`. */
export type Plural = Partial<Record<Intl.LDMLPluralRule, string>> & { other: string };

export type Vars = Record<string, string | number>;

/** "Pay {amount}" + { amount: "¥3,600" } → "Pay ¥3,600". Unknown placeholders stay visible. */
export function interpolate(template: string, vars: Vars) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (key in vars ? String(vars[key]) : match));
}

export function plural(locale: Locale, forms: Plural, count: number, vars: Vars = {}) {
  const form = forms[new Intl.PluralRules(locale).select(count)] ?? forms.other;
  return interpolate(form, { count, ...vars });
}

const OPENING = /^[「『（(［[〈《【〔"'“‘]+$/u;
/** Particles (で, の, から) and lone kanji the segmenter splits off (浅草|寺, 1|分, 一|着). */
const CLINGS_TO_PREVIOUS = /^(?:[\p{Script=Hiragana}ー]{1,2}|\p{Script=Han})$/u;

/**
 * Splits text with no spaces between words into phrases a line may break between,
 * keeping particles, punctuation and lone kanji with the word before them ("着物で", "巡る、", "浅草寺").
 */
export function phraseChunks(text: string, locale: Locale) {
  const chunks: string[] = [];
  let opening = "";
  for (const { segment, isWordLike } of new Intl.Segmenter(locale, { granularity: "word" }).segment(text)) {
    if (OPENING.test(segment)) {
      opening += segment;
      continue;
    }
    const clings = chunks.length > 0 && !opening && (!isWordLike || CLINGS_TO_PREVIOUS.test(segment));
    if (clings) chunks[chunks.length - 1] += segment;
    else chunks.push(opening + segment);
    opening = "";
  }
  if (opening) chunks.push(opening);
  return chunks;
}
