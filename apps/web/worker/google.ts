/** Sign in with Google: the browser hands over a signed note from Google, and this checks the signature, who it was written for and when. */
export type GoogleEnv = { GOOGLE_CLIENT_ID?: string };
/** `sure`: Google runs this address itself, so the note also proves the mailbox. For any other address it only proves the Google account. */
export type GooglePerson = { sub: string; email: string; name: string; sure: boolean };

type Key = JsonWebKey & { kid?: string };
let keys: { at: number; list: Key[] } | null = null;
async function googleKeys(fresh: boolean): Promise<Key[]> {
  if (keys && Date.now() - keys.at < (fresh ? 60_000 : 3_600_000)) return keys.list;
  const r = await fetch("https://www.googleapis.com/oauth2/v3/certs", { signal: AbortSignal.timeout(8_000) }).catch(() => null);
  const list = r?.ok ? (((await r.json().catch(() => null)) as { keys?: Key[] } | null)?.keys ?? []) : [];
  if (list.length) keys = { at: Date.now(), list };
  else console.error(JSON.stringify({ at: "google.keys", status: r?.status ?? 0 }));
  return keys?.list ?? [];
}

const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0));
const read = (s: string) => JSON.parse(new TextDecoder().decode(bytes(s))) as Record<string, unknown>;

export async function googlePerson(env: GoogleEnv, credential: string, now = Date.now()): Promise<GooglePerson | null> {
  const [h, p, s, more] = credential.split(".");
  if (!env.GOOGLE_CLIENT_ID || !h || !p || !s || more !== undefined || credential.length > 5_000) return null;
  try {
    const head = read(h);
    if (head.alg !== "RS256") return null;
    const mine = (k: Key) => k.kid === head.kid && k.kty === "RSA";
    const jwk = (await googleKeys(false)).find(mine) ?? (await googleKeys(true)).find(mine);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
    if (!(await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, bytes(s), new TextEncoder().encode(`${h}.${p}`)))) return null;
    const c = read(p);
    if (c.iss !== "https://accounts.google.com" && c.iss !== "accounts.google.com") return null;
    if (c.aud !== env.GOOGLE_CLIENT_ID || typeof c.exp !== "number" || c.exp * 1000 < now || typeof c.iat !== "number" || Math.abs(now - c.iat * 1000) > 600_000) return null;
    const email = String(c.email ?? "").toLowerCase();
    if (typeof c.sub !== "string" || !c.sub || c.email_verified !== true || !email) return null;
    return { sub: c.sub, email, name: String(c.name ?? ""), sure: email.endsWith("@gmail.com") || !!c.hd };
  } catch { return null; }
}
