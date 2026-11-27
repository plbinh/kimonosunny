import Link from "next/link";

import { BOOKING_PATH } from "@/data/site";

type Props = {
  variant?: "solid" | "outline" | "gold";
  label?: string;
  className?: string;
  href?: string;
};

const styles = {
  solid: "bg-ink text-paper hover:bg-vermilion",
  outline: "border border-current hover:bg-ink hover:text-paper hover:border-ink",
  gold: "bg-gold text-night hover:bg-paper",
};

export function BookButton({ variant = "solid", label = "Book now", className = "", href = BOOKING_PATH }: Props) {
  return (
    <Link
      href={href}
      className={`group inline-flex items-center gap-3 rounded-full px-7 py-3.5 text-sm font-semibold tracking-wide transition-colors duration-500 ${styles[variant]} ${className}`}
    >
      {label}
      <span
        aria-hidden
        className="inline-block transition-transform duration-500 ease-out-expo group-hover:translate-x-1"
      >
        →
      </span>
    </Link>
  );
}
