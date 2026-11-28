import { ActionForm } from "@/components/admin/ActionForm";
import { buttonClass, Card, ghostButtonClass, inputClass, NoAccess, numberClass, Problem } from "@/components/admin/ui";
import { dayTitle } from "@/lib/admin/format";
import { adminService, currentAdmin } from "@/lib/admin/session";
import { bookingConfig } from "@/lib/booking/config";
import { slotTimes, tokyoToday } from "@/lib/booking/time";

import { capacityAction, defaultCapacityAction } from "../actions";

/** How many guests the shop takes per 30-minute slot, and the days or slots it closes. */
export default async function AvailabilityPage() {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  const today = tokyoToday(new Date());

  let settings;
  try {
    settings = await adminService().capacitySettings(today);
  } catch (error) {
    return <Problem>{(error as Error).message}</Problem>;
  }
  const owner = user.role === "owner";

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Sức chứa</h1>
        <p className="mt-1 text-sm text-ink-soft">
          Số khách tối đa trong mỗi khung 30 phút. Khách đặt online chỉ thấy những khung còn đủ chỗ.
          {!owner && " Chỉ chủ tiệm mới thay đổi được."}
        </p>
      </div>

      <Card title="Sức chứa mặc định">
        {owner ? (
          <ActionForm action={defaultCapacityAction} className="flex flex-wrap items-end gap-2">
            <label className="text-sm">
              Khách mỗi khung giờ
              <input
                name="capacity"
                inputMode="numeric"
                defaultValue={settings.defaultCapacity}
                className={`${numberClass} mt-1 block w-28`}
              />
            </label>
            <button className={buttonClass}>Lưu</button>
          </ActionForm>
        ) : (
          <p className="text-2xl font-bold">{settings.defaultCapacity} khách / khung giờ</p>
        )}
        <p className="mt-2 text-xs text-ink-soft">
          Ngày {bookingConfig.closedDates.join(", ")} (tháng-ngày) luôn nghỉ. Giờ nhận khách từ {bookingConfig.firstSlot} đến{" "}
          {bookingConfig.lastSlot}.
        </p>
      </Card>

      {owner && (
        <Card title="Đóng hoặc đổi sức chứa một ngày, một khung giờ">
          <ActionForm action={capacityAction} className="grid gap-3 md:grid-cols-[10rem_12rem_8rem_1fr_auto] md:items-end">
            <label className="text-sm">
              Ngày
              <input type="date" name="date" min={today} defaultValue={today} required className={`${inputClass} mt-1`} />
            </label>
            <label className="text-sm">
              Áp dụng cho
              <select name="scope" defaultValue="day" className={`${inputClass} mt-1`}>
                <option value="day">Cả ngày</option>
                <option value="slot">Một khung giờ</option>
              </select>
            </label>
            <label className="text-sm">
              Khung giờ
              <select name="time" defaultValue={bookingConfig.firstSlot} className={`${inputClass} mt-1`}>
                {slotTimes().map((t) => (
                  <option key={t}>{t}</option>
                ))}
              </select>
            </label>
            <div className="grid grid-cols-[6rem_1fr] gap-2">
              <label className="text-sm">
                Số khách
                <input name="capacity" inputMode="numeric" defaultValue="0" className={`${inputClass} mt-1`} />
              </label>
              <label className="text-sm">
                Ghi chú
                <input name="note" placeholder="Ví dụ: nghỉ lễ, thiếu người" className={`${inputClass} mt-1`} />
              </label>
            </div>
            <button className={buttonClass}>Lưu</button>
          </ActionForm>
          <p className="mt-2 text-xs text-ink-soft">
            Số khách 0 là đóng. Khung giờ được chỉnh riêng sẽ được ưu tiên hơn quy tắc của cả ngày. &quot;Khung giờ&quot; chỉ dùng khi chọn &quot;Một
            khung giờ&quot;.
          </p>
        </Card>
      )}

      <Card title="Các ngày đã chỉnh từ hôm nay">
        {settings.rules.length === 0 ? (
          <p className="text-sm text-ink-soft">Chưa có. Mọi ngày dùng sức chứa mặc định.</p>
        ) : (
          <ul className="divide-y divide-line">
            {settings.rules.map((rule) => (
              <li key={`${rule.date}-${rule.time}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2.5 text-sm">
                <span className="min-w-48 font-medium capitalize">{dayTitle(rule.date)}</span>
                <span className="w-24">{rule.time === "*" ? "Cả ngày" : rule.time}</span>
                <span className={`w-24 font-semibold ${rule.capacity === 0 ? "text-vermilion" : ""}`}>
                  {rule.capacity === 0 ? "Đóng" : `${rule.capacity} khách`}
                </span>
                <span className="flex-1 text-ink-soft">{rule.note}</span>
                {owner && (
                  <ActionForm action={capacityAction}>
                    <input type="hidden" name="date" value={rule.date} />
                    <input type="hidden" name="scope" value={rule.time === "*" ? "day" : "slot"} />
                    <input type="hidden" name="time" value={rule.time} />
                    <input type="hidden" name="remove" value="1" />
                    <input type="hidden" name="note" value="" />
                    <button className={`${ghostButtonClass} !px-3 !py-1 text-xs`}>Xoá</button>
                  </ActionForm>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
