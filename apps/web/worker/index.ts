/**
 * Serves the static site, the shared data (/api/app, /api/img, /api/assess, /api/admin), the phone check (/api/otp/*),
 * the assistant (/api/chat/*) and live Google venues (/api/places*).
 * SMS goes out through eSMS.vn (https://developers.esms.vn). Without its keys people sign in with a password instead.
 */
import Anthropic from "@anthropic-ai/sdk";
import { looksFake, normalizePhone } from "../src/lib/phone";
import { cleanAnswers } from "../src/lib/assess";
import { BRAND, SPORTS, type SportId, type Venue } from "../src/lib/data";
import { RULE_SOURCES, venueSource } from "../src/lib/policy";
import { askClaude } from "./assess";
import { MAX_Q, claude, decide, type Ask } from "./chat";
import { Desk, rulingSource, type DeskOp, type Ruling, type Ticket } from "./desk";
import { TTL, check, empty, hmac, mayRequest, newCode, readToken, same, signToken, type Record_ } from "./otp";
import { PHOTO, parseSearch, photoUri, searchPlaces } from "./places";
import { MAX_IMAGE, Site, avatarMark } from "./site";
import { cloudinaryReady, insideUrl, photoFrom, removePhoto, uploadToCloudinary } from "./cloudinary";
import { askNumber, botName, hookKey, otpKey, sendByNumber, sendTgCode, sharePage, tell, tgReady, type TgUpdate } from "./telegram";
import { cleanEmail, mailCeiling, mail, mailKey, mailReady, newsOf, sendMailCode, telegram, type NotifyEnv } from "./notify";
import { googlePerson } from "./google";
import type { SyncEnv } from "./sync";

export { Desk, Site };

type Stub = { fetch(url: string, init?: RequestInit): Promise<Response> };
type Env = {
  ASSETS: { fetch(r: Request): Promise<Response> };
  OTP: { idFromName(n: string): unknown; get(id: unknown): Stub };
  OTP_SECRET?: string;
  TELEGRAM_GATEWAY?: string;
  GOOGLE_CLIENT_ID?: string;
  ESMS_API_KEY?: string;
  ESMS_SECRET_KEY?: string;
  ESMS_BRANDNAME?: string;
  /** The template registered with eSMS; {code} is replaced. */
  ESMS_TEMPLATE?: string;
  /** "1" = eSMS accepts the request but sends nothing. The code is written to the worker's log. */
  ESMS_SANDBOX?: string;
  TURNSTILE_SECRET?: string;
  DESK: { idFromName(n: string): unknown; get(id: unknown): Stub };
  /** Turns the assistant on. Without it the site only offers matching rules to pick from. */
  ANTHROPIC_API_KEY?: string;
  /** What the person on duty types at /quan-ly/hoi-dap/. At least 20 characters, or the queue stays closed. */
  DESK_KEY?: string;
  SITE: { idFromName(n: string): unknown; get(id: unknown): Stub };
  /** Opens /admin/ and the question queue. At least 20 characters, or the admin page stays closed. */
  ADMIN_KEY?: string;
  /** Google Places API (New). Without it the Google section is not shown. */
  GOOGLE_PLACES_KEY?: string;
  /** Optional Cloudinary CDN for image uploads & delivery. */
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  CLOUDINARY_FOLDER?: string;
} & NotifyEnv & SyncEnv;
type Run = { waitUntil(p: Promise<unknown>): void };
type Storage = { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void>; setAlarm(t: number): Promise<void>; deleteAll(): Promise<void> };
type Ctx = { storage: Storage; blockConcurrencyWhile<T>(f: () => Promise<T>): Promise<T> };

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" } });
/** The largest real request is a new venue, a few kB. */
const MAX_BODY = 100_000;
const bodyOf = async (req: Request) => {
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BODY) return null;
  const t = await req.text().catch(() => "");
  if (t.length > MAX_BODY) return null;
  try { const x = JSON.parse(t) as unknown; return x && typeof x === "object" && !Array.isArray(x) ? (x as Record<string, unknown>) : null; } catch { return null; }
};

/** One object per phone number (and per IP), so counting tries and sends can never race. */
export class OtpGate {
  constructor(private ctx: Ctx) {}
  async fetch(req: Request): Promise<Response> {
    const m = (await req.json()) as { op: "request" | "peek" | "arm" | "check"; hash?: string; max?: number; cooldown?: number };
    return this.ctx.blockConcurrencyWhile(async () => {
      const now = Date.now();
      const r = (await this.ctx.storage.get<Record_>("r")) ?? empty();
      if (m.op === "peek") return json({}, mayRequest(r, now, m.max, 0).ok ? 200 : 429);
      if (m.op === "request") {
        const q = mayRequest(r, now, m.max, m.cooldown);
        if (!q.ok) return json(q, 429);
        await this.ctx.storage.put("r", { ...r, sends: q.sends });
        await this.ctx.storage.setAlarm(now + 2 * 3_600_000);
        return json({ ok: true });
      }
      if (m.op === "arm") {
        await this.ctx.storage.put("r", { ...r, hash: m.hash, exp: now + TTL, tries: 0 });
        return json({ ok: true });
      }
      const c = check(r, m.hash ?? "", now);
      await this.ctx.storage.put("r", c.next);
      return json({ result: c.result, left: c.left });
    });
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
}

const gate = (env: Env, name: string, body: unknown) => env.OTP.get(env.OTP.idFromName(name)).fetch("https://otp/", { method: "POST", body: JSON.stringify(body) });
const ready = (e: Env) => !!(e.OTP_SECRET && e.ESMS_API_KEY && e.ESMS_SECRET_KEY && e.ESMS_BRANDNAME && e.ESMS_TEMPLATE);

async function sendSms(env: Env, phone: string, code: string): Promise<boolean> {
  const sandbox = env.ESMS_SANDBOX === "1";
  if (sandbox) console.log(`[sandbox] OTP ${code}`);
  const res = await fetch("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ApiKey: env.ESMS_API_KEY,
      SecretKey: env.ESMS_SECRET_KEY,
      Brandname: env.ESMS_BRANDNAME,
      SmsType: "2",
      IsUnicode: "0",
      Sandbox: sandbox ? "1" : "0",
      Phone: phone,
      Content: env.ESMS_TEMPLATE!.replace("{code}", code),
      RequestId: crypto.randomUUID(),
    }),
  });
  const out = (await res.json().catch(() => ({}))) as { CodeResult?: string };
  // 100 means eSMS took the message. Anything else is logged without the number.
  if (out.CodeResult !== "100") console.error("eSMS refused the message", res.status, out.CodeResult);
  return out.CodeResult === "100";
}

async function sendAlertSms(env: Env, phone: string, text: string): Promise<boolean> {
  if (!env.ESMS_API_KEY || !env.ESMS_SECRET_KEY || !env.ESMS_BRANDNAME) return false;
  const sandbox = env.ESMS_SANDBOX === "1";
  if (sandbox) console.log("[sandbox] ALERT");
  const res = await fetch("https://rest.esms.vn/MainService.svc/json/SendMultipleMessage_V4_post_json/", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      ApiKey: env.ESMS_API_KEY,
      SecretKey: env.ESMS_SECRET_KEY,
      Brandname: env.ESMS_BRANDNAME,
      SmsType: "2",
      IsUnicode: "0",
      Sandbox: sandbox ? "1" : "0",
      Phone: phone,
      Content: text.slice(0, 300),
      RequestId: crypto.randomUUID(),
    }),
  }).catch(() => null);
  const out = (await res?.json().catch(() => ({}))) as { CodeResult?: string } | undefined;
  return out?.CodeResult === "100";
}

async function human(env: Env, token: string | undefined, ip: string) {
  if (!env.TURNSTILE_SECRET) return true;
  const form = new FormData();
  form.set("secret", env.TURNSTILE_SECRET);
  form.set("response", token ?? "");
  form.set("remoteip", ip);
  const r = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
  return !!((await r.json()) as { success?: boolean }).success;
}

const desk = async <T>(env: Env, op: DeskOp) => {
  const r = await env.DESK.get(env.DESK.idFromName("desk")).fetch("https://desk/", { method: "POST", body: JSON.stringify(op) });
  return { ok: r.ok, data: (await r.json()) as T };
};
/** Too short is the same as not set. */
const strong = (k?: string) => (k && k.length >= 20 ? k : undefined);
const deskOpen = (env: Env) => !!(strong(env.DESK_KEY) || strong(env.ADMIN_KEY));
/** Hashed first, so the comparison takes the same time whatever was sent. */
async function holds(req: Request, ...keys: (string | undefined)[]) {
  const given = await hmac("desk", req.headers.get("authorization")?.replace(/^Bearer /, "") ?? "");
  let ok = false;
  for (const k of keys) if (strong(k) && same(given, await hmac("desk", k!))) ok = true;
  return ok;
}
const ipOf = (req: Request) => req.headers.get("cf-connecting-ip") ?? "local";
const line = (x: unknown, max = MAX_Q) => String(x ?? "").replace(/[<>]/g, " ").trim().slice(0, max);

async function chat(req: Request, env: Env, url: URL): Promise<Response> {
  const path = url.pathname.slice("/api/chat/".length);
  if (path === "status") return json({ ai: !!env.ANTHROPIC_API_KEY, human: deskOpen(env) });

  if (path === "ticket" && req.method === "GET") {
    const { data: t } = await desk<Ticket | null>(env, { op: "get", id: url.searchParams.get("id") ?? "" });
    return t ? json({ answer: t.answer ?? null }) : json({ error: "not_found" }, 404);
  }

  if (path === "desk") {
    if (!deskOpen(env)) return json({ error: "not_configured" }, 503);
    if (!(await holds(req, env.DESK_KEY, env.ADMIN_KEY))) return json({ error: "key" }, 401);
    if (req.method === "POST") {
      const b = (await req.json().catch(() => ({}))) as { op?: string; id?: string; answer?: string; ruleQ?: string };
      const id = String(b.id ?? "");
      if (b.op === "drop") return json((await desk(env, { op: "drop", id })).data);
      const answer = line(b.answer, 1500);
      if (b.op !== "decide" || !answer) return json({ error: "answer" }, 400);
      const r = await desk(env, { op: "decide", id, answer, ruleQ: line(b.ruleQ) || undefined });
      return json(r.data, r.ok ? 200 : 404);
    }
    const [tickets, rulings] = await Promise.all([desk<Ticket[]>(env, { op: "list" }), desk<Ruling[]>(env, { op: "rulings" })]);
    return json({ tickets: tickets.data, rulings: rulings.data });
  }

  if (path !== "ask" || req.method !== "POST") return json({ error: "not_found" }, 404);
  if (!env.ANTHROPIC_API_KEY && !deskOpen(env)) return json({ error: "not_configured" }, 503);
  const b = (await req.json().catch(() => ({}))) as { q?: string; prev?: unknown; at?: string };
  const q = line(b.q);
  if (q.length < 2) return json({ error: "question" }, 400);
  const byIp = await gate(env, `chat:${ipOf(req)}`, { op: "request", max: 30, cooldown: 1500 });
  if (!byIp.ok) return json({ error: "too_many", ...((await byIp.json()) as object) }, 429);

  const [rulings, venues] = await Promise.all([desk<Ruling[]>(env, { op: "rulings" }), site(env, "venues", {}).then((r) => r.json() as Promise<Venue[]>)]);
  const sources = [...rulings.data.map(rulingSource), ...RULE_SOURCES, ...venues.map(venueSource)];
  const ask: Ask = { q, prev: Array.isArray(b.prev) ? b.prev.slice(-4).map((x) => line(x)) : [], at: sources.find((s) => s.id === b.at)?.id };
  // A ceiling for the whole site: past it, questions wait for a person instead of running up the bill.
  const room = env.ANTHROPIC_API_KEY && (await gate(env, "chat:all", { op: "request", max: 600, cooldown: 0 })).ok;
  const d = await decide(ask, sources, room ? claude(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY })) : null);
  console.log(JSON.stringify({ at: "chat.decision", status: d.status, reason: d.status === "waiting" ? d.reason : undefined, sources: d.status === "answered" ? d.sources.map((s) => s.id) : undefined }));

  if (d.status === "answered") return json({ status: d.status, reply: d.reply, sources: d.sources.map(({ id, label, href }) => ({ id, label, href })) });
  if (d.status === "off_topic" || !deskOpen(env)) return json({ status: d.status });
  if (!(await gate(env, `ticket:${ipOf(req)}`, { op: "request", max: 10, cooldown: 0 })).ok) return json({ error: "too_many", retry: 3600 }, 429);
  const { data } = await desk<{ id: string }>(env, { op: "add", ticket: { q, prev: ask.prev, reason: d.reason, draft: d.draft } });
  return json({ status: d.status, ticket: data.id });
}

async function places(req: Request, env: Env, url: URL): Promise<Response> {
  const key = env.GOOGLE_PLACES_KEY;
  if (url.pathname === "/api/places/status") return json({ ready: !!key });
  if (!key) return json({ error: "not_configured" }, 503);
  // Every call here is billed to the site's Google account.
  const spend = async (what: string, max: number, all: number) =>
    (await gate(env, `${what}:${ipOf(req)}`, { op: "request", max, cooldown: 0 })).ok && (await gate(env, `${what}:all`, { op: "request", max: all, cooldown: 0 })).ok;
  if (url.pathname === "/api/places/photo") {
    const name = url.searchParams.get("name") ?? "";
    if (!PHOTO.test(name)) return json({ error: "photo" }, 400);
    if (!(await spend("photo", 120, 600))) return json({ error: "too_many" }, 429);
    const uri = await photoUri(key, name);
    return uri ? new Response(null, { status: 302, headers: { location: uri, "cache-control": "no-store" } }) : json({ error: "not_found" }, 404);
  }
  const want = url.pathname === "/api/places" ? parseSearch(url.searchParams) : null;
  if (!want) return json({ error: "search" }, 400);
  if (!(await spend("places", 20, 100))) return json({ error: "too_many" }, 429);
  const found = await searchPlaces(key, want);
  return found ? json({ places: found }) : json({ error: "google" }, 502);
}

const site = (env: Env, path: string, body: unknown) => env.SITE.get(env.SITE.idFromName("site")).fetch(`https://site/${path}`, { method: "POST", body: JSON.stringify(body) });
const COOKIE = "sc_session";
const session = (req: Request) => req.headers.get("cookie")?.match(/(?:^|;\s*)sc_session=([0-9a-f]{64})/)?.[1];
const tooMany = () => json({ error: "Bạn thử hơi nhiều lần. Chờ ít phút rồi thử lại nhé.", code: "too_many" }, 429);

/** Passes the answer on and turns the session token into a cookie scripts cannot read. `drop` gets a profile photo that is no longer used. */
async function reply(url: URL, r: Response, drop?: (photo: string) => void): Promise<Response> {
  const { token, gone, ...data } = (await r.json()) as { token?: string | null; gone?: string };
  if (gone) drop?.(gone);
  const out = json(data, r.status);
  if (token !== undefined) out.headers.append("set-cookie", `${COOKIE}=${token ?? ""}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${token ? 60 * 86_400 : 0}${url.protocol === "https:" ? "; Secure" : ""}`);
  return out;
}

/** Only ever filled in below, after a proof was checked, like `ai`. Never taken from the browser. */
const INSIDE = new Set(["phone-proved", "phone-linked", "mail-proved", "mail-linked"]);
/** Everything people do in the app. The browser sends { op, ... } and gets the fresh state back. */
async function app(req: Request, env: Env, url: URL, run: Run): Promise<Response> {
  const body = await bodyOf(req);
  const op = String(body?.op ?? "");
  if (!body || !op || INSIDE.has(op) || "ai" in body) return json({ error: "Yêu cầu không hợp lệ." }, 400);
  const ip = ipOf(req);
  const spend = async (key: string, max: number) => (await gate(env, key, { op: "request", max, cooldown: 0 })).ok;
  if (op === "login" && !((await spend(`login:${ip}`, 40)) && (await spend(`login:${normalizePhone(String(body.phone ?? "")) ?? "?"}`, 20)))) return tooMany();
  if (op === "reset-password" && !((await spend(`reset:${ip}`, 10)) && (await spend(`reset:${normalizePhone(String(body.phone ?? "")) ?? "?"}`, 5)))) return tooMany();
  if (op === "change-password" && !(await spend(`password:${ip}`, 20))) return tooMany();
  if (op === "register" && !(await spend(`register:${ip}`, 20))) return tooMany();
  if ((op === "contact" || op === "lead") && !(await spend(`contact:${ip}`, 8))) return tooMany();
  if (op === "set-phone" && !(await spend(`number:${ip}`, 20))) return tooMany();
  // Email took over from Telegram. Until email can be sent, Telegram stays, so nobody is locked out.
  const mode = { sms: ready(env), tg: tgOn(env), mail: mailReady(env), googleId: env.GOOGLE_CLIENT_ID };
  const call = { ...body, token: session(req), ...mode };
  if (op === "login-mail" || op === "link-mail") {
    const key = mailReady(env) ? await mailKey(env) : null;
    const email = key ? await readToken(key, String(body.proof ?? ""), Date.now()) : null;
    if (!email) return json({ error: "Mã xác thực đã hết hạn. Bấm gửi lại mã." }, 401);
    const proofId = await hmac(key!, `used:${String(body.proof)}`);
    if (op === "link-mail") return reply(url, await site(env, "run", { op: "mail-linked", email, proofId, token: session(req), ...mode }));
    return reply(url, await site(env, "run", { op: "mail-proved", email, sure: true, proofId, name: body.name, pass: body.pass, ...mode }));
  }
  if (op === "login-google" || op === "link-google") {
    if (!(await spend(`google:${ip}`, 40))) return tooMany();
    const credential = String(body.credential ?? "");
    const who = await googlePerson(env, credential);
    if (!who) return json({ error: "Chưa đăng nhập được bằng Google. Bạn thử lại nhé." }, 401);
    const proofId = await hmac("google", credential);
    if (op === "link-google") return reply(url, await site(env, "run", { op: "mail-linked", email: who.email, google: who.sub, sure: who.sure, proofId, token: session(req), ...mode }));
    return reply(url, await site(env, "run", { op: "mail-proved", email: who.email, google: who.sub, sure: who.sure, proofId, name: who.name, ...mode }));
  }
  if (op === "login-sms" || op === "verify-phone") {
    const key = ready(env) || tgOn(env) ? await otpKey(env) : null;
    const phone = key ? await readToken(key, String(body.proof ?? ""), Date.now()) : null;
    if (!phone) return json({ error: "Mã xác thực đã hết hạn. Bấm gửi lại mã." }, 401);
    // One proof, one use: the site keeps the mark of every proof that has done its work.
    const proofId = await hmac(key!, `used:${String(body.proof)}`);
    if (op === "verify-phone") return reply(url, await site(env, "run", { op: "phone-linked", phone, proofId, token: session(req), ...mode }));
    return reply(url, await site(env, "run", { op: "phone-proved", phone, proofId, name: body.name, pass: body.pass, ...mode }));
  }
  if (op === "save-skills" && env.ANTHROPIC_API_KEY && call.token && SPORTS.some((s) => s.id === body.sport)) {
    const answers = cleanAnswers(body.sport as SportId, body);
    // Past the ceiling the rules answer instead, so the bill stays bounded.
    if (answers && (await spend(`assess:${ip}`, 12)) && (await spend("assess:all", 300))) Object.assign(call, { ai: await askClaude(new Anthropic({ apiKey: env.ANTHROPIC_API_KEY }), body.sport as SportId, answers) });
  }
  if (op === "safety-alert") {
    const res = await site(env, "run", call);
    if (!res.ok) return reply(url, res);
    const data = (await res.json()) as { token?: string | null; phone?: string; alertText?: string; [k: string]: unknown };
    let smsSent = false;
    if (data.phone && data.alertText) smsSent = await sendAlertSms(env, data.phone, data.alertText);
    const { phone: _p, token: _t, ...rest } = data;
    return json({ ...rest, smsSent });
  }
  const done = await site(env, "run", call);
  const news = newsOf(op);
  // At most 30 an hour, so a flood of messages does not flood the phone too.
  if (done.ok && news) run.waitUntil(spend("telegram:all", 30).then((ok) => ok && telegram(env, `${news}\n${url.origin}/admin/`)));
  return reply(url, done, (p) => run.waitUntil(removePhoto(env, p)));
}

async function images(req: Request, env: Env, url: URL): Promise<Response> {
  if (req.method === "GET") {
    if (/^\/api\/img\/[csa]\//i.test(url.pathname)) return (await photoFrom(env, url.pathname, req.headers.get("accept") ?? "image/*")) ?? json({ error: "not_found" }, 404);
    const id = url.pathname.slice("/api/img/".length);
    if (!/^img-[0-9a-f]{16}$/.test(id)) return json({ error: "not_found" }, 404);
    const r = await env.SITE.get(env.SITE.idFromName("site")).fetch(`https://site/image?id=${id}`);
    if (!r.ok) return json({ error: "not_found" }, 404);
    return new Response(r.body, { headers: { "content-type": r.headers.get("content-type")!, "cache-control": "public, max-age=31536000, immutable", "x-content-type-options": "nosniff" } });
  }
  if (req.method !== "POST" || url.pathname !== "/api/img") return json({ error: "not_found" }, 404);
  const admin = req.headers.has("authorization");
  if (admin && !(await adminGate(req, env))) return json({ error: "Mã admin không đúng." }, 401);
  // Asked before anything is read or stored: only people who are signed in may add photos, and only so many an hour.
  const by = admin ? "admin" : ((await (await env.SITE.get(env.SITE.idFromName("site")).fetch("https://site/who", { headers: { "x-session": session(req) ?? "" } })).json()) as { id?: string }).id;
  if (!by) return json({ error: "Bạn cần đăng nhập trước.", code: "login" }, 401);
  if (!admin && !(await gate(env, `img:${by}`, { op: "request", max: 40, cooldown: 0 })).ok) return tooMany();
  if (Number(req.headers.get("content-length") ?? 0) > MAX_IMAGE) return json({ error: "Ảnh quá nặng, tối đa 1,5 MB." }, 413);
  const bytes = new Uint8Array(await req.arrayBuffer());
  if (bytes.length > MAX_IMAGE) return json({ error: "Ảnh quá nặng, tối đa 1,5 MB." }, 413);
  // The file's own first bytes decide its type, not what the browser claims.
  const mime = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff ? "image/jpeg" : bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e ? "image/png" : String.fromCharCode(...bytes.slice(0, 4), ...bytes.slice(8, 12)) === "RIFFWEBP" ? "image/webp" : null;
  if (!mime) return json({ error: "Chỉ nhận ảnh JPG, PNG hoặc WEBP." }, 415);
  if (cloudinaryReady(env)) {
    const uploaded = await uploadToCloudinary(env, bytes, mime, url.searchParams.get("for") === "me" ? `me-${admin ? crypto.randomUUID().replace(/-/g, "").slice(0, 16) : await avatarMark(by)}-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}` : undefined);
    if (uploaded) {
      const at = insideUrl(uploaded.url);
      // Profile photos belong to their owner's page, not to the admin's list.
      if (url.searchParams.get("for") !== "me") await site(env, "note-image", { url: at, size: uploaded.size, by });
      return json({ url: at, size: uploaded.size, at: Date.now(), by: admin ? "admin" : "user" });
    }
  }
  return env.SITE.get(env.SITE.idFromName("site")).fetch(`https://site/image${admin ? "?admin=1" : ""}`, { method: "POST", headers: { "content-type": mime, "x-session": session(req) ?? "" }, body: bytes });
}

/** Wrong keys are counted per address, so nobody can try them one after another. */
async function adminGate(req: Request, env: Env) {
  const name = `admin:${ipOf(req)}`;
  // "peek" asks without counting: a right key costs nothing, twenty wrong ones close the door for the hour.
  if (!(await gate(env, name, { op: "peek", max: 20 })).ok) return false;
  if (await holds(req, env.ADMIN_KEY)) return true;
  await gate(env, name, { op: "request", max: 20, cooldown: 0 });
  return false;
}
async function admin(req: Request, env: Env, run: Run): Promise<Response> {
  if (!strong(env.ADMIN_KEY)) return json({ error: "Trang admin chưa bật. Cần đặt ADMIN_KEY trên máy chủ, xem README.", code: "not_configured" }, 503);
  if (!(await adminGate(req, env))) return json({ error: "Mã admin không đúng.", code: "key" }, 401);
  const body = (await bodyOf(req)) ?? {};
  const done = await site(env, "admin", body);
  if (/^(del-user|drop-avatar|put-user|del-image)$/.test(String(body.op)) && done.ok) {
    const { gone, ...rest } = (await done.json()) as { gone?: string };
    if (gone) run.waitUntil(removePhoto(env, gone, body.op === "del-image"));
    return json(rest);
  }
  if (body.op !== "reply-inbox" || !done.ok) return done;
  const { mail: m, ...rest } = (await done.json()) as { mail?: { to: string; text: string } };
  return json({ ...rest, mailed: !!m && (await mail(env, m.to, `${await siteName(env)} trả lời tin nhắn của bạn`, m.text, undefined, await siteName(env))) });
}

/** The name the admin gave the site, for the emails it sends. */
const siteName = async (env: Env) => ((await (await site(env, "brand", {})).json()) as { name?: string }).name ?? BRAND;
const tgSite = async <T>(env: Env, body: unknown) => (await (await site(env, "tg", body)).json()) as T;
/** Makes a code for this number, keeps only its hash, and sends it to the chat that proved the number, or with no chat to the number itself. */
async function codeTo(env: Env, chat: string | null, phone: string, own = false): Promise<"sent" | "wait" | "failed"> {
  // Anyone can ask for a code by typing a number. The person who holds the phone has their own allowance, so strangers cannot use it up.
  if (!(await gate(env, `${own ? "tgown" : "tg"}:${phone}`, own ? { op: "request", max: 10, cooldown: 5000 } : { op: "request" })).ok) return "wait";
  const code = newCode();
  await gate(env, `tg:${phone}`, { op: "arm", hash: await hmac((await otpKey(env))!, `tg:${phone}:${code}`) });
  return (await (chat ? sendTgCode(env, chat, code) : sendByNumber(env, phone, code))) ? "sent" : "failed";
}
const tgOn = (env: Env) => tgReady(env) && !mailReady(env);
/** Sign-in codes by email: /start sends one, /verify answers it. The answer never says whether the address has an account. */
async function mailCodes(req: Request, env: Env, url: URL): Promise<Response> {
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
  if (!mailReady(env)) return json({ error: "not_configured" }, 503);
  const body = await bodyOf(req);
  const email = cleanEmail(body?.email);
  if (!email) return json({ error: "email" }, 400);
  const key = await mailKey(env), box = `mail:${await hmac(key, email)}`, ip = ipOf(req);
  if (url.pathname === "/api/mail/start") {
    const byIp = await gate(env, `mailip:${ip}`, { op: "request", max: 15, cooldown: 0 });
    if (!byIp.ok) return json({ error: "too_many", ...((await byIp.json()) as object) }, 429);
    const byBox = await gate(env, box, { op: "request" });
    if (!byBox.ok) return json({ error: "too_many", ...((await byBox.json()) as object) }, 429);
    // Whoever sends the email counts every one, so an hour has a ceiling for the whole site.
    if (!(await gate(env, "mail:all", { op: "request", max: mailCeiling(env), cooldown: 0 })).ok) return json({ error: "busy" }, 503);
    const code = newCode();
    await gate(env, box, { op: "arm", hash: await hmac(key, `${email}:${code}`) });
    return (await sendMailCode(env, email, code, await siteName(env))) ? json({ sent: true }) : json({ error: "mail" }, 502);
  }
  if (url.pathname === "/api/mail/verify") {
    if (!(await gate(env, `mailtry:${ip}`, { op: "request", max: 60, cooldown: 0 })).ok) return json({ error: "too_many", retry: 3600 }, 429);
    const code = String(body!.code ?? "");
    if (!/^\d{6}$/.test(code)) return json({ error: "code" }, 400);
    const out = (await (await gate(env, box, { op: "check", hash: await hmac(key, `${email}:${code}`) })).json()) as { result: string; left: number };
    return out.result === "ok" ? json({ ok: true, token: await signToken(key, email, Date.now()) }) : json({ error: out.result, left: out.left }, 401);
  }
  return json({ error: "not_found" }, 404);
}
/** Sign-in codes over Telegram: /start asks for one, /verify answers it, /hook is where Telegram itself writes. */
async function telegramCodes(req: Request, env: Env, url: URL): Promise<Response> {
  if (!tgReady(env)) return json({ error: "not_configured" }, 503);
  if (url.pathname === "/api/tg/hook") {
    if (!same(req.headers.get("x-telegram-bot-api-secret-token") ?? "", await hookKey(env))) return json({ error: "key" }, 401);
    // Switched off: still answered, or Telegram would keep sending the same message.
    if (!tgOn(env)) return json({ ok: true });
    const m = ((await bodyOf(req)) as TgUpdate | null)?.message;
    const chat = m?.chat?.type === "private" && m.chat.id ? String(m.chat.id) : "";
    if (!chat || !(await gate(env, `tgchat:${chat}`, { op: "request", max: 30, cooldown: 0 })).ok) return json({ ok: true });
    if (m!.contact) {
      // A contact card can be anybody's. Only the sender's own carries their id.
      const own = !!m!.from?.id && m!.contact.user_id === m!.from.id;
      const phone = own ? normalizePhone(String(m!.contact.phone_number ?? "")) : null;
      const { result } = own ? await tgSite<{ result: string }>(env, { op: "contact", chat, phone }) : { result: "card" };
      if (result === "ok") {
        const r = await codeTo(env, chat, phone!, true);
        if (r === "wait") await tell(env, chat, "Bạn vừa xin mã rồi. Chờ một phút rồi bấm gửi lại trên trang nhé.");
      } else await tell(env, chat, result === "card" ? "Bạn bấm nút Chia sẻ số điện thoại để gửi số của chính mình nhé." : result === "other" ? "Số Telegram này khác số bạn nhập trên trang. Quay lại trang và nhập đúng số nhé." : `Phiên này đã hết hạn. Mở lại trang đăng nhập nhé: ${url.origin}/dang-nhap/`);
      return json({ ok: true });
    }
    const nonce = m!.text?.match(/^\/start ([0-9a-f]{32})$/)?.[1];
    if (nonce && (await tgSite<{ result: boolean }>(env, { op: "open", nonce, chat })).result) await askNumber(env, chat, url.origin);
    else if (m!.text?.startsWith("/start")) await tell(env, chat, `Để nhận mã, bạn bấm Đăng nhập bằng Telegram ở trang này nhé: ${url.origin}/dang-nhap/`);
    return json({ ok: true });
  }

  if (!tgOn(env)) return json({ error: "not_configured" }, 503);
  const origin = req.headers.get("origin");
  if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
  const body = await bodyOf(req);
  const phone = normalizePhone(String(body?.phone ?? ""));
  if (!phone || looksFake(phone)) return json({ error: "phone" }, 400);
  const ip = ipOf(req);

  if (url.pathname === "/api/tg/start") {
    const byIp = await gate(env, `ip:${ip}`, { op: "request", max: 15, cooldown: 0 });
    if (!byIp.ok) return json({ error: "too_many", ...((await byIp.json()) as object) }, 429);
    const at = await tgSite<{ chat?: string; nonce?: string }>(env, { op: "start", phone, fresh: !!body!.fresh });
    if (at.chat) {
      const r = await codeTo(env, at.chat, phone);
      if (r === "sent") return json({ sent: true });
      if (r === "wait") return json({ error: "too_many", retry: 60 }, 429);
      // They may have blocked the bot or left Telegram: start over with the link.
      Object.assign(at, await tgSite<{ nonce?: string }>(env, { op: "start", phone, fresh: true }));
    }
    // Each of these costs money, so an hour has a ceiling. Past it, or when the number has no Telegram, the free bot takes over.
    if (env.TELEGRAM_GATEWAY && !body!.fresh && (await gate(env, "gateway", { op: "request", max: 60, cooldown: 0 })).ok) {
      const r = await codeTo(env, null, phone);
      if (r === "sent") return json({ sent: true, chat: "Verification Codes" });
      if (r === "wait") return json({ error: "too_many", retry: 60 }, 429);
    }
    const name = await botName(env, url.origin);
    return name ? json({ link: `https://t.me/${name}?start=${at.nonce}` }) : json({ error: "telegram" }, 502);
  }
  if (url.pathname === "/api/tg/verify") {
    if (!(await gate(env, `tgtry:${ip}`, { op: "request", max: 60, cooldown: 0 })).ok) return json({ error: "too_many", retry: 3600 }, 429);
    const code = String(body!.code ?? "");
    if (!/^\d{6}$/.test(code)) return json({ error: "code" }, 400);
    const key = (await otpKey(env))!;
    const out = (await (await gate(env, `tg:${phone}`, { op: "check", hash: await hmac(key, `tg:${phone}:${code}`) })).json()) as { result: string; left: number };
    return out.result === "ok" ? json({ ok: true, token: await signToken(key, phone, Date.now()) }) : json({ error: out.result, left: out.left }, 401);
  }
  return json({ error: "not_found" }, 404);
}

export default {
  /** Every three days: sends what Supabase has not got yet, and keeps the free project from going to sleep. */
  async scheduled(_: unknown, env: Env): Promise<void> {
    const r = (await (await env.SITE.get(env.SITE.idFromName("site")).fetch("https://site/sync")).json()) as { ready: boolean; ok: boolean; left: number };
    console.log(JSON.stringify({ at: "sync.cron", ...r }));
    if (r.ready && !r.ok) await telegram(env, `Chưa lưu được dữ liệu sang Supabase, còn ${r.left} mục đang chờ.`);
  },
  async fetch(req: Request, env: Env, run: Run = { waitUntil: () => {} }): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith("/api/")) return env.ASSETS.fetch(req);
    if (/^\/api\/(chat|places)(\/|$)/.test(url.pathname)) {
      const from = req.headers.get("origin");
      if (from && from !== url.origin) return json({ error: "origin" }, 403);
      return url.pathname.startsWith("/api/chat/") ? chat(req, env, url) : places(req, env, url);
    }
    if (/^\/api\/(app|img|admin)(\/|$)/.test(url.pathname)) {
      if (req.method !== "GET" && (req.headers.get("origin") ?? url.origin) !== url.origin) return json({ error: "origin" }, 403);
      if (url.pathname.startsWith("/api/img")) return images(req, env, url);
      if (req.method !== "POST") return json({ error: "not_found" }, 404);
      return url.pathname === "/api/admin" ? admin(req, env, run) : url.pathname === "/api/app" ? app(req, env, url, run) : json({ error: "not_found" }, 404);
    }
    if (url.pathname.startsWith("/api/mail/") && req.method === "POST") return mailCodes(req, env, url);
    if (url.pathname === "/api/tg/share" && req.method === "GET") return sharePage();
    if (url.pathname.startsWith("/api/tg/") && req.method === "POST") return telegramCodes(req, env, url);
    if (url.pathname === "/api/otp/status") return json({ ready: ready(env) });
    if (req.method !== "POST" || !/^\/api\/otp\/(send|verify)$/.test(url.pathname)) return json({ error: "not_found" }, 404);
    const origin = req.headers.get("origin");
    if (origin && origin !== url.origin) return json({ error: "origin" }, 403);
    if (!ready(env)) return json({ error: "not_configured" }, 503);

    const body = (await req.json().catch(() => ({}))) as { phone?: string; code?: string; turnstile?: string };
    const phone = normalizePhone(String(body.phone ?? ""));
    if (!phone || looksFake(phone)) return json({ error: "phone" }, 400);

    if (url.pathname === "/api/otp/send") {
      const ip = req.headers.get("cf-connecting-ip") ?? "local";
      if (!(await human(env, body.turnstile, ip))) return json({ error: "bot" }, 403);
      const byIp = await gate(env, `ip:${ip}`, { op: "request", max: 15, cooldown: 0 });
      if (!byIp.ok) return json({ error: "too_many", ...((await byIp.json()) as object) }, 429);
      const byPhone = await gate(env, `tel:${phone}`, { op: "request" });
      if (!byPhone.ok) return json({ error: "too_many", ...((await byPhone.json()) as object) }, 429);
      const code = newCode();
      await gate(env, `tel:${phone}`, { op: "arm", hash: await hmac(env.OTP_SECRET!, `${phone}:${code}`) });
      return (await sendSms(env, phone, code)) ? json({ ok: true, ttl: TTL / 1000 }) : json({ error: "sms" }, 502);
    }

    const code = String(body.code ?? "");
    if (!/^\d{6}$/.test(code)) return json({ error: "code" }, 400);
    const res = await gate(env, `tel:${phone}`, { op: "check", hash: await hmac(env.OTP_SECRET!, `${phone}:${code}`) });
    const out = (await res.json()) as { result: string; left: number };
    if (out.result !== "ok") return json({ error: out.result, left: out.left }, 401);
    return json({ ok: true, token: await signToken(env.OTP_SECRET!, phone, Date.now()) });
  },
};
