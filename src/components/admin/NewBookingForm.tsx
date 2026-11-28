"use client";

import { useActionState, useMemo, useState } from "react";

import { createBookingAction } from "@/app/admin/actions";
import { formatYen, photoshoots, pricedPlans } from "@/data/pricing";
import { locales } from "@/i18n/config";
import { languageLabel } from "@/lib/admin/labels";
import { computeQuote } from "@/lib/booking/pricing";
import { slotTimes } from "@/lib/booking/time";

import { buttonClass, Card, inputClass, numberClass } from "./ui";

const GROUP_LABEL = { ladies: "Nữ", men: "Nam", kids: "Trẻ em" } as const;

/** Booking taken by phone or at the counter. Shows the price as the staff fills it in. */
export function NewBookingForm({ today, defaultDate }: { today: string; defaultDate: string }) {
  const [state, formAction, pending] = useActionState(createBookingAction, null);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [photo, setPhoto] = useState("");
  const [deposit, setDeposit] = useState<"none" | "received">("none");

  const quote = useMemo(() => {
    try {
      return computeQuote({
        items: Object.entries(quantities).map(([planId, quantity]) => ({ planId, quantity })),
        photoshootId: photo || null,
      });
    } catch {
      return null;
    }
  }, [quantities, photo]);

  return (
    <form action={formAction} className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <fieldset disabled={pending} className="contents">
        <div className="space-y-4">
          <Card title="Ngày giờ">
            <div className="grid grid-cols-2 gap-3">
              <label className="text-sm">
                Ngày
                <input type="date" name="date" min={today} defaultValue={defaultDate} required className={`${inputClass} mt-1`} />
              </label>
              <label className="text-sm">
                Giờ đến
                <select name="time" defaultValue="10:00" className={`${inputClass} mt-1`}>
                  {slotTimes().map((t) => (
                    <option key={t}>{t}</option>
                  ))}
                </select>
              </label>
            </div>
          </Card>

          <Card title="Gói thuê">
            <div className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
              {pricedPlans.map((plan) => (
                <label key={plan.id} className="flex items-center justify-between gap-3 text-sm">
                  <span>
                    {plan.name} <span className="text-xs text-ink-soft">· {GROUP_LABEL[plan.group]} · {formatYen(plan.price)}</span>
                  </span>
                  <input
                    name={`plan:${plan.id}`}
                    type="number"
                    min={0}
                    max={6}
                    value={quantities[plan.id] ?? 0}
                    onFocus={(e) => e.target.select()}
                    onChange={(e) => setQuantities((q) => ({ ...q, [plan.id]: Math.max(0, Number(e.target.value) || 0) }))}
                    className={`${numberClass} w-16 shrink-0`}
                  />
                </label>
              ))}
            </div>
            <label className="mt-4 block text-sm">
              Chụp ảnh
              <select name="photoshoot" value={photo} onChange={(e) => setPhoto(e.target.value)} className={`${inputClass} mt-1`}>
                <option value="">Không chụp</option>
                {photoshoots.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.minutes} phút · {formatYen(p.price)}
                  </option>
                ))}
              </select>
            </label>
          </Card>

          <Card title="Khách">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                Tên
                <input name="name" required className={`${inputClass} mt-1`} />
              </label>
              <label className="text-sm">
                Email (để gửi xác nhận)
                <input name="email" type="email" className={`${inputClass} mt-1`} />
              </label>
              <label className="text-sm">
                Điện thoại / WhatsApp
                <input name="phone" type="tel" className={`${inputClass} mt-1`} />
              </label>
              <label className="text-sm">
                Ngôn ngữ của email
                <select name="locale" defaultValue="en" className={`${inputClass} mt-1`}>
                  {locales.map((l) => (
                    <option key={l} value={l}>
                      {languageLabel[l]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm sm:col-span-2">
                Ghi chú của khách
                <textarea name="notes" rows={2} className={`${inputClass} mt-1`} />
              </label>
            </div>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Thanh toán">
            {quote ? (
              <dl className="space-y-1 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-soft">{quote.guests} khách · tổng</dt>
                  <dd className="font-semibold tabular-nums">{formatYen(quote.total)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Cọc gợi ý (30%)</dt>
                  <dd className="tabular-nums">{formatYen(quote.deposit)}</dd>
                </div>
              </dl>
            ) : (
              <p className="text-sm text-ink-soft">Chọn ít nhất một gói (tối đa 6 khách).</p>
            )}
            <fieldset className="mt-4 space-y-1.5 text-sm">
              <legend className="mb-1 font-semibold">Tiền cọc</legend>
              <label className="flex items-center gap-2">
                <input type="radio" name="deposit" value="none" checked={deposit === "none"} onChange={() => setDeposit("none")} /> Chưa thu
                cọc
              </label>
              <label className="flex items-center gap-2">
                <input type="radio" name="deposit" value="received" checked={deposit === "received"} onChange={() => setDeposit("received")} />{" "}
                Đã thu cọc
              </label>
            </fieldset>
            {deposit === "received" && (
              <div className="mt-2 grid grid-cols-2 gap-2">
                <input
                  name="depositAmount"
                  inputMode="numeric"
                  key={quote?.deposit ?? 0}
                  defaultValue={quote?.deposit ?? ""}
                  className={inputClass}
                  aria-label="Số tiền cọc (yên)"
                />
                <select name="depositMethod" defaultValue="cash" className={inputClass} aria-label="Cách thu cọc">
                  <option value="cash">Tiền mặt</option>
                  <option value="card">Thẻ</option>
                  <option value="other">Khác</option>
                </select>
              </div>
            )}
          </Card>
          <button className={`${buttonClass} w-full !py-3`}>{pending ? "Đang tạo…" : "Tạo lịch hẹn"}</button>
          {state?.error && (
            <p role="alert" className="rounded-lg bg-vermilion/10 px-3 py-2 text-sm text-vermilion">
              {state.error}
            </p>
          )}
          <p className="text-xs text-ink-soft">
            Lịch hẹn tạo tại tiệm được xác nhận ngay, không giới hạn 2 giờ báo trước, nhưng vẫn phải còn đủ chỗ trong khung giờ. Nếu
            có email, khách nhận email xác nhận bằng ngôn ngữ đã chọn.
          </p>
        </div>
      </fieldset>
    </form>
  );
}
