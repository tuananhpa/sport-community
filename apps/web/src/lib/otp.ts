/** Browser side of the phone check. Only used once the site can send SMS; until then people sign in with a password. */
export type SendResult = { ok: true } | { ok: false; message: string; retry?: number };
export type VerifyResult = { ok: true; token: string } | { ok: false; message: string; locked?: boolean };

const post = (path: string, body: unknown) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });

export async function sendCode(phone: string, turnstile?: string): Promise<SendResult> {
  const r = await post("/api/otp/send", { phone, turnstile }).catch(() => null);
  if (!r) return { ok: false, message: "Mất mạng, chưa gửi được mã. Thử lại nhé." };
  if (r.ok) return { ok: true };
  const j = (await r.json().catch(() => ({}))) as { error?: string; retry?: number };
  if (j.error === "too_many") return { ok: false, retry: j.retry, message: `Số này vừa xin mã. Thử lại sau ${(j.retry ?? 60) > 90 ? `${Math.ceil((j.retry ?? 60) / 60)} phút` : `${j.retry} giây`}.` };
  if (j.error === "bot") return { ok: false, message: "Chưa qua bước kiểm tra người thật. Tải lại trang rồi thử lại." };
  if (j.error === "phone") return { ok: false, message: "Số này không nhận được mã. Kiểm tra lại số." };
  return { ok: false, message: "Nhà mạng chưa nhận tin. Thử lại sau ít phút." };
}

export async function verifyCode(to: string | { email: string }, code: string, path = "/api/otp/verify"): Promise<VerifyResult> {
  const r = await post(path, { ...(typeof to === "string" ? { phone: to } : to), code }).catch(() => null);
  if (!r) return { ok: false, message: "Mất mạng, chưa kiểm tra được mã." };
  const j = (await r.json().catch(() => ({}))) as { token?: string; error?: string; left?: number };
  if (r.ok && j.token) return { ok: true, token: j.token };
  if (j.error === "expired") return { ok: false, locked: true, message: "Mã đã hết hạn. Bấm gửi lại mã." };
  if (j.error === "locked") return { ok: false, locked: true, message: "Sai quá 5 lần. Bấm gửi lại mã." };
  return { ok: false, message: j.left ? `Mã chưa đúng, còn ${j.left} lần thử.` : "Mã chưa đúng." };
}

/** Codes over Telegram. `link` opens the bot the first time; after that the code goes straight to the chat. */
export async function startTelegram(phone: string, fresh = false): Promise<{ ok: true; link?: string; chat?: string } | { ok: false; message: string; retry?: number }> {
  const r = await post("/api/tg/start", { phone, fresh }).catch(() => null);
  if (!r) return { ok: false, message: "Mất mạng, chưa gửi được mã. Thử lại nhé." };
  const j = (await r.json().catch(() => ({}))) as { link?: string; chat?: string; error?: string; retry?: number };
  if (r.ok) return { ok: true, link: j.link, chat: j.chat };
  if (j.error === "too_many") return { ok: false, retry: j.retry ?? 60, message: "Bạn vừa xin mã rồi. Chờ một chút rồi thử lại nhé." };
  if (j.error === "phone") return { ok: false, message: "Số di động chưa đúng, ví dụ 0901 234 567." };
  return { ok: false, message: "Chưa kết nối được Telegram. Bạn dùng mật khẩu, hoặc thử lại sau ít phút." };
}
export const checkTelegram = (phone: string, code: string) => verifyCode(phone, code, "/api/tg/verify");
