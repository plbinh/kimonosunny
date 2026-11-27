"use client";

import { useState, type FormEvent } from "react";

import { bookingConfig } from "@/lib/booking/config";
import type { Contact } from "@/lib/booking/types";

import { StepTitle } from "./StepPlans";

type Props = {
  formId: string;
  contact: Contact;
  agreed: boolean;
  error: string | null;
  onChange: (contact: Contact) => void;
  onAgree: (agreed: boolean) => void;
  onSubmit: () => void;
};

type Errors = Partial<Record<keyof Contact | "agreed", string>>;

function validate(contact: Contact, agreed: boolean): Errors {
  const errors: Errors = {};
  if (contact.name.trim().length < 2) errors.name = "Please enter your full name.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email.trim())) errors.email = "Please enter a valid email address.";
  if (!/^[+\d][\d\s()-]{5,}$/.test(contact.phone.trim())) errors.phone = "Please enter a phone or WhatsApp number.";
  if (!agreed) errors.agreed = "Please accept the deposit and cancellation policy.";
  return errors;
}

export function StepDetails({ formId, contact, agreed, error, onChange, onAgree, onSubmit }: Props) {
  const [errors, setErrors] = useState<Errors>({});
  const [touched, setTouched] = useState(false);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const next = validate(contact, agreed);
    setErrors(next);
    setTouched(true);
    if (Object.keys(next).length === 0) onSubmit();
    else document.getElementById(`field-${Object.keys(next)[0]}`)?.focus();
  };

  const update = (field: keyof Contact, value: string) => {
    const next = { ...contact, [field]: value };
    onChange(next);
    if (touched) setErrors(validate(next, agreed));
  };

  return (
    <form id={formId} onSubmit={submit} noValidate className="space-y-10">
      <StepTitle title="Your details" intro="We send your confirmation here, and contact you on WhatsApp or by phone if anything changes." />

      <div className="grid gap-6 sm:grid-cols-2">
        <Field id="name" label="Full name" error={errors.name} className="sm:col-span-2">
          <input
            id="field-name"
            autoComplete="name"
            value={contact.name}
            onChange={(e) => update("name", e.target.value)}
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? "error-name" : undefined}
            className={inputClass}
          />
        </Field>
        <Field id="email" label="Email" error={errors.email}>
          <input
            id="field-email"
            type="email"
            autoComplete="email"
            inputMode="email"
            value={contact.email}
            onChange={(e) => update("email", e.target.value)}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "error-email" : undefined}
            className={inputClass}
          />
        </Field>
        <Field id="phone" label="Phone or WhatsApp" hint="Include your country code, e.g. +84 or +81." error={errors.phone}>
          <input
            id="field-phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            value={contact.phone}
            onChange={(e) => update("phone", e.target.value)}
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? "error-phone" : "hint-phone"}
            className={inputClass}
          />
        </Field>
        <Field id="notes" label="Notes (optional)" hint="Height, hair length, a design you liked, or anything we should know." className="sm:col-span-2">
          <textarea
            id="field-notes"
            rows={3}
            maxLength={500}
            value={contact.notes}
            onChange={(e) => update("notes", e.target.value)}
            aria-describedby="hint-notes"
            className={`${inputClass} resize-y`}
          />
        </Field>
      </div>

      <div className="rounded-2xl bg-paper-2 p-5 text-sm leading-relaxed sm:p-6">
        <p className="font-semibold">Deposit and cancellation</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-ink-soft">
          <li>
            You pay {Math.round(bookingConfig.depositRate * 100)}% of your plan prices now to confirm the booking. The rest is
            paid in store.
          </li>
          <li>Cancel or change up to 3 days before your visit for a full refund of the deposit.</li>
          <li>Within 3 days of your visit, or if you do not come, the deposit is not refunded.</li>
        </ul>
        <label className="mt-4 flex cursor-pointer items-start gap-3">
          <input
            id="field-agreed"
            type="checkbox"
            checked={agreed}
            onChange={(e) => {
              onAgree(e.target.checked);
              if (touched) setErrors(validate(contact, e.target.checked));
            }}
            aria-invalid={Boolean(errors.agreed)}
            aria-describedby={errors.agreed ? "error-agreed" : undefined}
            className="mt-0.5 size-5 accent-ink"
          />
          <span>I accept the deposit and cancellation policy.</span>
        </label>
        {errors.agreed && (
          <p id="error-agreed" className="mt-2 text-vermilion">
            {errors.agreed}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="rounded-2xl border border-vermilion/40 bg-vermilion/5 px-5 py-4 text-sm text-vermilion">
          {error}
        </p>
      )}
    </form>
  );
}

const inputClass =
  "w-full rounded-xl border border-line bg-white/70 px-4 py-3.5 text-base outline-none transition-colors focus:border-ink focus:bg-white aria-[invalid=true]:border-vermilion";

function Field({
  id,
  label,
  hint,
  error,
  className = "",
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  error?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <label htmlFor={`field-${id}`} className="mb-2 block text-sm font-semibold">
        {label}
      </label>
      {children}
      {error ? (
        <p id={`error-${id}`} className="mt-2 text-sm text-vermilion">
          {error}
        </p>
      ) : (
        hint && (
          <p id={`hint-${id}`} className="mt-2 text-xs text-ink-soft">
            {hint}
          </p>
        )
      )}
    </div>
  );
}
