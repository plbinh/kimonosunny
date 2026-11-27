import type { z } from "zod";

import { BookingError } from "@/lib/booking/errors";

export function errorResponse(error: unknown) {
  if (error instanceof BookingError) {
    return Response.json({ error: { code: error.code, message: error.message } }, { status: error.status });
  }
  console.error(error);
  return Response.json(
    { error: { code: "server_error", message: "Something went wrong. Please try again." } },
    { status: 500 },
  );
}

export async function readJson<T extends z.ZodType>(request: Request, schema: T): Promise<z.infer<T>> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new BookingError("invalid_request", "The request body is not valid JSON.");
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    throw new BookingError("invalid_request", issue?.message ?? "The request is not valid.");
  }
  return parsed.data;
}
