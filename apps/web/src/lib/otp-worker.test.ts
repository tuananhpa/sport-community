import { afterEach, describe, expect, it, vi } from "vitest";
import worker, { OtpGate } from "../../worker/index";
import { readToken } from "../../worker/otp";

function setup(over: Record<string, string> = {}) {
  const sms: { Phone: string; Content: string }[] = [];
  vi.stubGlobal("fetch", async (_: string, init: RequestInit) => {
    sms.push(JSON.parse(String(init.body)));
    return new Response(JSON.stringify({ CodeResult: "100" }));
  });
  const gates = new Map<string, OtpGate>();
  const env = {
    ASSETS: { fetch: async () => new Response("page") },
    OTP: {
      idFromName: (n: string) => n,
      get: (id: unknown) => {
        const k = String(id);
        if (!gates.has(k)) {
          const m = new Map<string, unknown>();
          const storage = { get: async (x: string) => m.get(x), put: async (x: string, v: unknown) => void m.set(x, v), setAlarm: async () => {}, deleteAll: async () => m.clear() };
          gates.set(k, new OtpGate({ storage, blockConcurrencyWhile: (f: () => Promise<unknown>) => f() } as never));
        }
        return { fetch: (u: string, i?: RequestInit) => gates.get(k)!.fetch(new Request(u, i)) };
      },
    },
    OTP_SECRET: "s", ESMS_API_KEY: "a", ESMS_SECRET_KEY: "b", ESMS_BRANDNAME: "Brand", ESMS_TEMPLATE: "{code} la ma xac minh", ...over,
  };
  const call = (path: string, body?: unknown, headers: Record<string, string> = {}) => worker.fetch(new Request(`https://app.test${path}`, body ? { method: "POST", body: JSON.stringify(body), headers } : {}), env as never);
  return { sms, call };
}
afterEach(() => vi.unstubAllGlobals());

describe("phone check worker", () => {
  it("sends a code and returns a signed token for the right one", async () => {
    const { sms, call } = setup();
    expect((await call("/api/otp/send", { phone: "+84 903 214 615" })).status).toBe(200);
    expect(sms[0].Phone).toBe("0903214615");
    const code = sms[0].Content.slice(0, 6);
    const wrong = code === "000000" ? "111111" : "000000";
    const bad = await call("/api/otp/verify", { phone: "0903214615", code: wrong });
    expect([bad.status, await bad.json()]).toEqual([401, { error: "wrong", left: 4 }]);
    const ok = (await (await call("/api/otp/verify", { phone: "0903214615", code })).json()) as { token: string };
    expect(await readToken("s", ok.token, Date.now())).toBe("0903214615");
    expect((await call("/api/otp/verify", { phone: "0903214615", code })).status).toBe(401);
  });
  it("refuses a second code within a minute", async () => {
    const { sms, call } = setup();
    await call("/api/otp/send", { phone: "0903214615" });
    expect((await call("/api/otp/send", { phone: "0903214615" })).status).toBe(429);
    expect(sms).toHaveLength(1);
  });
  it("refuses made-up numbers, other sites, and running without keys", async () => {
    const { sms, call } = setup();
    expect((await call("/api/otp/send", { phone: "0900000000" })).status).toBe(400);
    expect((await call("/api/otp/send", { phone: "0903214615" }, { origin: "https://evil.test" })).status).toBe(403);
    expect(sms).toHaveLength(0);
    const off = setup({ ESMS_API_KEY: "" });
    expect((await off.call("/api/otp/send", { phone: "0903214615" })).status).toBe(503);
    expect(await (await off.call("/api/otp/status")).json()).toEqual({ ready: false });
    expect(await (await off.call("/keo/")).text()).toBe("page");
  });
});
