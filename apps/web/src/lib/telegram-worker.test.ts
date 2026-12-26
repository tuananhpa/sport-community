import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { OtpGate, Site } from "../../worker/index";
import { hookKey } from "../../worker/telegram";
import { avatarMark } from "../../worker/site";
import type { Snapshot } from "./types";
import { sqlite } from "./test-sqlite";

const TOKEN = "123:bot-token-for-tests";
type Sent = { method: string; body: { phone_number?: string; code?: string; ttl?: number; chat_id?: string; text?: string; url?: string; secret_token?: string; reply_markup?: unknown } };
function setup(over: Record<string, string> = {}) {
  const sent: Sent[] = [], store: string[] = [];
  let blocked = false, noTelegram = false;
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    if (url.includes("cloudinary")) { store.push(`${url} ${String(init.body)}`); return Response.json({ secure_url: `https://res.cloudinary.com/demo/image/upload/v12/sport-community/uploads/${(init.body as FormData).get?.("public_id")}.jpg`, bytes: 3 }); }
    const method = url.split("/").pop()!;
    const body = JSON.parse(String(init.body)) as Sent["body"];
    sent.push({ method, body });
    if (method === "sendVerificationMessage" && noTelegram) return Response.json({ ok: false, error: "PHONE_NUMBER_NOT_FOUND" });
    if (method === "sendMessage" && blocked) return Response.json({ ok: false }, { status: 403 });
    return Response.json({ ok: true, result: method === "getMe" ? { username: "TestBot" } : true });
  });
  vi.spyOn(console, "error").mockImplementation(() => {});
  const objects = new Map<string, { fetch(r: Request): Promise<Response> }>();
  const space = (Cls: new (ctx: never, env?: never) => { fetch(r: Request): Promise<Response> }) => ({
    idFromName: (n: string) => n,
    get: (id: unknown) => {
      const k = `${Cls.name}:${String(id)}`;
      if (!objects.has(k)) {
        const m = new Map<string, unknown>();
        objects.set(k, new Cls({ storage: { get: async (x: string) => m.get(x), put: async (x: string, v: unknown) => void m.set(x, v), setAlarm: async () => {}, getAlarm: async () => null, deleteAll: async () => m.clear(), sql: sqlite() }, blockConcurrencyWhile: (f: () => Promise<unknown>) => f() } as never));
      }
      return { fetch: (u: string, i?: RequestInit) => objects.get(k)!.fetch(new Request(u, i)) };
    },
  });
  const env = { ASSETS: { fetch: async () => new Response("page") }, OTP: space(OtpGate as never), DESK: space(OtpGate as never), SITE: space(Site as never), TELEGRAM_API: TOKEN, ADMIN_KEY: "a-long-enough-admin-key", ...over };
  const later: Promise<unknown>[] = [];
  const raw = (path: string, body: unknown, headers: Record<string, string> = {}) => worker.fetch(new Request(`https://app.test${path}`, { method: "POST", body: body instanceof Uint8Array ? body as never : JSON.stringify(body), headers }), env as never, { waitUntil: (p) => void later.push(p) });
  const call = async (path: string, body: unknown, headers?: Record<string, string>) => { const r = await raw(path, body, headers); return { status: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "", body: (await r.json()) as Record<string, unknown> & { snap: Snapshot; link?: string; token?: string } }; };
  const hook = async (message: unknown, key?: string) => call("/api/tg/hook", { message }, { "x-telegram-bot-api-secret-token": key ?? (await hookKey(env)) });
  const get = (path: string) => worker.fetch(new Request(`https://app.test${path}`), env as never);
  const app = (body: object, cookie = "") => call("/api/app", body, { cookie });
  const contact = (chat: number, phone: string, of = chat) => hook({ chat: { id: chat, type: "private" }, from: { id: chat }, contact: { phone_number: phone, user_id: of } });
  const open = (chat: number, link: string) => hook({ chat: { id: chat, type: "private" }, from: { id: chat }, text: `/start ${link.split("start=")[1]}` });
  const last = () => sent.filter((x) => x.method === "sendMessage").at(-1)?.body;
  const code = () => last()?.text?.match(/^\d{6}/)?.[0] ?? "";
  /** The whole way round, as one person with one phone and one Telegram. */
  const prove = async (chat: number, phone: string) => {
    const s = await call("/api/tg/start", { phone });
    if (s.body.link) { await open(chat, s.body.link); await contact(chat, `84${phone.slice(1)}`); }
    return (await call("/api/tg/verify", { phone, code: code() })).body.token!;
  };
  return { get, sent, store, call, raw, hook, app, contact, open, last, code, prove, later, block: (x: boolean) => { blocked = x; }, absent: () => { noTelegram = true; } };
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
const A = "0903214615", B = "0912345679", PASS = "mat-khau-1";

describe("codes straight to a phone number", () => {
  const byNumber = (t: ReturnType<typeof setup>) => t.sent.filter((x) => x.method === "sendVerificationMessage");
  it("needs no bot, and the code signs the person in", async () => {
    const t = setup({ TELEGRAM_API: "9:another-bot", TELEGRAM_GATEWAY: "gateway-token" });
    const s = await t.call("/api/tg/start", { phone: A });
    expect(s.body).toEqual({ sent: true, chat: "Verification Codes" });
    const [m] = byNumber(t);
    expect(m.body).toMatchObject({ phone_number: "+84903214615", ttl: 300 });
    expect(m.body.code).toMatch(/^\d{6}$/);
    expect(t.sent).toHaveLength(1);
    const proof = (await t.call("/api/tg/verify", { phone: A, code: m.body.code })).body.token;
    expect((await t.app({ op: "login-sms", proof, name: "Minh Anh" })).body.snap.me).toMatchObject({ phone: A, verified: "sms" });
  });
  it("falls back to the free bot when the number has no Telegram or the person asks for it", async () => {
    const t = setup({ TELEGRAM_API: "9:another-bot", TELEGRAM_GATEWAY: "gateway-token" });
    expect((await t.call("/api/tg/start", { phone: B, fresh: true })).body.link).toContain("t.me/TestBot");
    expect(byNumber(t)).toHaveLength(0);
    t.absent();
    expect((await t.call("/api/tg/start", { phone: A })).body.link).toContain("t.me/TestBot");
  });
  it("cannot be made to spend without end", async () => {
    const t = setup({ TELEGRAM_API: "9:another-bot", TELEGRAM_GATEWAY: "gateway-token" });
    expect((await t.call("/api/tg/start", { phone: A })).status).toBe(200);
    expect((await t.call("/api/tg/start", { phone: A })).status).toBe(429);
    for (let i = 0; i < 70; i++) await t.raw("/api/tg/start", { phone: `09032${String(14700 + i * 13)}` }, { "cf-connecting-ip": `10.0.0.${i}` });
    expect(byNumber(t).length).toBeLessThanOrEqual(60);
    expect(byNumber(t).length).toBeGreaterThan(40);
  });
});

describe("codes over Telegram", () => {
  it("asks for the number in the bot, sends a code, and signs a new person up", async () => {
    const t = setup();
    const s = await t.call("/api/tg/start", { phone: A });
    expect(s.body.link).toMatch(/^https:\/\/t\.me\/TestBot\?start=[0-9a-f]{32}$/);
    const hookCall = t.sent.find((x) => x.method === "setWebhook")!.body;
    expect(hookCall.url).toBe("https://app.test/api/tg/hook");
    expect(hookCall.secret_token).toMatch(/^[\w-]{20,}$/);
    expect(JSON.stringify(s.body)).not.toContain(TOKEN);
    await t.open(7, s.body.link!);
    const asks = t.sent.filter((x) => x.method === "sendMessage").map((x) => JSON.stringify(x.body.reply_markup));
    expect(asks[0]).toContain("request_contact");
    // The button people see in the message itself opens our own page, which only Telegram may frame.
    expect(asks[1]).toContain('"web_app":{"url":"https://app.test/api/tg/share"}');
    const page = await t.get("/api/tg/share");
    expect(page.status).toBe(200);
    expect(page.headers.get("content-security-policy")).toContain("frame-ancestors https://web.telegram.org");
    expect(await page.text()).toContain("requestContact");
    await t.contact(7, "+84 903 214 615");
    const proof = (await t.call("/api/tg/verify", { phone: A, code: t.code() })).body.token;
    expect((await t.app({ op: "login-sms", proof })).body.needName).toBe(true);
    const r = await t.app({ op: "login-sms", proof, name: "Minh Anh" });
    expect(r.body.snap.me).toMatchObject({ name: "Minh Anh", phone: A, verified: "sms", telegram: true, hasPass: false });
    expect([r.body.snap.sms, r.body.snap.tg]).toEqual([false, true]);
    // Next time the code goes straight to the chat, with no link to open.
    vi.useFakeTimers({ now: Date.now() + 120_000, toFake: ["Date"] });
    expect((await t.call("/api/tg/start", { phone: A })).body).toEqual({ sent: true });
    expect(t.last()?.chat_id).toBe("7");
  });
  it("believes only the sender's own number, and only the one typed on the page", async () => {
    const t = setup();
    const s = await t.call("/api/tg/start", { phone: A });
    await t.open(66, s.body.link!);
    await t.contact(66, "84903214615", 7); // someone else's contact card
    expect(t.code()).toBe("");
    await t.contact(66, "84912345679"); // their own, which is another number
    expect(t.code()).toBe("");
    await t.hook({ chat: { id: 66, type: "private" }, from: { id: 66 }, contact: { phone_number: "84903214615" } }); // a card with no owner
    expect(t.code()).toBe("");
    await t.hook({ chat: { id: -5, type: "group" }, from: { id: 7 }, contact: { phone_number: "84903214615", user_id: 7 } });
    expect(t.code()).toBe("");
    // The word in the link belongs to the first chat that opens it.
    await t.open(7, s.body.link!);
    await t.contact(7, "84903214615");
    expect(t.code()).toBe("");
  });
  it("closes the hook to everyone but Telegram", async () => {
    const t = setup();
    const card = { chat: { id: 7, type: "private" }, from: { id: 7 }, contact: { phone_number: "84903214615", user_id: 7 } };
    expect((await t.hook(card, "guess")).status).toBe(401);
    expect((await t.hook(card, "")).status).toBe(401);
    expect(t.sent).toHaveLength(0);
    for (const op of ["phone-proved", "phone-linked"]) expect((await t.app({ op, phone: A, name: "Kẻ Gian" })).status).toBe(400);
    expect((await t.app({ op: "login-sms", proof: "a.b", name: "Kẻ Gian" })).status).toBe(401);
    expect((await t.call("/api/tg/start", { phone: A }, { origin: "https://evil.test" })).status).toBe(403);
    expect((await setup({ TELEGRAM_API: "" }).call("/api/tg/start", { phone: A })).status).toBe(503);
  });
  it("stops guessing after five tries, and a code works once and for one number", async () => {
    const t = setup();
    const s = await t.call("/api/tg/start", { phone: A });
    await t.open(7, s.body.link!); await t.contact(7, "84903214615");
    const right = t.code(), wrong = right === "000000" ? "111111" : "000000";
    expect((await t.call("/api/tg/verify", { phone: B, code: right })).status).toBe(401);
    for (let i = 0; i < 5; i++) expect((await t.call("/api/tg/verify", { phone: A, code: wrong })).status).toBe(401);
    expect((await t.call("/api/tg/verify", { phone: A, code: right })).body.error).toBe("locked");
  });
  it("gives the account to the person who holds the phone, and shuts out whoever opened it before", async () => {
    const t = setup();
    const thief = await t.app({ op: "register", phone: A, name: "Người Khác", pass: PASS });
    const proof = await t.prove(7, A);
    const r = await t.app({ op: "login-sms", proof });
    expect(r.body.snap.me?.hasPass).toBe(false);
    expect((await t.app({ op: "sync", rev: 0 }, thief.cookie)).body.snap.me).toBeNull();
    expect((await t.app({ op: "login", phone: A, pass: PASS })).status).toBe(401);
    expect((await t.app({ op: "reset-password", phone: A, code: thief.body.recoveryCode, pass: "mat-khau-2" })).status).toBe(401);
    // With no password yet, they set one without being asked for the old.
    expect((await t.app({ op: "change-password", newPass: "mat-khau-3" }, r.cookie)).status).toBe(200);
    expect((await t.app({ op: "change-password", currentPass: "sai", newPass: "mat-khau-4" }, r.cookie)).status).toBe(401);
  });
  it("sets a new password for someone who forgot theirs", async () => {
    const t = setup();
    const me = await t.app({ op: "register", phone: A, name: "Minh Anh", pass: PASS });
    await t.app({ op: "verify-phone", proof: await t.prove(7, A) }, me.cookie);
    expect((await t.app({ op: "login", phone: A, pass: PASS })).status).toBe(200); // proving a number while signed in keeps the password
    vi.useFakeTimers({ now: Date.now() + 120_000, toFake: ["Date"] });
    const r = await t.app({ op: "login-sms", proof: await t.prove(7, A), pass: "mat-khau-moi" });
    expect(r.body.recoveryCode).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
    expect((await t.app({ op: "login", phone: A, pass: PASS })).status).toBe(401);
    expect((await t.app({ op: "login", phone: A, pass: "mat-khau-moi" })).status).toBe(200);
    expect((await t.app({ op: "sync", rev: 0 }, me.cookie)).body.snap.me).toBeNull();
  });
  it("changes a number only for one that is proved and free", async () => {
    const t = setup();
    const me = await t.app({ op: "register", phone: A, name: "Minh Anh", pass: PASS });
    await t.app({ op: "register", phone: "0987654320", name: "Người Kia", pass: PASS });
    expect((await t.app({ op: "verify-phone", proof: await t.prove(9, "0987654320") }, me.cookie)).status).toBe(409);
    expect((await t.app({ op: "verify-phone", proof: await t.prove(8, B) }, me.cookie)).body.snap.me).toMatchObject({ phone: B, verified: "sms", telegram: true });
    expect((await t.app({ op: "verify-phone", proof: await t.prove(8, B) }, "")).status).toBe(401);
  });
  it("falls back to the link when the bot was blocked", async () => {
    const t = setup();
    await t.app({ op: "login-sms", proof: await t.prove(7, A), name: "Minh Anh" });
    vi.useFakeTimers({ now: Date.now() + 120_000, toFake: ["Date"] });
    t.block(true);
    expect((await t.call("/api/tg/start", { phone: A })).body.link).toContain("t.me/TestBot");
  });
});

describe("the profile", () => {
  const cloud = { CLOUDINARY_CLOUD_NAME: "demo", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" };
  const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  it("shows a photo and a line about oneself, and takes nobody else's photo", async () => {
    const t = setup(cloud);
    const a = await t.app({ op: "register", phone: A, name: "Minh Anh", pass: PASS }), b = await t.app({ op: "register", phone: B, name: "Bình", pass: PASS });
    const id = a.body.snap.me!.id;
    const up = await t.call("/api/img?for=me", jpg, { cookie: a.cookie });
    const url = up.body.url as string;
    expect(url).toMatch(new RegExp(`^/api/img/c/v12/uploads/me-${await avatarMark(id)}-[0-9a-f]{16}\\.jpg$`));
    const saved = await t.app({ op: "save-me", avatar: url, bio: "  Đá tối   thứ 3 <b>vui</b> " }, a.cookie);
    expect(saved.body.snap.me).toMatchObject({ avatar: url, bio: "Đá tối thứ 3 bvui/b" });
    expect((await t.app({ op: "save-me", avatar: url }, b.cookie)).status).toBe(400);
    for (const bad of ["https://evil.test/x.jpg", "/api/img/c/v1/venues/san.jpg", "javascript:alert(1)"]) expect((await t.app({ op: "save-me", avatar: bad }, a.cookie)).status).toBe(400);
    // Saving something else keeps both.
    expect((await t.app({ op: "save-me", showPhone: true }, a.cookie)).body.snap.me).toMatchObject({ avatar: url });
    const before = t.store.length;
    const gone = await t.app({ op: "delete-me" }, a.cookie);
    expect(JSON.stringify(gone.body)).not.toMatch(/uploads\/me-|"gone"/);
    await Promise.all(t.later);
    expect(t.store.slice(before).join()).toMatch(/image\/destroy .*public_id=sport-community%2Fuploads%2Fme-/);
  });
});

describe("what the testers found", () => {
  it("takes a proof once", async () => {
    const t = setup();
    const proof = await t.prove(7, A);
    expect((await t.app({ op: "login-sms", proof, name: "Minh Anh" })).status).toBe(200);
    expect((await t.app({ op: "login-sms", proof })).status).toBe(401);
    expect((await t.app({ op: "login-sms", proof, pass: "mat-khau-moi" })).status).toBe(401);
  });
  it("still sends the owner a code after a stranger used up the requests for their number", async () => {
    const t = setup();
    await t.app({ op: "login-sms", proof: await t.prove(7, A), name: "Minh Anh" });
    const from = Date.now();
    for (let i = 1; i <= 7; i++) { vi.useFakeTimers({ now: from + i * 61_000, toFake: ["Date"] }); await t.call("/api/tg/start", { phone: A }); }
    expect((await t.call("/api/tg/start", { phone: A })).status).toBe(429);
    const s = await t.call("/api/tg/start", { phone: A, fresh: true });
    await t.open(7, s.body.link!); await t.contact(7, "84903214615");
    expect((await t.call("/api/tg/verify", { phone: A, code: t.code() })).status).toBe(200);
  });
  it("keeps a court's photo when its owner stops using it as their own, and refuses made-up addresses", async () => {
    const t = setup();
    const a = await t.app({ op: "register", phone: A, name: "Minh Anh", pass: PASS });
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const url = (await t.call("/api/img?for=me", jpg, { cookie: a.cookie })).body.url as string;
    const mark = await avatarMark(a.body.snap.me!.id);
    for (const bad of [`/assets/../../me-${mark}-fake.png`, `/assets/me-${mark}-0123456789abcdef.png`, `/api/img/c/v1/uploads/me-${mark}-fake.jpg`]) expect((await t.app({ op: "save-me", avatar: bad }, a.cookie)).status).toBe(400);
    expect((await t.app({ op: "save-me", avatar: url }, a.cookie)).status).toBe(200);
    expect((await t.app({ op: "add-venue", venue: { name: "Sân Của Tôi", address: "12 Lê Lợi, Quận 1", district: "Quận 1", sport: "tennis", photos: [url], open: 360, close: 1320 } }, a.cookie)).status).toBe(200);
    await t.app({ op: "save-me", avatar: "" }, a.cookie);
    expect((await t.get(url)).status).toBe(200);
    // One that no court uses is really gone.
    const alone = (await t.call("/api/img?for=me", jpg, { cookie: a.cookie })).body.url as string;
    await t.app({ op: "save-me", avatar: alone }, a.cookie);
    await t.app({ op: "save-me", avatar: "" }, a.cookie);
    expect((await t.get(alone)).status).toBe(404);
  });
});
