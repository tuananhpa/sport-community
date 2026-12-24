"use client";
/** Makes a photo small enough to load fast (1600px at most, JPEG), then stores it on the server. Gives back its address. */
export async function uploadImage(file: File, adminKey?: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (!bmp) return { ok: false, error: `Không đọc được ảnh ${file.name}. Dùng JPG, PNG hoặc WEBP.` };
  const scale = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = document.createElement("canvas");
  c.width = Math.round(bmp.width * scale);
  c.height = Math.round(bmp.height * scale);
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; // JPEG has no transparency
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(bmp, 0, 0, c.width, c.height);
  let blob: Blob | null = null;
  for (const q of [0.82, 0.68, 0.5]) {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 1_400_000) break;
  }
  if (!blob) return { ok: false, error: "Không xử lý được ảnh này." };
  const r = await fetch("/api/img", { method: "POST", headers: { "content-type": "image/jpeg", ...(adminKey ? { authorization: `Bearer ${adminKey}` } : {}) }, body: blob }).catch(() => null);
  const j = r?.headers.get("content-type")?.includes("json") ? ((await r.json().catch(() => null)) as { url?: string; error?: string } | null) : null;
  return j?.url ? { ok: true, url: j.url } : { ok: false, error: j?.error ?? "Chưa tải được ảnh lên, thử lại nhé." };
}
