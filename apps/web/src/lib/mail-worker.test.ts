import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import worker, { OtpGate, Site } from "../../worker/index";
import { signToken } from "../../worker/otp";
import { otpKey } from "../../worker/telegram";
import type { Snapshot } from "./types";
import { sqlite } from "./test-sqlite";

const CLIENT = "test-client.apps.googleusercontent.com";
const b64 = (x: string | ArrayBuffer) => Buffer.from(x as never).toString("base64url");
let pair: CryptoKeyPair, other: CryptoKeyPair, jwk: JsonWebKey;
beforeAll(async () => {
  const make = () => crypto.subtle.generateKey({ name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" }, true, ["sign", "verify"]) as Promise<CryptoKeyPair>;
  [pair, other] = await Promise.all([make(), make()]);
  jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
});
/** A note like the ones Google signs. */
async function note(over: Record<string, unknown> = {}, by = pair, alg = "RS256") {
  const now = Math.floor(Date.now() / 1000);
  const text = `${b64(JSON.stringify({ alg, kid: "k1", typ: "JWT" }))}.${b64(JSON.stringify({ iss: "https://accounts.google.com", aud: CLIENT, sub: "g-1", email: "Minh.Anh@gmail.com", email_verified: true, name: "Minh Anh", iat: now, exp: now + 3600, ...over }))}`;
  return `${text}.${b64(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", by.privateKey, new TextEncoder().encode(text)))}`;
}

function setup(over: Record<string, string | undefined> = {}) {
  const mails: { to: string[]; subject: string; text: string }[] = [], tg: string[] = [];
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (url.includes("googleapis.com")) return Response.json({ keys: [{ ...jwk, kid: "k1" }] });
    if (url.includes("resend.com")) { mails.push(JSON.parse(String(init!.body))); return Response.json({ id: "1" }); }
    tg.push(url.split("/").pop()!);
    return Response.json({ ok: true, result: { username: "TestBot" } });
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
  const env = { ASSETS: { fetch: async () => new Response("page") }, OTP: space(OtpGate as never), DESK: space(OtpGate as never), SITE: space(Site as never), TELEGRAM_API: "123:t", RESEND_API_KEY: "re_test", MAIL_FROM: "Sport Community <ma@example.test>", GOOGLE_CLIENT_ID: CLIENT, ADMIN_KEY: "a-long-enough-admin-key", ...over };
  const call = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
    const r = await worker.fetch(new Request(`https://app.test${path}`, { method: "POST", body: JSON.stringify(body), headers }), env as never, { waitUntil: () => {} });
    return { status: r.status, cookie: r.headers.get("set-cookie")?.split(";")[0] ?? "", body: (await r.json()) as Record<string, unknown> & { snap: Snapshot; token?: string } };
  };
  const app = (body: object, cookie = "") => call("/api/app", body, { cookie });
  const code = () => mails.at(-1)!.subject.slice(0, 6);
  const prove = async (email: string) => { await call("/api/mail/start", { email }); return (await call("/api/mail/verify", { email, code: code() })).body.token!; };
  const byMail = async (email: string, name = "Minh Anh") => app({ op: "login-mail", proof: await prove(email), name });
  return { mails, tg, call, app, code, prove, byMail };
}
const later = (ms: number) => vi.useFakeTimers({ now: Date.now() + ms, toFake: ["Date"] });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); vi.useRealTimers(); });
const ME = "minhanh@example.com", PHONE = "0903214615", PASS = "mat-khau-1";
const GAME = { op: "create-match", match: { sport: "bong-da" } };

describe("codes by email", () => {
  it("signs a new person up, then back in, and Telegram is off", async () => {
    const t = setup();
    expect((await t.app({ op: "sync", rev: 0 })).body.snap).toMatchObject({ mail: true, tg: false, google: CLIENT });
    expect((await t.call("/api/tg/start", { phone: PHONE })).status).toBe(503);
    expect((await t.call("/api/mail/start", { email: " MinhAnh@Example.com " })).body).toEqual({ sent: true });
    expect(t.mails[0]).toMatchObject({ to: [ME] });
    const proof = (await t.call("/api/mail/verify", { email: ME, code: t.code() })).body.token;
    expect((await t.app({ op: "login-mail", proof })).body.needName).toBe(true);
    const r = await t.app({ op: "login-mail", proof, name: "Minh Anh" });
    expect(r.body.snap.me).toMatchObject({ name: "Minh Anh", mail: ME, phone: "", hasPass: false });
    // One proof, one use.
    expect((await t.app({ op: "login-mail", proof })).status).toBe(401);
    later(120_000);
    expect((await t.app({ op: "login-mail", proof: await t.prove(ME) })).body.snap.me!.id).toBe(r.body.snap.me!.id);
    expect(t.tg).toEqual([]);
  });
  it("refuses wrong addresses, wrong codes, repeats and proofs made for something else", async () => {
    const t = setup();
    for (const email of ["", "a@b", "a@b.c,d@e.f", "a b@c.de", `${"x".repeat(100)}@a.bc`]) expect((await t.call("/api/mail/start", { email })).status).toBe(400);
    await t.call("/api/mail/start", { email: ME });
    expect((await t.call("/api/mail/start", { email: ME })).status).toBe(429);
    const wrong = t.code() === "000000" ? "000001" : "000000";
    for (let i = 0; i < 5; i++) expect((await t.call("/api/mail/verify", { email: ME, code: wrong })).status).toBe(401);
    expect((await t.call("/api/mail/verify", { email: ME, code: t.code() })).body.error).toBe("locked");
    const proof = await t.prove("b@example.com");
    expect((await t.app({ op: "login-sms", proof, name: "Minh" })).status).toBe(401);
    expect((await t.app({ op: "login-mail", proof: `${proof}x`, name: "Minh" })).status).toBe(401);
    for (const op of ["mail-proved", "mail-linked"]) expect((await t.app({ op, email: ME, sure: true, name: "Minh" })).status).toBe(400);
    expect((await t.call("/api/mail/start", { email: "c@example.com" }, { origin: "https://evil.test" })).status).toBe(403);
  });
  it("is off without its keys, and Telegram stays on until then", async () => {
    const t = setup({ RESEND_API_KEY: undefined });
    expect((await t.call("/api/mail/start", { email: ME })).status).toBe(503);
    expect((await t.app({ op: "login-mail", proof: "a.b", name: "Minh" })).status).toBe(401);
    expect((await t.app({ op: "sync", rev: 0 })).body.snap).toMatchObject({ mail: false, tg: true });
  });
  it("adds an address to a phone account, which then opens it and resets its password", async () => {
    const t = setup();
    const a = await t.app({ op: "register", phone: PHONE, name: "Minh Anh", pass: PASS });
    expect((await t.app({ op: "link-mail", proof: await t.prove(ME) })).status).toBe(401);
    later(120_000);
    expect((await t.app({ op: "link-mail", proof: await t.prove(ME) }, a.cookie)).body.snap.me).toMatchObject({ mail: ME, phone: PHONE });
    later(120_000);
    const r = await t.app({ op: "login-mail", proof: await t.prove(ME), pass: "mat-khau-moi" });
    expect(r.body.snap.me!.id).toBe(a.body.snap.me!.id);
    expect((await t.app({ op: "login", phone: PHONE, pass: PASS })).status).toBe(401);
    expect((await t.app({ op: "login", phone: PHONE, pass: "mat-khau-moi" })).status).toBe(200);
    // The same mailbox cannot be put on a second account.
    const b = await t.app({ op: "register", phone: "0912345679", name: "Người Khác", pass: PASS });
    later(120_000);
    expect((await t.app({ op: "link-mail", proof: await t.prove(ME) }, b.cookie)).status).toBe(409);
  });
  it("asks for a number before playing, and keeps the address private", async () => {
    const t = setup();
    const a = await t.byMail(ME);
    expect((await t.app(GAME, a.cookie)).body).toMatchObject({ code: "phone" });
    await t.app({ op: "register", phone: PHONE, name: "Có Số", pass: PASS });
    expect((await t.app({ op: "set-phone", phone: PHONE }, a.cookie)).status).toBe(409);
    expect((await t.app({ op: "set-phone", phone: "123" }, a.cookie)).status).toBe(400);
    expect((await t.app({ op: "set-phone", phone: "0912345679" }, a.cookie)).body.snap.me).toMatchObject({ phone: "0912345679", mail: ME });
    expect((await t.app(GAME, a.cookie)).body.code).not.toBe("phone");
    await t.app({ op: "save-skills", sport: "bong-da", level: 1, positions: ["cf"], strengths: ["finish"] }, a.cookie);
    expect(JSON.stringify((await t.app({ op: "sync", rev: 0 })).body)).not.toContain(ME);
    // Many people may have no number at once, and an empty number opens nobody's account.
    expect((await t.byMail("b@example.com")).status).toBe(200);
    expect((await t.byMail("c@example.com")).status).toBe(200);
    expect((await t.app({ op: "login", phone: "", pass: "" })).status).toBe(401);
  });
  it("leaves nothing behind when the account is deleted", async () => {
    const t = setup();
    const a = await t.byMail(ME);
    expect((await t.app({ op: "contact", text: "Cho mình hỏi" }, a.cookie)).status).toBe(200);
    expect(JSON.stringify((await t.call("/api/admin", { op: "all" }, { authorization: "Bearer a-long-enough-admin-key" })).body)).toContain(ME);
    await t.app({ op: "delete-me" }, a.cookie);
    const desk = await t.call("/api/admin", { op: "all" }, { authorization: "Bearer a-long-enough-admin-key" });
    expect(desk.status).toBe(200);
    expect(JSON.stringify(desk.body)).not.toContain(ME);
    later(120_000);
    expect((await t.app({ op: "login-mail", proof: await t.prove(ME) })).body.needName).toBe(true);
  });
});

describe("a number typed without proof", () => {
  it("goes to the person who holds the phone, and the account that typed it stays with its owner", async () => {
    const t = setup({ RESEND_API_KEY: undefined, TELEGRAM_API: "123:t" });
    const a = await t.app({ op: "login-google", credential: await note() });
    await t.app({ op: "set-phone", phone: PHONE }, a.cookie);
    const proof = await signToken((await otpKey({ TELEGRAM_API: "123:t" }))!, PHONE, Date.now());
    expect((await t.app({ op: "login-sms", proof })).body.needName).toBe(true);
    const b = await t.app({ op: "login-sms", proof, name: "Chủ Số" });
    expect(b.body.snap.me).toMatchObject({ name: "Chủ Số", phone: PHONE, verified: "sms" });
    expect((await t.app({ op: "sync", rev: 0 }, a.cookie)).body.snap.me).toMatchObject({ id: a.body.snap.me!.id, phone: "", google: true });
  });
});

describe("sign in with Google", () => {
  it("opens one account for one Google account, by its id and not its address", async () => {
    const t = setup();
    const a = await t.app({ op: "login-google", credential: await note() });
    expect(a.body.snap.me).toMatchObject({ name: "Minh Anh", mail: "minh.anh@gmail.com", google: true, phone: "" });
    const b = await t.app({ op: "login-google", credential: await note({ email: "moi@gmail.com", iat: Math.floor(Date.now() / 1000) - 5 }) });
    expect(b.body.snap.me!.id).toBe(a.body.snap.me!.id);
  });
  it("refuses notes that are forged, old, used, or written for another site", async () => {
    const t = setup();
    const now = Math.floor(Date.now() / 1000);
    const bad = [await note({}, other), await note({ aud: "other" }), await note({ iss: "https://evil.test" }), await note({ exp: now - 1 }), await note({ iat: now - 3000 }), await note({ email_verified: false }), await note({}, pair, "none"), "a.b.c", "", (await note()).replace(/\.[^.]*$/, ".")];
    for (const credential of bad) expect((await t.app({ op: "login-google", credential })).status).toBe(401);
    const good = await note();
    expect((await t.app({ op: "login-google", credential: good })).status).toBe(200);
    expect((await t.app({ op: "login-google", credential: good })).status).toBe(401);
    expect((await setup({ GOOGLE_CLIENT_ID: undefined }).app({ op: "login-google", credential: await note({ aud: "" }) })).status).toBe(401);
  });
  it("joins the account of the same mailbox only when Google runs that mailbox", async () => {
    const t = setup();
    const a = await t.byMail("minh.anh@gmail.com");
    expect((await t.app({ op: "login-google", credential: await note() })).body.snap.me!.id).toBe(a.body.snap.me!.id);
    await t.byMail(ME);
    expect((await t.app({ op: "login-google", credential: await note({ sub: "g-2", email: ME }) })).status).toBe(409);
    // Made with an address Google does not run: whoever holds that mailbox does not land in this account later.
    const c = await t.app({ op: "login-google", credential: await note({ sub: "g-3", email: "x@company.test" }) });
    expect(c.body.snap.me!.mail).toBeUndefined();
    expect((await t.app({ op: "login-mail", proof: await t.prove("x@company.test") })).body.needName).toBe(true);
  });
  it("can be added to an account, but not to two", async () => {
    const t = setup();
    const a = await t.app({ op: "register", phone: PHONE, name: "Minh Anh", pass: PASS });
    expect((await t.app({ op: "link-google", credential: await note() }, a.cookie)).body.snap.me).toMatchObject({ google: true, mail: "minh.anh@gmail.com" });
    const b = await t.app({ op: "register", phone: "0912345679", name: "Người Khác", pass: PASS });
    expect((await t.app({ op: "link-google", credential: await note({ iat: Math.floor(Date.now() / 1000) - 3 }) }, b.cookie)).status).toBe(409);
  });
});
