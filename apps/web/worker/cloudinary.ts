/**
 * Lightweight signed Cloudinary upload helper using Web Crypto SHA-1 (zero Node SDK dependency; works natively on Cloudflare Workers).
 */
export type CloudinaryEnv = {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  CLOUDINARY_FOLDER?: string;
};

/**
 * Photos live in Cloudinary, but no browser ever learns that: pages only carry /api/img/c/<version>/<path> (or /s/ for the small one)
 * and the Worker fetches the picture. Only our folder and these three sizes can be asked for, so nobody can run up the bill or look around.
 */
const FOLDER = "sport-community/";
const SIZES: Record<string, string> = { c: "f_auto,q_auto", s: "f_auto,q_auto,w_640,c_fill", a: "f_auto,q_auto,w_192,h_192,c_fill" };
const STORED = /https:\/\/res\.cloudinary\.com\/[a-z0-9_-]+\/image\/upload\/(?:[a-z]+_[^/"]*\/)?(v\d+)\/sport-community\/((?:[\w-]+\/)*[\w-]+\.(?:jpe?g|png|webp))/gi;
export const insideUrl = (text: string) => text.replace(STORED, "/api/img/c/$1/$2");
export const INSIDE = /^\/api\/img\/([csa])\/(v\d+)\/((?:[\w-]+\/)*[\w-]+\.(?:jpe?g|png|webp))$/i;

export async function photoFrom(env: CloudinaryEnv, pathname: string, accept: string): Promise<Response | null> {
  const m = pathname.match(INSIDE);
  if (!m || !env.CLOUDINARY_CLOUD_NAME) return null;
  const from = (size: string) => fetch(`https://res.cloudinary.com/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME!.trim())}/image/upload/${size}${m[2]}/${FOLDER}${m[3]}`, { headers: { accept }, signal: AbortSignal.timeout(12_000) }).catch(() => null);
  const good = (x: Response | null) => !!x?.ok && /^image\/(jpeg|png|webp|avif|jxl)$/.test(x.headers.get("content-type") ?? "");
  const size = `${SIZES[m[1].toLowerCase()]}/`;
  // A photo's first view can miss while the size is being made. Ask again, then settle for the photo as it was uploaded.
  let r = await from(size);
  for (const next of [size, ""]) {
    if (good(r) || r?.status === 404) break;
    console.error(JSON.stringify({ at: "photo.retry", status: r?.status ?? 0, type: r?.headers.get("content-type") }));
    await r?.body?.cancel();
    await new Promise((ok) => setTimeout(ok, 300));
    r = await from(next);
  }
  if (r?.status === 404) return null;
  if (!r || !good(r)) return new Response(null, { status: 503, headers: { "cache-control": "no-store", "retry-after": "5" } });
  const type = r.headers.get("content-type")!;
  // Only these headers go on: Cloudinary's own would name it.
  return new Response(r.body, { headers: { "content-type": type, "cache-control": "public, max-age=31536000, immutable", vary: "accept", "x-content-type-options": "nosniff" } });
}

export const cloudinaryReady = (env: CloudinaryEnv) =>
  !!(env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET);

async function sha1Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-1", new TextEncoder().encode(input));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(bin);
}

/** A photo nobody shows any more. Only profile photos (`me-…`) are deleted this way, unless the admin asks for `any`. */
export async function removePhoto(env: CloudinaryEnv, url: string, any = false): Promise<void> {
  const m = url.match(INSIDE);
  if (!m || !cloudinaryReady(env) || !(any || /(?:^|\/)me-[0-9a-f]{16}-[0-9a-f]{16}\.\w+$/.test(m[3]))) return;
  const public_id = `${FOLDER}${m[3].replace(/\.\w+$/, "")}`, timestamp = String(Math.floor(Date.now() / 1000));
  const signature = await sha1Hex(`invalidate=true&public_id=${public_id}&timestamp=${timestamp}${env.CLOUDINARY_API_SECRET!.trim()}`);
  const r = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME!.trim())}/image/destroy`, { method: "POST", body: new URLSearchParams({ public_id, timestamp, invalidate: "true", api_key: env.CLOUDINARY_API_KEY!.trim(), signature }) }).catch(() => null);
  if (!r?.ok) console.error(JSON.stringify({ at: "photo.remove", status: r?.status ?? 0 }));
}

export async function uploadToCloudinary(
  env: CloudinaryEnv,
  bytes: Uint8Array,
  mime: string,
  publicId?: string,
): Promise<{ url: string; publicId: string; size: number } | null> {
  if (!cloudinaryReady(env)) return null;
  const cloud = env.CLOUDINARY_CLOUD_NAME!.trim();
  const apiKey = env.CLOUDINARY_API_KEY!.trim();
  const apiSecret = env.CLOUDINARY_API_SECRET!.trim();
  const folder = (env.CLOUDINARY_FOLDER || "sport-community/uploads").trim();
  const timestamp = Math.floor(Date.now() / 1000);

  const params: Record<string, string> = { folder, timestamp: String(timestamp) };
  if (publicId) params.public_id = publicId;
  const toSign = Object.keys(params)
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");
  const signature = await sha1Hex(toSign + apiSecret);

  const form = new FormData();
  form.set("file", `data:${mime};base64,${bytesToBase64(bytes)}`);
  form.set("api_key", apiKey);
  form.set("timestamp", String(timestamp));
  form.set("folder", folder);
  if (publicId) form.set("public_id", publicId);
  form.set("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(cloud)}/image/upload`, {
    method: "POST",
    body: form,
  }).catch(() => null);
  if (!res?.ok) return null;
  const json = (await res.json().catch(() => null)) as { secure_url?: string; public_id?: string; bytes?: number } | null;
  if (!json?.secure_url) return null;
  return { url: json.secure_url, publicId: json.public_id ?? "", size: json.bytes ?? bytes.byteLength };
}
