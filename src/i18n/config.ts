import type { StripeElementLocale } from "@stripe/stripe-js";

/**
 * Languages the site is published in.
 *
 * To add a language:
 *   1. Write `src/i18n/dictionaries/<code>.ts`, typed as `Dictionary` (TypeScript lists any missing text).
 *   2. Register it in `dictionaries/load.ts`, add the code to `locales` and its entry to `localeSettings`.
 *   3. Run `npm test`: the dictionary test checks that every text keeps the same {placeholders}.
 *
 * Chosen for the largest groups of visitors to Japan (JNTO 2025): Korea, China, Taiwan and Hong Kong
 * (one Traditional Chinese version), with English for the US, Australia and others.
 * Next in line: Thai (th), then Vietnamese (vi) and Indonesian (id).
 */
export const locales = ["en", "ja", "ko", "zh-hans", "zh-hant"] as const;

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
  /**
   * Matches one Accept-Language entry (without its ;q= part) that should get this language.
   * Browsers send tags in any case ("zh-TW", "zh-tw"), so region and script letters accept both.
   */
  acceptLanguage: string;
  /** Open Graph locale. */
  openGraph: string;
  /** Stripe Payment Element locale. */
  stripe: StripeElementLocale;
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
  ko: {
    name: "한국어",
    short: "KO",
    intl: "ko-KR",
    acceptLanguage: "ko(?:-[A-Za-z0-9]+)*",
    openGraph: "ko_KR",
    stripe: "ko",
    paypal: "ko_KR",
    // Korean separates words with spaces.
    segmentWords: false,
  },
  "zh-hans": {
    name: "简体中文",
    short: "简体",
    intl: "zh-CN",
    // zh, zh-CN, zh-SG, zh-MY and zh-Hans-*, never zh-TW or zh-HK.
    acceptLanguage: "zh(?:-(?:[Hh][Aa][Nn][Ss]|[Cc][Nn]|[Ss][Gg]|[Mm][Yy])(?:-[A-Za-z0-9]+)*)?",
    openGraph: "zh_CN",
    stripe: "zh",
    paypal: "zh_CN",
    segmentWords: true,
  },
  "zh-hant": {
    name: "繁體中文",
    short: "繁體",
    intl: "zh-TW",
    // Taiwan, Hong Kong and Macau all read Traditional characters.
    acceptLanguage: "zh-(?:[Hh][Aa][Nn][Tt]|[Tt][Ww]|[Hh][Kk]|[Mm][Oo])(?:-[A-Za-z0-9]+)*",
    openGraph: "zh_TW",
    stripe: "zh-TW",
    paypal: "zh_TW",
    segmentWords: true,
  },
};

export function isLocale(value: string | null | undefined): value is Locale {
  return typeof value === "string" && (locales as readonly string[]).includes(value);
}
