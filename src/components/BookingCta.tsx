"use client";

import Image from "next/image";
import { useRef } from "react";

import ctaImage from "@/assets/images/photo-cta.webp";
import { Accent } from "@/components/Accent";
import { BookButton } from "@/components/BookButton";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";
import { LINE_ROOM_FOR_DESCENDERS, splitTextVars } from "@/lib/split";

export function BookingCta() {
  const root = useRef<HTMLElement>(null);
  const { locale, t } = useI18n();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          "[data-cta-frame]",
          { clipPath: "inset(12% 10% 12% 10% round 2rem)" },
          {
            clipPath: "inset(0% 0% 0% 0% round 0rem)",
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top 90%", end: "top 10%", scrub: true },
          },
        );
        gsap.fromTo(
          "[data-cta-frame] img",
          { scale: 1.3 },
          {
            scale: 1,
            ease: "none",
            scrollTrigger: { trigger: root.current, start: "top bottom", end: "bottom top", scrub: true },
          },
        );
        const split = SplitText.create("[data-cta-title]", {
          type: "lines",
          mask: "lines",
          linesClass: LINE_ROOM_FOR_DESCENDERS,
          ...splitTextVars(locale),
        });
        gsap.from(split.lines, {
          yPercent: 110,
          duration: 1.2,
          stagger: 0.1,
          ease: "expo.out",
          scrollTrigger: { trigger: root.current, start: "top 30%", once: true },
        });
        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="book" className="relative h-[110svh]">
      <div data-cta-frame className="sticky top-0 h-[100svh] overflow-hidden">
        <Image
          src={ctaImage}
          alt={t.cta.imageAlt}
          fill
          placeholder="blur"
          sizes="100vw"
          className="object-cover object-[50%_78%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-night/85 via-night/30 to-night/10" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-16 text-paper md:px-10 md:pb-24">
          <p className="mb-6 text-sm text-gold-soft">
            <Accent className="tracking-[0.4em]">{t.cta.accent}</Accent>
          </p>
          <h2
            data-cta-title
            className="max-w-4xl font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.92] font-medium tracking-[-0.03em]"
          >
            <Rich text={t.cta.title} em="text-gold-soft" />
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <BookButton variant="gold" label={t.cta.book} />
            <p className="text-sm text-paper/75">{t.cta.note}</p>
          </div>
        </div>
      </div>
    </section>
  );
}
