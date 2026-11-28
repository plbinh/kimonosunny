"use client";

import { useMemo } from "react";

import { ApiError } from "@/components/booking/api";
import { findPhotoshoot, formatYen, type PricedPlan } from "@/data/pricing";
import { bookingConfig } from "@/lib/booking/config";
import type { QuoteLine } from "@/lib/booking/types";

import type { Dictionary } from "./dictionaries/en";
import { useI18n } from "./I18nProvider";

type PlanText = { name: string; note?: string; includes: string[] };

/** Plan, photoshoot and error texts in the current language, looked up by id or error code. */
export function useCatalog() {
  const { t, f } = useI18n();
  return useMemo(() => {
    const plan = (id: string): PlanText => (t.plans.items as Record<string, PlanText>)[id] ?? { name: id, includes: [] };
    const price = (p: PricedPlan) =>
      p.maxPrice ? f(t.common.priceRange, { min: formatYen(p.price), max: formatYen(p.maxPrice) }) : formatYen(p.price);
    const photoshootName = (id: string) => {
      const shoot = findPhotoshoot(id);
      return shoot ? f(t.photoshoot.name, { minutes: shoot.minutes }) : id;
    };
    const lineName = (line: QuoteLine) => (line.kind === "plan" ? plan(line.id).name : photoshootName(line.id));
    /** Server messages are English; show the text for the error code instead. */
    const error = (e: unknown) => {
      const errors = t.booking.errors as Record<string, string>;
      const code = e instanceof ApiError ? e.code : "server_error";
      return f(errors[code] ?? errors.server_error, { max: bookingConfig.maxGuests });
    };
    return { plan, price, photoshootName, lineName, error };
  }, [t, f]);
}

export type Catalog = ReturnType<typeof useCatalog>;
export type { Dictionary };
