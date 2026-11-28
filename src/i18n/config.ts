/**
 * Languages the site is published in.
 *
 * To add a language:
 *   1. Write `src/i18n/dictionaries/<code>.ts`, typed as `Dictionary` (TypeScript lists any missing text).
 *   2. Register it in `dictionaries/index.ts`, add the code to `locales` and its entry to `localeSettings`.
 *   3. Run `npm test`: the dictionary test checks that every text keeps the same {placeholders}.
 *
 * Next in line, for the largest groups of visitors to Tokyo: Korean (ko), Simplified Chinese (zh-CN),
 * Traditional Chinese for Taiwan and Hong Kong (zh-TW), Thai (th) and Vietnamese (vi). Visitors from the US,
 * Australia, the Philippines, Singapore and Canada are served by English.
 */
export const locales = ["en", "ja"] as const;

export type Locale = (typeof locales)[number];

export const defaultLocale: Locale = "en";

/** Remembers a language the visitor picked in the switcher. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

type LocaleSettings = {
  /** The language's name in that language, shown in the switcher. */
  name: string;
  /** Short code shown on the switcher button. */
  short: string;
  /** BCP 47 tag used for dates and numbers. */
  intl: string;
  /** Matches one Accept-Language entry (without its ;q= part) that should get this language. */
  acceptLanguage: string;
  /** Open Graph locale. */
  openGraph: string;
  /** Stripe Payment Element locale. */
  stripe: "en" | "ja";
  /** PayPal SDK locale. */
  paypal: string;
  /** The script has no spaces between words, so animated text is split with Intl.Segmenter. */
  segmentWords: boolean;
};

export const localeSettings: Record<Locale, LocaleSettings> = {
  en: {
    name: "English",
    short: "EN",
    intl: "en-GB",
    acceptLanguage: "en(?:-[A-Za-z0-9]+)*",
    openGraph: "en_US",
    stripe: "en",
    paypal: "en_US",
    segmentWords: false,
  },
  ja: {
    name: "日本語",
    short: "JA",
    intl: "ja-JP",
    acceptLanguage: "ja(?:-[A-Za-z0-9]+)*",
    openGraph: "ja_JP",
    stripe: "ja",
    paypal: "ja_JP",
    segmentWords: true,
  },
};

export function isLocale(value: string | null | undefined): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
