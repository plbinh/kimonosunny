import Image from "next/image";

import { pricedPlans } from "@/data/pricing";
import { KIMONO_SIZES, type Kimono, type KimonoStatus } from "@/lib/admin/kimono";
import { kimonoStatusLabel, sizeLabel } from "@/lib/admin/labels";

import { inputClass } from "./ui";

const STATUS_STYLE: Record<KimonoStatus, string> = {
  available: "bg-emerald-100 text-emerald-900",
  rented: "bg-sky-100 text-sky-900",
  cleaning: "bg-amber-100 text-amber-900",
  repair: "bg-rose-100 text-rose-900",
  retired: "bg-stone-200 text-stone-600",
};

export function KimonoBadge({ status }: { status: KimonoStatus }) {
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLE[status]}`}>
      {kimonoStatusLabel[status]}
    </span>
  );
}

export const planName = (planId: string) => pricedPlans.find((p) => p.id === planId)?.name ?? planId;

/** A kimono's photo from R2, through the admin-only photo route, or a plain placeholder. */
export function KimonoPhoto({ kimono, size }: { kimono: Pick<Kimono, "code" | "photoKey">; size: number }) {
  if (!kimono.photoKey) {
    return (
      <div
        className="flex shrink-0 items-center justify-center rounded-xl bg-paper-2 text-xs text-ink-soft"
        style={{ width: size, height: size }}
        aria-hidden
      >
        Chưa có ảnh
      </div>
    );
  }
  return (
    <Image
      src={`/admin/kimono-photo?key=${encodeURIComponent(kimono.photoKey)}`}
      alt={`Ảnh bộ ${kimono.code}`}
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-xl bg-paper-2 object-cover"
      style={{ width: size, height: size }}
    />
  );
}

/** Code, plan, size, colour and notes, for adding or editing a kimono. */
export function KimonoFields({ kimono }: { kimono?: Kimono }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="text-sm">
        Mã
        <input
          name="code"
          required
          defaultValue={kimono?.code}
          placeholder="Ví dụ F-012"
          autoCapitalize="characters"
          className={`${inputClass} mt-1 font-mono uppercase`}
        />
      </label>
      <label className="text-sm">
        Gói
        <select name="planId" required defaultValue={kimono?.planId ?? ""} className={`${inputClass} mt-1`}>
          <option value="" disabled>
            Chọn gói
          </option>
          {pricedPlans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Size
        <select name="size" defaultValue={kimono?.size ?? ""} className={`${inputClass} mt-1`}>
          <option value="">Không rõ</option>
          {KIMONO_SIZES.map((s) => (
            <option key={s} value={s}>
              {sizeLabel(s)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm">
        Màu, hoa văn
        <input name="color" defaultValue={kimono?.color} maxLength={100} placeholder="Ví dụ: đỏ, hoa anh đào" className={`${inputClass} mt-1`} />
      </label>
      <label className="text-sm sm:col-span-2">
        Ghi chú
        <textarea
          name="notes"
          defaultValue={kimono?.notes}
          rows={2}
          maxLength={500}
          placeholder="Ví dụ: obi đi kèm, vết nhỏ ở tay áo"
          className={`${inputClass} mt-1`}
        />
      </label>
    </div>
  );
}
