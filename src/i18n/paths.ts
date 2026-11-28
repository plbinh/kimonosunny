import { isLocale, type Locale } from "./config";

/** Page paths that exist in every language. Visiting them without a prefix redirects to one. */
export const PAGE_PATHS = ["/", "/book", "/book/confirmation", "/book/manage"] as const;

/** "/book?plan=kids" → "/ja/book?plan=kids". */
export function localePath(locale: Locale, path: string) {
  if (path === "/") return `/${locale}`;
  if (path.startsWith("?") || path.startsWith("#")) return `/${locale}${path}`;
  return `/${locale}${path}`;
}

/** The same page in another language: "/en/book" → "/ja/book". */
export function switchLocalePath(pathname: string, locale: Locale) {
  const [, first, ...rest] = pathname.split("/");
  const remainder = isLocale(first) ? rest : [first, ...rest].filter(Boolean);
  return localePath(locale, remainder.length ? `/${remainder.join("/")}` : "/");
}
