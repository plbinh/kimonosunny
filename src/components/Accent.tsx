"use client";

import type { ReactNode } from "react";

import { useI18n } from "@/i18n/I18nProvider";

/**
 * The small second-language label next to a heading: Japanese on the English site,
 * English on the Japanese site. It carries its own `lang` so fonts and screen readers follow it.
 */
export function Accent({ children, className = "", spaced = true }: { children: ReactNode; className?: string; spaced?: boolean }) {
  const { locale } = useI18n();
  const english = locale === "ja";
  const style = english
    ? "font-display text-[1.2em] leading-none font-medium italic normal-case tracking-[0.04em]"
    : `font-jp normal-case ${spaced ? "tracking-[0.2em]" : ""}`;
  return (
    <span lang={english ? "en" : "ja"} className={`${style} ${className}`}>
      {children}
    </span>
  );
}
