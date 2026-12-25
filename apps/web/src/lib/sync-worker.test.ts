import { afterEach, describe, expect, it, vi } from "vitest";
import { SiteDb, type Call } from "../../worker/site";
import { Outbox, type Change } from "../../worker/sync";
import { mail, newsOf, telegram } from "../../worker/notify";
import worker, { OtpGate, Site } from "../../worker/index";
import { sqlite } from "./test-sqlite";

const ENV = { SUPABASE_URL: "https://db.test", SUPABASE_SECRET_KEY: "sb_secret_x" };
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

/** Stands in for Supabase: keeps the rows it was given. */
function far() {
  const rows = new Map<string, Record<string, unknown>>();
  const state = { up: true, calls: 0, during: () => {} };
  const send = (async (_: string, init: RequestInit) => {
    state.calls++;
    state.during();
    if (!state.up) return new Response("", { status: 503 });
    for (const c of (JSON.parse(init.body as string) as { changes: Change[] }).changes) if (c.row) rows.set(`${c.t}/${c.k}`, c.row); else rows.delete(`${c.t}/${c.k}`);
    return new Response("1");
  }) as unknown as typeof fetch;
  return { rows, state, send };
}

describe("keeping Supabase level", () => {
  it("sends everything once, then only what changed, and keeps passwords apart", async () => {
    const sql = sqlite(), db = new SiteDb(sql), out = new Outbox(sql), f = far();
    expect(await out.flush(ENV, f.send)).toEqual({ ok: true, left: 0 });
    expect([...f.rows.keys()].filter((k) => k.startsWith("venues/")).length).toBeGreaterThan(400);
    await db.run({ op: "register", name: "Minh Anh", phone: "0901234568", pass: "matkhau123" } as Call);
    const id = db.admin().users[0].id;
    await out.flush(ENV, f.send);
    expect(f.rows.get(`users/${id}`)).toMatchObject({ phone: "0901234568" });
    expect(JSON.stringify(f.rows.get(`users/${id}`))).not.toMatch(/salt|hash/i);
    expect(f.rows.get(`user_secrets/${id}`)).toMatchObject({ salt: expect.any(String), recovery_hash: expect.any(String) });
    expect([...f.rows.keys()].some((k) => k.startsWith("sessions/"))).toBe(false);
    await db.manage({ op: "del-user", id });
    await out.flush(ENV, f.send);
    expect([...f.rows.keys()].filter((k) => k.endsWith(id))).toEqual([]);
  });
  it("loses nothing while Supabase is down or a row changes on the way", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const sql = sqlite(), db = new SiteDb(sql), out = new Outbox(sql), f = far();
    await out.flush(ENV, f.send);
    f.state.up = false;
    await db.manage({ op: "put-contact", data: { phone: "1" } });
    expect(await out.flush(ENV, f.send)).toEqual({ ok: false, left: 1 });
    f.state.up = true;
    let once = true;
    f.state.during = () => { if (once) { once = false; sql.exec("UPDATE settings SET v='sau cùng' WHERE k='contact'"); } };
    await out.flush(ENV, f.send);
    expect(f.rows.get("settings/contact")!.v).toBe("sau cùng");
    const before = f.state.calls;
    await out.flush(ENV, f.send);
    expect(f.state.calls).toBe(before + 1); // nothing to send, still wakes the project
  });
});

describe("messages that leave the site", () => {
  it("stay silent without keys and carry no customer details", async () => {
    const send = vi.fn(async () => new Response("{}")) as unknown as typeof fetch;
    expect(await telegram({ TELEGRAM_API: "1:x" }, "a", send)).toBe(false);
    expect(await mail({ RESEND_API_KEY: "x", MAIL_FROM: "a@b.vn" }, "0901234568", "s", "t", send)).toBe(false);
    expect(await mail({ RESEND_API_KEY: "x", MAIL_FROM: "a@b.vn" }, "a@b.vn, c@d.vn", "s", "t", send)).toBe(false);
    expect(send).not.toHaveBeenCalled();
    expect(newsOf("register")).toBeUndefined();
  });
});

describe("photo uploads", () => {
  function site() {
    const objects = new Map<string, { fetch(r: Request): Promise<Response> }>();
    const ns = (Cls: typeof OtpGate | typeof Site) => ({
      idFromName: (n: string) => n,
      get: (id: unknown) => {
        const k = `${Cls.name}/${id}`, m = new Map<string, unknown>();
        if (!objects.has(k)) objects.set(k, new Cls({ storage: { get: async (x: string) => m.get(x), put: async (x: string, v: unknown) => void m.set(x, v), setAlarm: async () => {}, getAlarm: async () => null, deleteAll: async () => m.clear(), sql: sqlite() }, blockConcurrencyWhile: (f: () => Promise<unknown>) => f() } as never));
        return { fetch: (u: string, i?: RequestInit) => objects.get(k)!.fetch(new Request(u, i)) };
      },
    });
    const env = { OTP: ns(OtpGate), SITE: ns(Site), CLOUDINARY_CLOUD_NAME: "c", CLOUDINARY_API_KEY: "k", CLOUDINARY_API_SECRET: "s" };
    return (path: string, init: RequestInit) => worker.fetch(new Request(`https://app.test${path}`, init), env as never);
  }
  it("need a sign-in before anything reaches the photo store, and stop after 40 an hour", async () => {
    const sent = vi.fn(async () => Response.json({ secure_url: "https://res.cloudinary.com/c/image/upload/a.jpg" }));
    vi.stubGlobal("fetch", sent);
    const go = site(), jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    const up = (cookie = "") => go("/api/img", { method: "POST", body: jpg, headers: { cookie } });
    expect((await up()).status).toBe(401);
    expect((await up(`sc_session=${"0".repeat(64)}`)).status).toBe(401);
    expect(sent).not.toHaveBeenCalled();
    const r = await go("/api/app", { method: "POST", body: JSON.stringify({ op: "register", name: "Minh Anh", phone: "0901234568", pass: "matkhau123" }) });
    const cookie = r.headers.get("set-cookie")!.split(";")[0];
    for (let i = 0; i < 40; i++) expect((await up(cookie)).status).toBe(200);
    expect((await up(cookie)).status).toBe(429);
  });
  it("and oversized requests are turned away", async () => {
    expect((await site()("/api/app", { method: "POST", body: JSON.stringify({ op: "login", phone: "x".repeat(200_000) }) })).status).toBe(400);
  });
});
