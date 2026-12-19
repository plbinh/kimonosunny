"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type MouseEvent } from "react";

import { localeSettings, locales, type Locale } from "@/i18n/config";
import { useI18n } from "@/i18n/I18nProvider";
import { switchLocalePath } from "@/i18n/paths";
import { prepareLocaleSwitch } from "@/i18n/switch";

/**
 * Button with a menu of languages. Each entry is a real link to the same page in that
 * language; with JavaScript it also keeps the query string and the scroll position.
 */
export function LanguageSwitcher({ className = "", tone = "light" }: { className?: string; tone?: "light" | "dark" }) {
  const { locale, t } = useI18n();
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const choose = (next: Locale, event: MouseEvent<HTMLAnchorElement>) => {
    setOpen(false);
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (next === locale) return;
    prepareLocaleSwitch(next);
    router.push(`${switchLocalePath(pathname, next)}${window.location.search}`, { scroll: false });
  };

  return (
    <div ref={root} className={`relative ${className}`}>
      <button
        ref={button}
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-controls={menuId}
        aria-label={`${t.common.changeLanguage} (${localeSettings[locale].name})`}
        className={`flex h-11 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold tracking-[0.12em] transition-colors duration-300 ${
          tone === "dark"
            ? "border-paper/30 text-paper hover:border-paper"
            : "border-ink/15 text-ink hover:border-ink"
        }`}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-[1.6]">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z" />
        </svg>
        {localeSettings[locale].short}
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className={`size-3 fill-none stroke-current stroke-2 transition-transform duration-300 ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      <ul
        id={menuId}
        aria-label={t.common.language}
        className={`absolute top-full right-0 z-10 mt-2 min-w-44 origin-top-right rounded-2xl border border-line bg-paper p-1.5 text-ink shadow-[0_20px_50px_-20px_rgb(28_25_21/0.35)] transition-[opacity,translate,scale,visibility] duration-300 ease-out-expo ${
          open ? "visible translate-y-0 scale-100 opacity-100" : "invisible -translate-y-1 scale-95 opacity-0"
        }`}
      >
        {locales.map((l) => (
          <li key={l}>
            <a
              href={switchLocalePath(pathname, l)}
              hrefLang={l}
              lang={l}
              aria-current={l === locale ? "true" : undefined}
              onClick={(event) => choose(l, event)}
              className="flex items-center justify-between gap-6 rounded-xl px-3.5 py-2.5 text-sm transition-colors hover:bg-paper-2 aria-[current=true]:font-semibold"
            >
              {localeSettings[l].name}
              {l === locale ? (
                <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2 text-vermilion">
                  <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              ) : (
                <span className="text-xs text-ink-soft">{localeSettings[l].short}</span>
              )}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
