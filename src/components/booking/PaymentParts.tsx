"use client";

import { useI18n } from "@/i18n/I18nProvider";

export function PayButton({
  busy,
  disabled,
  label,
  onClick,
  variant = "solid",
}: {
  busy: boolean;
  disabled?: boolean;
  label: string;
  onClick?: () => void;
  variant?: "solid" | "ghost";
}) {
  const { t } = useI18n();
  return (
    <button
      type={onClick ? "button" : "submit"}
      onClick={onClick}
      disabled={busy || disabled}
      aria-busy={busy}
      className={
        variant === "solid"
          ? "flex w-full items-center justify-center gap-3 rounded-full bg-ink px-7 py-4 font-semibold text-paper transition-colors duration-300 hover:bg-vermilion disabled:cursor-wait disabled:opacity-60"
          : "w-full rounded-full px-7 py-3 text-sm font-semibold text-ink-soft underline decoration-line underline-offset-8 hover:text-ink disabled:opacity-50"
      }
    >
      {busy && variant === "solid" && <Spinner />}
      {busy && variant === "solid" ? t.booking.payment.processing : label}
    </button>
  );
}

export function PaymentError({ message }: { message: string }) {
  return (
    <p role="alert" className="rounded-xl border border-vermilion/40 bg-vermilion/5 px-4 py-3 text-sm text-vermilion">
      {message}
    </p>
  );
}

export function PanelLoading({ label }: { label: string }) {
  return (
    <div className="flex min-h-40 items-center justify-center gap-3 rounded-2xl border border-dashed border-line text-sm text-ink-soft">
      <Spinner />
      {label}
    </div>
  );
}

export function Spinner() {
  return <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />;
}
