import Image from "next/image";
import Link from "next/link";

import logo from "@/assets/images/logo.webp";

export function BookingHeader() {
  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-paper/85 backdrop-blur-xl">
      <div className="mx-auto flex h-18 max-w-[1280px] items-center justify-between px-5 md:px-10">
        <Link href="/" className="flex items-center gap-3" aria-label="Sunny Kimono Rental home">
          <Image src={logo} alt="" className="h-10 w-auto" priority />
          <span className="hidden leading-tight sm:block">
            <span className="block font-display text-xl font-semibold tracking-wide">Sunny</span>
            <span className="block text-[0.6rem] font-semibold uppercase tracking-[0.3em] text-ink-soft">Kimono Rental</span>
          </span>
        </Link>
        <div className="flex items-center gap-5 text-sm">
          <span className="hidden items-center gap-2 text-ink-soft sm:flex">
            <svg aria-hidden viewBox="0 0 24 24" className="size-4 fill-none stroke-current stroke-2">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
            Secure booking
          </span>
          <Link href="/" className="font-semibold underline decoration-line underline-offset-8 hover:decoration-ink">
            Back to site
          </Link>
        </div>
      </div>
    </header>
  );
}
