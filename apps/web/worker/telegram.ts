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
/** Telegram only lets a phone number be asked for by a button under the typing box, which its web and desktop apps fold away.
 *  So the last message also carries a button of its own: it opens a small page of ours that asks for the same number. */
export const askNumber = async (env: TgEnv, chat: string, origin: string) => {
  await say(env, chat, "Để gửi mã, mình cần xác nhận số điện thoại của bạn.", { keyboard: [[{ text: "Chia sẻ số điện thoại", request_contact: true }]], resize_keyboard: true, one_time_keyboard: true });
  return say(env, chat, "Bấm nút này rồi đồng ý chia sẻ số, mã sẽ về ngay tại đây.", { inline_keyboard: [[{ text: "Chia sẻ số điện thoại", web_app: { url: `${origin}/api/tg/share` } }]] });
};

/** Opens inside Telegram. It keeps and sends nothing: Telegram hands the number to the bot itself. */
export function sharePage(): Response {
  const nonce = crypto.randomUUID();
  return new Response(`<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Sport Community</title>
<style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:20px;padding:24px;box-sizing:border-box;text-align:center;font:17px/1.5 system-ui,sans-serif;background:var(--tg-theme-bg-color,#fff);color:var(--tg-theme-text-color,#10231a)}p{margin:0;max-width:32ch}button{font:600 17px system-ui,sans-serif;min-height:50px;padding:0 24px;border:0;border-radius:10px;background:var(--tg-theme-button-color,#10231a);color:var(--tg-theme-button-text-color,#fff);cursor:pointer}</style>
<p id="t" role="status">Đồng ý chia sẻ số để nhận mã đăng nhập.</p><button id="b" type="button">Chia sẻ số điện thoại</button>
<script nonce="${nonce}" src="https://telegram.org/js/telegram-web-app.js"></script>
<script nonce="${nonce}">
const app=window.Telegram&&window.Telegram.WebApp,t=document.getElementById("t"),b=document.getElementById("b");
const old=()=>{b.hidden=true;t.textContent="Bạn quay lại khung chat và bấm nút Chia sẻ số điện thoại ở dưới ô nhập tin nhé."};
const ask=()=>{if(!app||!app.isVersionAtLeast("6.9"))return old();
try{app.requestContact(ok=>{if(!ok){t.textContent="Bạn chưa chia sẻ số nên mình chưa gửi được mã.";return}
b.hidden=true;t.textContent="Xong rồi. Mã đang về trong khung chat.";setTimeout(()=>app.close(),900)})}catch(e){}};
b.onclick=ask;if(app){app.ready();ask()}else old();
</script></html>`, { headers: {
    "content-type": "text/html; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff", "referrer-policy": "no-referrer",
    "content-security-policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors https://web.telegram.org https://*.telegram.org`,
  } });
}
