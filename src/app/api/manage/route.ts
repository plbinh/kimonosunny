import { errorResponse, readJson } from "@/lib/api";
import { manageTokenSchema } from "@/lib/booking/schema";
import { manageService } from "@/lib/booking/server";

/** The booking behind a guest's emailed link, and what they may still change. POST keeps the secret out of URLs. */
export async function POST(request: Request) {
  try {
    const { token } = await readJson(request, manageTokenSchema);
    return Response.json(await manageService().manage.view(token, new Date()));
  } catch (error) {
    return errorResponse(error);
  }
}
