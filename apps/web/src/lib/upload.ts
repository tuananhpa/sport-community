"use client";
/** Makes a photo small enough to load fast (1600px at most, JPEG), then stores it on the server. Gives back its address. */
export const uploadImage = (file: File, adminKey?: string) => upload(file, adminKey);
/** A profile photo: the middle square, small. */
export const uploadAvatar = (file: File, adminKey?: string) => upload(file, adminKey, 512);
/** A logo keeps its see-through background, so it stays a PNG. */
export const uploadLogo = (file: File, adminKey: string) => upload(file, adminKey, 0, true);

/** An SVG opens as an image only, never as a bitmap. Without a size of its own the browser cuts it, so it gets the one its viewBox says. */
async function read(file: File): Promise<ImageBitmap | HTMLImageElement | null> {
  const bmp = await createImageBitmap(file).catch(() => null);
  if (bmp || file.type !== "image/svg+xml") return bmp;
  const doc = new DOMParser().parseFromString(await file.text(), "image/svg+xml"), svg = doc.documentElement;
  const [, , w, h] = (svg.getAttribute("viewBox") ?? "").trim().split(/[\s,]+/).map(Number);
  if (w > 0 && h > 0) { svg.setAttribute("width", String(w)); svg.setAttribute("height", String(h)); }
  const i = new Image(), url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: "image/svg+xml" }));
  i.src = url;
  const ok = await i.decode().then(() => true, () => false);
  URL.revokeObjectURL(url);
  return ok && i.width && i.height ? i : null;
}

async function upload(file: File, adminKey?: string, square = 0, logo = false): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const bmp = await read(file);
  if (!bmp) return { ok: false, error: `Không đọc được ảnh ${file.name}. Dùng JPG, PNG hoặc WEBP.` };
  const side = Math.min(bmp.width, bmp.height);
  const [w, h] = square ? [side, side] : [bmp.width, bmp.height];
  const scale = Math.min(logo && file.type === "image/svg+xml" ? 512 / Math.max(w, h) : 1, (square || (logo ? 512 : 1600)) / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * scale);
  c.height = Math.round(h * scale);
  const g = c.getContext("2d")!;
  if (!logo) {
    g.fillStyle = "#fff"; // JPEG has no transparency
    g.fillRect(0, 0, c.width, c.height);
  }
  g.drawImage(bmp, (bmp.width - w) / 2, (bmp.height - h) / 2, w, h, 0, 0, c.width, c.height);
  let blob: Blob | null = null;
  if (logo) blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/png"));
  else for (const q of [0.82, 0.68, 0.5]) {
    blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/jpeg", q));
    if (blob && blob.size < 1_400_000) break;
  }
  if (!blob) return { ok: false, error: "Không xử lý được ảnh này." };
  const r = await fetch(square ? "/api/img?for=me" : "/api/img", { method: "POST", headers: { "content-type": logo ? "image/png" : "image/jpeg", ...(adminKey ? { authorization: `Bearer ${adminKey}` } : {}) }, body: blob }).catch(() => null);
  const j = r?.headers.get("content-type")?.includes("json") ? ((await r.json().catch(() => null)) as { url?: string; error?: string } | null) : null;
  return j?.url ? { ok: true, url: j.url } : { ok: false, error: j?.error ?? "Chưa tải được ảnh lên, thử lại nhé." };
}
