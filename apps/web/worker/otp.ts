/** One-time codes: the rules, kept apart from Cloudflare so they can be tested. */

export const TTL = 5 * 60_000;
export const COOLDOWN = 60_000;
export const MAX_TRIES = 5;
export const MAX_SENDS = 5;
export const HOUR = 3_600_000;

export type Record_ = { hash?: string; exp?: number; tries: number; sends: number[] };
export const empty = (): Record_ => ({ tries: 0, sends: [] });

const enc = new TextEncoder();
const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function hmac(secret: string, text: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64(await crypto.subtle.sign("HMAC", key, enc.encode(text)));
}

export function same(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Six digits, every value equally likely. */
export function newCode(): string {
  const n = new Uint32Array(1);
  do crypto.getRandomValues(n);
  while (n[0] >= 4_294_000_000);
  return String(n[0] % 1_000_000).padStart(6, "0");
}

export function mayRequest(r: Record_, now: number, max = MAX_SENDS, cooldown = COOLDOWN): { ok: true; sends: number[] } | { ok: false; retry: number } {
  const sends = r.sends.filter((t) => now - t < HOUR);
  const last = sends[sends.length - 1];
  if (last !== undefined && now - last < cooldown) return { ok: false, retry: Math.ceil((cooldown - (now - last)) / 1000) };
  if (sends.length >= max) return { ok: false, retry: Math.ceil((HOUR - (now - sends[0])) / 1000) };
  return { ok: true, sends: [...sends, now] };
}

/** Checks a hashed code. The record that comes back must be saved whatever the outcome. */
export function check(r: Record_, hash: string, now: number): { result: "ok" | "wrong" | "expired" | "locked"; left: number; next: Record_ } {
  if (!r.hash || !r.exp || r.exp < now) return { result: "expired", left: 0, next: { ...r, hash: undefined, exp: undefined } };
  if (r.tries >= MAX_TRIES) return { result: "locked", left: 0, next: r };
  if (same(r.hash, hash)) return { result: "ok", left: 0, next: { tries: 0, sends: r.sends } };
  const tries = r.tries + 1;
  return { result: tries >= MAX_TRIES ? "locked" : "wrong", left: MAX_TRIES - tries, next: { ...r, tries } };
}

/** Proof that a phone passed. The API must check it before letting someone join or host a game. */
export async function signToken(secret: string, phone: string, now: number): Promise<string> {
  const body = b64(enc.encode(JSON.stringify({ phone, iat: now, exp: now + 30 * 24 * HOUR })));
  return `${body}.${await hmac(secret, `token:${body}`)}`;
}
export async function readToken(secret: string, token: string, now: number): Promise<string | null> {
  const [body, sig] = token.split(".");
  if (!body || !sig || !same(sig, await hmac(secret, `token:${body}`))) return null;
  const p = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/"))) as { phone: string; exp: number };
  return p.exp > now ? p.phone : null;
}
