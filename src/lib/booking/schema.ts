import { z } from "zod";

import { defaultLocale, locales } from "@/i18n/config";

import { bookingConfig } from "./config";

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the YYYY-MM-DD format.");

export const bookingRequestSchema = z.object({
  items: z
    .array(z.object({ planId: z.string().min(1).max(40), quantity: z.number().int().min(0).max(bookingConfig.maxGuests) }))
    .min(1)
    .max(20),
  photoshootId: z.string().max(40).nullish(),
  date,
  time: z.string().regex(/^\d{2}:\d{2}$/),
  contact: z.object({
    name: z.string().trim().min(2, "Please enter your full name.").max(80),
    email: z.email("Please enter a valid email address.").max(120),
    phone: z
      .string()
      .trim()
      .min(6, "Please enter a phone or WhatsApp number.")
      .max(30)
      .regex(/^[+\d][\d\s()-]+$/, "Use digits, spaces, +, - or brackets only."),
    notes: z.string().trim().max(500).default(""),
  }),
  locale: z.enum(locales).default(defaultLocale),
});

export const bookingIdSchema = z.object({ bookingId: z.uuid() });

export const availabilityQuerySchema = z.union([
  z.object({ date, guests: z.coerce.number().int().min(1).max(bookingConfig.maxGuests) }),
  z.object({
    month: z.string().regex(/^\d{4}-\d{2}$/),
    guests: z.coerce.number().int().min(1).max(bookingConfig.maxGuests),
  }),
]);

/** The secret from a guest's change-or-cancel link. The manage service checks its form, so a bad link reads "link_invalid". */
export const manageTokenSchema = z.object({ token: z.string().max(200) });

export const manageRescheduleSchema = manageTokenSchema.extend({ date, time: z.string().regex(/^\d{2}:\d{2}$/) });
