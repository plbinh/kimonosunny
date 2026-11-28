import { defaultLocale, LOCALE_COOKIE, localeSettings, locales, type Locale } from "./config";

export type LocaleRedirect = {
  source: string;
  destination: string;
  permanent: false;
  has?: { type: "cookie" | "header"; key: string; value?: string }[];
};

const target = (locale: Locale, path: string) => `/${locale}${path === "/" ? "" : path}`;

/**
 * Accept-Language whose first supported entry is `locale`.
 * Entries before it may be any unsupported language (for example "vi-VN,vi;q=0.9,ja;q=0.8" → ja).
 * Browsers list languages in order of preference, so the q values are not needed.
 */
function acceptLanguagePattern(locale: Locale) {
  const anySupported = locales.map((l) => localeSettings[l].acceptLanguage).join("|");
  const entryEnd = "(?:\\s*;[^,]*)?";
  // The lookahead allows the space after a comma, so a supported entry cannot be skipped
  // by treating its leading space as part of an unsupported one.
  const skipped = `(?:(?!\\s*(?:${anySupported})${entryEnd}(?:,|$))[^,]*,)*`;
  return `${skipped}\\s*${localeSettings[locale].acceptLanguage}${entryEnd}(?:,.*)?`;
}

/**
 * Redirects for page paths without a language prefix (`/`, `/book`, …) to the visitor's language:
 * the language they picked before (cookie), else the browser language, else English.
 * Next.js applies these before rendering, so the localized pages themselves stay static.
 */
export function localeRedirects(paths: readonly string[]): LocaleRedirect[] {
  return paths.flatMap((path) => [
    ...locales.map(
      (locale): LocaleRedirect => ({
        source: path,
        has: [{ type: "cookie", key: LOCALE_COOKIE, value: locale }],
        destination: target(locale, path),
        permanent: false,
      }),
    ),
    ...locales
      .filter((locale) => locale !== defaultLocale)
      .map(
        (locale): LocaleRedirect => ({
          source: path,
          has: [{ type: "header", key: "accept-language", value: acceptLanguagePattern(locale) }],
          destination: target(locale, path),
          permanent: false,
        }),
      ),
    { source: path, destination: target(defaultLocale, path), permanent: false },
  ]);
}
