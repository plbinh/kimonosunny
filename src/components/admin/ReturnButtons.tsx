import { returnKimonoAction } from "@/app/admin/actions";

import { ActionForm } from "./ActionForm";
import { buttonClass, ghostButtonClass } from "./ui";

/** Where a kimono goes when the guest brings it back. */
export function ReturnButtons({ kimonoId }: { kimonoId: string }) {
  return (
    <div className="flex flex-wrap gap-2">
      {(
        [
          ["cleaning", "Nhận lại, đem giặt"],
          ["available", "Nhận lại, sẵn sàng"],
          ["repair", "Nhận lại, cần sửa"],
        ] as const
      ).map(([to, label]) => (
        <ActionForm key={to} action={returnKimonoAction}>
          <input type="hidden" name="kimonoId" value={kimonoId} />
          <input type="hidden" name="to" value={to} />
          <button className={`${to === "cleaning" ? buttonClass : ghostButtonClass} !px-3 !py-1.5 text-xs`}>{label}</button>
        </ActionForm>
      ))}
    </div>
  );
}
