import { boundDatabase } from "@/lib/booking/server";
import { sendDueReminders } from "@/lib/email/notify";

/** Compares without leaking, through timing, how much of the secret matched. */
function sameSecret(given: string | null, expected: string) {
  if (!given || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

/**
 * Sends tomorrow's reminder emails. Called every morning by the Cron Trigger in custom-worker.ts,
 * with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function POST(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || !sameSecret(request.headers.get("authorization"), `Bearer ${secret}`)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const db = boundDatabase();
  if (!db) return Response.json({ error: "no database" }, { status: 503 });
  return Response.json({ sent: await sendDueReminders(db, new Date()) });
}
