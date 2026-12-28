import { hmac } from "./otp";
import { gmail } from "./smtp";

/** Messages that leave the site: Telegram for the admin, email (Resend, or Gmail until there is a domain) for people who wrote in with an email address. */
export type NotifyEnv = { TELEGRAM_API?: string; TELEGRAM_CHAT_ID?: string; RESEND_API_KEY?: string; MAIL_FROM?: string; GMAIL_USER?: string; GMAIL_APP_PASSWORD?: string };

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

const resendReady = (env: NotifyEnv) => !!(env.RESEND_API_KEY && env.MAIL_FROM);
export const mailReady = (env: NotifyEnv) => resendReady(env) || !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
/** Codes an hour for the whole site. Gmail closes an account that sends more than about 500 emails in a day. */
export const mailCeiling = (env: NotifyEnv) => (resendReady(env) ? 80 : 40);
export const isEmail = (x: string) => /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(x);

/** One spelling for one mailbox, or null when it is not an address. */
export const cleanEmail = (x: unknown) => { const e = String(x ?? "").trim().toLowerCase(); return e.length <= 100 && isEmail(e) ? e : null; };
/** Signs codes and proofs. Nothing more to set up, and a phone proof can never pass for an email one. */
export const mailKey = (env: NotifyEnv & { OTP_SECRET?: string }) => hmac(env.OTP_SECRET || env.RESEND_API_KEY || env.GMAIL_APP_PASSWORD || "", "sport-community:mail");
export const sendMailCode = (env: NotifyEnv, to: string, code: string, name = "Sport Community") =>
  mail(env, to, `${code} là mã ${name} của bạn`, `Mã của bạn: ${code}\n\nNhập mã này trên trang ${name} trong 5 phút.\nĐừng gửi mã cho ai. Nếu bạn không xin mã thì bỏ qua email này.`, undefined, name);

export async function mail(env: NotifyEnv, to: string, subject: string, text: string, send: typeof fetch = fetch, name = "Sport Community"): Promise<boolean> {
  if (!mailReady(env) || !isEmail(to)) return false;
  if (!resendReady(env)) {
    // Google shows an app password in groups of four, with spaces that are not part of it.
    const r = await gmail(env.GMAIL_USER!.trim(), env.GMAIL_APP_PASSWORD!.replace(/\s/g, ""), to, subject, text, { name });
    if (!r.ok) console.error(JSON.stringify({ at: "mail.failed", step: r.at, code: r.code }));
    return r.ok;
  }
  const r = await send("https://api.resend.com/emails", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.RESEND_API_KEY}` }, body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, text }), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  if (!r?.ok) console.error(JSON.stringify({ at: "mail.failed", status: r?.status ?? 0 }));
  return !!r?.ok;
}
