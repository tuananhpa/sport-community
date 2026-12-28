/** Sends one plain email through Gmail. Used until the site has a domain of its own for Resend. */
type Socket = { readable: ReadableStream<Uint8Array>; writable: WritableStream<Uint8Array>; close(): Promise<void> };
export type Connect = (to: { hostname: string; port: number }, o: { secureTransport: "on"; allowHalfOpen: false }) => Socket;

const enc = new TextEncoder();
export const base64 = (s: string) => { let b = ""; for (const x of enc.encode(s)) b += String.fromCharCode(x); return btoa(b); };
/** Headers are plain ASCII, so words with accents travel in pieces no longer than a header may be. */
export function header(s: string): string {
  const out: string[] = [];
  let part = "";
  for (const c of s.replace(/[\r\n]+/g, " ")) {
    if (enc.encode(part + c).length > 42) { out.push(part); part = ""; }
    part += c;
  }
  return [...out, part].map((x) => `=?UTF-8?B?${base64(x)}?=`).join("\r\n ");
}

export async function gmail(user: string, pass: string, to: string, subject: string, text: string, { connect, wait = 15_000, name = "Sport Community" }: { connect?: Connect; wait?: number; name?: string } = {}): Promise<{ ok: boolean; at?: string; code?: string }> {
  // One odd character here could start a command of its own.
  if (![user, to].every((x) => /^[\x21-\x7e]+$/.test(x) && !/[<>]/.test(x))) return { ok: false, at: "address" };
  let socket: Socket | undefined, step = "connect", timer: ReturnType<typeof setTimeout> | undefined;
  const talk = async () => {
    connect ??= ((await import("cloudflare:sockets")) as { connect: Connect }).connect;
    socket = connect({ hostname: "smtp.gmail.com", port: 465 }, { secureTransport: "on", allowHalfOpen: false });
    const reader = socket.readable.getReader(), writer = socket.writable.getWriter(), dec = new TextDecoder();
    let held = "";
    /** The last line of an answer has a space after its number; the ones before it have a dash. */
    const answer = async () => {
      for (;;) {
        const m = held.match(/^(?:\d{3}-[^\n]*\n)*(\d{3})(?: [^\n]*)?\r?\n/);
        if (m) { held = held.slice(m[0].length); return m[1]; }
        const { value, done } = await reader.read();
        if (done || held.length > 20_000) return "closed";
        held += dec.decode(value, { stream: true });
      }
    };
    const say = async (name: string, line: string | null, want: string) => {
      step = name;
      if (line !== null) await writer.write(enc.encode(`${line}\r\n`));
      const code = await answer();
      if (code !== want) throw code;
    };
    await say("hello", null, "220");
    await say("ehlo", "EHLO sport-community", "250");
    await say("login", `AUTH PLAIN ${base64(`\0${user}\0${pass}`)}`, "235");
    await say("from", `MAIL FROM:<${user}>`, "250");
    await say("to", `RCPT TO:<${to}>`, "250");
    await say("data", "DATA", "354");
    // In base64 no line of the text can be a lone dot, which would end the message.
    const body = base64(text).replace(/.{76}/g, "$&\r\n");
    await say("text", [
      `From: ${header(name)} <${user}>`, `To: <${to}>`, `Subject: ${header(subject)}`, `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`, `Message-ID: <${crypto.randomUUID()}@${user.split("@")[1]}>`,
      "MIME-Version: 1.0", "Content-Type: text/plain; charset=utf-8", "Content-Transfer-Encoding: base64", "Auto-Submitted: auto-generated", "", body, ".",
    ].join("\r\n"), "250");
    await writer.write(enc.encode("QUIT\r\n")).catch(() => {});
    return { ok: true };
  };
  try {
    return await Promise.race([talk(), new Promise<never>((_, no) => { timer = setTimeout(() => no("timeout"), wait); })]);
  } catch (e) {
    return { ok: false, at: step, code: typeof e === "string" ? e : "failed" };
  } finally {
    clearTimeout(timer);
    socket?.close().catch(() => {});
  }
}
