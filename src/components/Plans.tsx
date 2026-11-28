"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import { BookButton } from "@/components/BookButton";
import { LocaleLink } from "@/components/LocaleLink";
import { SectionHeading } from "@/components/SectionHeading";
import { designCountRounded } from "@/data/kimono";
import type { PlanGroupId } from "@/data/pricing";
import { planGroups } from "@/data/site";
import { useCatalog } from "@/i18n/catalog";
import { Rich, useI18n } from "@/i18n/I18nProvider";
import { Flip, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

export function Plans() {
  const root = useRef<HTMLElement>(null);
  const { t, f } = useI18n();
  const catalog = useCatalog();
  const [active, setActive] = useState(planGroups[0].id);
  const group = planGroups.find((g) => g.id === active) ?? planGroups[0];
  const pillState = useRef<Flip.FlipState | null>(null);

  const select = (id: PlanGroupId) => {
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
            eyebrow={t.plans.eyebrow}
            accent={t.plans.eyebrowAccent}
            title={<Rich text={t.plans.title} em="text-vermilion" />}
            intro={f(t.plans.intro, { count: designCountRounded })}
          />

          <div role="tablist" aria-label={t.plans.tabsLabel} className="flex w-fit gap-1 rounded-full bg-paper p-1.5">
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
                <span className="relative">{t.plans.groups[g.id].label}</span>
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
          {group.plans.map((plan) => {
            const text = catalog.plan(plan.id);
            return (
              <article data-plan key={`${group.id}-${plan.id}`} className="group">
                <div className="relative aspect-[4/5] overflow-hidden rounded-[1.5rem] bg-paper">
                  <Image
                    src={plan.image}
                    alt={f(t.plans.imageAlt, { name: text.name })}
                    fill
                    placeholder="blur"
                    sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 90vw"
                    className="object-cover transition-transform duration-[1.4s] ease-out-expo group-hover:scale-105"
                  />
                  <span className="absolute top-4 left-4 rounded-full bg-paper/90 px-4 py-2 font-display text-xl font-semibold backdrop-blur">
                    {catalog.price(plan)}
                  </span>
                </div>
                <div className="mt-6 flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-3xl font-medium">{text.name}</h3>
                  {text.note && <span className="text-right text-xs text-ink-soft">{text.note}</span>}
                </div>
                <ul className="mt-4 flex flex-wrap gap-2">
                  {text.includes.map((item) => (
                    <li key={item} className="rounded-full border border-line px-3 py-1 text-xs text-ink-soft">
                      {item}
                    </li>
                  ))}
                </ul>
                <LocaleLink
                  href={`/book?plan=${plan.id}`}
                  className="mt-5 inline-flex items-center gap-2 text-sm font-semibold underline decoration-line underline-offset-8 transition-colors hover:decoration-ink"
                >
                  {t.plans.bookThisPlan} <span aria-hidden>→</span>
                </LocaleLink>
              </article>
            );
          })}
        </div>

        <div className="mt-16 flex justify-center">
          <BookButton label={t.plans.reserve} />
        </div>
      </div>
    </section>
  );
}
