#!/usr/bin/env node
/**
 * Adds venues whose photos somebody has already looked at to apps/web/src/lib/crawled-venues.json.
 *   node tools/add-venues.mjs <vetted.json> <batch number>
 * Each entry: { cid, name, sport, city, lat, lng, phone, address, borough, open_hours, pics: [photo URLs, best first] }
 * Photos go to Cloudinary (keys in apps/web/.env.local). Unknown hours stay unknown. Running it again skips venues already in the file.
 */
import crypto from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const FILE = path.join(ROOT, "apps/web/src/lib/crawled-venues.json");
const FOLDER = "sport-community/venues";
const CITY = { "TP. Hồ Chí Minh": "hcm", "Hà Nội": "ha-noi", "Đồng Nai": "dong-nai" };

const env = Object.fromEntries([...readFileSync(path.join(ROOT, "apps/web/.env.local"), "utf8").matchAll(/^\s*(CLOUDINARY_[A-Z_]+)\s*=\s*["']?(.+?)["']?\s*$/gm)].map((m) => [m[1], m[2]]));
const slugify = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 50).replace(/-$/, "");

/** Street first, province last, without the location code, the postcode or words such as "phường" that name nothing. */
export function address(raw, city, name = "") {
  let parts = raw.split(",").map((p) => p.trim().replace(/^[0-9A-Z]{4}\+[0-9A-Z]{2,3}\b\s*/, "").replace(/\s+\d{5,6}$/, "").trim());
  if (/^\d{5,6}$/.test(raw.split(",")[0].trim())) parts.reverse();
  parts = parts.filter((p) => p && !/^(P|St|Phường|Quận|Khu|KP|Unnamed Road|Việt Nam|Vietnam|\d{5,6}|(Thành phố |TP\.? ?|Tỉnh )?(Hồ Chí Minh|Hà Nội|Đồng Nai))$/i.test(p));
  if (parts.length > 1 && parts[0] === name) parts.shift();
  return [...parts.filter((p, i) => parts.indexOf(p) === i), city].join(", ");
}

/** The hours most days share. Null when the listing gives none. */
export function hours(week) {
  const count = new Map();
  for (const h of Object.values(week ?? {}).flat()) {
    if (/cả ngày|24 (giờ|hours)/i.test(h)) { count.set("0-1440", (count.get("0-1440") ?? 0) + 1); continue; }
    const m = /^(\d\d?):(\d\d)[–-](\d\d?):(\d\d)$/.exec(h);
    if (!m) continue;
    const half = (a, b) => Math.round((a * 60 + +b) / 30) * 30;
    const open = Math.min(half(m[1], m[2]), 1410);
    let close = half(m[3], m[4]);
    if (close <= open) close = 1440;
    count.set(`${open}-${close}`, (count.get(`${open}-${close}`) ?? 0) + 1);
  }
  const best = [...count].sort((a, b) => b[1] - a[1])[0];
  return best ? best[0].split("-").map(Number) : null;
}

/** Open in two parts of the day: what to show, and the span for the booking table. Null on an ordinary day. */
export function sessions(week) {
  const count = new Map();
  for (const day of Object.values(week ?? {})) { const k = [day].flat().map((h) => h.replace("-", "–")).sort().join(" và "); count.set(k, (count.get(k) ?? 0) + 1); }
  const text = [...count].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
  const t = [...text.matchAll(/(\d\d):(\d\d)/g)].map((m) => m[1] * 60 + +m[2]);
  return t.length > 2 ? { sessions: text, open: t[0], close: t.at(-1) || 1440 } : null;
}

async function upload(url, id) {
  const p = { folder: FOLDER, overwrite: "true", public_id: id, timestamp: String(Math.floor(Date.now() / 1000)) };
  const sign = Object.keys(p).sort().map((k) => `${k}=${p[k]}`).join("&");
  const form = new FormData();
  for (const [k, v] of Object.entries({ ...p, file: `${url.split("=")[0]}=w1200-h900-k-no`, api_key: env.CLOUDINARY_API_KEY, signature: crypto.createHash("sha1").update(sign + env.CLOUDINARY_API_SECRET).digest("hex") })) form.set(k, v);
  for (let n = 0; n < 2; n++) {
    const r = await fetch(`https://api.cloudinary.com/v1_1/${env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body: form }).catch(() => null);
    const out = await r?.json().catch(() => null);
    if (out?.secure_url) return out.secure_url.replace(/^.*\/image\/upload\/(v\d+)\/sport-community\//, "/api/img/c/$1/"); // the site never names the photo store
    if (n) console.log("ảnh lỗi:", id, out?.error?.message ?? r?.status ?? "mạng");
  }
  return null;
}

if (process.argv[2]) {
  const batch = Number(process.argv[3]);
  if (!batch) throw new Error("Thiếu số đợt, ví dụ: node tools/add-venues.mjs vetted.json 3");
  const list = JSON.parse(readFileSync(FILE, "utf8"));
  const phones = new Set(list.map((v) => v.phone).filter(Boolean));
  const todo = JSON.parse(readFileSync(process.argv[2], "utf8")).map((v) => ({ v, slug: `${slugify(v.name)}-${CITY[v.city]}-${v.cid.slice(-4)}` }))
    .filter(({ v, slug }) => { const fresh = !phones.has(v.phone) && !list.some((x) => x.slug === slug); phones.add(v.phone); return fresh; });
  const next = todo[Symbol.iterator](), made = new Map();
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (const { v, slug } of next) {
      const photos = (await Promise.all(v.pics.map((u, i) => upload(u, i ? `${slug}-${i + 1}` : slug)))).filter(Boolean);
      if (!photos.length) continue;
      const h = hours(v.open_hours);
      made.set(slug, {
        slug, name: v.name.replace(/[^\p{L}\p{N}\p{P}\p{Zs}+&]/gu, "").replace(/\s+/g, " ").trim(), sport: v.sport, city: v.city, district: address(v.borough ?? "", v.city), address: address(v.address, v.city, v.name),
        lat: +v.lat.toFixed(6), lng: +v.lng.toFixed(6), photos, open: h?.[0] ?? 360, close: h?.[1] ?? 1320, ...(h ? {} : { noHours: true }), ...sessions(v.open_hours), phone: v.phone, batch,
      });
    }
  }));
  writeFileSync(FILE, `[\n${[...list, ...todo.map((t) => made.get(t.slug)).filter(Boolean)].map((v) => JSON.stringify(v)).join(",\n")}\n]\n`);
  console.log(`Thêm ${made.size}/${todo.length} sân, ${[...made.values()].reduce((n, v) => n + v.photos.length, 0)} ảnh.`);
}
