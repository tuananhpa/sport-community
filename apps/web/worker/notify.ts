/** Messages that leave the site: Telegram for the admin, email (Resend) for people who wrote in with an email address. */
export type NotifyEnv = { TELEGRAM_API?: string; TELEGRAM_CHAT_ID?: string; RESEND_API_KEY?: string; MAIL_FROM?: string };

/** What the admin is told. Never a name, a number or the text itself: those stay behind the admin page. */
const NEWS: Record<string, string> = {
  "add-venue": "Có sân mới chờ duyệt.",
  contact: "Có tin nhắn hỗ trợ mới.",
  lead: "Có chủ sân để lại liên hệ.",
  report: "Có báo cáo mới từ người chơi.",
};
export const newsOf = (op: string) => NEWS[op];

export async function telegram(env: NotifyEnv, text: string, send: typeof fetch = fetch): Promise<boolean> {
  if (!env.TELEGRAM_API || !env.TELEGRAM_CHAT_ID) return false;
  const r = await send(`https://api.telegram.org/bot${env.TELEGRAM_API}/sendMessage`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ chat_id: env.TELEGRAM_CHAT_ID, text }) }).catch(() => null);
  if (!r?.ok) console.error(JSON.stringify({ at: "telegram.failed", status: r?.status ?? 0 }));
  return !!r?.ok;
}

export const isEmail = (x: string) => /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(x);

export async function mail(env: NotifyEnv, to: string, subject: string, text: string, send: typeof fetch = fetch): Promise<boolean> {
  if (!env.RESEND_API_KEY || !env.MAIL_FROM || !isEmail(to)) return false;
  const r = await send("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.RESEND_API_KEY}` }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }) }).catch(() => null);
  if (!r?.ok) console.error(JSON.stringify({ at: "mail.failed", status: r?.status ?? 0 }));
  return !!r?.ok;
}
