/**
 * Lightweight signed Cloudinary upload helper using Web Crypto SHA-1 (zero Node SDK dependency; works natively on Cloudflare Workers).
 */
export type CloudinaryEnv = {
  CLOUDINARY_CLOUD_NAME?: string;
  CLOUDINARY_API_KEY?: string;
  CLOUDINARY_API_SECRET?: string;
  CLOUDINARY_FOLDER?: string;
};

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
