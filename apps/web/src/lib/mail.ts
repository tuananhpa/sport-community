import { verifyCode } from "./otp";

/** One code by email. */
export async function startMail(email: string): Promise<{ ok: true } | { ok: false; message: string; retry?: number }> {
  const r = await fetch("/api/mail/start", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) }).catch(() => null);
  if (!r) return { ok: false, message: "Mất mạng, chưa gửi được mã. Thử lại nhé." };
  if (r.ok) return { ok: true };
  const j = (await r.json().catch(() => ({}))) as { error?: string; retry?: number };
  if (j.error === "too_many") return { ok: false, retry: j.retry ?? 60, message: "Bạn vừa xin mã rồi. Chờ một chút rồi thử lại nhé." };
  if (j.error === "email") return { ok: false, message: "Email chưa đúng, ví dụ ten@gmail.com." };
  return { ok: false, message: "Chưa gửi được email. Thử lại sau ít phút." };
}
export const checkMail = (email: string, code: string) => verifyCode({ email }, code, "/api/mail/verify");
