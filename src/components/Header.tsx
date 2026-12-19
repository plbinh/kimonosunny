"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

import logo from "@/assets/images/logo.webp";
import { BookButton } from "@/components/BookButton";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { scrollToTarget, useLenis } from "@/components/SmoothScroll";
import { navLinks } from "@/data/site";
import { useI18n } from "@/i18n/I18nProvider";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

export function Header() {
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const lenis = useLenis();
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useGSAP(
    () => {
      const show = gsap.quickTo(root.current, "yPercent", { duration: 0.5, ease: "power3.out" });
      const trigger = ScrollTrigger.create({
        start: 0,
        end: "max",
        onUpdate(self) {
          setScrolled(self.scroll() > 40);
          if (self.scroll() < 200) show(0);
          else show(self.direction === 1 ? -110 : 0);
        },
      });
      return () => trigger.kill();
    },
    { scope: root },
  );

  useGSAP(
    () => {
      if (!open) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap
          .timeline()
          .from(menu.current, { clipPath: "inset(0 0 100% 0)", duration: 0.7, ease: "expo.inOut" })
          .from("[data-menu-item]", { yPercent: 100, autoAlpha: 0, stagger: 0.06, duration: 0.6, ease: "expo.out" }, "-=0.25");
      });
    },
    { dependencies: [open], scope: menu },
  );

  useEffect(() => {
    if (open) lenis.current?.stop();
    else lenis.current?.start();
    document.documentElement.style.overflow = open ? "hidden" : "";
  }, [open, lenis]);

  const go = (href: string) => {
    setOpen(false);
    requestAnimationFrame(() => scrollToTarget(lenis, href));
  };

  const overDarkHero = !scrolled && !open;

  return (
    <>
      <header
        ref={root}
        className={`fixed inset-x-0 top-0 z-50 transition-[background-color,box-shadow,color] duration-500 ${
          scrolled && !open
            ? "bg-paper/85 text-ink shadow-[0_1px_0_var(--color-line)] backdrop-blur-xl"
            : overDarkHero
              ? "bg-gradient-to-b from-night/65 via-night/25 to-transparent text-paper"
              : "text-ink"
        }`}
      >
        <div className="mx-auto flex h-18 max-w-[1440px] items-center justify-between px-5 md:px-10">
          <button
            type="button"
            onClick={() => go("#top")}
            className="flex items-center gap-3"
            aria-label={t.common.backToTop}
          >
            <Image src={logo} alt="" className="h-11 w-auto" priority />
            <span className="hidden leading-tight sm:block">
              <span className="block font-display text-xl font-semibold tracking-wide">Sunny</span>
              <span
                className={`block text-[0.6rem] font-semibold uppercase tracking-[0.3em] transition-colors duration-300 ${
                  overDarkHero ? "text-paper/75" : "text-ink-soft"
                }`}
              >
                {t.common.brandTagline}
              </span>
            </span>
          </button>

          <nav aria-label={t.common.mainNav} className="hidden items-center gap-8 lg:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={(e) => {
                  e.preventDefault();
                  go(link.href);
                }}
                className="group relative text-sm font-medium"
              >
                {t.nav[link.key]}
                <span className="absolute -bottom-1 left-0 h-px w-full origin-right scale-x-0 bg-current transition-transform duration-500 ease-out-expo group-hover:origin-left group-hover:scale-x-100" />
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-2 sm:gap-3">
            <LanguageSwitcher tone={overDarkHero ? "dark" : "light"} />
            <div className="hidden sm:block">
              <BookButton
                variant={overDarkHero ? "gold" : "solid"}
                className="!px-5 !py-2.5"
              />
            </div>
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls="mobile-menu"
              className={`relative z-50 flex size-11 items-center justify-center rounded-full border transition-colors duration-300 lg:hidden ${
                overDarkHero ? "border-paper/30 text-paper" : "border-ink/15 text-ink"
              }`}
            >
              <span className="sr-only">{open ? t.common.closeMenu : t.common.openMenu}</span>
              <span className="relative block h-3 w-5">
                <span
                  className={`absolute left-0 block h-px w-5 bg-current transition-transform duration-500 ${
                    open ? "top-1.5 rotate-45" : "top-0"
                  }`}
                />
                <span
                  className={`absolute left-0 block h-px w-5 bg-current transition-transform duration-500 ${
                    open ? "top-1.5 -rotate-45" : "top-3"
                  }`}
                />
              </span>
            </button>
          </div>
        </div>
      </header>

      {open && (
        <div
          ref={menu}
          id="mobile-menu"
          className="fixed inset-0 z-40 flex flex-col justify-between bg-paper px-6 pt-28 pb-10 lg:hidden"
        >
          <nav aria-label={t.common.mobileNav} className="flex flex-col gap-2">
            {navLinks.map((link, i) => (
              <div key={link.href} className="overflow-hidden">
                <a
                  data-menu-item
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    go(link.href);
                  }}
                  className="flex items-baseline gap-4 py-1 font-display text-5xl"
                >
                  <span className="font-sans text-xs text-ink-soft">0{i + 1}</span>
                  {t.nav[link.key]}
                </a>
              </div>
            ))}
          </nav>
          <div data-menu-item>
            <BookButton className="w-full justify-center" label={t.common.bookYourKimono} />
          </div>
        </div>
      )}
    </>
  );
}
