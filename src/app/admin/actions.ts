"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";

import { photoshoots, pricedPlans } from "@/data/pricing";
import { isLocale } from "@/i18n/config";
import type { ManualStatus } from "@/lib/admin/kimono";
import { kimonoStatusLabel } from "@/lib/admin/labels";
import { AdminError, type RefundChoice } from "@/lib/admin/service";
import { adminService, kimonoService, requireAdmin } from "@/lib/admin/session";
import { boundDatabase } from "@/lib/booking/server";
import type { BalanceMethod } from "@/lib/booking/types";
import { notifyBookingConfirmed, sendDueReminders } from "@/lib/email/notify";

/** What a form shows after it was sent: an error, or a short confirmation. */
export type ActionState = { error?: string; message?: string } | null;

const text = (form: FormData, key: string) => String(form.get(key) ?? "").trim();
const whole = (form: FormData, key: string) => {
  const value = text(form, key);
  return /^\d+$/.test(value) ? Number(value) : NaN;
};

/** Every action checks the signed-in user first: Server Actions can be called with a plain POST. */
async function run(work: () => Promise<string | void>): Promise<ActionState> {
  try {
    const message = (await work()) ?? undefined;
    refresh();
    return { message };
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    console.error("Admin action failed", error);
    return { error: "Có lỗi không mong muốn. Hãy thử lại." };
  }
}

export async function checkInAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().checkIn(await requireAdmin(), text(form, "id"), new Date());
    return "Đã ghi nhận khách đến.";
  });
}

export async function completeAction(_: ActionState, form: FormData) {
  return run(async () => {
    const balance = { amount: whole(form, "amount"), method: text(form, "method") as BalanceMethod };
    await adminService().complete(await requireAdmin(), text(form, "id"), balance, new Date());
    return "Đã hoàn tất lịch hẹn.";
  });
}

export async function noShowAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().markNoShow(await requireAdmin(), text(form, "id"), new Date());
    return "Đã ghi nhận khách không đến.";
  });
}

export async function reopenAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().reopen(await requireAdmin(), text(form, "id"), new Date());
    return "Đã mở lại lịch hẹn.";
  });
}

export async function notesAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().updateNotes(await requireAdmin(), text(form, "id"), text(form, "notes"), new Date());
    return "Đã lưu ghi chú.";
  });
}

export async function rescheduleAction(_: ActionState, form: FormData) {
  return run(async () => {
    const to = { date: text(form, "date"), time: text(form, "time") };
    await adminService().reschedule(await requireAdmin(), text(form, "id"), to, new Date());
    return `Đã chuyển sang ${to.date} ${to.time}.`;
  });
}

export async function cancelAction(_: ActionState, form: FormData) {
  return run(async () => {
    const refund = text(form, "refund") as RefundChoice;
    const booking = await adminService().cancel(
      await requireAdmin(),
      text(form, "id"),
      { reason: text(form, "reason"), refund: ["policy", "full", "none"].includes(refund) ? refund : "policy" },
      new Date(),
    );
    return booking.refund?.amount ? "Đã huỷ và hoàn tiền cọc." : "Đã huỷ lịch hẹn.";
  });
}

export async function remindersAction() {
  return run(async () => {
    await requireAdmin();
    const db = boundDatabase();
    if (!db) throw new AdminError("invalid_state", "Chưa kết nối cơ sở dữ liệu D1.");
    const sent = await sendDueReminders(db, new Date());
    return sent ? `Đã gửi ${sent} email nhắc lịch cho ngày mai.` : "Không còn khách nào cần nhắc cho ngày mai.";
  });
}

export async function capacityAction(_: ActionState, form: FormData) {
  return run(async () => {
    const scope = text(form, "scope");
    const rule = {
      date: text(form, "date"),
      time: scope === "slot" ? text(form, "time") : "*",
      capacity: text(form, "remove") === "1" ? null : whole(form, "capacity"),
      note: text(form, "note"),
    };
    await adminService().setCapacity(await requireAdmin(), rule, new Date());
    return rule.capacity === null ? "Đã xoá quy tắc." : "Đã lưu sức chứa.";
  });
}

export async function defaultCapacityAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().setDefaultCapacity(await requireAdmin(), whole(form, "capacity"), new Date());
    return "Đã lưu sức chứa mặc định.";
  });
}

export async function createBookingAction(_: ActionState, form: FormData): Promise<ActionState> {
  let id: string;
  try {
    const user = await requireAdmin();
    const items = pricedPlans
      .map((plan) => ({ planId: plan.id, quantity: whole(form, `plan:${plan.id}`) || 0 }))
      .filter((item) => item.quantity > 0);
    const photo = text(form, "photoshoot");
    const locale = text(form, "locale");
    const booking = await adminService().createBooking(
      user,
      {
        items,
        photoshootId: photoshoots.some((p) => p.id === photo) ? photo : null,
        date: text(form, "date"),
        time: text(form, "time"),
        contact: { name: text(form, "name"), email: text(form, "email"), phone: text(form, "phone"), notes: text(form, "notes") },
        locale: isLocale(locale) ? locale : "en",
        deposit:
          text(form, "deposit") === "received"
            ? { amount: whole(form, "depositAmount"), method: text(form, "depositMethod") as BalanceMethod }
            : null,
      },
      new Date(),
    );
    if (booking.contact.email) {
      await notifyBookingConfirmed(booking, { db: boundDatabase() }).catch((error) => console.error("Booking emails failed", error));
    }
    id = booking.id;
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    console.error("Admin booking failed", error);
    return { error: "Có lỗi không mong muốn. Hãy thử lại." };
  }
  redirect(`/admin/bookings/${id}`);
}

export async function resolvePaymentAction(_: ActionState, form: FormData) {
  return run(async () => {
    await adminService().resolvePaymentEvent(await requireAdmin(), text(form, "provider"), text(form, "eventId"), new Date());
    return "Đã đánh dấu là đã xử lý.";
  });
}

const kimonoInput = (form: FormData) => ({
  code: text(form, "code"),
  planId: text(form, "planId"),
  size: text(form, "size"),
  color: text(form, "color"),
  notes: text(form, "notes"),
});

export async function createKimonoAction(_: ActionState, form: FormData): Promise<ActionState> {
  let id: string;
  try {
    id = (await kimonoService().create(await requireAdmin(), kimonoInput(form), new Date())).id;
  } catch (error) {
    if (error instanceof AdminError) return { error: error.message };
    console.error("Adding a kimono failed", error);
    return { error: "Có lỗi không mong muốn. Hãy thử lại." };
  }
  redirect(`/admin/kimonos/${id}`);
}

export async function updateKimonoAction(_: ActionState, form: FormData) {
  return run(async () => {
    await kimonoService().update(await requireAdmin(), text(form, "id"), kimonoInput(form), new Date());
    return "Đã lưu.";
  });
}

export async function kimonoStatusAction(_: ActionState, form: FormData) {
  return run(async () => {
    const status = text(form, "status") as ManualStatus;
    await kimonoService().setStatus(await requireAdmin(), text(form, "id"), status, new Date());
    return `Đã chuyển sang "${kimonoStatusLabel[status] ?? status}".`;
  });
}

export async function markAllCleanedAction() {
  return run(async () => {
    const done = await kimonoService().markAllCleaned(await requireAdmin(), new Date());
    return done ? `Đã đưa ${done} bộ về trạng thái sẵn sàng.` : "Không có bộ nào đang giặt.";
  });
}

export async function assignKimonoAction(_: ActionState, form: FormData) {
  return run(async () => {
    const kimono = await kimonoService().assign(await requireAdmin(), text(form, "bookingId"), text(form, "kimonoId"), new Date());
    return `Đã gán bộ ${kimono.code}.`;
  });
}

export async function returnKimonoAction(_: ActionState, form: FormData) {
  return run(async () => {
    const to = text(form, "to") as "cleaning" | "available" | "repair";
    const kimono = await kimonoService().returnKimono(await requireAdmin(), text(form, "kimonoId"), to, new Date());
    return `Đã nhận lại bộ ${kimono.code}.`;
  });
}

export async function unassignKimonoAction(_: ActionState, form: FormData) {
  return run(async () => {
    const kimono = await kimonoService().unassign(await requireAdmin(), text(form, "kimonoId"), new Date());
    return `Đã bỏ gán bộ ${kimono.code}.`;
  });
}
