"use client";
/** Makes a photo small enough to load fast (1600px at most, JPEG), then stores it on the server. Gives back its address. */
export const uploadImage = (file: File, adminKey?: string) => upload(file, adminKey);
/** A profile photo: the middle square, small. */
export const uploadAvatar = (file: File) => upload(file, undefined, 512);

async function upload(file: File, adminKey?: string, square = 0): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return { ok: false, error: `Không đọc được ảnh ${file.name}. Dùng JPG, PNG hoặc WEBP.` };
  const side = Math.min(bmp.width, bmp.height);
  const [w, h] = square ? [side, side] : [bmp.width, bmp.height];
  const scale = Math.min(1, (square || 1600) / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; // JPEG has no transparency
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, (bmp.width - w) / 2, (bmp.height - h) / 2, w, h, 0, 0, c.width, c.height);
  let blob: Blob | null = null;
  for (const q of [0.82, 0.68, 0.5]) {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 1_400_000) break;
  }
  if (!blob) return { ok: false, error: "Không xử lý được ảnh này." };
  const r = await fetch(square ? "/api/img?for=me" : "/api/img", { method: "POST", headers: { "content-type": "image/jpeg", ...(adminKey ? { authorization: `Bearer ${adminKey}` } : {}) }, body: blob }).catch(() => null);
  const j = r?.headers.get("content-type")?.includes("json") ? ((await r.json().catch(() => null)) as { url?: string; error?: string } | null) : null;
  return j?.url ? { ok: true, url: j.url } : { ok: false, error: j?.error ?? "Chưa tải được ảnh lên, thử lại nhé." };
}
