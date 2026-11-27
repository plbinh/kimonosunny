"use client";

import { useEffect, useState } from "react";

import { bookingConfig } from "@/lib/booking/config";
import { addDays } from "@/lib/booking/time";
import type { DayAvailability, DayStatus } from "@/lib/booking/types";

import { bookingApi } from "./api";
import { formatDateLong, formatMonth, mondayIndex, shiftMonth } from "./format";
import { StepTitle } from "./StepPlans";

type Props = {
  today: string;
  guests: number;
  date: string | null;
  time: string | null;
  allowedMonths: readonly number[] | null;
  onDate: (date: string) => void;
  onTime: (time: string) => void;
};

type Loaded<T> = { key: string; data?: T; error?: string };

function useAvailability<T>(key: string | null, load: () => Promise<T>) {
  const [state, setState] = useState<Loaded<T> | null>(null);
  useEffect(() => {
    if (!key) return;
    let active = true;
    load()
      .then((data) => active && setState({ key, data }))
      .catch((error: Error) => active && setState({ key, error: error.message }));
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const current = state?.key === key ? state : null;
  return { data: current?.data, error: current?.error, loading: Boolean(key) && !current };
}

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export function StepDateTime({ today, guests, date, time, allowedMonths, onDate, onTime }: Props) {
  const firstMonth = today.slice(0, 7);
  const lastMonth = addDays(today, bookingConfig.windowDays).slice(0, 7);
  const [month, setMonth] = useState(date?.slice(0, 7) ?? firstMonth);

  const monthQuery = useAvailability(`${month}|${guests}`, () => bookingApi.month(month, guests));
  const dayQuery = useAvailability(date ? `${date}|${guests}` : null, () => bookingApi.day(date!, guests));

  const seasonBlocked = (d: string) => allowedMonths !== null && !allowedMonths.includes(Number(d.slice(5, 7)));
  const days = monthQuery.data?.days ?? [];
  const leading = days.length ? mondayIndex(days[0].date) : 0;

  return (
    <div className="space-y-10">
      <StepTitle
        title="Pick a date and time"
        intro={`Times are in Japan time. Each slot fits ${bookingConfig.slotCapacity} guests, and we hold your place for ${bookingConfig.holdMinutes} minutes while you pay.`}
      />

      {allowedMonths && (
        <p className="rounded-2xl bg-paper-2 px-5 py-3 text-sm">
          Yukata is only rented from June to September, so other months are closed for this booking.
        </p>
      )}

      <div className="grid gap-10 xl:grid-cols-[1.1fr_1fr]">
        <section aria-label="Choose a date">
          <div className="mb-4 flex items-center justify-between">
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, -1))}
              disabled={month <= firstMonth}
              className="flex size-10 items-center justify-center rounded-full border border-line hover:border-ink disabled:opacity-30"
              aria-label="Previous month"
            >
              ←
            </button>
            <p className="font-display text-2xl" aria-live="polite">
              {formatMonth(month)}
            </p>
            <button
              type="button"
              onClick={() => setMonth(shiftMonth(month, 1))}
              disabled={month >= lastMonth}
              className="flex size-10 items-center justify-center rounded-full border border-line hover:border-ink disabled:opacity-30"
              aria-label="Next month"
            >
              →
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-ink-soft" aria-hidden>
            {WEEKDAYS.map((d) => (
              <span key={d} className="py-2">
                {d}
              </span>
            ))}
          </div>
          <div className={`grid grid-cols-7 gap-1 transition-opacity ${monthQuery.loading ? "opacity-40" : ""}`}>
            {Array.from({ length: leading }, (_, i) => (
              <span key={`blank-${i}`} />
            ))}
            {days.map(({ date: d, status }) => {
              const blocked = seasonBlocked(d);
              const open = (status === "available" || status === "limited") && !blocked;
              return (
                <DayButton
                  key={d}
                  date={d}
                  status={blocked ? "closed" : status}
                  open={open}
                  selected={d === date}
                  today={d === today}
                  onSelect={() => onDate(d)}
                />
              );
            })}
          </div>
          {monthQuery.error && <p className="mt-3 text-sm text-vermilion">{monthQuery.error}</p>}
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-ink-soft">
            <Legend dot="bg-gold" label="Available" />
            <Legend dot="bg-vermilion" label="Few times left" />
            <Legend dot="bg-line" label="Full or closed" />
          </div>
        </section>

        <section aria-label="Choose a time">
          {!date ? (
            <div className="flex h-full min-h-40 items-center justify-center rounded-2xl border border-dashed border-line p-6 text-center text-ink-soft">
              Choose a date to see the times.
            </div>
          ) : (
            <SlotPicker
              date={date}
              day={dayQuery.data}
              loading={dayQuery.loading}
              error={dayQuery.error}
              time={time}
              guests={guests}
              onTime={onTime}
            />
          )}
        </section>
      </div>
    </div>
  );
}

function DayButton({
  date,
  status,
  open,
  selected,
  today,
  onSelect,
}: {
  date: string;
  status: DayStatus;
  open: boolean;
  selected: boolean;
  today: boolean;
  onSelect: () => void;
}) {
  const label = `${formatDateLong(date)}, ${
    open ? (status === "limited" ? "few times left" : "available") : status === "full" ? "fully booked" : "not available"
  }`;
  return (
    <button
      type="button"
      disabled={!open}
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={label}
      className={`relative flex aspect-square flex-col items-center justify-center rounded-xl text-sm transition-colors duration-200 ${
        selected
          ? "bg-ink font-semibold text-paper"
          : open
            ? "hover:bg-paper-2"
            : "cursor-not-allowed text-ink-soft/40"
      } ${today && !selected ? "ring-1 ring-line" : ""}`}
    >
      <span className={status === "full" && !open ? "line-through" : ""}>{Number(date.slice(8))}</span>
      {open && (
        <span
          aria-hidden
          className={`absolute bottom-1.5 size-1 rounded-full ${
            selected ? "bg-paper" : status === "limited" ? "bg-vermilion" : "bg-gold"
          }`}
        />
      )}
    </button>
  );
}

function Legend({ dot, label }: { dot: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span className={`size-2 rounded-full ${dot}`} />
      {label}
    </span>
  );
}

function SlotPicker({
  date,
  day,
  loading,
  error,
  time,
  guests,
  onTime,
}: {
  date: string;
  day?: DayAvailability;
  loading: boolean;
  error?: string;
  time: string | null;
  guests: number;
  onTime: (time: string) => void;
}) {
  const groups = [
    { label: "Morning", slots: day?.slots.filter((s) => s.time < "12:00") ?? [] },
    { label: "Afternoon", slots: day?.slots.filter((s) => s.time >= "12:00") ?? [] },
  ];
  return (
    <div>
      <p className="font-display text-2xl">{formatDateLong(date)}</p>
      <p className="mt-1 text-sm text-ink-soft">
        For {guests} {guests === 1 ? "guest" : "guests"}
      </p>
      {error && <p className="mt-4 text-sm text-vermilion">{error}</p>}
      <div className={`mt-6 space-y-6 transition-opacity ${loading ? "opacity-40" : ""}`}>
        {groups.map((group) =>
          group.slots.length === 0 ? null : (
            <div key={group.label}>
              <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-ink-soft">{group.label}</p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {group.slots.map((slot) => {
                  const selected = slot.time === time;
                  return (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      aria-pressed={selected}
                      onClick={() => onTime(slot.time)}
                      className={`rounded-xl border px-2 py-3 text-center transition-colors duration-200 ${
                        selected
                          ? "border-ink bg-ink text-paper"
                          : slot.available
                            ? "border-line hover:border-ink"
                            : "cursor-not-allowed border-transparent bg-paper-2/60 text-ink-soft/40 line-through"
                      }`}
                    >
                      <span className="block font-semibold tabular-nums">{slot.time}</span>
                      <span className={`block text-[0.7rem] ${selected ? "text-paper/70" : "text-ink-soft"}`}>
                        {!slot.available
                          ? slot.reason === "past"
                            ? "Closed"
                            : "Full"
                          : slot.remaining <= 3
                            ? `${slot.remaining} left`
                            : "Open"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          ),
        )}
        {day && day.slots.every((s) => !s.available) && (
          <p className="text-sm text-ink-soft">No times left on this day for your group. Please pick another date.</p>
        )}
      </div>
    </div>
  );
}
