import Link from "next/link";

import { ActionForm } from "@/components/admin/ActionForm";
import { Card, ghostButtonClass, NoAccess, Problem } from "@/components/admin/ui";
import { SITE_URL } from "@/data/contact";
import { formatYen } from "@/data/pricing";
import { stamp } from "@/lib/admin/format";
import { paymentOutcomeLabel } from "@/lib/admin/labels";
import { AdminError, type PaymentEventRow } from "@/lib/admin/service";
import { adminService, currentAdmin } from "@/lib/admin/session";

import { resolvePaymentAction } from "../actions";

const WEBHOOKS = [
  {
    name: "Stripe",
    env: "STRIPE_WEBHOOK_SECRET",
    path: "/api/payments/stripe/webhook",
    events: "payment_intent.succeeded, charge.refunded, charge.dispute.created",
  },
  {
    name: "PayPal",
    env: "PAYPAL_WEBHOOK_ID",
    path: "/api/payments/paypal/webhook",
    events: "PAYMENT.CAPTURE.COMPLETED, PAYMENT.CAPTURE.REFUNDED, PAYMENT.CAPTURE.REVERSED, CUSTOMER.DISPUTE.CREATED",
  },
];

/** What Stripe and PayPal reported, with the payments a person must sort out first. Owner only. */
export default async function PaymentsPage() {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  if (user.role !== "owner") return <Problem>Chỉ chủ tiệm mới xem được trang thanh toán.</Problem>;

  let events: PaymentEventRow[];
  try {
    events = await adminService().paymentEvents(user);
  } catch (error) {
    if (error instanceof AdminError) return <Problem>{error.message}</Problem>;
    throw error;
  }
  const open = events.filter((e) => e.needsAction && !e.resolvedAt);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Thanh toán</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Thông báo Stripe và PayPal gửi về. Khoản cần người xử lý (trả cọc 2 lần, khung giờ đã hết chỗ, khiếu nại) được đưa lên
          đầu và gửi email cho tiệm.
        </p>
      </div>

      <Card title={open.length ? `Cần xử lý (${open.length})` : "Cần xử lý"}>
        {open.length === 0 ? (
          <p className="text-sm text-ink-soft">Không có khoản nào cần xử lý.</p>
        ) : (
          <ul className="space-y-3">
            {open.map((event) => (
              <li key={`${event.provider}-${event.eventId}`} className="rounded-xl border border-vermilion/40 bg-white p-3">
                <EventLine event={event} />
                <ActionForm action={resolvePaymentAction} confirm="Đánh dấu khoản này đã xử lý xong?" className="mt-2">
                  <input type="hidden" name="provider" value={event.provider} />
                  <input type="hidden" name="eventId" value={event.eventId} />
                  <button className={`${ghostButtonClass} !py-1.5 text-xs`}>Đã xử lý xong</button>
                </ActionForm>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Gần đây">
        {events.length === 0 ? (
          <p className="text-sm text-ink-soft">Chưa nhận được thông báo nào từ Stripe hay PayPal.</p>
        ) : (
          <ul className="divide-y divide-line">
            {events
              .filter((e) => !(e.needsAction && !e.resolvedAt))
              .map((event) => (
                <li key={`${event.provider}-${event.eventId}`} className="py-2.5">
                  <EventLine event={event} />
                  {event.resolvedAt && (
                    <p className="mt-1 text-xs text-ink-soft">
                      Đã xử lý · {event.resolvedBy} · {stamp(event.resolvedAt)}
                    </p>
                  )}
                </li>
              ))}
          </ul>
        )}
      </Card>

      <Card title="Cài đặt webhook">
        <ul className="space-y-3 text-sm">
          {WEBHOOKS.map((hook) => {
            const ready = Boolean(process.env[hook.env]);
            return (
              <li key={hook.name}>
                <p className="font-semibold">
                  {hook.name}:{" "}
                  <span className={ready ? "text-emerald-700" : "text-vermilion"}>{ready ? "đã cấu hình" : `chưa cấu hình (thiếu ${hook.env})`}</span>
                </p>
                <p className="mt-0.5 break-all text-ink-soft">
                  Địa chỉ: <code>{SITE_URL + hook.path}</code>
                </p>
                <p className="text-xs break-words text-ink-soft">Sự kiện: {hook.events}</p>
              </li>
            );
          })}
        </ul>
      </Card>
    </div>
  );
}

function EventLine({ event }: { event: PaymentEventRow }) {
  const amount = typeof event.detail.amount === "number" ? formatYen(event.detail.amount) : null;
  return (
    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className="tabular-nums text-ink-soft">{stamp(event.receivedAt)}</span>
      <span className="font-medium">{paymentOutcomeLabel[event.outcome] ?? event.outcome}</span>
      {amount && <span className="tabular-nums">{amount}</span>}
      <span className="text-ink-soft">{event.provider === "stripe" ? "Stripe" : "PayPal"}</span>
      {event.bookingId && event.bookingReference && (
        <Link href={`/admin/bookings/${event.bookingId}`} className="font-mono text-xs underline">
          {event.bookingReference}
        </Link>
      )}
      {typeof event.detail.paymentReference === "string" && (
        <span className="font-mono text-xs break-all text-ink-soft">{event.detail.paymentReference}</span>
      )}
    </div>
  );
}
