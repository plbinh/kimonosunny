"use client";

import { LocaleLink } from "@/components/LocaleLink";
import { BOOKING_PATH } from "@/data/site";
import { useI18n } from "@/i18n/I18nProvider";

type Props = {
  variant?: "solid" | "outline" | "gold";
  label?: string;
  className?: string;
  /** Path without the language prefix, e.g. "/book?plan=kids". */
  href?: string;
  tabIndex?: number;
};

const styles = {
  solid: "bg-ink text-paper hover:bg-vermilion",
  outline: "border border-current hover:bg-ink hover:text-paper hover:border-ink",
  gold: "bg-gold text-night hover:bg-paper",
};

export function BookButton({ variant = "solid", label, className = "", href = BOOKING_PATH, tabIndex }: Props) {
  const { t } = useI18n();
  return (
    <LocaleLink
      href={href}
      tabIndex={tabIndex}
      className={`group inline-flex items-center gap-3 rounded-full px-7 py-3.5 text-sm font-semibold tracking-wide transition-colors duration-500 ${styles[variant]} ${className}`}
    >
      {label ?? t.common.bookNow}
      <span
        aria-hidden
        className="inline-block transition-transform duration-500 ease-out-expo group-hover:translate-x-1"
      >
        →
      </span>
    </LocaleLink>
  );
}
