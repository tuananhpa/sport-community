import { afterEach, describe, expect, it, vi } from "vitest";
import { photoFrom } from "../../worker/cloudinary";

const env = { CLOUDINARY_CLOUD_NAME: "demo" };
const PATH = "/api/img/c/v1798119355/venues/san-a.jpg";
const photo = () => new Response("x", { headers: { "content-type": "image/webp", "x-cld-id": "1", server: "Cloudinary" } });
const answers = (...list: (Response | Error)[]) => {
  const f = vi.fn(async (url: string) => { void url; const x = list.shift()!; if (x instanceof Error) throw x; return x; });
  vi.stubGlobal("fetch", f); vi.spyOn(console, "error").mockImplementation(() => {});
  return f;
};
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("photos through the server", () => {
  it("asks again after a miss, and passes on none of the store's headers", async () => {
    const f = answers(new Error("lost"), photo());
    const r = await photoFrom(env, PATH, "image/webp");
    expect([r?.status, f.mock.calls.length]).toEqual([200, 2]);
    expect(JSON.stringify([...r!.headers])).not.toMatch(/cld|cloudinary/i);
  });
  it("settles for the photo as uploaded, then says it is busy rather than missing", async () => {
    const f = answers(new Response("", { status: 423 }), new Response("", { status: 423 }), photo());
    expect((await photoFrom(env, PATH, "*/*"))?.status).toBe(200);
    expect(f.mock.calls[2][0]).toBe("https://res.cloudinary.com/demo/image/upload/v1798119355/sport-community/venues/san-a.jpg");
    answers(...[1, 2, 3].map(() => new Response("", { status: 500 })));
    const busy = await photoFrom(env, PATH, "*/*");
    expect([busy?.status, busy?.headers.get("cache-control")]).toEqual([503, "no-store"]);
  });
  it("passes on whatever picture type the browser asked for, but never a drawing that can carry a script", async () => {
    for (const type of ["image/jxl", "image/avif", "image/webp", "image/jpeg"]) {
      answers(new Response("x", { headers: { "content-type": type } }));
      expect((await photoFrom(env, PATH, type))?.headers.get("content-type")).toBe(type);
    }
    answers(...[1, 2, 3].map(() => new Response("<svg/>", { headers: { "content-type": "image/svg+xml" } })));
    expect((await photoFrom(env, PATH, "*/*"))?.status).toBe(503);
  });
  it("does not chase a photo that is gone, or anything outside the folder", async () => {
    const f = answers(new Response("", { status: 404 }));
    expect(await photoFrom(env, PATH, "*/*")).toBeNull();
    expect(await photoFrom(env, "/api/img/c/v1/../../other/x.jpg", "*/*")).toBeNull();
    expect(f).toHaveBeenCalledTimes(1);
  });
});
