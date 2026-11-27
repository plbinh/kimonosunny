"use client";

import Image from "next/image";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { BookButton } from "@/components/BookButton";
import { SectionHeading } from "@/components/SectionHeading";
import { useLenis } from "@/components/SmoothScroll";
import { designCountLabel, kimonoCategories, type KimonoCategory, type KimonoItem } from "@/data/kimono";
import { Flip, gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

const planForCategory: Record<string, string> = {
  furisode: "furisode",
  homongi: "homongi",
  lace: "lace",
  standard: "standard",
  yukata: "yukata",
  men: "men-basic",
  kids: "kids",
};

const ALL = "all";
const PREVIEW_PER_CATEGORY = 3;

type Entry = KimonoItem & { category: KimonoCategory; key: string; preview: boolean };

const entries: Entry[] = kimonoCategories.flatMap((category) =>
  category.items.map((item, i) => ({
    ...item,
    category,
    key: `${category.id}-${i}`,
    preview: i < PREVIEW_PER_CATEGORY,
  })),
);


export function Collection() {
  const root = useRef<HTMLElement>(null);
  const pillState = useRef<Flip.FlipState | null>(null);
  const entrance = useRef<gsap.core.Tween | null>(null);
  const swapOut = useRef<gsap.core.Tween | null>(null);
  const filterChanged = useRef(false);
  const [chip, setChip] = useState(ALL);
  const [filter, setFilter] = useState(ALL);
  const [selected, setSelected] = useState<Entry | null>(null);
  const closeLightbox = useCallback(() => setSelected(null), []);

  const visible = useMemo(
    () => new Set(entries.filter((e) => (filter === ALL ? e.preview : e.category.id === filter)).map((e) => e.key)),
    [filter],
  );

  const { contextSafe } = useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        entrance.current = gsap.from("[data-item]:not(.hidden)", {
          y: 80,
          autoAlpha: 0,
          duration: 1.2,
          ease: "expo.out",
          stagger: { each: 0.05, grid: "auto", from: "start" },
          scrollTrigger: { trigger: "[data-grid]", start: "top 85%", once: true },
        });
      });
    },
    { scope: root },
  );

  const choose = (id: string) => {
    if (id === chip) return;
    contextSafe(() => swapTo(id))();
  };

  const swapTo = (id: string) => {
    pillState.current = Flip.getState("[data-chip-pill]");
    setChip(id);

    swapOut.current?.kill();
    entrance.current?.scrollTrigger?.kill();
    entrance.current?.progress(1).kill();
    entrance.current = null;

    const swap = () => {
      filterChanged.current = true;
      setFilter(id);
    };
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swap();
      return;
    }
    swapOut.current = gsap.to("[data-item]:not(.hidden)", {
      opacity: 0,
      y: -16,
      duration: 0.25,
      ease: "power2.in",
      stagger: { amount: 0.08 },
      onComplete: swap,
    });
  };

  useGSAP(
    () => {
      const state = pillState.current;
      if (!state) return;
      pillState.current = null;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        Flip.from(state, { targets: "[data-chip-pill]", duration: 0.6, ease: "expo.out", absolute: true });
      });
    },
    { dependencies: [chip], scope: root },
  );

  useGSAP(
    () => {
      if (!filterChanged.current) return;
      filterChanged.current = false;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(
          "[data-item]:not(.hidden)",
          { opacity: 0, y: 40 },
          { opacity: 1, y: 0, duration: 0.8, ease: "expo.out", stagger: { amount: 0.3 } },
        );
      });
    },
    { dependencies: [filter], scope: root },
  );

  return (
    <section ref={root} id="collection" className="mx-auto max-w-[1440px] px-5 py-28 md:px-10 md:py-40">
      <div className="flex flex-col justify-between gap-10 lg:flex-row lg:items-end">
        <SectionHeading
          eyebrow="Kimono collection"
          eyebrowJa="着物コレクション"
          title={
            <>
              {designCountLabel} designs,
              <br />
              <em className="text-vermilion">one perfect for you</em>
            </>
          }
          intro="A few favourites from each style. We add new designs every season, so there is always more to discover in store."
        />
      </div>

      <div className="no-scrollbar -mx-5 mt-14 overflow-x-auto px-5 md:mx-0 md:px-0">
        <div role="group" aria-label="Filter by style" className="flex w-max gap-2">
          {[{ id: ALL, name: "All styles", nameJa: "すべて" }, ...kimonoCategories].map((c) => {
            const isActive = c.id === chip;
            return (
              <button
                key={c.id}
                type="button"
                aria-pressed={isActive}
                onClick={() => choose(c.id)}
                className={`relative rounded-full border px-5 py-2.5 text-sm font-semibold transition-colors duration-500 ${
                  isActive ? "border-ink text-paper" : "border-line text-ink-soft hover:border-ink hover:text-ink"
                }`}
              >
                {isActive && (
                  <span data-chip-pill data-flip-id="chip-pill" className="absolute inset-0 rounded-full bg-ink" />
                )}
                <span className="relative">
                  {c.name} <span className="font-jp text-xs opacity-60">{c.nameJa}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <ul data-grid className="mt-10 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4">
        {entries.map((entry) => (
          <li
            key={entry.key}
            data-item
            className={visible.has(entry.key) ? "" : "hidden"}
          >
            <button
              type="button"
              onClick={() => setSelected(entry)}
              className="group block w-full text-left"
              aria-label={`View ${entry.name}`}
            >
              <span className="relative block aspect-[3/4] overflow-hidden rounded-[1.25rem] bg-paper-2">
                <Image
                  src={entry.image}
                  alt=""
                  fill
                  placeholder="blur"
                  sizes="(min-width: 1024px) 22vw, (min-width: 768px) 30vw, 45vw"
                  className="object-cover transition-transform duration-[1.2s] ease-out-expo group-hover:scale-110"
                />
                <span className="absolute inset-0 bg-gradient-to-t from-night/60 via-transparent to-transparent opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                <span className="absolute right-4 bottom-4 left-4 translate-y-3 text-sm font-semibold text-paper opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
                  View details →
                </span>
              </span>
              <span className="mt-3 flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:justify-between sm:gap-2">
                <span className="font-display text-lg leading-tight sm:text-xl">{entry.name}</span>
                <span className="font-jp text-xs whitespace-nowrap text-ink-soft">{entry.category.nameJa}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <Lightbox entry={selected} onClose={closeLightbox} />
    </section>
  );
}

function Lightbox({ entry, onClose }: { entry: Entry | null; onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!entry) return;
    const smooth = lenis.current;
    const opener = document.activeElement as HTMLElement | null;
    smooth?.stop();
    closeButton.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => {
      smooth?.start();
      opener?.focus({ preventScroll: true });
      window.removeEventListener("keydown", onKey);
    };
  }, [entry, lenis, onClose]);

  useGSAP(
    () => {
      if (!entry) return;
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap
          .timeline({ defaults: { ease: "expo.out" } })
          .from("[data-backdrop]", { opacity: 0, duration: 0.5 })
          .from("[data-sheet]", { yPercent: 8, opacity: 0, duration: 0.8 }, "<0.05")
          .from("[data-sheet-image]", { clipPath: "inset(100% 0 0 0)", duration: 1 }, "<");
      });
    },
    { dependencies: [entry], scope: panel },
  );

  if (!entry) return null;

  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={entry.name}
      className="fixed inset-0 z-[60] flex items-end justify-center p-0 sm:items-center sm:p-6"
      data-lenis-prevent
    >
      <button
        type="button"
        data-backdrop
        aria-label="Close"
        tabIndex={-1}
        onClick={onClose}
        className="absolute inset-0 bg-night/70 backdrop-blur-sm"
      />
      <div
        data-sheet
        className="relative grid max-h-[92svh] w-full max-w-4xl overflow-auto rounded-t-[2rem] bg-paper sm:grid-cols-2 sm:rounded-[2rem]"
      >
        <div data-sheet-image className="relative aspect-[3/4] sm:aspect-auto sm:min-h-[560px]">
          <Image src={entry.image} alt={entry.name} fill sizes="(min-width: 640px) 448px, 100vw" className="object-cover" />
        </div>
        <div className="flex flex-col justify-between gap-10 p-8 sm:p-10">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.25em] text-vermilion">
              {entry.category.name} <span className="font-jp tracking-[0.2em]">{entry.category.nameJa}</span>
            </p>
            <h3 className="mt-4 font-display text-5xl font-medium">{entry.name}</h3>
            <p className="mt-5 leading-relaxed text-ink-soft">
              Fitted by our staff with a matching obi, accessories and a hairstyle chosen for this look. Tell us the
              design name when you arrive and we will have it ready.
            </p>
            <p className="mt-4 text-sm text-ink-soft">
              {entry.category.total} {entry.category.name.toLowerCase()} designs in store.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <BookButton
              label="Book this look"
              href={`/book?${new URLSearchParams({
                ...(planForCategory[entry.category.id] ? { plan: planForCategory[entry.category.id] } : {}),
                look: entry.name,
              })}`}
            />
            <button
              ref={closeButton}
              type="button"
              onClick={onClose}
              className="rounded-full px-5 py-3.5 text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-ink"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
