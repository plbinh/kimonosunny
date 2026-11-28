"use client";

import { useRef } from "react";

import { Accent } from "@/components/Accent";
import { contact } from "@/data/site";
import { useI18n } from "@/i18n/I18nProvider";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

export function Footer() {
  const root = useRef<HTMLElement>(null);
  const { locale, t } = useI18n();
  const [address, addressOther] = locale === "ja" ? [contact.addressJa, contact.address] : [contact.address, contact.addressJa];

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.from("[data-wordmark] span", {
          yPercent: 100,
          duration: 1.2,
          stagger: 0.06,
          ease: "expo.out",
          scrollTrigger: { trigger: "[data-wordmark]", start: "top 95%", once: true },
        });
        gsap.from("[data-col]", {
          y: 30,
          autoAlpha: 0,
          duration: 1,
          stagger: 0.08,
          ease: "power3.out",
          scrollTrigger: { trigger: root.current, start: "top 80%", once: true },
        });
      });
    },
    { scope: root },
  );

  return (
    <footer ref={root} id="visit" className="grain relative overflow-hidden bg-night text-paper">
      <div className="mx-auto max-w-[1440px] px-5 pt-24 md:px-10 md:pt-32">
        <div className="grid gap-14 md:grid-cols-2 lg:grid-cols-12">
          <div data-col className="lg:col-span-4">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">{t.footer.visit}</p>
            <p
              className={`mt-5 leading-snug ${locale === "ja" ? "font-jp text-2xl" : "font-display text-3xl"}`}
            >
              {address}
            </p>
            <p lang={locale === "ja" ? "en" : "ja"} className="mt-2 text-sm text-paper/60 [&:lang(ja)]:font-jp">
              {addressOther}
            </p>
            <a
              href={contact.mapUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block text-sm font-semibold underline decoration-paper/30 underline-offset-8 hover:decoration-paper"
            >
              {t.common.openInMaps}
            </a>
          </div>
          <div data-col className="lg:col-span-3">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">{t.footer.contact}</p>
            <ul className="mt-5 space-y-2 text-lg">
              <li>
                <a href={`mailto:${contact.email}`} className="hover:text-gold-soft">
                  {contact.email}
                </a>
              </li>
              <li>
                <a href={contact.phoneHref} className="hover:text-gold-soft">
                  {contact.phone}
                </a>
              </li>
              <li className="text-paper/70">{t.footer.hours}</li>
            </ul>
            <ul className="mt-6 flex gap-5 text-sm font-semibold">
              {contact.social.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="hover:text-gold-soft">
                    {s.label} ↗
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div data-col className="md:col-span-2 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-gold-soft">
              {t.footer.company} <Accent>{t.footer.companyAccent}</Accent>
            </p>
            <dl lang="ja" className="mt-5 divide-y divide-paper/10 font-jp text-sm">
              {contact.company.map(([label, value]) => (
                <div key={label} className="grid grid-cols-[7rem_1fr] gap-4 py-3">
                  <dt className="text-paper/50">{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>

        <p
          data-wordmark
          aria-hidden
          className="mt-24 flex overflow-hidden font-display text-[clamp(5rem,24vw,22rem)] leading-[0.8] font-medium tracking-[-0.05em] text-paper/90"
        >
          {"Sunny".split("").map((ch, i) => (
            <span key={i} className="inline-block">
              {ch}
            </span>
          ))}
        </p>
        <div className="flex flex-col justify-between gap-3 border-t border-paper/10 py-8 text-xs text-paper/50 sm:flex-row">
          <p>{t.footer.copyright}</p>
          <p>{t.footer.demo}</p>
        </div>
      </div>
    </footer>
  );
}
