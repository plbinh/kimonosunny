import Link from "next/link";

import { ActionForm } from "@/components/admin/ActionForm";
import { KimonoBadge, KimonoPhoto, planName } from "@/components/admin/kimono";
import { buttonClass, Card, ghostButtonClass, inputClass, NoAccess, Problem } from "@/components/admin/ui";
import { pricedPlans } from "@/data/pricing";
import { KIMONO_SIZES, type Kimono, type KimonoStatus, type StockRow } from "@/lib/admin/kimono";
import { kimonoStatusLabel, sizeLabel } from "@/lib/admin/labels";
import { AdminError } from "@/lib/admin/service";
import { currentAdmin, kimonoService } from "@/lib/admin/session";

import { kimonoStatusAction, markAllCleanedAction } from "../actions";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const STATUSES = Object.keys(kimonoStatusLabel) as KimonoStatus[];
const one = (value: string | string[] | undefined) => (typeof value === "string" ? value : "");

/** Every kimono: how many per plan are ready, lent, in the wash or in repair, and each one with its photo. */
export default async function KimonosPage({ searchParams }: Props) {
  if (!(await currentAdmin())) return <NoAccess />;
  const params = await searchParams;
  const status = STATUSES.includes(one(params.status) as KimonoStatus) ? (one(params.status) as KimonoStatus) : undefined;
  const filter = { planId: one(params.plan) || undefined, status, size: one(params.size) || undefined, query: one(params.q) || undefined };

  let items: Kimono[];
  let stock: StockRow[];
  try {
    const service = kimonoService();
    [items, stock] = await Promise.all([service.list(filter), service.stock()]);
  } catch (error) {
    if (error instanceof AdminError) return <Problem>{error.message}</Problem>;
    throw error;
  }
  // Retired kimonos only show when asked for.
  const shown = status === "retired" ? items : items.filter((k) => k.status !== "retired");
  const cleaning = stock.reduce((sum, row) => sum + row.cleaning, 0);
  const filtered = Boolean(filter.planId || filter.status || filter.size || filter.query);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Kimono</h1>
          <p className="mt-1 text-sm text-ink-soft">Từng bộ trong kho, đang ở đâu và ai đang mặc.</p>
        </div>
        <Link href="/admin/kimonos/new" className={buttonClass}>
          + Thêm bộ
        </Link>
      </div>

      <Card title="Theo gói">
        {stock.length === 0 ? (
          <p className="text-sm text-ink-soft">Chưa có bộ nào. Bấm &quot;Thêm bộ&quot; để nhập kho.</p>
        ) : (
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <table className="w-full min-w-[32rem] text-sm">
              <thead>
                <tr className="text-left text-xs text-ink-soft">
                  <th className="py-1.5 font-medium">Gói</th>
                  <th className="py-1.5 text-right font-medium">Tổng</th>
                  <th className="py-1.5 text-right font-medium">Sẵn sàng</th>
                  <th className="py-1.5 text-right font-medium">Đang thuê</th>
                  <th className="py-1.5 text-right font-medium">Đang giặt</th>
                  <th className="py-1.5 text-right font-medium">Cần sửa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {stock.map((row) => (
                  <tr key={row.planId}>
                    <td className="py-2">
                      <Link href={`/admin/kimonos?plan=${row.planId}`} className="underline decoration-line underline-offset-4 hover:decoration-ink">
                        {planName(row.planId)}
                      </Link>
                    </td>
                    <td className="py-2 text-right font-semibold">{row.total}</td>
                    <td className="py-2 text-right text-emerald-800">{row.available}</td>
                    <td className="py-2 text-right">{row.rented}</td>
                    <td className="py-2 text-right">{row.cleaning}</td>
                    <td className={`py-2 text-right ${row.repair ? "text-vermilion" : ""}`}>{row.repair}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {cleaning > 0 && (
          <ActionForm action={markAllCleanedAction} confirm={`Đưa cả ${cleaning} bộ đang giặt về sẵn sàng?`} className="mt-3">
            <button className={ghostButtonClass}>Tất cả {cleaning} bộ đang giặt đã xong</button>
          </ActionForm>
        )}
      </Card>

      <form action="/admin/kimonos" className="grid grid-cols-2 gap-2 md:grid-cols-[1fr_1fr_8rem_1.5fr_auto]">
        <select name="plan" defaultValue={filter.planId ?? ""} className={inputClass} aria-label="Gói">
          <option value="">Mọi gói</option>
          {pricedPlans.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <select name="status" defaultValue={status ?? ""} className={inputClass} aria-label="Trạng thái">
          <option value="">Mọi trạng thái</option>
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {kimonoStatusLabel[s]}
            </option>
          ))}
        </select>
        <select name="size" defaultValue={filter.size ?? ""} className={inputClass} aria-label="Size">
          <option value="">Mọi size</option>
          {KIMONO_SIZES.map((s) => (
            <option key={s} value={s}>
              {sizeLabel(s)}
            </option>
          ))}
        </select>
        <input name="q" defaultValue={filter.query} placeholder="Mã, màu, ghi chú" className={inputClass} aria-label="Tìm" />
        <div className="col-span-2 flex gap-2 md:col-span-1">
          <button className={ghostButtonClass}>Lọc</button>
          {filtered && (
            <Link href="/admin/kimonos" className={ghostButtonClass}>
              Bỏ lọc
            </Link>
          )}
        </div>
      </form>

      {shown.length === 0 ? (
        <p className="text-sm text-ink-soft">{filtered ? "Không có bộ nào khớp." : "Chưa có bộ nào."}</p>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((kimono) => (
            <li key={kimono.id} className="flex gap-3 rounded-2xl border border-line bg-white/70 p-3">
              <Link href={`/admin/kimonos/${kimono.id}`} className="shrink-0">
                <KimonoPhoto kimono={kimono} size={84} />
              </Link>
              <div className="min-w-0 flex-1 text-sm">
                <div className="flex flex-wrap items-center gap-2">
                  <Link href={`/admin/kimonos/${kimono.id}`} className="font-mono font-bold underline decoration-line underline-offset-4 hover:decoration-ink">
                    {kimono.code}
                  </Link>
                  <KimonoBadge status={kimono.status} />
                </div>
                <p className="mt-1 text-ink-soft">
                  {planName(kimono.planId)} · {sizeLabel(kimono.size)}
                </p>
                {kimono.color && <p className="truncate text-ink-soft">{kimono.color}</p>}
                {kimono.rental && (
                  <Link href={`/admin/bookings/${kimono.rental.bookingId}`} className="mt-1 block truncate text-xs text-sky-800 underline">
                    {kimono.rental.guestName} · {kimono.rental.bookingReference}
                  </Link>
                )}
                {(kimono.status === "cleaning" || kimono.status === "repair") && (
                  <ActionForm action={kimonoStatusAction} className="mt-1.5">
                    <input type="hidden" name="id" value={kimono.id} />
                    <input type="hidden" name="status" value="available" />
                    <button className={`${ghostButtonClass} !px-3 !py-1 text-xs`}>
                      {kimono.status === "cleaning" ? "Giặt xong" : "Sửa xong"}
                    </button>
                  </ActionForm>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
