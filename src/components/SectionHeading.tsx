"use client";

import { useRef, type ReactNode } from "react";

import { gsap, MOTION_OK, SplitText, useGSAP } from "@/lib/gsap";

type Props = {
  eyebrow: string;
  eyebrowJa?: string;
  title: ReactNode;
  intro?: ReactNode;
  tone?: "light" | "dark";
  align?: "left" | "center";
};

export function SectionHeading({
  eyebrow,
  eyebrowJa,
  title,
  intro,
  tone = "light",
  align = "left",
}: Props) {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        const split = SplitText.create("[data-title]", {
          type: "lines",
          mask: "lines",
          linesClass: "pb-[0.08em]",
          autoSplit: true,
          onSplit(self) {
            return gsap.from(self.lines, {
              yPercent: 110,
              duration: 1.1,
              ease: "expo.out",
              stagger: 0.08,
              scrollTrigger: { trigger: root.current, start: "top 82%", once: true },
            });
          },
        });
        gsap.from("[data-fade]", {
          y: 24,
          autoAlpha: 0,
          duration: 1,
          ease: "power3.out",
          stagger: 0.1,
          scrollTrigger: { trigger: root.current, start: "top 82%", once: true },
        });
        return () => split.revert();
      });
    },
    { scope: root },
  );

  const muted = tone === "dark" ? "text-paper/60" : "text-ink-soft";

  return (
    <div
      ref={root}
      className={align === "center" ? "mx-auto max-w-3xl text-center" : "max-w-3xl"}
    >
      <p
        data-fade
        className={`mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-semibold uppercase tracking-[0.25em] ${
          align === "center" ? "justify-center" : ""
        } ${tone === "dark" ? "text-gold-soft" : "text-vermilion"}`}
      >
        <span className="h-px w-8 bg-current" />
        <span className="whitespace-nowrap">{eyebrow}</span>
        {eyebrowJa && <span className="font-jp tracking-[0.2em] whitespace-nowrap normal-case">{eyebrowJa}</span>}
      </p>
      <h2
        data-title
        className="font-display text-[clamp(2.6rem,6vw,5rem)] leading-[0.95] font-medium tracking-[-0.02em]"
      >
        {title}
      </h2>
      {intro && (
        <p data-fade className={`mt-6 max-w-xl text-base leading-relaxed md:text-lg ${muted} ${align === "center" ? "mx-auto" : ""}`}>
          {intro}
        </p>
      )}
    </div>
  );
}
