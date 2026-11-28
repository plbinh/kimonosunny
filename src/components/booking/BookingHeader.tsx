"use client";

import Image from "next/image";

import logo from "@/assets/images/logo.webp";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { LocaleLink } from "@/components/LocaleLink";
import { useI18n } from "@/i18n/I18nProvider";

export function BookingHeader() {
  const { t } = useI18n();
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-[1280px] items-center justify-between px-5 md:px-10">
        <LocaleLink href="/" className="flex items-center gap-3" aria-label={t.common.home}>
          <Image src={logo} alt="" className="h-10 w-auto" priority />
          <span className="hidden leading-tight sm:block">
            <span className="block font-display text-xl font-semibold tracking-wide">Sunny</span>
            <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-ink-soft">
              {t.common.brandTagline}
            </span>
          </span>
        </LocaleLink>
        <div className="flex items-center gap-3 text-sm sm:gap-5">
          <span className="hidden items-center gap-2 text-ink-soft md:flex">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            {t.booking.header.secure}
          </span>
          <LanguageSwitcher />
          <LocaleLink href="/" className="font-semibold underline decoration-line underline-offset-8 hover:decoration-ink">
            {t.booking.header.backToSite}
          </LocaleLink>
        </div>
      </div>
    </header>
  );
}
