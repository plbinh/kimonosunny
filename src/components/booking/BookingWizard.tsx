"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { useLenis } from "@/components/SmoothScroll";
import { findPhotoshoot, findPlan, formatYen } from "@/data/pricing";
import { useCatalog } from "@/i18n/catalog";
import { useI18n } from "@/i18n/I18nProvider";
import { useBeforeLocaleSwitch } from "@/i18n/switch";
import { bookingConfig } from "@/lib/booking/config";
import { computeQuote } from "@/lib/booking/pricing";
import { addDays, tokyoToday } from "@/lib/booking/time";
import type { Contact, PublicBooking, Quote } from "@/lib/booking/types";
import type { PaymentClientConfig } from "@/lib/payments/config";
import { gsap, MOTION_OK, useGSAP } from "@/lib/gsap";

import { ApiError, bookingApi } from "./api";
import { OrderSummary } from "./OrderSummary";
import { Spinner } from "./PaymentParts";
import { StepDateTime } from "./StepDateTime";
import { StepDetails } from "./StepDetails";
import { StepPayment } from "./StepPayment";
import { StepPlans } from "./StepPlans";

const DETAILS_FORM = "booking-details";

/** A booking in progress, carried over when the guest switches language. */
const DRAFT_KEY = "sunny:booking-draft";

type Draft = {
  step: number;
  quantities: Record<string, number>;
  photoshootId: string | null;
  date: string | null;
  time: string | null;
  contact: Contact;
  agreed: boolean;
  booking: PublicBooking | null;
};

function readDraft(): Draft | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(DRAFT_KEY);
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}

function seasonalMonths(quantities: Record<string, number>) {
  let allowed: number[] | null = null;
  for (const [id, qty] of Object.entries(quantities)) {
    const months = qty > 0 ? findPlan(id)?.seasonalMonths : undefined;
    if (!months) continue;
    allowed = allowed ? allowed.filter((m) => months.includes(m)) : [...months];
  }
  return allowed;
}

function monthsInWindow(today: string) {
  const months = new Set<number>();
  for (let d = 0; d <= bookingConfig.windowDays; d += 1) months.add(Number(addDays(today, d).slice(5, 7)));
  return [...months];
}

function inSeason(seasonal: readonly number[] | undefined, bookable: number[]) {
  return !seasonal || bookable.some((m) => seasonal.includes(m));
}

function safeQuote(quantities: Record<string, number>, photoshootId: string | null): Quote | null {
  try {
    return computeQuote({
      items: Object.entries(quantities).map(([planId, quantity]) => ({ planId, quantity })),
      photoshootId,
    });
  } catch {
    return null;
  }
}

export function BookingWizard({ payments }: { payments: PaymentClientConfig }) {
  const params = useSearchParams();
  const router = useRouter();
  const lenis = useLenis();
  const panel = useRef<HTMLDivElement>(null);
  const { locale, t, f } = useI18n();
  const catalog = useCatalog();

  const [draft] = useState(readDraft);
  const [today] = useState(() => tokyoToday(new Date()));
  const bookableMonths = useMemo(() => monthsInWindow(today), [today]);
  const [step, setStep] = useState(() => (draft && (draft.step < 3 || draft.booking) ? draft.step : 0));
  const [quantities, setQuantities] = useState<Record<string, number>>(() => {
    if (draft) return draft.quantities;
    const plan = findPlan(params.get("plan") ?? "");
    return plan && inSeason(plan.seasonalMonths, monthsInWindow(today)) ? { [plan.id]: 1 } : {};
  });
  const [seasonNotice] = useState(() => {
    const plan = findPlan(params.get("plan") ?? "");
    return plan && !inSeason(plan.seasonalMonths, monthsInWindow(today))
      ? f(t.booking.seasonNotice, { plan: catalog.plan(plan.id).name })
      : null;
  });
  const [photoshootId, setPhotoshootId] = useState<string | null>(() => {
    if (draft) return draft.photoshootId;
    const photo = params.get("photo");
    return photo && findPhotoshoot(photo) ? photo : null;
  });
  const [date, setDate] = useState<string | null>(draft?.date ?? null);
  const [time, setTime] = useState<string | null>(draft?.time ?? null);
  const [contact, setContact] = useState<Contact>(() => {
    if (draft) return draft.contact;
    const look = params.get("look")?.slice(0, 60);
    return { name: "", email: "", phone: "", notes: look ? f(t.booking.lookNote, { look }) : "" };
  });
  const [agreed, setAgreed] = useState(draft?.agreed ?? false);
  const [booking, setBooking] = useState<PublicBooking | null>(draft?.booking ?? null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [slotNotice, setSlotNotice] = useState<string | null>(null);

  const quote = useMemo(() => safeQuote(quantities, photoshootId), [quantities, photoshootId]);
  const allowedMonths = useMemo(() => seasonalMonths(quantities), [quantities]);
  const guests = quote?.guests ?? 0;

  // The draft is only for the page that follows a language switch.
  useEffect(() => {
    window.sessionStorage.removeItem(DRAFT_KEY);
  }, []);

  useBeforeLocaleSwitch(() => {
    const current: Draft = { step, quantities, photoshootId, date, time, contact, agreed, booking };
    try {
      window.sessionStorage.setItem(DRAFT_KEY, JSON.stringify(current));
    } catch {
      // Storage can be unavailable (private mode); the guest then starts again.
    }
  });

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add(MOTION_OK, () => {
        gsap.fromTo(panel.current, { autoAlpha: 0, y: 28 }, { autoAlpha: 1, y: 0, duration: 0.7, ease: "expo.out" });
      });
    },
    { dependencies: [step] },
  );

  const goTo = (next: number) => {
    if (next < 3) setBooking(null);
    setStep(next);
    if (lenis.current) lenis.current.scrollTo(0, { duration: 0.8 });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const changeQuantity = (planId: string, quantity: number) => {
    const next = { ...quantities, [planId]: quantity };
    setQuantities(next);
    setTime(null);
    const months = seasonalMonths(next);
    if (date && months && !months.includes(Number(date.slice(5, 7)))) setDate(null);
  };

  const submitDetails = async () => {
    if (!quote || !date || !time) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const created = await bookingApi.create({
        items: quote.lines.filter((l) => l.kind === "plan").map((l) => ({ planId: l.id, quantity: l.quantity })),
        photoshootId,
        date,
        time,
        contact,
        locale,
      });
      setBooking(created);
      setSlotNotice(null);
      goTo(3);
    } catch (error) {
      if (error instanceof ApiError && ["slot_full", "slot_unavailable"].includes(error.code)) {
        setTime(null);
        setSlotNotice(catalog.error(error));
        goTo(1);
      } else {
        setSubmitError(catalog.error(error));
      }
    } finally {
      setSubmitting(false);
    }
  };

  const onPaid = (paid: PublicBooking) => router.push(`/${locale}/book/confirmation?id=${paid.id}`);

  const canContinue = step === 0 ? quote !== null : step === 1 ? Boolean(date && time) : true;
  const primaryLabel = t.booking.next[step];

  return (
    <div className="mx-auto max-w-[1280px] px-5 pt-28 pb-10 md:px-10 lg:pb-24">
      <Progress steps={t.booking.steps} label={t.booking.stepsLabel} step={step} onJump={(i) => i < step && goTo(i)} />

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <div>
          <div ref={panel}>
            {step === 0 && seasonNotice && (
              <p role="status" className="mb-8 rounded-2xl bg-paper-2 px-5 py-4 text-sm">
                {seasonNotice}
              </p>
            )}
            {step === 0 && (
              <StepPlans
                quantities={quantities}
                photoshootId={photoshootId}
                guests={guests}
                isBookable={(planId) => inSeason(findPlan(planId)?.seasonalMonths, bookableMonths)}
                onQuantity={changeQuantity}
                onPhotoshoot={setPhotoshootId}
              />
            )}
            {step === 1 && (
              <>
                {slotNotice && (
                  <p role="alert" className="mb-8 rounded-2xl border border-vermilion/40 bg-vermilion/5 px-5 py-4 text-sm text-vermilion">
                    {slotNotice}
                  </p>
                )}
                <StepDateTime
                  today={today}
                  guests={guests}
                  date={date}
                  time={time}
                  allowedMonths={allowedMonths}
                  onDate={(d) => {
                    setDate(d);
                    setTime(null);
                  }}
                  onTime={setTime}
                />
              </>
            )}
            {step === 2 && (
              <StepDetails
                formId={DETAILS_FORM}
                contact={contact}
                agreed={agreed}
                error={submitError}
                onChange={setContact}
                onAgree={setAgreed}
                onSubmit={submitDetails}
              />
            )}
            {step === 3 && booking && <StepPayment booking={booking} payments={payments} onPaid={onPaid} />}
          </div>

          <div className="mt-10 lg:hidden">
            <OrderSummary quote={quote} date={date} time={time} reference={booking?.reference} />
          </div>

          <div className="sticky bottom-0 z-30 -mx-5 mt-10 border-t border-line bg-paper/95 px-5 py-4 backdrop-blur md:-mx-10 md:px-10 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <div className="flex items-center justify-between gap-4">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className="rounded-full px-4 py-3 text-sm font-semibold underline decoration-line underline-offset-8 hover:decoration-ink"
                >
                  {t.booking.back}
                </button>
              ) : (
                <span />
              )}
              {step < 3 && (
                <div className="flex items-center gap-4">
                  {quote && (
                    <p className="hidden text-right text-xs leading-tight text-ink-soft sm:block lg:hidden">
                      {t.booking.deposit}
                      <span className="block font-display text-xl text-ink">{formatYen(quote.deposit)}</span>
                    </p>
                  )}
                  {/*
                    The "next" and "submit" buttons must be different elements. If one button turned into the
                    details form's submit button, the click that opens the details step would submit that form
                    and show every error before the guest has typed anything.
                  */}
                  <button
                    key={step === 2 ? "submit-details" : "next-step"}
                    type={step === 2 ? "submit" : "button"}
                    form={step === 2 ? DETAILS_FORM : undefined}
                    onClick={step === 2 ? undefined : () => canContinue && goTo(step + 1)}
                    disabled={!canContinue || submitting}
                    className="flex items-center gap-3 rounded-full bg-ink px-6 py-3.5 text-sm font-semibold text-paper transition-colors duration-300 hover:bg-vermilion disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-ink sm:px-8"
                  >
                    {submitting && <Spinner />}
                    {submitting ? t.booking.holding : primaryLabel}
                    {!submitting && <span aria-hidden>→</span>}
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-28">
            <OrderSummary quote={quote} date={date} time={time} reference={booking?.reference} />
          </div>
        </aside>
      </div>
    </div>
  );
}

function Progress({
  steps,
  label: navLabel,
  step,
  onJump,
}: {
  steps: string[];
  label: string;
  step: number;
  onJump: (index: number) => void;
}) {
  return (
    <nav aria-label={navLabel}>
      <ol className="grid grid-cols-4 gap-2">
        {steps.map((label, i) => {
          const state = i < step ? "done" : i === step ? "current" : "todo";
          return (
            <li key={label}>
              <button
                type="button"
                onClick={() => onJump(i)}
                disabled={state !== "done"}
                aria-current={state === "current" ? "step" : undefined}
                className="group w-full text-left disabled:cursor-default"
              >
                <span className="block h-1 overflow-hidden rounded-full bg-line">
                  <span
                    className={`block h-full origin-left bg-ink transition-transform duration-700 ease-out-expo ${
                      state === "todo" ? "scale-x-0" : "scale-x-100"
                    }`}
                  />
                </span>
                <span
                  className={`mt-3 block text-xs font-semibold sm:text-sm ${
                    state === "todo" ? "text-ink-soft/60" : "text-ink"
                  } ${state === "done" ? "group-hover:underline" : ""}`}
                >
                  <span className="mr-1.5 hidden font-display text-base sm:inline">0{i + 1}</span>
                  {label}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
