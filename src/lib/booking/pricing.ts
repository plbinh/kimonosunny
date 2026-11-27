import { findPhotoshoot, findPlan } from "@/data/pricing";

import { bookingConfig } from "./config";
import { BookingError } from "./errors";
import type { Quote, QuoteLine, Selection } from "./types";

export function depositFor(total: number) {
  const { depositRate, depositRounding } = bookingConfig;
  const deposit = Math.ceil((total * depositRate) / depositRounding) * depositRounding;
  return Math.min(deposit, total);
}

export function computeQuote(selection: Selection): Quote {
  const quantities = new Map<string, number>();
  for (const item of selection.items) {
    if (!Number.isInteger(item.quantity) || item.quantity < 0) {
      throw new BookingError("invalid_quantity", "Quantities must be whole numbers.");
    }
    if (!findPlan(item.planId)) {
      throw new BookingError("unknown_item", `Unknown plan: ${item.planId}`);
    }
    quantities.set(item.planId, (quantities.get(item.planId) ?? 0) + item.quantity);
  }

  const lines: QuoteLine[] = [];
  for (const [planId, quantity] of quantities) {
    if (quantity === 0) continue;
    const plan = findPlan(planId)!;
    lines.push({
      kind: "plan",
      id: plan.id,
      name: plan.name,
      quantity,
      unitPrice: plan.price,
      amount: plan.price * quantity,
      fromPrice: plan.maxPrice !== undefined,
    });
  }

  const guests = lines.reduce((sum, line) => sum + line.quantity, 0);
  if (guests === 0) {
    throw new BookingError("no_guests", "Choose at least one rental plan.");
  }
  if (guests > bookingConfig.maxGuests) {
    throw new BookingError(
      "too_many_guests",
      `Online booking is for up to ${bookingConfig.maxGuests} guests. Please contact us for larger groups.`,
    );
  }

  if (selection.photoshootId) {
    const shoot = findPhotoshoot(selection.photoshootId);
    if (!shoot) {
      throw new BookingError("unknown_item", `Unknown photoshoot: ${selection.photoshootId}`);
    }
    lines.push({
      kind: "photoshoot",
      id: shoot.id,
      name: shoot.name,
      quantity: 1,
      unitPrice: shoot.price,
      amount: shoot.price,
      fromPrice: false,
    });
  }

  const total = lines.reduce((sum, line) => sum + line.amount, 0);
  const deposit = depositFor(total);
  return {
    lines,
    guests,
    total,
    deposit,
    balance: total - deposit,
    depositRate: bookingConfig.depositRate,
    hasRangePrice: lines.some((line) => line.fromPrice),
  };
}
