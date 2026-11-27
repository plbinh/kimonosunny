"use client";

import Image from "next/image";
import { useRef } from "react";

import ctaImage from "@/assets/images/photo-cta.webp";
import { BookButton } from "@/components/BookButton";
import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";

export function BookingCta() {
  const root = useRef<HTMLElement>(null);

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
        const split = SplitText.create("[data-cta-title]", { type: "lines", mask: "lines" });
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
          alt="A couple in kimono in front of Sensō-ji"
          fill
          placeholder="blur"
          sizes="100vw"
          className="object-cover object-[50%_78%]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-night/85 via-night/30 to-night/10" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-16 text-paper md:px-10 md:pb-24">
          <p className="mb-6 font-jp text-sm tracking-[0.4em] text-gold-soft">ご予約</p>
          <h2
            data-cta-title
            className="max-w-4xl font-display text-[clamp(3rem,8vw,7.5rem)] leading-[0.92] font-medium tracking-[-0.03em]"
          >
            Your Asakusa story <em className="text-gold-soft">starts here</em>
          </h2>
          <div className="mt-10 flex flex-wrap items-center gap-6">
            <BookButton variant="gold" label="Book your visit" />
            <p className="text-sm text-paper/75">Open every day, 9am – 6pm. Online booking takes about a minute.</p>
          </div>
        </div>
      </div>
    </section>
  );
}
