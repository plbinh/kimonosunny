"use client";

import { useRef } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { gsap, MOTION_OK, ScrollTrigger, useGSAP } from "@/lib/gsap";

function Row({ highlights }: { highlights: string[] }) {
  return (
    <div className="flex shrink-0 items-center">
      {highlights.map((item) => (
        <span key={item} className="flex items-center">
          <span className="px-8 font-display text-3xl italic md:text-5xl">{item}</span>
          <svg aria-hidden viewBox="0 0 24 24" className="size-5 fill-gold md:size-6">
            <path d="M12 0c.6 5.6 2.4 7.4 8 8-5.6.6-7.4 2.4-8 8-.6-5.6-2.4-7.4-8-8 5.6-.6 7.4-2.4 8-8Z" transform="translate(0 4)" />
          </svg>
        </span>
      ))}
    </div>
  );
}

export function Marquee() {
  const root = useRef<HTMLDivElement>(null);
  const { t } = useI18n();

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const loop = gsap.to("[data-track]", { xPercent: -50, duration: 40, ease: "none", repeat: -1 });
        const settle = gsap.quickTo(loop, "timeScale", { duration: 0.8, ease: "power3.out" });
        const trigger = ScrollTrigger.create({
          trigger: root.current,
          start: "top bottom",
          end: "bottom top",
          onUpdate(self) {
            const boost = gsap.utils.clamp(-6, 6, self.getVelocity() / 250);
            loop.timeScale(self.direction * Math.max(1, Math.abs(boost)));
            settle(self.direction);
          },
        });
        return () => trigger.kill();
      });
    },
    { scope: root },
  );

  return (
    <div
      ref={root}
      className="relative overflow-hidden border-y border-night bg-night py-6 text-paper md:py-8"
    >
      <p className="sr-only">{t.highlights.join(" · ")}</p>
      <div data-track aria-hidden className="flex w-max">
        <Row highlights={t.highlights} />
        <Row highlights={t.highlights} />
      </div>
    </div>
  );
}
