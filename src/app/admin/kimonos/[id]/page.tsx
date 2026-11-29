import Link from "next/link";

import { ActionForm } from "@/components/admin/ActionForm";
import { KimonoBadge, KimonoFields, KimonoPhoto } from "@/components/admin/kimono";
import { ReturnButtons } from "@/components/admin/ReturnButtons";
import { PhotoUpload } from "@/components/admin/PhotoUpload";
import { buttonClass, Card, ghostButtonClass, NoAccess, Problem } from "@/components/admin/ui";
import { stamp } from "@/lib/admin/format";
import type { ManualStatus } from "@/lib/admin/kimono";
import { actorLabel, kimonoStatusLabel, sizeLabel } from "@/lib/admin/labels";
import { AdminError } from "@/lib/admin/service";
import { currentAdmin, kimonoService } from "@/lib/admin/session";

import { kimonoStatusAction, unassignKimonoAction, updateKimonoAction } from "../../actions";

type Props = { params: Promise<{ id: string }> };

const ACTION_LABEL: Record<string, string> = {
  create: "Nhập kho",
  edit: "Sửa thông tin",
  status: "Đổi trạng thái",
  rent: "Cho thuê",
  return: "Nhận lại",
  unassign: "Bỏ gán (nhầm)",
  photo: "Đổi ảnh",
};

const FIELD_LABEL: Record<string, string> = { code: "mã", planId: "gói", size: "size", color: "màu", notes: "ghi chú" };

function detailText(action: string, detail: Record<string, unknown>) {
  const status = (value: unknown) => kimonoStatusLabel[value as keyof typeof kimonoStatusLabel] ?? String(value);
  if (action === "status") return `${status(detail.from)} → ${status(detail.to)}`;
  if (action === "rent" || action === "unassign") return String(detail.reference ?? "");
  if (action === "return") return `→ ${status(detail.to)}`;
  if (action === "edit") return Object.keys(detail).map((key) => FIELD_LABEL[key] ?? key).join(", ");
  return "";
}

/** One kimono: its photo and details, where it is now, who wore it, and what was done to it. */
export default async function KimonoPage({ params }: Props) {
  const user = await currentAdmin();
  if (!user) return <NoAccess />;
  const { id } = await params;

  let data;
  try {
    data = await kimonoService().get(id);
  } catch (error) {
    if (error instanceof AdminError) return <Problem>{error.message}</Problem>;
    throw error;
  }
  const { kimono, history, rentals } = data;
  const statuses: ManualStatus[] = ["available", "cleaning", "repair", ...(user.role === "owner" ? (["retired"] as const) : [])];

  return (
    <div className="space-y-6">
      <Link href="/admin/kimonos" className="text-sm text-ink-soft underline">
        ← Kho kimono
      </Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-mono text-2xl font-bold">{kimono.code}</h1>
        <KimonoBadge status={kimono.status} />
        <span className="text-sm text-ink-soft">Size {sizeLabel(kimono.size)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
        <div className="space-y-4">
          <Card title="Ảnh">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <KimonoPhoto kimono={kimono} size={240} />
              <PhotoUpload kimonoId={kimono.id} hasPhoto={Boolean(kimono.photoKey)} />
            </div>
          </Card>

          <Card title="Thông tin">
            <ActionForm action={updateKimonoAction}>
              <input type="hidden" name="id" value={kimono.id} />
              <KimonoFields kimono={kimono} />
              <button className={`${ghostButtonClass} mt-4`}>Lưu thay đổi</button>
            </ActionForm>
          </Card>

          <Card title="Khách đã mặc">
            {rentals.length === 0 ? (
              <p className="text-sm text-ink-soft">Chưa cho thuê lần nào.</p>
            ) : (
              <ol className="space-y-1.5 text-sm">
                {rentals.map((r) => (
                  <li key={`${r.bookingId}-${r.outAt}`} className="flex flex-wrap gap-x-2">
                    <span className="tabular-nums text-ink-soft">{r.date ?? stamp(r.outAt)}</span>
                    <Link href={`/admin/bookings/${r.bookingId}`} className="font-mono underline">
                      {r.bookingReference ?? "—"}
                    </Link>
                    <span>{r.guestName}</span>
                    <span className="text-ink-soft">{r.returnedAt ? `· trả lúc ${stamp(r.returnedAt)}` : "· đang mặc"}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>

          <Card title="Nhật ký">
            <ol className="space-y-1.5 text-sm">
              {history.map((entry, i) => (
                <li key={i} className="flex flex-wrap gap-x-2">
                  <span className="tabular-nums text-ink-soft">{stamp(entry.at)}</span>
                  <span className="font-medium">{ACTION_LABEL[entry.action] ?? entry.action}</span>
                  <span className="text-ink-soft">{detailText(entry.action, entry.detail)}</span>
                  <span className="text-ink-soft">· {actorLabel(entry.actor)}</span>
                </li>
              ))}
            </ol>
          </Card>
        </div>

        <div className="space-y-4">
          <Card title="Trạng thái">
            {kimono.status === "rented" && kimono.rental ? (
              <div className="space-y-3 text-sm">
                <p>
                  Đang trên khách{" "}
                  <Link href={`/admin/bookings/${kimono.rental.bookingId}`} className="font-semibold underline">
                    {kimono.rental.guestName} · {kimono.rental.bookingReference}
                  </Link>{" "}
                  từ {stamp(kimono.rental.outAt)}.
                </p>
                <ReturnButtons kimonoId={kimono.id} />
                <ActionForm action={unassignKimonoAction} confirm={`Bỏ gán bộ ${kimono.code} khỏi khách này?`}>
                  <input type="hidden" name="kimonoId" value={kimono.id} />
                  <button className="text-xs text-ink-soft underline">Gán nhầm? Bỏ gán</button>
                </ActionForm>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {statuses
                  .filter((s) => s !== kimono.status)
                  .map((s) => (
                    <ActionForm
                      key={s}
                      action={kimonoStatusAction}
                      confirm={s === "retired" ? `Ngừng dùng bộ ${kimono.code}? Bộ này sẽ không còn hiện trong kho.` : undefined}
                    >
                      <input type="hidden" name="id" value={kimono.id} />
                      <input type="hidden" name="status" value={s} />
                      <button className={s === "available" ? buttonClass : ghostButtonClass}>{kimonoStatusLabel[s]}</button>
                    </ActionForm>
                  ))}
              </div>
            )}
            {user.role !== "owner" && kimono.status !== "retired" && (
              <p className="mt-3 text-xs text-ink-soft">Chỉ chủ tiệm mới cho một bộ ngừng dùng.</p>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
