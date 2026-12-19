"use client";

import Image, { type StaticImageData } from "next/image";
import { useCallback, useEffect, useState } from "react";

import slideKimono from "@/assets/images/about-2.webp";
import slidePhoto from "@/assets/images/photo-60.webp";
import slideHair from "@/assets/images/service.webp";
import { Accent } from "@/components/Accent";
import { BookButton } from "@/components/BookButton";
import { FallingLeaves } from "@/components/FallingLeaves";
import { scrollToTarget, useLenis } from "@/components/SmoothScroll";
import { BOOKING_PATH } from "@/data/site";
import { Rich, useI18n } from "@/i18n/I18nProvider";

const SLIDE_DURATION_MS = 6500;

type HeroSlide = {
  id: string;
  image: StaticImageData;
  imageClass: string;
  imageAlt: string;
  eyebrow: string;
  eyebrowAccent: string;
  title: string;
  body: string;
  ctaLabel: string;
  ctaHref: string;
  linkLabel: string;
  linkHref: string;
  verticalTag: string;
};

export function Hero() {
  const lenis = useLenis();
  const { t, f } = useI18n();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);

  const slides: HeroSlide[] = [
    {
      id: "kimono",
      image: slideKimono,
      imageClass: "object-[48%_32%] md:object-[58%_32%]",
      imageAlt: t.hero.imageAlt,
      eyebrow: t.hero.eyebrow,
      eyebrowAccent: t.hero.eyebrowAccent,
      title: t.hero.title,
      body: t.hero.body,
      ctaLabel: t.hero.reserve,
      ctaHref: BOOKING_PATH,
      linkLabel: t.hero.seePlans,
      linkHref: "#plans",
      verticalTag: t.hero.verticalTag,
    },
    {
      id: "hair",
      image: slideHair,
      imageClass: "object-[56%_30%]",
      imageAlt: t.hero.hairSlide.imageAlt,
      eyebrow: t.hero.hairSlide.eyebrow,
      eyebrowAccent: t.hero.hairSlide.eyebrowAccent,
      title: t.hero.hairSlide.title,
      body: t.hero.hairSlide.body,
      ctaLabel: t.hero.hairSlide.cta,
      ctaHref: BOOKING_PATH,
      linkLabel: t.hero.hairSlide.link,
      linkHref: "#hair",
      verticalTag: t.hero.hairSlide.verticalTag,
    },
    {
      id: "photoshoot",
      image: slidePhoto,
      imageClass: "object-[46%_35%]",
      imageAlt: t.hero.photoSlide.imageAlt,
      eyebrow: t.hero.photoSlide.eyebrow,
      eyebrowAccent: t.hero.photoSlide.eyebrowAccent,
      title: t.hero.photoSlide.title,
      body: t.hero.photoSlide.body,
      ctaLabel: t.hero.photoSlide.cta,
      ctaHref: BOOKING_PATH,
      linkLabel: t.hero.photoSlide.link,
      linkHref: "#photoshoot",
      verticalTag: t.hero.photoSlide.verticalTag,
    },
  ];

  const count = slides.length;
  const goTo = useCallback((index: number) => {
    setActive(((index % count) + count) % count);
  }, [count]);

  useEffect(() => {
    if (paused || count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => goTo(active + 1), SLIDE_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [active, paused, count, goTo]);

  return (
    <section
      id="top"
      aria-roledescription="carousel"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative h-[100svh] min-h-[600px] w-full overflow-hidden bg-night text-paper"
    >
      {slides.map((slide, index) => {
        const isActive = index === active;
        const HeadingTag = index === 0 ? "h1" : "h2";

        return (
          <div
            key={slide.id}
            aria-hidden={!isActive}
            className={`absolute inset-0 transition-opacity duration-1000 ease-out ${
              isActive ? "z-[1] opacity-100" : "pointer-events-none z-0 opacity-0"
            }`}
          >
            <div
              className={`absolute inset-0 transition-transform duration-[8500ms] ease-out motion-reduce:transition-none ${
                isActive ? "scale-[1.06] motion-reduce:scale-100" : "scale-100"
              }`}
            >
              <Image
                src={slide.image}
                alt={slide.imageAlt}
                fill
                priority={index === 0}
                loading="eager"
                placeholder="blur"
                sizes="100vw"
                className={`object-cover ${slide.imageClass}`}
              />
            </div>

            <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(21,18,15,0.78)_0%,rgba(21,18,15,0.38)_44%,rgba(21,18,15,0.06)_100%)]" />
            <div className="absolute inset-0 bg-gradient-to-t from-night/45 via-transparent to-night/25" />

            <div className="relative z-10 mx-auto flex h-full w-full max-w-[1440px] items-center px-5 pt-20 pb-20 md:px-24 lg:px-28">
              <div className="w-full max-w-[580px] min-w-0">
                <p
                  className={`mb-5 flex items-center gap-3.5 text-[11px] font-semibold uppercase tracking-[0.32em] text-gold-soft transition-all duration-700 ${
                    isActive ? "translate-y-0 opacity-100 delay-150" : "translate-y-4 opacity-0"
                  }`}
                >
                  <span className="h-px w-10 shrink-0 bg-gold-soft/85" />
                  <span>{slide.eyebrow}</span>
                  <Accent>{slide.eyebrowAccent}</Accent>
                </p>

                <HeadingTag
                  data-hero-title
                  className={`font-display text-[clamp(3.1rem,7vw,5.75rem)] leading-[0.98] font-normal tracking-[-0.02em] text-paper transition-all duration-700 ${
                    isActive ? "translate-y-0 opacity-100 delay-300" : "translate-y-5 opacity-0"
                  }`}
                >
                  <Rich text={slide.title} em="italic font-normal text-gold-soft" />
                </HeadingTag>

                <p
                  className={`mt-7 max-w-[430px] border-l-2 border-vermilion pl-5 text-sm leading-[1.75] text-paper/88 transition-all duration-700 md:text-base ${
                    isActive ? "translate-y-0 opacity-100 delay-[450ms]" : "translate-y-4 opacity-0"
                  }`}
                >
                  {slide.body}
                </p>

                <div
                  className={`mt-9 flex flex-wrap items-center gap-6 transition-all duration-700 ${
                    isActive ? "translate-y-0 opacity-100 delay-[600ms]" : "translate-y-3 opacity-0"
                  }`}
                >
                  <BookButton
                    variant="gold"
                    label={slide.ctaLabel}
                    href={slide.ctaHref}
                    tabIndex={isActive ? undefined : -1}
                  />
                  <a
                    href={slide.linkHref}
                    tabIndex={isActive ? undefined : -1}
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToTarget(lenis, slide.linkHref);
                    }}
                    className="inline-flex min-h-11 items-center gap-2 border-b border-paper/50 py-2 text-xs font-semibold uppercase tracking-[0.24em] text-paper transition-colors hover:border-gold-soft hover:text-gold-soft"
                  >
                    <span>{slide.linkLabel}</span>
                    <span aria-hidden>→</span>
                  </a>
                </div>
              </div>

              <p
                aria-hidden="true"
                className="pointer-events-none absolute right-6 bottom-16 hidden font-jp text-[11px] tracking-[0.4em] text-paper/65 [writing-mode:vertical-rl] md:block lg:right-14"
              >
                {slide.verticalTag}
              </p>
            </div>
          </div>
        );
      })}

      <FallingLeaves />

      <button
        type="button"
        onClick={() => goTo(active - 1)}
        aria-label={t.hero.prevSlide}
        className="absolute top-1/2 left-5 z-20 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border border-paper/30 bg-paper/10 text-paper backdrop-blur-sm transition-colors hover:border-transparent hover:bg-vermilion/85 md:flex lg:left-7"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-[1.5]">
          <polyline points="15 18 9 12 15 6" />
        </svg>
      </button>

      <button
        type="button"
        onClick={() => goTo(active + 1)}
        aria-label={t.hero.nextSlide}
        className="absolute top-1/2 right-5 z-20 hidden size-12 -translate-y-1/2 items-center justify-center rounded-full border border-paper/30 bg-paper/10 text-paper backdrop-blur-sm transition-colors hover:border-transparent hover:bg-vermilion/85 md:flex lg:right-7"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-none stroke-current stroke-[1.5]">
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>

      <div className="absolute bottom-7 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3">
        {slides.map((slide, index) => {
          const isCurrent = index === active;
          return (
            <button
              key={slide.id}
              type="button"
              onClick={() => goTo(index)}
              aria-label={f(t.hero.slideLabel, { number: index + 1 })}
              aria-current={isCurrent ? "true" : undefined}
              className="group relative flex items-center justify-center py-2"
            >
              <span
                className={`block h-1.5 rounded-full transition-all duration-300 ${
                  isCurrent ? "w-7 bg-gold-soft" : "w-1.5 bg-paper/45 group-hover:bg-paper/80"
                }`}
              />
            </button>
          );
        })}
      </div>

      <div className="absolute inset-x-0 bottom-0 z-20 h-[3px] bg-paper/15">
        <div
          key={active}
          style={{
            animation: `hero-progress ${SLIDE_DURATION_MS}ms linear forwards`,
            animationPlayState: paused ? "paused" : "running",
          }}
          className="h-full origin-left bg-vermilion motion-reduce:hidden"
        />
      </div>
    </section>
  );
}
