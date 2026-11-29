"use client";

import Image from "next/image";
import { useRef } from "react";

import heroImage from "@/assets/images/hero.webp";
import hairImage from "@/assets/images/hair-4.webp";
import { BookButton } from "@/components/BookButton";
import { Accent } from "@/components/Accent";
import { FallingLeaves } from "@/components/FallingLeaves";
import { scrollToTarget, useLenis } from "@/components/SmoothScroll";
import { designCountRounded } from "@/data/kimono";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { LINE_ROOM_FOR_DESCENDERS, splitTextVars } from "@/lib/split";
import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";

export function Hero() {
  const root = useRef<HTMLElement>(null);
  const lenis = useLenis();
  const { locale, t, f } = useI18n();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const split = SplitText.create("[data-hero-title]", {
          type: "lines",
          mask: "lines",
          linesClass: LINE_ROOM_FOR_DESCENDERS,
          ...splitTextVars(locale),
        });
        gsap.set("[data-hero-reveal]", { visibility: "visible" });

        const tl = gsap.timeline({ defaults: { ease: "expo.out" } });
        tl.from("[data-hero-arch]", { clipPath: "inset(100% 0% 0% 0%)", duration: 1.6, ease: "expo.inOut" })
          .from("[data-hero-arch] img", { scale: 1.35, duration: 2.2 }, "<")
          .from(split.lines, { yPercent: 110, duration: 1.3, stagger: 0.1 }, "-=1.3")
          .from("[data-hero-fade]", { y: 24, autoAlpha: 0, duration: 1, stagger: 0.08 }, "-=0.9")
          .from("[data-hero-bubble]", { scale: 0, rotate: -20, duration: 1.2, ease: "back.out(1.6)" }, "-=0.9")
          .from("[data-hero-vertical]", { autoAlpha: 0, y: -30, duration: 1 }, "<");

        gsap.to("[data-hero-arch] img", {
          yPercent: 12,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
        gsap.to("[data-hero-copy]", {
          yPercent: -18,
          autoAlpha: 0.2,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });
        gsap.to("[data-hero-bubble]", {
          yPercent: -60,
          rotate: 8,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: "bottom top", scrub: true },
        });

        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="top"
      className="relative mx-auto grid min-h-[100svh] max-w-[1440px] items-center gap-12 px-5 pt-28 pb-16 md:px-10 lg:grid-cols-12 lg:gap-8 lg:pt-24"
    >
      <FallingLeaves />
      <div data-hero-copy className="lg:col-span-7">
        <p
          data-hero-reveal
          data-hero-fade
          className="mb-8 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-vermilion"
        >
          <span className="h-px w-8 bg-current" />
          {t.hero.eyebrow}
          <Accent>{t.hero.eyebrowAccent}</Accent>
        </p>
        <h1
          data-hero-reveal
          data-hero-title
          className="font-display text-[clamp(3.4rem,9vw,8.5rem)] leading-[0.88] font-medium tracking-[-0.03em]"
        >
          <Rich text={t.hero.title} em="font-normal text-vermilion" />
        </h1>
        <p
          data-hero-reveal
          data-hero-fade
          className="mt-8 max-w-md text-base leading-relaxed text-ink-soft md:text-lg"
        >
          {t.hero.body}
        </p>
        <div data-hero-reveal data-hero-fade className="mt-10 flex flex-wrap items-center gap-4">
          <BookButton label={t.hero.reserve} />
          <a
            href="#plans"
            onClick={(e) => {
              e.preventDefault();
              scrollToTarget(lenis, "#plans");
            }}
            className="rounded-full px-5 py-3.5 text-sm font-semibold underline decoration-line underline-offset-8 transition-colors hover:decoration-ink"
          >
            {t.hero.seePlans}
          </a>
        </div>
        <dl
          data-hero-reveal
          data-hero-fade
          className="mt-14 grid max-w-md grid-cols-3 gap-6 border-t border-line pt-6"
        >
          {[
            [t.hero.priceValue, t.hero.priceLabel],
            [f(t.hero.designsValue, { count: designCountRounded }), t.hero.designsLabel],
            [t.hero.walkValue, t.hero.walkLabel],
          ].map(([value, label]) => (
            <div key={label}>
              <dt className="sr-only">{label}</dt>
              <dd className="font-display text-3xl font-medium">{value}</dd>
              <dd className="mt-1 text-xs text-ink-soft">{label}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="relative lg:col-span-5">
        <div
          data-hero-reveal
          data-hero-arch
          className="arch relative mx-auto aspect-[3/4.4] w-full max-w-[460px] overflow-hidden bg-paper-2"
        >
          <Image
            src={heroImage}
            alt={t.hero.imageAlt}
            fill
            priority
            placeholder="blur"
            sizes="(min-width: 1024px) 460px, 90vw"
            className="object-cover object-[50%_30%]"
          />
        </div>
        <div
          data-hero-reveal
          data-hero-bubble
          className="absolute -bottom-6 left-0 size-32 overflow-hidden rounded-full border-4 border-paper shadow-xl sm:size-40 lg:-left-10"
        >
          <Image src={hairImage} alt="" fill sizes="160px" placeholder="blur" className="object-cover" />
        </div>
        <p
          data-hero-reveal
          data-hero-vertical
          aria-hidden
          lang="ja"
          className="absolute top-6 right-0 font-jp text-sm tracking-[0.5em] text-ink-soft [writing-mode:vertical-rl] lg:-right-6"
        >
          浅草 着物さんぽ
        </p>
      </div>
    </section>
  );
}
