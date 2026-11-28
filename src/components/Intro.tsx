"use client";

import Image from "next/image";
import { useRef } from "react";

import serviceImage from "@/assets/images/service.webp";
import whyImage from "@/assets/images/why.webp";
import { Accent } from "@/components/Accent";
import { useI18n } from "@/i18n/I18nProvider";
import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";
import { splitTextVars } from "@/lib/split";

export function Intro() {
  const root = useRef<HTMLElement>(null);
  const { locale, t } = useI18n();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const split = SplitText.create("[data-statement]", { type: "words", ...splitTextVars(locale) });
        gsap.fromTo(
          split.words,
          { opacity: 0.12 },
          {
            opacity: 1,
            stagger: 0.1,
            ease: "none",
            scrollTrigger: { trigger: "[data-statement]", start: "top 80%", end: "bottom 45%", scrub: true },
          },
        );
        gsap.utils.toArray<HTMLElement>("[data-parallax]").forEach((el) => {
          gsap.fromTo(
            el,
            { yPercent: Number(el.dataset.parallax) },
            {
              yPercent: -Number(el.dataset.parallax),
              ease: "none",
              scrollTrigger: { trigger: el, start: "top bottom", end: "bottom top", scrub: true },
            },
          );
        });
        gsap.from("[data-feature]", {
          y: 40,
          autoAlpha: 0,
          duration: 1,
          stagger: 0.12,
          ease: "power3.out",
          scrollTrigger: { trigger: "[data-features]", start: "top 85%", once: true },
        });
        return () => split.revert();
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="about" className="mx-auto max-w-[1440px] px-5 py-28 md:px-10 md:py-40">
      <p className="mb-10 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">
        <span className="h-px w-8 bg-current" />
        {t.intro.eyebrow} <Accent>{t.intro.eyebrowAccent}</Accent>
      </p>
      <p
        data-statement
        className="max-w-5xl font-display text-[clamp(2rem,4.6vw,4.2rem)] leading-[1.08] tracking-[-0.015em]"
      >
        {t.intro.statement}
      </p>

      <div className="mt-24 grid gap-16 lg:grid-cols-12 lg:gap-8">
        <div className="relative grid grid-cols-2 gap-4 lg:col-span-6 lg:gap-6">
          <div data-parallax="6" className="relative aspect-[3/4] overflow-hidden rounded-[1.5rem]">
            <Image
              src={serviceImage}
              alt={t.intro.serviceImageAlt}
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 25vw, 45vw"
              className="object-cover"
            />
          </div>
          <div data-parallax="-10" className="arch relative mt-20 aspect-[3/4] overflow-hidden">
            <Image
              src={whyImage}
              alt={t.intro.whyImageAlt}
              fill
              placeholder="blur"
              sizes="(min-width: 1024px) 25vw, 45vw"
              className="object-cover"
            />
          </div>
        </div>

        <ol data-features className="flex flex-col justify-center lg:col-span-5 lg:col-start-8">
          {t.intro.features.map((feature, i) => (
            <li data-feature key={feature.title} className="flex gap-6 border-t border-line py-8 last:border-b">
              <span className="font-display text-lg text-gold">0{i + 1}</span>
              <div>
                <h3 className="font-display text-3xl font-medium">{feature.title}</h3>
                <p className="mt-3 leading-relaxed text-ink-soft">{feature.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
