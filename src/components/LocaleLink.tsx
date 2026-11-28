"use client";

import Link from "next/link";
import type { ComponentProps } from "react";

import { useI18n } from "@/i18n/I18nProvider";

/** next/link for internal pages: pass "/book?plan=kids", get "/ja/book?plan=kids". */
export function LocaleLink({ href, ...props }: Omit<ComponentProps<typeof Link>, "href"> & { href: string }) {
  const { path } = useI18n();
  return <Link href={path(href)} {...props} />;
}
