import { ActionForm } from "@/components/admin/ActionForm";
import { KimonoFields } from "@/components/admin/kimono";
import { buttonClass, Card, NoAccess } from "@/components/admin/ui";
import { currentAdmin } from "@/lib/admin/session";

import { createKimonoAction } from "../../actions";

export default async function NewKimonoPage() {
  if (!(await currentAdmin())) return <NoAccess />;
  return (
    <div className="max-w-2xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold">Thêm bộ kimono</h1>
        <p className="mt-1 text-sm text-ink-soft">Thêm xong sẽ mở trang của bộ đó để chụp ảnh.</p>
      </div>
      <Card>
        <ActionForm action={createKimonoAction}>
          <KimonoFields />
          <button className={`${buttonClass} mt-4`}>Thêm vào kho</button>
        </ActionForm>
      </Card>
    </div>
  );
}
