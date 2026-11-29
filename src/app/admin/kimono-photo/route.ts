import { currentAdmin, kimonoService } from "@/lib/admin/session";

/** Serves a kimono photo from R2 to signed-in staff only. Keys are unique per upload, so they cache well. */
export async function GET(request: Request) {
  const user = await currentAdmin();
  if (!user) return new Response("Forbidden", { status: 403 });
  const key = new URL(request.url).searchParams.get("key") ?? "";
  const object = await kimonoService().photo(key);
  if (!object) return new Response("Not found", { status: 404 });
  return new Response(object.body, {
    headers: {
      "content-type": object.httpMetadata?.contentType ?? "image/jpeg",
      "cache-control": "private, max-age=31536000, immutable",
    },
  });
}
