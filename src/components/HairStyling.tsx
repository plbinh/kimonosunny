"use client";

import Image from "next/image";
import { useRef } from "react";

import { SectionHeading } from "@/components/SectionHeading";
import { hairLooks } from "@/data/site";
import { DESKTOP, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

export function HairStyling() {
  const root = useRef<HTMLElement>(null);
  const track = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(`${MOTION_OK} and ${DESKTOP}`, () => {
        const distance = () => track.current!.scrollWidth - window.innerWidth;
        const scroller = gsap.to(track.current, {
          x: () => -distance(),
          ease: "none",
          scrollTrigger: {
            trigger: root.current,
            start: "top top",
            end: () => `+=${distance()}`,
            pin: true,
            scrub: 1,
            invalidateOnRefresh: true,
          },
        });
        gsap.utils.toArray<HTMLElement>("[data-look] img").forEach((img) => {
          gsap.fromTo(
            img,
            { xPercent: -12 },
            {
              xPercent: 12,
              ease: "none",
              scrollTrigger: {
                trigger: img.parentElement,
                containerAnimation: scroller,
                start: "left right",
                end: "right left",
                scrub: true,
              },
            },
          );
        });
        gsap.to("[data-progress]", {
          scaleX: 1,
          ease: "none",
          scrollTrigger: { trigger: root.current, start: "top top", end: () => `+=${distance()}`, scrub: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      id="hair"
      className="grain relative overflow-hidden bg-night text-paper lg:flex lg:h-[100svh] lg:items-center"
    >
      <div
        ref={track}
        className="no-scrollbar flex snap-x snap-mandatory scroll-px-5 gap-5 overflow-x-auto px-5 py-28 md:scroll-px-10 md:px-10 lg:w-max lg:snap-none lg:items-center lg:gap-8 lg:overflow-visible lg:py-0"
      >
        <div className="w-[85vw] shrink-0 snap-start sm:w-[60vw] lg:w-[38vw] lg:pr-16">
          <SectionHeading
            tone="dark"
            eyebrow="Hair styling"
            eyebrowJa="ヘアセット"
            title={
              <>
                Salon-quality hair,
                <br />
                <em className="text-gold-soft">on the house</em>
              </>
            }
            intro="Every ladies' plan includes a professional hairstyle. Add as many flowers, pearls and ornaments as you like to match your kimono."
          />
        </div>
        {hairLooks.map((look, i) => (
          <figure
            key={look.label}
            data-look
            className={`relative w-[70vw] shrink-0 snap-start sm:w-[42vw] lg:w-[24vw] ${i % 2 ? "lg:mt-32" : "lg:-mt-24"}`}
          >
            <div className="relative aspect-[3/4] overflow-hidden rounded-[1.5rem]">
              <Image
                src={look.image}
                alt={`${look.label} hairstyle`}
                fill
                placeholder="blur"
                sizes="(min-width: 1024px) 24vw, 70vw"
                className="scale-125 object-cover"
              />
            </div>
            <figcaption className="mt-4 flex items-baseline justify-between text-sm text-paper/70">
              <span className="font-display text-2xl text-paper">{look.label}</span>
              <span>0{i + 1}</span>
            </figcaption>
          </figure>
        ))}
        <div aria-hidden className="w-[10vw] shrink-0" />
      </div>
      <div className="absolute right-10 bottom-10 left-10 hidden h-px bg-paper/15 lg:block">
        <div data-progress className="h-full origin-left scale-x-0 bg-gold" />
      </div>
    </section>
  );
}
