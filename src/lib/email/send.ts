export type EmailMessage = { to: string; subject: string; text: string; html: string };

type EmailEnv = Partial<Record<"RESEND_API_KEY" | "EMAIL_FROM" | "EMAIL_REPLY_TO", string>>;

const mask = (email: string) => email.replace(/^(.{2}).*(@.*)$/, "$1•••$2");

/**
 * Sends one email through Resend (RESEND_API_KEY and EMAIL_FROM). Without them it runs in demo mode:
 * nothing is sent and only the subject and a masked address are logged.
 */
export async function sendEmail(
  message: EmailMessage,
  deps: { fetch?: typeof fetch; env?: EmailEnv } = {},
): Promise<{ mode: "sent"; id: string } | { mode: "demo" }> {
  const env = deps.env ?? (process.env as EmailEnv);
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) {
    console.info(`[email demo] to=${mask(message.to)} subject="${message.subject}"`);
    return { mode: "demo" };
  }
  const response = await (deps.fetch ?? fetch)("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [message.to],
      subject: message.subject,
      text: message.text,
      html: message.html,
      ...(env.EMAIL_REPLY_TO ? { reply_to: env.EMAIL_REPLY_TO } : {}),
    }),
  });
  if (!response.ok) throw new Error(`Resend refused the email (${response.status}): ${await response.text()}`);
  const { id } = (await response.json()) as { id: string };
  return { mode: "sent", id };
}
