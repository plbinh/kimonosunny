"use client";

import Image from "next/image";
import Link from "next/link";
import { useRef, useState } from "react";

import { BookButton } from "@/components/BookButton";
import { SectionHeading } from "@/components/SectionHeading";
import { designCountLabel } from "@/data/kimono";
import { planGroups } from "@/data/site";
import { Flip, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

export function Plans() {
  const root = useRef<HTMLElement>(null);
  const [active, setActive] = useState(planGroups[0].id);
  const group = planGroups.find((g) => g.id === active) ?? planGroups[0];
  const pillState = useRef<Flip.FlipState | null>(null);

  const select = (id: string) => {
    if (id === active) return;
    pillState.current = Flip.getState("[data-pill]");
    setActive(id);
  };

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        if (pillState.current) {
          Flip.from(pillState.current, {
            targets: "[data-pill]",
            duration: 0.6,
            ease: "expo.out",
            absolute: true,
          });
          pillState.current = null;
          gsap.from("[data-plan]", { y: 50, autoAlpha: 0, duration: 0.9, ease: "expo.out", stagger: 0.07 });
        }
      });
    },
    { dependencies: [active], scope: root },
  );

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from("[data-plan]", {
          y: 60,
          autoAlpha: 0,
          duration: 1.1,
          ease: "expo.out",
          stagger: 0.08,
          scrollTrigger: { trigger: "[data-plans-grid]", start: "top 85%", once: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <section ref={root} id="plans" className="bg-paper-2 py-28 md:py-40">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10">
        <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
          <SectionHeading
            eyebrow="Rental plans"
            eyebrowJa="料金プラン"
            title={
              <>
                Everything included,
                <br />
                <em className="text-vermilion">no hidden fees</em>
              </>
            }
            intro={`All prices include tax. Choose your plan, then pick your kimono in store from ${designCountLabel} designs.`}
          />

          <div role="tablist" aria-label="Plan type" className="flex w-fit gap-1 rounded-full bg-paper p-1.5">
            {planGroups.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                id={`tab-${g.id}`}
                aria-selected={g.id === active}
                aria-controls="plans-panel"
                onClick={() => select(g.id)}
                className={`relative rounded-full px-5 py-2.5 text-sm font-semibold transition-colors duration-500 sm:px-7 ${
                  g.id === active ? "text-paper" : "text-ink-soft hover:text-ink"
                }`}
              >
                {g.id === active && (
                  <span data-pill data-flip-id="pill" className="absolute inset-0 rounded-full bg-ink" />
                )}
                <span className="relative">{g.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div
          id="plans-panel"
          role="tabpanel"
          aria-labelledby={`tab-${group.id}`}
          data-plans-grid
          className="mt-16 grid gap-x-6 gap-y-14 sm:grid-cols-2 lg:grid-cols-3"
        >
          {group.plans.map((plan) => (
            <article data-plan key={`${group.id}-${plan.name}`} className="group">
              <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-paper">
                <Image
                  src={plan.image}
                  alt={`${plan.name} plan`}
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                  className="object-cover transition-transform duration-[1.4s] ease-out-expo group-hover:scale-105"
                />
                <span className="absolute top-4 left-4 rounded-full bg-paper/90 px-4 py-2 font-display text-xl font-semibold backdrop-blur">
                  {plan.price}
                </span>
              </div>
              <div className="mt-6 flex items-baseline justify-between gap-4">
                <h3 className="font-display text-3xl font-medium">{plan.name}</h3>
                {plan.note && <span className="text-right text-xs text-ink-soft">{plan.note}</span>}
              </div>
              <ul className="mt-4 flex flex-wrap gap-2">
                {plan.includes.map((item) => (
                  <li key={item} className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft">
                    {item}
                  </li>
                ))}
              </ul>
              <Link
                href={`/book?plan=${plan.id}`}
                className="mt-5 inline-flex items-center gap-2 text-sm font-semibold underline decoration-line underline-offset-8 transition-colors hover:decoration-ink"
              >
                Book this plan <span aria-hidden>→</span>
              </Link>
            </article>
          ))}
        </div>

        <div className="mt-16 flex justify-center">
          <BookButton label="Reserve your plan" />
        </div>
      </div>
    </section>
  );
}
