import { AdminError } from "@/lib/admin/service";
import { currentAdmin, kimonoService } from "@/lib/admin/session";

/** Uploads a kimono's photo (already shrunk in the browser). A route, not a Server Action, so a photo can exceed 1 MB. */
export async function POST(request: Request, ctx: RouteContext<"/admin/kimonos/[id]/photo">) {
  const user = await currentAdmin();
  if (!user) return Response.json({ error: "Bạn chưa đăng nhập hoặc không có quyền." }, { status: 403 });
  const { id } = await ctx.params;
  try {
    const file = (await request.formData()).get("photo");
    if (!(file instanceof File)) throw new AdminError("invalid_input", "Hãy chọn một ảnh.");
    const kimono = await kimonoService().setPhoto(user, id, await file.arrayBuffer(), file.type, new Date());
    return Response.json({ photoKey: kimono.photoKey });
  } catch (error) {
    if (error instanceof AdminError) return Response.json({ error: error.message }, { status: 400 });
    console.error("Kimono photo upload failed", error);
    return Response.json({ error: "Không tải ảnh lên được. Hãy thử lại." }, { status: 500 });
  }
}
