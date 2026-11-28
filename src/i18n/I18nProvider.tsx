"use client";

import { createContext, Fragment, useContext, useMemo, type ReactNode } from "react";

import type { Locale } from "./config";
import type { Dictionary } from "./dictionaries/en";
import { localePath } from "./paths";
import { interpolate, plural, type Plural, type Vars } from "./text";

type I18nValue = { locale: Locale; t: Dictionary };

const I18nContext = createContext<I18nValue | null>(null);

/** Receives the dictionary of the current language from the server layout. */
export function I18nProvider({ locale, dictionary, children }: { locale: Locale; dictionary: Dictionary; children: ReactNode }) {
  const value = useMemo(() => ({ locale, t: dictionary }), [locale, dictionary]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <I18nProvider>");
  const { locale, t } = value;
  return useMemo(
    () => ({
      locale,
      t,
      /** Fills {placeholders}. */
      f: (template: string, vars: Vars = {}) => interpolate(template, vars),
      plural: (forms: Plural, count: number, vars?: Vars) => plural(locale, forms, count, vars),
      /** Adds the language prefix to an internal path. */
      path: (path: string) => localePath(locale, path),
    }),
    [locale, t],
  );
}

/**
 * Fills {placeholders} with elements, e.g. a <strong> countdown inside a sentence.
 * `text` wraps the plain parts when they need their own styling.
 */
export function richText(template: string, vars: Record<string, ReactNode>, text?: (part: string) => ReactNode) {
  return template.split(/\{(\w+)\}/g).map((part, i) => (
    <Fragment key={i}>{i % 2 ? (vars[part] ?? `{${part}}`) : part && (text ? text(part) : part)}</Fragment>
  ));
}

/** Renders a title written as "First line\nSecond *highlighted* part". */
export function Rich({ text, em }: { text: string; em?: string }) {
  return text.split("\n").map((line, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {line.split(/\*(.+?)\*/g).map((part, j) =>
        j % 2 ? (
          <em key={j} className={em}>
            {part}
          </em>
        ) : (
          <Fragment key={j}>{part}</Fragment>
        ),
      )}
    </Fragment>
  ));
}
