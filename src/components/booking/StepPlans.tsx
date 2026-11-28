"use client";

import Image from "next/image";

import { Accent } from "@/components/Accent";
import { formatYen, photoshoots } from "@/data/pricing";
import { planGroups } from "@/data/site";
import { useCatalog } from "@/i18n/catalog";
import { useI18n } from "@/i18n/I18nProvider";
import { bookingConfig } from "@/lib/booking/config";

type Props = {
  quantities: Record<string, number>;
  photoshootId: string | null;
  guests: number;
  isBookable: (planId: string) => boolean;
  onQuantity: (planId: string, quantity: number) => void;
  onPhotoshoot: (id: string | null) => void;
};

export function StepPlans({ quantities, photoshootId, guests, isBookable, onQuantity, onPhotoshoot }: Props) {
  const { t, f } = useI18n();
  const catalog = useCatalog();
  const full = guests >= bookingConfig.maxGuests;

  return (
    <div className="space-y-14">
      <section aria-labelledby="plans-heading">
        <StepTitle
          id="plans-heading"
          title={t.booking.plans.title}
          intro={f(t.booking.plans.intro, { max: bookingConfig.maxGuests })}
        />
        <div className="mt-8 space-y-10">
          {planGroups.map((group) => (
            <div key={group.id}>
              <p className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-ink-soft">
                {t.plans.groups[group.id].label} <Accent>{t.plans.groups[group.id].accent}</Accent>
              </p>
              <ul className="grid gap-3">
                {group.plans.map((plan) => {
                  const text = catalog.plan(plan.id);
                  const qty = quantities[plan.id] ?? 0;
                  const bookable = isBookable(plan.id);
                  return (
                    <li
                      key={plan.id}
                      data-selected={qty > 0}
                      className={`flex items-center gap-4 rounded-2xl border border-line bg-paper p-3 transition-colors duration-300 data-[selected=true]:border-ink data-[selected=true]:bg-white/60 sm:gap-5 ${
                        bookable ? "" : "opacity-55"
                      }`}
                    >
                      <div className="relative size-16 shrink-0 overflow-hidden rounded-xl sm:size-20">
                        <Image src={plan.image} alt="" fill sizes="80px" className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xl leading-tight sm:text-2xl">{text.name}</p>
                        <p className="mt-1 text-sm text-ink-soft">
                          {catalog.price(plan)}
                          {bookable ? (
                            text.note && <span className="block text-xs sm:ml-2 sm:inline">{text.note}</span>
                          ) : (
                            <span className="block text-xs text-vermilion sm:ml-2 sm:inline">
                              {t.booking.plans.bookableFromJune}
                            </span>
                          )}
                        </p>
                      </div>
                      <Stepper
                        name={text.name}
                        value={qty}
                        canAdd={!full && bookable}
                        onChange={(next) => onQuantity(plan.id, next)}
                      />
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        {full && (
          <p role="status" className="mt-4 text-sm text-vermilion">
            {f(t.booking.plans.tooMany, { max: bookingConfig.maxGuests })}
          </p>
        )}
      </section>

      <section aria-labelledby="photo-heading">
        <StepTitle
          id="photo-heading"
          title={t.booking.plans.photoTitle}
          intro={t.booking.plans.photoIntro}
        />
        <div role="radiogroup" aria-labelledby="photo-heading" className="mt-6 grid gap-3 sm:grid-cols-2">
          {[null, ...photoshoots].map((shoot) => {
            const id = shoot?.id ?? null;
            const checked = photoshootId === id;
            return (
              <button
                key={id ?? "none"}
                type="button"
                role="radio"
                aria-checked={checked}
                onClick={() => onPhotoshoot(id)}
                className="flex items-center justify-between gap-4 rounded-2xl border border-line px-5 py-4 text-left transition-colors duration-300 hover:border-ink aria-checked:border-ink aria-checked:bg-ink aria-checked:text-paper"
              >
                <span>
                  <span className="block font-display text-xl">
                    {shoot ? catalog.photoshootName(shoot.id) : t.booking.plans.noPhoto}
                  </span>
                  <span className="text-xs opacity-70">
                    {shoot ? f(t.photoshoot.guests, { min: 1, max: shoot.maxGuests }) : t.booking.plans.rentalOnly}
                  </span>
                </span>
                <span className="font-semibold">{shoot ? formatYen(shoot.price) : "—"}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export function StepTitle({ id, title, intro }: { id?: string; title: string; intro?: string }) {
  return (
    <div>
      <h2 id={id} className="font-display text-4xl leading-none font-medium tracking-[-0.02em] sm:text-5xl">
        {title}
      </h2>
      {intro && <p className="mt-3 max-w-xl text-ink-soft">{intro}</p>}
    </div>
  );
}

function Stepper({
  name,
  value,
  canAdd,
  onChange,
}: {
  name: string;
  value: number;
  canAdd: boolean;
  onChange: (value: number) => void;
}) {
  const { t, f } = useI18n();
  const button =
    "flex size-10 items-center justify-center rounded-full border border-line text-lg transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-line";
  return (
    <div className="flex shrink-0 items-center gap-2" role="group" aria-label={f(t.booking.plans.stepperLabel, { name })}>
      <button type="button" className={button} disabled={value === 0} onClick={() => onChange(value - 1)} aria-label={f(t.booking.plans.remove, { name })}>
        −
      </button>
      <span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">
        {value}
      </span>
      <button type="button" className={button} disabled={!canAdd} onClick={() => onChange(value + 1)} aria-label={f(t.booking.plans.add, { name })}>
        +
      </button>
    </div>
  );
}
