import { localeSettings, type Locale } from "@/i18n/config";
import { phraseChunks } from "@/i18n/text";

const WORD_BREAK = "​";

/**
 * SplitText finds words by spaces. Japanese has none, so a whole line would become one
 * unbreakable "word". For such languages, mark phrase boundaries with a zero-width space
 * and let SplitText split on that instead.
 */
export function splitTextVars(locale: Locale) {
  if (!localeSettings[locale].segmentWords) return {};
  return {
    prepareText: (text: string) => phraseChunks(text, locale).join(WORD_BREAK),
    wordDelimiter: { delimiter: WORD_BREAK, replaceWith: "" },
  };
}

/**
 * `linesClass` for titles split into masked lines with a tight line height. Each mask clips at its line box,
 * which cuts off the bottom of g, y and p. The padding makes room for them inside the mask, and the matching
 * negative margin keeps the lines as close together as before.
 */
export const LINE_ROOM_FOR_DESCENDERS = "pb-[0.2em] -mb-[0.2em]";
