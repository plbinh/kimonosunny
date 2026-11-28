"use client";

import Image from "next/image";
import { useRef } from "react";

import { BookButton } from "@/components/BookButton";
import { SectionHeading } from "@/components/SectionHeading";
import { formatYen } from "@/data/pricing";
import { photoPackages } from "@/data/site";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { DESKTOP, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

export function Photoshoot() {
  const root = useRef<HTMLElement>(null);
  const { t, f } = useI18n();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MOTION_OK} and ${DESKTOP}`, () => {
        const frames = gsap.utils.toArray<HTMLElement>("[data-frame]");
        gsap.utils.toArray<HTMLElement>("[data-package]").forEach((block, i) => {
          if (i === 0) return;
          gsap.fromTo(
            frames[i],
            { clipPath: "inset(100% 0% 0% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              ease: "none",
              scrollTrigger: { trigger: block, start: "top 85%", end: "top 35%", scrub: true },
            },
          );
          gsap.fromTo(
            frames[i].querySelector("img"),
            { scale: 1.25 },
            {
              scale: 1,
              ease: "none",
              scrollTrigger: { trigger: block, start: "top 85%", end: "top 35%", scrub: true },
            },
          );
        });
      });
      mm.add(MOTION_OK, () => {
        gsap.utils.toArray<HTMLElement>("[data-package]").forEach((block) => {
          gsap.from(block.querySelectorAll("[data-pk-fade]"), {
            y: 40,
            autoAlpha: 0,
            duration: 1,
            stagger: 0.08,
            ease: "expo.out",
            scrollTrigger: { trigger: block, start: "top 70%", once: true },
          });
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="photoshoot" className="mx-auto max-w-[1440px] px-5 py-28 md:px-10 md:py-40">
      <SectionHeading
        eyebrow={t.photoshoot.eyebrow}
        accent={t.photoshoot.eyebrowAccent}
        title={<Rich text={t.photoshoot.title} em="text-vermilion" />}
        intro={t.photoshoot.intro}
      />

      <div className="mt-20 grid gap-10 lg:grid-cols-2 lg:gap-20">
        <div className="hidden lg:block">
          <div className="sticky top-24 h-[calc(100svh-8rem)] overflow-hidden rounded-[2rem]">
            {photoPackages.map((pk, i) => (
              <div
                key={pk.id}
                data-frame
                className="absolute inset-0 overflow-hidden"
                style={{ zIndex: i, clipPath: i === 0 ? undefined : "inset(100% 0% 0% 0%)" }}
              >
                <Image
                  src={pk.image}
                  alt=""
                  fill
                  placeholder="blur"
                  sizes="45vw"
                  className="object-cover"
                />
              </div>
            ))}
          </div>
        </div>

        <div>
          {photoPackages.map((pk) => (
            <article
              key={pk.id}
              data-package
              className="flex flex-col justify-center border-t border-line py-14 lg:min-h-[80svh]"
            >
              <div data-pk-fade className="relative mb-8 aspect-[4/5] overflow-hidden rounded-[1.5rem] lg:hidden">
                <Image src={pk.image} alt="" fill placeholder="blur" sizes="90vw" className="object-cover" />
              </div>
              <p data-pk-fade className="font-display text-[clamp(5rem,12vw,10rem)] leading-none font-medium tracking-[-0.04em]">
                {pk.minutes}
                <span className="ml-3 align-top font-sans text-base font-semibold tracking-normal text-ink-soft">
                  {t.photoshoot.minutes}
                </span>
              </p>
              <p data-pk-fade className="mt-4 font-display text-4xl text-vermilion">
                {formatYen(pk.price)}
              </p>
              <dl data-pk-fade className="mt-8 grid grid-cols-2 gap-6 sm:grid-cols-3">
                {[
                  [t.photoshoot.guestsLabel, f(t.photoshoot.guests, { min: 1, max: pk.maxGuests })],
                  [t.photoshoot.photosLabel, f(t.photoshoot.photos, { min: pk.shots[0], max: pk.shots[1] })],
                  [t.photoshoot.locationLabel, t.photoshoot.location],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">{label}</dt>
                    <dd className="mt-2 text-lg">{value}</dd>
                  </div>
                ))}
              </dl>
              <p data-pk-fade className="mt-6 text-ink-soft">
                {t.photoshoot.note}
              </p>
            </article>
          ))}
          <div className="border-t border-line pt-10">
            <BookButton label={t.photoshoot.book} />
          </div>
        </div>
      </div>
    </section>
  );
}
