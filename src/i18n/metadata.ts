import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { isLocale, localeSettings, locales, type Locale } from "./config";
import { getDictionary } from "./dictionaries/load";
import { localePath } from "./paths";

/** Reads the [lang] segment, or shows the 404 page for an unknown language. */
export async function resolveLocale(params: Promise<{ lang: string }>): Promise<Locale> {
  const { lang } = await params;
  if (!isLocale(lang)) notFound();
  return lang;
}

/** Title, description and links to the same page in every language (hreflang). */
export async function pageMetadata(
  params: Promise<{ lang: string }>,
  path: string,
  pick: (meta: Awaited<ReturnType<typeof getDictionary>>["meta"]) => { title: string; description?: string },
): Promise<Metadata> {
  const locale = await resolveLocale(params);
  const { title, description } = pick((await getDictionary(locale)).meta);
  return {
    title,
    description,
    alternates: {
      canonical: localePath(locale, path),
      languages: { ...Object.fromEntries(locales.map((l) => [l, localePath(l, path)])), "x-default": path },
    },
    openGraph: { title, description, locale: localeSettings[locale].openGraph, siteName: "Sunny Kimono Rental" },
  };
}
