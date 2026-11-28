import type { Viewport } from "next";
import { Cormorant_Garamond, Manrope, Noto_Sans_JP, Noto_Serif_JP } from "next/font/google";

import { SmoothScroll } from "@/components/SmoothScroll";
import { SITE_URL } from "@/data/site";
import { locales } from "@/i18n/config";
import { getDictionary } from "@/i18n/dictionaries/load";
import { I18nProvider } from "@/i18n/I18nProvider";
import { resolveLocale } from "@/i18n/metadata";
import "../globals.css";

const cormorant = Cormorant_Garamond({
  variable: "--font-cormorant",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  style: ["normal", "italic"],
});

const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
});

// Japanese fonts are split by Google Fonts into small unicode-range files, so a page
// only downloads the characters it shows. The English site only loads a few.
const notoSerifJp = Noto_Serif_JP({
  variable: "--font-noto-serif-jp",
  weight: ["400", "600"],
  preload: false,
});

const notoSansJp = Noto_Sans_JP({
  variable: "--font-noto-sans-jp",
  preload: false,
});

export const metadata = { metadataBase: new URL(SITE_URL) };

export const viewport: Viewport = {
  themeColor: "#f5efe6",
};

// Only the languages in `locales` exist; any other first segment is a 404.
export const dynamicParams = false;

export function generateStaticParams() {
  return locales.map((lang) => ({ lang }));
}

export default async function RootLayout({ children, params }: LayoutProps<"/[lang]">) {
  const locale = await resolveLocale(params);
  const dictionary = await getDictionary(locale);
  return (
    <html
      lang={locale}
      className={`${cormorant.variable} ${manrope.variable} ${notoSerifJp.variable} ${notoSansJp.variable}`}
      suppressHydrationWarning
    >
      <body>
        <I18nProvider locale={locale} dictionary={dictionary}>
          <SmoothScroll>{children}</SmoothScroll>
        </I18nProvider>
      </body>
    </html>
  );
}
