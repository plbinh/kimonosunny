"use client";

import Image from "next/image";

import { formatPlanPrice, formatYen, photoshoots, pricedPlans } from "@/data/pricing";
import { planGroups, planImages } from "@/data/site";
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
  const full = guests >= bookingConfig.maxGuests;

  return (
    <div className="space-y-14">
      <section aria-labelledby="plans-heading">
        <StepTitle
          id="plans-heading"
          title="Who is coming?"
          intro={`Choose a plan for each guest, up to ${bookingConfig.maxGuests} people. You pick the exact kimono in store.`}
        />
        <div className="mt-8 space-y-10">
          {planGroups.map((group) => (
            <div key={group.id}>
              <p className="mb-4 flex items-center gap-3 text-xs font-semibold uppercase tracking-[0.25em] text-ink-soft">
                {group.label} <span className="font-jp tracking-[0.2em]">{group.labelJa}</span>
              </p>
              <ul className="grid gap-3">
                {group.plans.map((plan) => {
                  const priced = pricedPlans.find((p) => p.id === plan.id)!;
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
                        <Image src={planImages[plan.id]} alt="" fill sizes="80px" className="object-cover" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-display text-xl leading-tight sm:text-2xl">{plan.name}</p>
                        <p className="mt-1 text-sm text-ink-soft">
                          {formatPlanPrice(priced)}
                          {bookable
                            ? plan.note && <span className="block text-xs sm:ml-2 sm:inline">{plan.note}</span>
                            : <span className="block text-xs text-vermilion sm:ml-2 sm:inline">Bookable from June</span>}
                        </p>
                      </div>
                      <Stepper
                        label={plan.name}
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
            Online booking is for up to {bookingConfig.maxGuests} guests. For larger groups, please email us.
          </p>
        )}
      </section>

      <section aria-labelledby="photo-heading">
        <StepTitle
          id="photo-heading"
          title="Add a photoshoot?"
          intro="A professional photographer around Sensō-ji. Optional, and you get every original photo."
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
                  <span className="block font-display text-xl">{shoot ? shoot.name : "No photoshoot"}</span>
                  <span className="text-xs opacity-70">{shoot ? shoot.guests : "Kimono rental only"}</span>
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
  label,
  value,
  canAdd,
  onChange,
}: {
  label: string;
  value: number;
  canAdd: boolean;
  onChange: (value: number) => void;
}) {
  const button =
    "flex size-10 items-center justify-center rounded-full border border-line text-lg transition-colors hover:border-ink disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:border-line";
  return (
    <div className="flex shrink-0 items-center gap-2" role="group" aria-label={`${label} guests`}>
      <button type="button" className={button} disabled={value === 0} onClick={() => onChange(value - 1)} aria-label={`Remove one ${label}`}>
        −
      </button>
      <span aria-live="polite" className="w-6 text-center font-semibold tabular-nums">
        {value}
      </span>
      <button type="button" className={button} disabled={!canAdd} onClick={() => onChange(value + 1)} aria-label={`Add one ${label}`}>
        +
      </button>
    </div>
  );
}
