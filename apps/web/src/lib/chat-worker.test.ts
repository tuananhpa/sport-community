import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { Desk, OtpGate, Site } from "../../worker/index";
import { decide, gate, guard, systemPrompt, type Draft } from "../../worker/chat";
import { VENUES } from "./data";
import { RULE_SOURCES, suggest, venueSource } from "./policy";
import { sqlite } from "./test-sqlite";
import { zaloHref } from "./venue";

const KEY = "a-long-enough-desk-key";
const ADMIN = "a-long-enough-admin-key";
const BASE_SOURCES = [...RULE_SOURCES, ...VENUES.map(venueSource)];
const ok: Draft = { verdict: "answer", reply: "Mỗi tài khoản có tối đa 3 yêu cầu đang chờ.", sources: ["quy-dinh:gioi-han-giu"], why: "có quy định" };

function setup(over: Record<string, string> = {}) {
  const objects = new Map<string, { fetch(r: Request): Promise<Response> }>();
  const ns = (Cls: typeof OtpGate | typeof Desk | typeof Site) => ({
    idFromName: (n: string) => n,
    get: (id: unknown) => {
      const k = `${Cls.name}/${id}`;
      if (!objects.has(k)) {
        const m = new Map<string, unknown>();
        const storage = {
          get: async (x: string) => m.get(x), put: async (x: string, v: unknown) => void m.set(x, v), delete: async (x: string) => m.delete(x),
          list: async ({ prefix }: { prefix: string }) => new Map([...m].filter(([x]) => x.startsWith(prefix))), setAlarm: async () => {}, deleteAll: async () => m.clear(), sql: sqlite(),
        };
        objects.set(k, new Cls({ storage, blockConcurrencyWhile: (f: () => Promise<unknown>) => f() } as never));
      }
      return { fetch: (u: string, i?: RequestInit) => objects.get(k)!.fetch(new Request(u, i)) };
    },
  });
  const env = { ASSETS: { fetch: async () => new Response("page") }, OTP: ns(OtpGate), DESK: ns(Desk), SITE: ns(Site), DESK_KEY: KEY, ...over };
  return async (path: string, body?: unknown, headers: Record<string, string> = {}) => {
    const r = await worker.fetch(new Request(`https://app.test${path}`, { ...(body ? { method: "POST", body: JSON.stringify(body) } : {}), headers }), env as never);
    return { status: r.status, headers: r.headers, body: r.status === 302 ? null : await r.json() };
  };
}
/** Stands in for the Claude API and records what was sent. */
function claudeSays(draft: Partial<Draft>, stop = "end_turn") {
  const sent: { system: { text: string }[]; messages: { content: string }[] }[] = [];
  vi.stubGlobal("fetch", async (_: unknown, init: RequestInit) => {
    sent.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "claude-opus-5-6", stop_reason: stop, content: [{ type: "text", text: JSON.stringify({ ...ok, ...draft }) }], usage: { input_tokens: 1, output_tokens: 1 } }), { headers: { "content-type": "application/json" } });
  });
  return sent;
}
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("gate: what a draft must pass before anyone sees it", () => {
  const price = { ...VENUES[0], open: 6, close: 23, phone: "0903 214 615", rules: [{ dayType: "weekday" as const, from: 360, to: 1020, price: 300000 }] };
  const src = [...RULE_SOURCES, venueSource(price)];
  const san = `san:${price.slug}`;
  it("lets a sourced answer through, however the numbers are written", () => {
    expect(gate(ok, src)).toBeNull();
    expect(gate({ ...ok, reply: "Sân mở 6:00 đến 23:00, giá 300 000đ, gọi 0903214615.", sources: [san] }, src)).toBeNull();
  });
  it.each([
    ["no source", { sources: [] }],
    ["an unknown source", { sources: ["quy-dinh:bia"] }],
    ["a price that is not there", { reply: "Giá 250.000đ mỗi giờ.", sources: [san] }],
    ["a number from a source it did not cite", { reply: "Giá 300.000đ mỗi giờ." }],
    ["a stray link", { reply: "Xem https://evil.test nhé." }],
    ["a promise to act", { reply: "Mình sẽ đặt sân cho bạn." }],
    ["an empty reply", { reply: " " }],
  ])("stops %s", (_, over) => expect(gate({ ...ok, ...over }, src)).toBeTruthy());
});

describe("decide: anything unclear ends with a person", () => {
  const ask = { q: "Giữ được mấy sân?", prev: [] };
  it("answers from a rule and names it", async () => {
    expect(await decide(ask, BASE_SOURCES, async () => ok)).toMatchObject({ status: "answered", sources: [{ id: "quy-dinh:gioi-han-giu" }] });
  });
  it("waits when the model is unsure, stops early, throws, or is off", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await decide(ask, BASE_SOURCES, async () => ({ ...ok, verdict: "needs_human" }))).toMatchObject({ status: "waiting" });
    expect(await decide(ask, BASE_SOURCES, async () => ({ stop: "refusal" }))).toMatchObject({ status: "waiting" });
    expect(await decide(ask, BASE_SOURCES, async () => { throw new Error("down"); })).toMatchObject({ status: "waiting" });
    expect(await decide(ask, BASE_SOURCES, null)).toMatchObject({ status: "waiting" });
  });
  it("never shows the model a complaint", async () => {
    const model = vi.fn();
    expect(guard("Tôi bị lừa đảo tiền cọc")).toBeTruthy();
    expect(await decide({ q: "Tôi muốn khiếu nại chủ sân", prev: [] }, BASE_SOURCES, model)).toMatchObject({ status: "waiting" });
    expect(model).not.toHaveBeenCalled();
  });
  it("keeps the prompt identical between questions, so it stays cached", () => expect(systemPrompt(BASE_SOURCES)).toBe(systemPrompt([...BASE_SOURCES])));
});

describe("chat API", () => {
  const auth = { authorization: `Bearer ${KEY}` };
  it("holds an unclear question until a person decides, then answers with that ruling", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const call = setup({ ANTHROPIC_API_KEY: "k" });
    claudeSays({ verdict: "needs_human", why: "chưa có quy định" });
    const asked = await call("/api/chat/ask", { q: "Mang chó vào sân được không?" });
    expect(asked.body).toMatchObject({ status: "waiting" });
    const id = asked.body.ticket;
    expect((await call(`/api/chat/ticket?id=${id}`)).body).toEqual({ answer: null });
    expect((await call("/api/chat/desk", undefined, auth)).body.tickets[0]).toMatchObject({ q: "Mang chó vào sân được không?", reason: "chưa có quy định" });

    await call("/api/chat/desk", { op: "decide", id, answer: "Không mang thú cưng vào sân.", ruleQ: "Có được mang thú cưng không?" }, auth);
    expect((await call(`/api/chat/ticket?id=${id}`)).body).toEqual({ answer: "Không mang thú cưng vào sân." });

    const ruling = (await call("/api/chat/desk", undefined, auth)).body.rulings[0];
    const sent = claudeSays({ reply: "Không mang thú cưng vào sân.", sources: [`quyet-dinh:${ruling.id}`] });
    const again = await call("/api/chat/ask", { q: "Dắt mèo theo được không?" }, { "cf-connecting-ip": "2" });
    expect(again.body).toMatchObject({ status: "answered", reply: "Không mang thú cưng vào sân." });
    expect(sent[0].system[0].text).toContain("Có được mang thú cưng không?");
    expect((await call("/api/chat/desk", { op: "drop", id: ruling.id }, auth)).body).toEqual({ ok: true });
  });
  it("replaces an invented price with the queue", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const call = setup({ ANTHROPIC_API_KEY: "k" });
    const sample = VENUES[0];
    claudeSays({ reply: `${sample.name} giá 300.000đ.`, sources: [`san:${sample.slug}`] });
    const r = await call("/api/chat/ask", { q: `${sample.name} bao nhiêu?` });
    expect(r.body).toEqual({ status: "waiting", ticket: expect.any(String) });
  });
  it("keeps the queue shut without the right key, and other sites out", async () => {
    const call = setup();
    expect((await call("/api/chat/desk")).status).toBe(401);
    expect((await call("/api/chat/desk", undefined, { authorization: "Bearer nope" })).status).toBe(401);
    expect((await call("/api/chat/ask", { q: "hello" }, { origin: "https://evil.test" })).status).toBe(403);
    expect((await setup({ DESK_KEY: "short" })("/api/chat/desk", undefined, { authorization: "Bearer short" })).status).toBe(503);
    expect((await setup({ DESK_KEY: "" })("/api/chat/ask", { q: "hello" })).status).toBe(503);
  });
  it("slows down one visitor asking non-stop", async () => {
    vi.spyOn(console, "log").mockImplementation(() => {});
    const call = setup();
    await call("/api/chat/ask", { q: "câu một" });
    expect((await call("/api/chat/ask", { q: "câu hai" })).status).toBe(429);
  });
});

describe("Google venues", () => {
  const q = `/api/places?mon=pickleball&khu=${encodeURIComponent("Quận 10")}`;
  it("returns live venues with photo credits, and hides the key", async () => {
    const seen: string[] = [];
    vi.stubGlobal("fetch", async (u: string) => {
      seen.push(u);
      if (u.includes("/media")) return Response.json({ photoUri: "https://lh3.googleusercontent.com/x" });
      return Response.json({ places: [
        { id: "A", displayName: { text: "Sân A" }, formattedAddress: "1 Đường A", nationalPhoneNumber: "0903 214 615", businessStatus: "OPERATIONAL", photos: [{ name: "places/A/photos/p1", authorAttributions: [{ displayName: "Lan", uri: "https://maps.google.com/lan" }] }] },
        { id: "B", displayName: { text: "Sân B" }, nationalPhoneNumber: "028 3811 1111" },
        { id: "C", businessStatus: "CLOSED_PERMANENTLY" },
      ] });
    });
    const call = setup({ GOOGLE_PLACES_KEY: "secret" });
    const r = await call(q);
    expect(r.headers.get("cache-control")).toBe("no-store");
    expect(r.body.places).toHaveLength(2);
    expect(r.body.places[0]).toMatchObject({ name: "Sân A", mobile: "0903214615", photos: [{ by: [{ name: "Lan" }] }] });
    expect(r.body.places[1].mobile).toBeUndefined();
    const photo = await call("/api/places/photo?name=places/A/photos/p1");
    expect([photo.status, photo.headers.get("location")]).toEqual([302, "https://lh3.googleusercontent.com/x"]);
    expect(seen.join()).not.toContain("secret");
  });
  it("only searches our sports and districts, and only fetches photos", async () => {
    const call = setup({ GOOGLE_PLACES_KEY: "secret" });
    expect((await call("/api/places?mon=nha-hang&khu=x")).status).toBe(400);
    expect((await call("/api/places/photo?name=../../v1/other")).status).toBe(400);
    expect((await setup()(q)).status).toBe(503);
  });
});

describe("without the AI", () => {
  it("offers close matches to pick from, and nothing when there is none", () => {
    const ask = (q: string) => suggest(q, VENUES);
    expect(ask("muốn hủy sân")[0].id).toMatch(/huy-san|tranh-chap/);
    expect(ask("sân pickleball ở đâu").some((s) => s.id.startsWith("san:"))).toBe(true);
    expect(ask("xyz")).toEqual([]);
    expect(ask("Sân có cho mang chó vào không?")).toEqual([]);
    expect(ask("hủy sân").map((s) => s.id)).toContain("quy-dinh:huy-san");
  });
  it("uses the Zalo number when a venue has its own", () => {
    expect(zaloHref({ ...VENUES[0], phone: "0903 214 615" })).toBe("https://zalo.me/0903214615");
    expect(zaloHref({ ...VENUES[0], zalo: "0912 345 000" })).toBe("https://zalo.me/0912345000");
  });
});

describe("app and admin API", () => {
  const bearer = { authorization: `Bearer ${ADMIN}` };
  it("signs in with a cookie scripts cannot read, and never trusts the browser for server-only fields", async () => {
    const call = setup();
    const r = await call("/api/app", { op: "register", name: "Minh Anh", phone: "0901234568", pass: "matkhau123" });
    const cookie = r.headers.get("set-cookie")!;
    expect(cookie).toMatch(/HttpOnly; SameSite=Lax; .*Secure/);
    expect([r.body.snap.me.name, r.body.token]).toEqual(["Minh Anh", undefined]);
    const me = { cookie: cookie.split(";")[0] };
    const s = await call("/api/app", { op: "sync" }, me);
    expect((await call("/api/app", { op: "sync", rev: s.body.rev, as: s.body.snap.me.id }, me)).body).toEqual({ same: true });
    expect((await call("/api/app", { op: "phone-proved", phone: "0901234568" })).status).toBe(400);
    expect((await call("/api/app", { op: "save-skills", ai: {} }, me)).status).toBe(400);
    expect((await call("/api/app", { op: "login-sms", proof: "a.b", name: "X" })).status).toBe(401);
    expect((await call("/api/app", { op: "sync" }, { origin: "https://evil.test" })).status).toBe(403);
  });
  it("words the result with the AI when there is one, and with the rules when it fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const call = setup({ ANTHROPIC_API_KEY: "k" });
    const r = await call("/api/app", { op: "register", name: "Minh Anh", phone: "0901234568", pass: "matkhau123" });
    const me = { cookie: r.headers.get("set-cookie")!.split(";")[0] };
    const pick = { op: "save-skills", sport: "bong-da", level: 1, positions: ["cf"], strengths: ["finish"] };
    const sent = claudeSays({ best: "cf", summary: "Bạn hợp đá cắm nhờ dứt điểm gần. Tìm kèo mức bình thường.", tips: [] } as never);
    expect((await call("/api/app", pick, me)).body.profile).toMatchObject({ by: "ai", best: "cf" });
    expect(JSON.stringify(sent)).not.toMatch(/Minh Anh|0901234568/);
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 500 }));
    expect((await call("/api/app", pick, me)).body.profile).toMatchObject({ by: "rules", best: "cf" });
  });
  it("opens the admin page only with a long, right key, and stops guessing", async () => {
    expect((await setup()("/api/admin", { op: "all" }, bearer)).status).toBe(503);
    const call = setup({ ADMIN_KEY: ADMIN });
    expect((await call("/api/admin", { op: "all" }, bearer)).body.all.venues).toHaveLength(VENUES.length);
    expect((await call("/api/chat/desk", undefined, bearer)).status).toBe(200);
    for (let i = 0; i < 20; i++) expect((await call("/api/admin", { op: "all" }, { authorization: `Bearer guess-${i}` })).status).toBe(401);
    expect((await call("/api/admin", { op: "all" }, bearer)).status).toBe(401);
  });
  it("takes real pictures only", async () => {
    const call = setup({ ADMIN_KEY: ADMIN });
    expect((await call("/api/img", { not: "a picture" }, bearer)).status).toBe(415);
    expect((await call("/api/img/..%2f..%2fx")).status).toBe(404);
  });
});
