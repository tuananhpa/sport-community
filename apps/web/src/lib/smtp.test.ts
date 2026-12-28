import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanEmail, mail, mailReady } from "../../worker/notify";
import { gmail, header, type Connect } from "../../worker/smtp";

/** A mail server that answers like Gmail, in small uneven pieces. */
function server(over: Record<string, string | null> = {}) {
  const lines: string[] = [];
  let closed = false, letter = false, text = "";
  const connect: Connect = () => {
    let out!: ReadableStreamDefaultController<Uint8Array>;
    const send = (s: string | null | undefined) => { for (const x of (s ?? "").match(/[\s\S]{1,7}/g) ?? []) out.enqueue(new TextEncoder().encode(x)); };
    const pick = (k: string, usual: string) => send(k in over ? over[k] : usual);
    return {
      readable: new ReadableStream({ start(c) { out = c; pick("hello", "220 smtp.gmail.com ESMTP\r\n"); } }),
      writable: new WritableStream({ write(chunk) {
        const s = new TextDecoder().decode(chunk);
        if (letter) { text += s; if (text.endsWith("\r\n.\r\n")) { letter = false; pick("text", "250 2.0.0 OK\r\n"); } return; }
        lines.push(s.trimEnd());
        if (s.startsWith("EHLO")) pick("ehlo", "250-smtp.gmail.com at your service\r\n250-SIZE 35882577\r\n250 SMTPUTF8\r\n");
        else if (s.startsWith("AUTH")) pick("login", "235 2.7.0 Accepted\r\n");
        else if (s.startsWith("DATA")) { letter = true; pick("data", "354 Go ahead\r\n"); }
        else if (!s.startsWith("QUIT")) pick(s.startsWith("MAIL") ? "from" : "to", "250 2.1.0 OK\r\n");
      } }),
      close: async () => { closed = true; },
    };
  };
  return { connect, lines, letter: () => text, closed: () => closed };
}
const send = (s: ReturnType<typeof server>, to = "minh@example.com", wait?: number) => gmail("trang@gmail.com", "abcdabcdabcdabcd", to, "123456 là mã Sport Community của bạn", "Mã của bạn: 123456\n.\nĐừng gửi mã cho ai.", { connect: s.connect, wait });
afterEach(() => vi.restoreAllMocks());

describe("email through Gmail", () => {
  it("signs in and sends one readable email", async () => {
    const s = server();
    expect(await send(s)).toEqual({ ok: true });
    expect(s.lines.slice(0, 5)).toEqual(["EHLO sport-community", `AUTH PLAIN ${Buffer.from("\0trang@gmail.com\0abcdabcdabcdabcd").toString("base64")}`, "MAIL FROM:<trang@gmail.com>", "RCPT TO:<minh@example.com>", "DATA"]);
    const [head, body] = s.letter().split("\r\n\r\n");
    expect(head).toContain("To: <minh@example.com>");
    const words = head.match(/Subject: ([\s\S]*?)\r\n(?! )/)![1].split("\r\n ");
    expect(words.map((w) => Buffer.from(w.slice(10, -2), "base64").toString()).join("")).toBe("123456 là mã Sport Community của bạn");
    expect(Buffer.from(body.replace(/\r\n\.\r\n$/, "").replace(/\r\n/g, ""), "base64").toString()).toBe("Mã của bạn: 123456\n.\nĐừng gửi mã cho ai.");
    expect(s.letter().split("\r\n").every((l) => l.length <= 78 && /^[\x20-\x7e]*$/.test(l))).toBe(true);
    expect(s.closed()).toBe(true);
  });
  it("says where it stopped, without the password", async () => {
    for (const [at, reply] of [["hello", "421 busy\r\n"], ["login", "535-5.7.8 Not accepted\r\n535 5.7.8 abcdabcdabcdabcd\r\n"], ["to", "550 no such user\r\n"], ["text", "550 5.4.5 Daily limit\r\n"]]) {
      const s = server({ [at]: reply });
      expect(await send(s)).toEqual({ ok: false, at, code: reply.slice(0, 3) });
      expect(s.closed()).toBe(true);
    }
    expect(await send(server({ ehlo: null }), undefined, 60)).toEqual({ ok: false, at: "ehlo", code: "timeout" });
  });
  it("never lets an address or a subject carry a command", async () => {
    for (const to of ["a@b.co\r\nRCPT TO:<x@y.zz>", "a@b.co>", "a b@c.de", "đ@b.co", ""]) {
      const s = server();
      expect((await send(s, to)).ok).toBe(false);
      expect(s.lines).toEqual([]);
    }
    expect(cleanEmail("a@b.co\r\nBcc:x@y.zz")).toBeNull();
    expect(header("xin\r\nBcc: x@y.zz")).not.toMatch(/Bcc/);
  });
  it("needs both halves, and Resend goes first once it is there", async () => {
    expect(mailReady({ GMAIL_USER: "a@gmail.com" })).toBe(false);
    expect(mailReady({ GMAIL_USER: "a@gmail.com", GMAIL_APP_PASSWORD: "x" })).toBe(true);
    const urls: string[] = [];
    const ok = await mail({ GMAIL_USER: "a@gmail.com", GMAIL_APP_PASSWORD: "x", RESEND_API_KEY: "re", MAIL_FROM: "b@c.de" }, "d@e.fg", "s", "t", (async (u: string) => { urls.push(u); return new Response("{}"); }) as never);
    expect([ok, urls]).toEqual([true, ["https://api.resend.com/emails"]]);
  });
});
