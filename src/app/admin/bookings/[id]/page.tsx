import Link from "next/link";

import { ActionForm } from "@/components/admin/ActionForm";
import { KimonoPhoto, planName } from "@/components/admin/kimono";
import { ReturnButtons } from "@/components/admin/ReturnButtons";
import { buttonClass, Card, Field, ghostButtonClass, inputClass, NoAccess, Problem, StatusBadge } from "@/components/admin/ui";
import { findPhotoshoot, formatYen } from "@/data/pricing";
import { dayTitle, stamp } from "@/lib/admin/format";
import { actorLabel, languageLabel, methodLabel, providerLabel, sizeLabel } from "@/lib/admin/labels";
import { AdminError } from "@/lib/admin/service";
import { adminService, currentAdmin, kimonoService } from "@/lib/admin/session";
import { policyRefund as refundByPolicy } from "@/lib/booking/cancellation";
import { slotTimes, tokyoToday } from "@/lib/booking/time";

import {
  assignKimonoAction,
  cancelAction,
  checkInAction,
  completeAction,
  noShowAction,
  notesAction,
  reopenAction,
  rescheduleAction,
  unassignKimonoAction,
} from "../../actions";

type Props = { params: Promise<{ id: string }> };

const ACTION_LABEL: Record<string, string> = {
  create: "Tạo lịch hẹn tại tiệm",
  check_in: "Ghi nhận khách đến",
  complete: "Hoàn tất",
  no_show: "Ghi nhận không đến",
  reopen: "Mở lại",
  notes: "Sửa ghi chú nội bộ",
  reschedule: "Đổi giờ",
  cancel: "Huỷ lịch hẹn",
  refund: "Hoàn tiền cọc",
  refund_failed: "Hoàn tiền cọc thất bại",
  provider_refund: "Cổng thanh toán báo đã hoàn tiền",
  dispute: "Khách khiếu nại thanh toán",
  payment_resolved: "Đánh dấu thanh toán đã xử lý",
};

function detailText(action: string, detail: Record<string, unknown>) {
  if (action === "reschedule") return `${detail.from} → ${detail.to}`;
  if (action === "complete") return `${formatYen(Number(detail.amount))} · ${methodLabel[detail.method as keyof typeof methodLabel] ?? ""}`;
  if (action === "cancel") return `${detail.reason ? `${detail.reason} · ` : ""}hoàn ${formatYen(Number(detail.refund))}`;
  if (action === "refund" || action === "provider_refund") return `${formatYen(Number(detail.amount))} · ${detail.reference}`;
  if (action === "dispute") return `${formatYen(Number(detail.amount))} · ${detail.reason}`;
  return "";
}

export default async function BookingPage({ params }: Props) {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  const { id } = await params;

  let data;
  try {
    const kimonos = kimonoService();
    const [record, lent, available] = await Promise.all([
      adminService().booking(id),
      kimonos.forBooking(id),
      kimonos.list({ status: "available" }),
    ]);
    data = { ...record, lent, available };
  } catch (error) {
    if (error instanceof AdminError) return <Problem>{error.message}</Problem>;
    throw error;
  }
  const { booking, log, lent, available } = data;
  const bookedPlans = new Set(booking.quote.lines.filter((l) => l.kind === "plan").map((l) => l.id));
  const canLend = booking.status === "confirmed" || booking.status === "checked_in";
  // Kimonos of the plans the guests booked come first in the list.
  const lendGroups = [
    { label: "Gói khách đã đặt", items: available.filter((k) => bookedPlans.has(k.planId)) },
    { label: "Gói khác", items: available.filter((k) => !bookedPlans.has(k.planId)) },
  ].filter((group) => group.items.length > 0);
  const now = new Date();
  const today = tokyoToday(now);
  const deposit = booking.payment?.amount ?? 0;
  const policyRefund = refundByPolicy(booking, now);
  const open = booking.status === "pending" || booking.status === "confirmed";
  const phoneDigits = booking.contact.phone.replace(/\D/g, "");

  return (
    <div className="space-y-6">
      <Link href={`/admin?date=${booking.date}`} className="text-sm text-ink-soft underline">
        ← Lịch ngày {booking.date}
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{booking.reference}</h1>
        <StatusBadge status={booking.status} />
        <span className="text-sm text-ink-soft">
          {booking.source === "admin" ? "Tạo tại tiệm" : "Đặt online"} · {stamp(booking.createdAt)}
        </span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card title="Lịch hẹn">
            <dl className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              <Field label="Ngày">
                <span className="capitalize">{dayTitle(booking.date)}</span>
              </Field>
              <Field label="Giờ đến">{booking.time}</Field>
              <Field label="Số khách">{booking.guests}</Field>
            </dl>
            {booking.status === "pending" && (
              <p className="mt-3 text-sm text-amber-800">Đang chờ khách trả cọc, giữ chỗ đến {stamp(booking.holdExpiresAt)}.</p>
            )}
          </Card>

          <Card title="Khách">
            <dl className="grid gap-4 sm:grid-cols-2">
              <Field label="Tên">{booking.contact.name}</Field>
              <Field label="Ngôn ngữ">{languageLabel[booking.locale]}</Field>
              <Field label="Email">
                {booking.contact.email ? (
                  <a href={`mailto:${booking.contact.email}`} className="underline">
                    {booking.contact.email}
                  </a>
                ) : (
                  "—"
                )}
              </Field>
              <Field label="Điện thoại">
                {booking.contact.phone ? (
                  <>
                    <a href={`tel:${booking.contact.phone.replace(/\s/g, "")}`} className="underline">
                      {booking.contact.phone}
                    </a>
                    {phoneDigits.length > 6 && (
                      <a href={`https://wa.me/${phoneDigits}`} target="_blank" rel="noopener noreferrer" className="ml-2 text-sm text-emerald-700 underline">
                        WhatsApp
                      </a>
                    )}
                  </>
                ) : (
                  "—"
                )}
              </Field>
            </dl>
            {booking.contact.notes && (
              <p className="mt-4 rounded-lg bg-paper-2 px-3 py-2 text-sm">
                <span className="text-ink-soft">Ghi chú của khách: </span>
                {booking.contact.notes}
              </p>
            )}
          </Card>

          <Card title="Gói và thanh toán">
            <ul className="space-y-1 text-sm">
              {booking.quote.lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-4">
                  <span>
                    {line.kind === "plan"
                      ? `${line.quantity} × ${line.name}`
                      : `Chụp ảnh ${findPhotoshoot(line.id)?.minutes ?? ""} phút`}
                    {line.fromPrice && " (giá từ)"}
                  </span>
                  <span className="tabular-nums">{formatYen(line.amount)}</span>
                </li>
              ))}
            </ul>
            <dl className="mt-3 space-y-1 border-t border-line pt-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-soft">Tổng</dt>
                <dd className="tabular-nums">{formatYen(booking.quote.total)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-soft">
                  Tiền cọc {booking.payment ? `· ${providerLabel[booking.payment.provider]}` : "· chưa thu"}
                </dt>
                <dd className="tabular-nums">{formatYen(deposit)}</dd>
              </div>
              {booking.payment && booking.payment.provider !== "manual" && (
                <p className="text-xs break-all text-ink-soft">
                  Mã thanh toán {booking.payment.reference} · {stamp(booking.payment.paidAt)}
                </p>
              )}
              {booking.status !== "cancelled" && (
                <div className="flex justify-between font-semibold">
                  <dt>{booking.balancePaid ? "Đã thu tại tiệm" : "Còn thu tại tiệm"}</dt>
                  <dd className="tabular-nums">
                    {booking.balancePaid
                      ? `${formatYen(booking.balancePaid.amount)} · ${methodLabel[booking.balancePaid.method]}`
                      : formatYen(booking.quote.total - deposit)}
                  </dd>
                </div>
              )}
              {booking.refund && (
                <div className="flex justify-between text-vermilion">
                  <dt>Hoàn cọc</dt>
                  <dd className="tabular-nums">
                    {formatYen(booking.refund.amount)}
                    {booking.refund.amount > 0 && !booking.refund.reference && " · chưa hoàn được, cần hoàn thủ công"}
                  </dd>
                </div>
              )}
            </dl>
            {booking.cancelReason && <p className="mt-2 text-sm text-ink-soft">Lý do huỷ: {booking.cancelReason}</p>}
          </Card>

          {(canLend || lent.length > 0) && (
            <Card title={`Kimono (${lent.length}/${booking.guests} khách)`}>
              {lent.length > 0 && (
                <ul className="mb-3 space-y-3">
                  {lent.map((kimono) => (
                    <li key={kimono.id} className="flex gap-3">
                      <KimonoPhoto kimono={kimono} size={56} />
                      <div className="min-w-0 flex-1 text-sm">
                        <Link href={`/admin/kimonos/${kimono.id}`} className="font-mono font-semibold underline">
                          {kimono.code}
                        </Link>
                        <span className="text-ink-soft">
                          {" "}
                          · {planName(kimono.planId)} · {sizeLabel(kimono.size)}
                          {kimono.color && ` · ${kimono.color}`}
                        </span>
                        {kimono.returnedAt ? (
                          <p className="text-xs text-ink-soft">Đã trả lúc {stamp(kimono.returnedAt)}</p>
                        ) : (
                          <div className="mt-1.5 flex flex-wrap items-center gap-3">
                            <ReturnButtons kimonoId={kimono.id} />
                            <ActionForm action={unassignKimonoAction} confirm={`Bỏ gán bộ ${kimono.code}?`}>
                              <input type="hidden" name="kimonoId" value={kimono.id} />
                              <button className="text-xs text-ink-soft underline">Bỏ gán</button>
                            </ActionForm>
                          </div>
                        )}
                      </div>
                    </li>
                  ))}
                </ul>
              )}
              {canLend &&
                (available.length === 0 ? (
                  <p className="text-sm text-ink-soft">
                    Không còn bộ nào sẵn sàng. <Link href="/admin/kimonos" className="underline">Xem kho</Link>
                  </p>
                ) : (
                  <ActionForm action={assignKimonoAction} className="flex flex-wrap gap-2">
                    <input type="hidden" name="bookingId" value={booking.id} />
                    <select name="kimonoId" required defaultValue="" className={`${inputClass} min-w-0 flex-1`} aria-label="Bộ kimono">
                      <option value="" disabled>
                        Chọn bộ để gán cho khách
                      </option>
                      {lendGroups.map((group) => (
                        <optgroup key={group.label} label={group.label}>
                          {group.items.map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.code} · {planName(k.planId)} · {sizeLabel(k.size)}
                              {k.color ? ` · ${k.color}` : ""}
                            </option>
                          ))}
                        </optgroup>
                      ))}
                    </select>
                    <button className={ghostButtonClass}>Gán</button>
                  </ActionForm>
                ))}
            </Card>
          )}

          <Card title="Ghi chú nội bộ">
            <ActionForm action={notesAction}>
              <input type="hidden" name="id" value={booking.id} />
              <textarea
                name="notes"
                defaultValue={booking.internalNotes ?? ""}
                rows={3}
                maxLength={2000}
                placeholder="Chỉ nhân viên thấy, ví dụ: size, màu khách thích, đã gọi xác nhận…"
                className={inputClass}
              />
              <button className={`${ghostButtonClass} mt-2`}>Lưu ghi chú</button>
            </ActionForm>
          </Card>

          <Card title="Nhật ký">
            {log.length === 0 ? (
              <p className="text-sm text-ink-soft">Chưa có thao tác nào.</p>
            ) : (
              <ol className="space-y-2 text-sm">
                {log.map((entry, i) => (
                  <li key={i} className="flex flex-wrap gap-x-2">
                    <span className="tabular-nums text-ink-soft">{stamp(entry.at)}</span>
                    <span className="font-medium">{ACTION_LABEL[entry.action] ?? entry.action}</span>
                    <span className="text-ink-soft">{detailText(entry.action, entry.detail)}</span>
                    <span className="text-ink-soft">· {actorLabel(entry.actor)}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Tại quầy">
            <div className="space-y-3">
              {booking.status === "confirmed" && (
                <ActionForm action={checkInAction}>
                  <input type="hidden" name="id" value={booking.id} />
                  <button className={`${buttonClass} w-full`}>Khách đã đến</button>
                </ActionForm>
              )}
              {(booking.status === "confirmed" || booking.status === "checked_in") && (
                <ActionForm action={completeAction} className="rounded-xl bg-paper-2 p-3">
                  <input type="hidden" name="id" value={booking.id} />
                  <p className="mb-2 text-sm font-semibold">Hoàn tất, thu phần còn lại</p>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      name="amount"
                      inputMode="numeric"
                      defaultValue={booking.quote.total - deposit}
                      className={inputClass}
                      aria-label="Số tiền đã thu (yên)"
                    />
                    <select name="method" defaultValue="cash" className={inputClass} aria-label="Cách thu">
                      <option value="cash">Tiền mặt</option>
                      <option value="card">Thẻ</option>
                      <option value="other">Khác</option>
                    </select>
                  </div>
                  <button className={`${ghostButtonClass} mt-2 w-full`}>Hoàn tất</button>
                </ActionForm>
              )}
              {booking.status === "confirmed" && (
                <ActionForm action={noShowAction} confirm="Ghi nhận khách không đến?">
                  <input type="hidden" name="id" value={booking.id} />
                  <button className={`${ghostButtonClass} w-full`}>Khách không đến</button>
                </ActionForm>
              )}
              {(booking.status === "checked_in" || booking.status === "completed" || booking.status === "no_show") && (
                <ActionForm action={reopenAction} confirm="Đưa lịch hẹn về trạng thái đã xác nhận?">
                  <input type="hidden" name="id" value={booking.id} />
                  <button className={`${ghostButtonClass} w-full`}>Mở lại (bấm nhầm)</button>
                </ActionForm>
              )}
              {(booking.status === "cancelled" || booking.status === "pending") && (
                <p className="text-sm text-ink-soft">Không có thao tác tại quầy cho trạng thái này.</p>
              )}
            </div>
          </Card>

          {open && (
            <Card title="Đổi giờ">
              <ActionForm action={rescheduleAction}>
                <input type="hidden" name="id" value={booking.id} />
                <div className="grid grid-cols-2 gap-2">
                  <input type="date" name="date" defaultValue={booking.date} min={today} className={inputClass} aria-label="Ngày mới" />
                  <select name="time" defaultValue={booking.time} className={inputClass} aria-label="Giờ mới">
                    {slotTimes().map((t) => (
                      <option key={t}>{t}</option>
                    ))}
                  </select>
                </div>
                <button className={`${ghostButtonClass} mt-2 w-full`}>Chuyển lịch hẹn</button>
              </ActionForm>
            </Card>
          )}

          {booking.status !== "cancelled" && booking.status !== "completed" && (
            <Card title="Huỷ lịch hẹn">
              {user.role !== "owner" ? (
                <p className="text-sm text-ink-soft">Chỉ chủ tiệm mới huỷ được lịch hẹn và hoàn cọc.</p>
              ) : (
                <ActionForm action={cancelAction} confirm={`Huỷ lịch hẹn ${booking.reference}? Không thể hoàn tác.`}>
                  <input type="hidden" name="id" value={booking.id} />
                  <input name="reason" placeholder="Lý do huỷ" className={inputClass} aria-label="Lý do huỷ" />
                  <fieldset className="mt-3 space-y-1.5 text-sm">
                    <legend className="mb-1 font-semibold">Tiền cọc ({formatYen(deposit)})</legend>
                    <label className="flex items-center gap-2">
                      <input type="radio" name="refund" value="policy" defaultChecked /> Theo chính sách: hoàn {formatYen(policyRefund)}
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="radio" name="refund" value="full" /> Hoàn toàn bộ
                    </label>
                    <label className="flex items-center gap-2">
                      <input type="radio" name="refund" value="none" /> Không hoàn
                    </label>
                  </fieldset>
                  <p className="mt-2 text-xs text-ink-soft">Chính sách: huỷ trước ngày đến từ 3 ngày trở lên thì hoàn toàn bộ cọc.</p>
                  <button className={`${ghostButtonClass} mt-3 w-full border-vermilion text-vermilion`}>Huỷ lịch hẹn</button>
                </ActionForm>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
