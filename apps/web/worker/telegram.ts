/** Sign-in codes over Telegram. Telegram itself vouches for the number: a person can only share the one their account runs on. */
import { TTL, hmac } from "./otp";

export type TgEnv = { TELEGRAM_API?: string; TELEGRAM_GATEWAY?: string; OTP_SECRET?: string };
export type TgUpdate = { message?: { chat?: { id?: number; type?: string }; from?: { id?: number }; text?: string; contact?: { phone_number?: string; user_id?: number } } };

export const tgReady = (env: TgEnv) => !!env.TELEGRAM_API;
/** Made from the bot's own token, so there is nothing more to set up and nothing to leak. */
const derived = (env: TgEnv, use: string) => hmac(env.TELEGRAM_API ?? "", `sport-community:${use}`);
export const otpKey = async (env: TgEnv) => env.OTP_SECRET || (env.TELEGRAM_API ? derived(env, "otp") : null);
export const hookKey = (env: TgEnv) => derived(env, "hook");

async function api<T>(env: TgEnv, method: string, body: unknown): Promise<T | null> {
  const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_API}/${method}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { ok?: boolean; result?: T } | null | undefined;
  // The status only: the address holds the token and the answer can hold a person.
  if (!j?.ok) console.error(JSON.stringify({ at: "telegram.failed", method, status: r?.status ?? 0 }));
  return j?.ok ? (j.result as T) : null;
}

let known: { token: string; origin: string; name: string } | null = null;
/** The bot's name, after making sure its messages come to this site. */
export async function botName(env: TgEnv, origin: string): Promise<string | null> {
  if (known && known.token === env.TELEGRAM_API && known.origin === origin) return known.name;
  if (!origin.startsWith("https://")) return null;
  const [me, hook] = await Promise.all([
    api<{ username?: string }>(env, "getMe", {}),
    api<boolean>(env, "setWebhook", { url: `${origin}/api/tg/hook`, secret_token: await hookKey(env), allowed_updates: ["message"] }),
  ]);
  if (!me?.username || !hook) return null;
  known = { token: env.TELEGRAM_API!, origin, name: me.username };
  return me.username;
}

const say = (env: TgEnv, chat: string, text: string, reply_markup: unknown = { remove_keyboard: true }) => api(env, "sendMessage", { chat_id: chat, text, reply_markup }).then((x) => !!x);
export const tell = (env: TgEnv, chat: string, text: string) => say(env, chat, text);
export const sendTgCode = (env: TgEnv, chat: string, code: string) => say(env, chat, `${code} là mã Sport Community của bạn, dùng trong 5 phút.\nĐừng gửi mã này cho ai. Nếu bạn không xin mã thì bỏ qua tin này.`);
/** Telegram's own paid service: a code to a phone number, with no bot to open first. Codes that do not arrive in time are refunded. */
export async function sendByNumber(env: TgEnv, phone: string, code: string): Promise<boolean> {
  const r = await fetch("https://gatewayapi.telegram.org/sendVerificationMessage", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${env.TELEGRAM_GATEWAY}` }, body: JSON.stringify({ phone_number: `+84${phone.slice(1)}`, code, ttl: TTL / 1000 }), signal: AbortSignal.timeout(10_000) }).catch(() => null);
  const j = (await r?.json().catch(() => null)) as { ok?: boolean; error?: string } | null | undefined;
  // Telegram's error is a fixed word such as BALANCE_NOT_ENOUGH, never the number.
  if (!j?.ok) console.error(JSON.stringify({ at: "gateway.failed", status: r?.status ?? 0, error: String(j?.error ?? "").replace(/[^A-Z_]/g, "").slice(0, 40) }));
  return !!j?.ok;
}
export const askNumber = (env: TgEnv, chat: string) => say(env, chat, "Bấm nút bên dưới để xác nhận số điện thoại của bạn, mình sẽ gửi mã ngay.", { keyboard: [[{ text: "Chia sẻ số điện thoại", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
