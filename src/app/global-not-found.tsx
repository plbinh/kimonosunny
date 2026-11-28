import type { Metadata } from "next";
import { Cormorant_Garamond, Manrope } from "next/font/google";

import { localeSettings, locales } from "@/i18n/config";
import "./globals.css";

const cormorant = Cormorant_Garamond({ variable: "--font-cormorant", subsets: ["latin"], weight: ["500"] });
const manrope = Manrope({ variable: "--font-manrope", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Page not found — Sunny Kimono Rental",
  robots: { index: false },
};

/** 404 for paths outside every language, so it speaks both. */
export default function GlobalNotFound() {
  return (
    <html lang="en" className={`${cormorant.variable} ${manrope.variable}`}>
      <body>
        <main className="flex min-h-[100svh] flex-col items-center justify-center gap-6 px-6 text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">404</p>
          <h1 className="font-display text-5xl font-medium">Page not found</h1>
          <p lang="ja" className="text-ink-soft">
            お探しのページは見つかりませんでした。
          </p>
          <ul className="mt-4 flex gap-3 text-sm font-semibold">
            {locales.map((l) => (
              <li key={l}>
                <a href={`/${l}`} hrefLang={l} lang={l} className="inline-block rounded-full bg-ink px-6 py-3 text-paper">
                  {localeSettings[l].name}
                </a>
              </li>
            ))}
          </ul>
        </main>
      </body>
    </html>
  );
}
