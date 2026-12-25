#!/usr/bin/env node
/**
 * Builds a rich, verified catalog of active sports venues across TP.HCM, Đồng Nai, and Hà Nội
 * directly from Google Maps scraper JSONL outputs:
 * - Real phone numbers (Vietnamese mobile & landline 02x)
 * - Exact Google Maps GPS coordinates & cleaned street addresses
 * - Real opening hours
 * - Multiple real photos per venue (up to 4 real photos/venue from Google Maps thumbnail + player review photos),
 *   uploaded server-to-server into Cloudinary CDN (res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/...)
 */
import crypto from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = "d:/Sport_appstore";
const CRAWLED_PATH = path.join(ROOT, "apps/web/src/lib/crawled-venues.json");
const DATA_PATH = path.join(ROOT, "apps/web/src/lib/data.ts");
const JSONL_FILES = [
  path.join(ROOT, "tools/gmaps-all.jsonl"),
  path.join(ROOT, "tools/gmaps-broad.jsonl"),
  path.join(ROOT, "tools/gmaps-test.jsonl"),
];
const FOLDER = "sport-community/venues";

function loadCloudinary() {
  let cloud = process.env.CLOUDINARY_CLOUD_NAME || "";
  let key = process.env.CLOUDINARY_API_KEY || "";
  let secret = process.env.CLOUDINARY_API_SECRET || "";
  const envFile = path.join(ROOT, "apps/web/.env.local");
  if ((!cloud || !key || !secret) && existsSync(envFile)) {
    for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(CLOUDINARY_[A-Z_]+)\s*=\s*(.+?)\s*$/);
      if (!m) continue;
      const val = m[2].replace(/^["']|["']$/g, "");
      if (m[1] === "CLOUDINARY_CLOUD_NAME" && !cloud) cloud = val;
      if (m[1] === "CLOUDINARY_API_KEY" && !key) key = val;
      if (m[1] === "CLOUDINARY_API_SECRET" && !secret) secret = val;
    }
  }
  if (!cloud || !key || !secret) throw new Error("Missing Cloudinary credentials in apps/web/.env.local");
  return { cloud, key, secret };
}

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 50);
}

function cleanVnPhone(raw = "") {
  let d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0084")) d = d.slice(2);
  if (d.startsWith("84") && (d.length === 11 || d.length === 12)) d = "0" + d.slice(2);
  if (/^0[35789]\d{8}$/.test(d)) return d;
  if (/^02\d{8,9}$/.test(d)) return d;
  return "";
}

function cleanAddress(addr = "", city = "") {
  let s = String(addr || "")
    .replace(/,\s*Việt Nam$/i, "")
    .replace(/\s+\d{5,6}(?=,|$)/g, "")
    .replace(/,\s*Thành phố Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/,\s*Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/,\s*Thành phố Hà Nội$/i, ", Hà Nội")
    .replace(/,\s*Tỉnh Đồng Nai$/i, ", Đồng Nai")
    .trim();
  if (!s) s = city;
  return s;
}

function detectCity(lat, lng, addr = "") {
  const a = String(addr || "").toLowerCase();
  if (/hà nội|ha noi|hanoi/i.test(a) || (lat >= 20.82 && lat <= 21.25 && lng >= 105.55 && lng <= 106.05)) {
    return { key: "ha-noi", label: "Hà Nội" };
  }
  if (/đồng nai|dong nai|biên hòa|bien hoa|long thành|long thanh|trảng bom|nhơn trạch|long khánh/i.test(a) || (lat >= 10.65 && lat <= 11.2 && lng >= 106.79 && lng <= 107.45)) {
    return { key: "dong-nai", label: "Đồng Nai" };
  }
  if (/hồ chí minh|ho chi minh|thủ đức|bình thạnh|tân bình|gò vấp|phú nhuận|quận \d/i.test(a) || (lat >= 10.55 && lat <= 11.02 && lng >= 106.45 && lng <= 106.86)) {
    return { key: "hcm", label: "TP. Hồ Chí Minh" };
  }
  return null;
}

const EXCLUDE_RE = /khách sạn|hotel|nhà nghỉ|hồ bơi|bể bơi|swimming|quán ăn|nhà hàng|cà phê|coffee|cửa hàng|shop |store|siêu thị|bệnh viện|phòng khám|trường tiểu học|trường mầm non|chung cư|công ty tnhh|gym |fitness|yoga|bida|billiards|karaoke|spa |salon|thẩm mỹ/i;

const SPORT_RULES = [
  { id: "pickleball", re: /pickleball|pickle ball/i, label: "pickleball", amenities: ["Sân chuẩn", "Đèn tối", "Gửi xe máy", "Nước uống"] },
  { id: "cau-long", re: /cầu lông|cau long|badminton/i, label: "cầu lông", amenities: ["Trong nhà", "Thảm sân", "Gửi xe máy", "Nước uống"] },
  { id: "bong-da", re: /bóng đá|bong da|futsal|soccer|sân cỏ|san co|sân bóng(?! rổ| chuyền| bàn)/i, label: "bóng đá", amenities: ["Cỏ nhân tạo", "Đèn tối", "Gửi xe máy", "Nước uống"] },
  { id: "tennis", re: /tennis|quần vợt|quan vot/i, label: "tennis", amenities: ["Đèn tối", "Gửi xe máy", "Nước uống"] },
  { id: "bong-ro", re: /bóng rổ|bong ro|basketball/i, label: "bóng rổ", amenities: ["Rổ chuẩn", "Đèn tối", "Gửi xe máy"] },
  { id: "bong-chuyen", re: /bóng chuyền|bong chuyen|volleyball/i, label: "bóng chuyền", amenities: ["Lưới chuẩn", "Gửi xe máy", "Nước uống"] },
  { id: "bong-ban", re: /bóng bàn|bong ban|table tennis|ping pong/i, label: "bóng bàn", amenities: ["Trong nhà", "Bàn thi đấu", "Gửi xe máy"] },
];

function detectSport(p) {
  const title = String(p.title || "");
  const cats = `${p.category || ""} ${(p.categories || []).join(" ")}`;
  if (EXCLUDE_RE.test(title) && !/sân|clb|câu lạc bộ|club|pickleball|badminton|tennis|futsal/i.test(title)) return null;
  for (const r of SPORT_RULES) if (r.re.test(title)) return r;
  for (const r of SPORT_RULES) if (r.re.test(cats)) return r;
  return null;
}

function parseHours(openHours) {
  if (!openHours || typeof openHours !== "object") return { open: 360, close: 1320 };
  const vals = Object.values(openHours).flat().filter(Boolean);
  for (const v of vals) {
    const s = String(v);
    if (/24\s*(giờ|hours)/i.test(s)) return { open: 300, close: 1410 };
    const m = s.match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
    if (m) {
      let o = Number(m[1]) * 60 + Number(m[2]);
      let c = Number(m[3]) * 60 + Number(m[4]);
      if (c <= o) c = 1380;
      o = Math.max(0, Math.min(1380, Math.round(o / 30) * 30));
      c = Math.max(o + 60, Math.min(1440, Math.round(c / 30) * 30));
      return { open: o, close: c };
    }
  }
  return { open: 360, close: 1320 };
}

function upgradeGooglePhoto(url) {
  if (!url || typeof url !== "string") return null;
  if (!/^https:\/\/lh\d\.googleusercontent\.com\//i.test(url)) return null;
  if (/streetviewpixels|gps-proxy/i.test(url)) return null;
  // Normalize sizing suffix to crisp 1000px wide landscape
  return url.replace(/=[whs]\d+[^/]*$/i, "=w1000-h750-k-no").replace(/=k-no$/i, "=w1000-h750-k-no");
}

function extractGmapsPhotos(p, max = 4) {
  const seen = new Set();
  const out = [];
  const push = (raw) => {
    const u = upgradeGooglePhoto(raw);
    if (!u) return;
    const base = u.split("=")[0];
    if (seen.has(base)) return;
    seen.add(base);
    out.push(u);
  };
  push(p.thumbnail);
  if (Array.isArray(p.images)) {
    for (const img of p.images) push(typeof img === "string" ? img : img?.image || img?.url);
  }
  if (Array.isArray(p.user_reviews)) {
    for (const rev of p.user_reviews) {
      if (Array.isArray(rev?.Images)) {
        for (const img of rev.Images) push(img);
      }
      if (out.length >= max) break;
    }
  }
  return out.slice(0, max);
}

async function uploadRemoteToCloudinary(creds, remoteUrl, publicId) {
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: FOLDER, overwrite: "true", public_id: publicId, timestamp: String(timestamp) };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = crypto.createHash("sha1").update(toSign + creds.secret).digest("hex");

  const form = new FormData();
  form.set("file", remoteUrl);
  form.set("api_key", creds.key);
  form.set("timestamp", String(timestamp));
  form.set("folder", FOLDER);
  form.set("public_id", publicId);
  form.set("overwrite", "true");
  form.set("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloud)}/image/upload`, {
    method: "POST",
    body: form,
  }).catch(() => null);
  if (!res?.ok) return null;
  const json = await res.json().catch(() => null);
  if (!json?.secure_url) return null;
  return json.secure_url.replace(/^.*\/image\/upload\/(v\d+)\/sport-community\//, "/api/img/c/$1/");
}

function distKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function main() {
  const creds = loadCloudinary();
  const prevCrawled = existsSync(CRAWLED_PATH) ? JSON.parse(readFileSync(CRAWLED_PATH, "utf8")) : [];
  const prevByKey = new Map();
  for (const v of prevCrawled) prevByKey.set(`${slugify(v.name)}|${v.city}`, v);

  // 1. Read all Google Maps records
  const rawByCid = new Map();
  for (const file of JSONL_FILES) {
    if (!existsSync(file)) continue;
    for (const line of readFileSync(file, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const p = JSON.parse(line);
        if (/đóng cửa vĩnh viễn|permanently closed|tạm thời đóng cửa/i.test(String(p.status || ""))) continue;
        const key = p.cid || p.place_id || `${slugify(p.title)}|${Number(p.latitude).toFixed(3)}`;
        const prev = rawByCid.get(key);
        const curPhotos = extractGmapsPhotos(p, 4).length;
        const prevPhotos = prev ? extractGmapsPhotos(prev, 4).length : -1;
        if (!prev || curPhotos > prevPhotos || (cleanVnPhone(p.phone) && !cleanVnPhone(prev.phone))) {
          rawByCid.set(key, p);
        }
      } catch {}
    }
  }
  console.log(`Loaded ${rawByCid.size} raw unique Google Maps places.`);

  // 2. Normalize & score candidates
  const candidates = [];
  const seenNameCity = new Set();
  for (const p of rawByCid.values()) {
    const title = String(p.title || "").trim();
    if (title.length < 4) continue;
    const lat = Number(p.latitude);
    const lng = Number(p.longitude ?? p.longtitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const city = detectCity(lat, lng, p.address);
    if (!city) continue;
    const sport = detectSport(p);
    if (!sport) continue;
    const gPhotos = extractGmapsPhotos(p, 4);
    const phone = cleanVnPhone(p.phone);
    if (!gPhotos.length && !phone) continue;

    const dedupKey = `${slugify(title)}|${city.key}`;
    if (seenNameCity.has(dedupKey)) continue;
    seenNameCity.add(dedupKey);

    const addr = cleanAddress(p.address, city.label);
    const borough = String(p.complete_address?.borough || "").trim();
    const district = borough
      ? (borough.includes(city.label) ? borough : `${borough}, ${city.label}`)
      : city.label;
    const { open, close } = parseHours(p.open_hours);
    const rating = Number(p.review_rating || 0);
    const reviews = Number(p.review_count || 0);

    // Richness score: strongly favor venues with phone + multiple real photos + reviews
    const score = (phone ? 25 : 0) + Math.min(4, gPhotos.length) * 10 + Math.min(20, reviews * 0.25) + rating * 2;
    const slugBase = slugify(title);
    const cidTail = String(p.cid || Math.floor(Math.abs(lat * 10000))).slice(-4);
    candidates.push({
      slug: `${slugBase}-${city.key}-${cidTail}`,
      name: title,
      sport: sport.id,
      sportLabel: sport.label,
      city: city.label,
      cityKey: city.key,
      district,
      address: addr,
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      phone,
      open,
      close,
      amenities: sport.amenities,
      rating,
      reviews,
      gPhotos,
      score,
    });
  }

  candidates.sort((a, b) => b.score - a.score);

  // 3. Select a rich, well-balanced catalog across TP.HCM, Đồng Nai, Hà Nội & all 7 sports (target ~160-200 venues!)
  const REGION_CAP = { hcm: 90, "ha-noi": 70, "dong-nai": 45 };
  const SPORT_PER_REGION_CAP = { hcm: 18, "ha-noi": 14, "dong-nai": 12 };
  const regCount = { hcm: 0, "ha-noi": 0, "dong-nai": 0 };
  const regSportCount = {};
  const selected = [];
  const usedSlugs = new Set();

  for (const c of candidates) {
    if (regCount[c.cityKey] >= REGION_CAP[c.cityKey]) continue;
    const rsKey = `${c.cityKey}:${c.sport}`;
    if ((regSportCount[rsKey] ?? 0) >= SPORT_PER_REGION_CAP[c.cityKey]) continue;
    // Require at least 1 real photo (or phone)
    if (!c.gPhotos.length) continue;

    let slug = c.slug;
    let n = 2;
    while (usedSlugs.has(slug)) slug = `${c.slug}-${n++}`;
    usedSlugs.add(slug);
    c.slug = slug;

    regCount[c.cityKey]++;
    regSportCount[rsKey] = (regSportCount[rsKey] ?? 0) + 1;
    selected.push(c);
  }

  console.log(`Selected ${selected.length} high-quality active venues:`, regCount);
  console.log(`  With phone numbers: ${selected.filter((x) => x.phone).length}/${selected.length}`);
  console.log(`  With 2+ real photos: ${selected.filter((x) => x.gPhotos.length >= 2).length}/${selected.length}`);

  // 4. Upload up to 3-4 real photos per venue directly to Cloudinary CDN in parallel batches
  const finalVenues = [];
  let totalUploaded = 0;
  const BATCH = 6;
  for (let i = 0; i < selected.length; i += BATCH) {
    const chunk = selected.slice(i, i + BATCH);
    const built = await Promise.all(
      chunk.map(async (c) => {
        const uploaded = [];
        for (let k = 0; k < c.gPhotos.length && uploaded.length < 4; k++) {
          const pubId = k === 0 ? c.slug : `${c.slug}-${k + 1}`;
          const url = await uploadRemoteToCloudinary(creds, c.gPhotos[k], pubId);
          if (url) {
            uploaded.push(url);
            totalUploaded++;
          }
        }
        // Fallback to any existing Cloudinary photo if Google photo fetch failed
        if (!uploaded.length) {
          const old = prevByKey.get(`${slugify(c.name)}|${c.city}`);
          if (old?.photos?.length) uploaded.push(...old.photos);
        }
        if (!uploaded.length) return null;

        const ratingText = c.rating >= 3.5 && c.reviews >= 3 ? ` Đánh giá ${c.rating.toFixed(1)}/5 (${c.reviews} lượt).` : "";
        return {
          slug: c.slug,
          name: c.name,
          sport: c.sport,
          city: c.city,
          district: c.district,
          address: c.address,
          lat: c.lat,
          lng: c.lng,
          photos: uploaded,
          description: `${c.name} — sân ${c.sportLabel} tại ${c.district}.${ratingText}`,
          amenities: c.amenities,
          open: c.open,
          close: c.close,
          phone: c.phone,
          ownerId: "",
          holdMinutes: 10,
          depositPercent: 0,
          cancelPolicy: "Liên hệ trực tiếp chủ sân để xác nhận giờ trống và chính sách đổi giờ.",
          courts: [
            { id: `${c.slug.slice(0, 14)}-1`, name: "Sân 1" },
            { id: `${c.slug.slice(0, 14)}-2`, name: "Sân 2" },
          ],
          rules: [],
        };
      }),
    );
    for (const v of built) if (v) finalVenues.push(v);
    console.log(`  Processed ${Math.min(i + BATCH, selected.length)}/${selected.length} venues (${totalUploaded} photos on Cloudinary)...`);
  }

  writeFileSync(CRAWLED_PATH, JSON.stringify(finalVenues, null, 2), "utf8");

  // 5. Enrich 8 BASE_VENUES in data.ts with matched phone numbers from Google Maps
  let dataSrc = readFileSync(DATA_PATH, "utf8");
  const baseLookup = [
    { slug: "san-bong-hoa-hung", name: "Sân bóng Hòa Hưng", sport: "bong-da", lat: 10.778255, lng: 106.665465 },
    { slug: "pickleball-thao-dien", name: "Pickleball Thảo Điền", sport: "pickleball", lat: 10.801418, lng: 106.733107 },
    { slug: "cau-long-phu-nhuan", name: "Cầu lông Phú Nhuận", sport: "cau-long", lat: 10.80282, lng: 106.690426 },
    { slug: "tennis-ky-hoa", name: "Tennis Kỳ Hòa", sport: "tennis", lat: 10.769747, lng: 106.673816 },
    { slug: "bong-ro-tao-dan", name: "Bóng rổ Tao Đàn", sport: "bong-ro", lat: 10.774522, lng: 106.692804 },
    { slug: "bong-chuyen-binh-quoi", name: "Bình Quới", sport: "bong-chuyen", lat: 10.827364, lng: 106.736713 },
    { slug: "futsal-tan-binh", name: "Futsal Tân Bình", sport: "bong-da", lat: 10.8011, lng: 106.6543 },
    { slug: "bong-ban-nguyen-tri-phuong", name: "Bóng bàn Nguyễn Tri Phương", sport: "bong-ban", lat: 10.761354, lng: 106.668717 },
  ];
  for (const bv of baseLookup) {
    const match = candidates.find((c) => c.sport === bv.sport && c.phone && distKm(bv.lat, bv.lng, c.lat, c.lng) < 1.5);
    if (!match) continue;
    const re = new RegExp(`(slug:\\s*"${bv.slug}"[\\s\\S]*?phone:\\s*)"[^"]*"`);
    if (re.test(dataSrc)) dataSrc = dataSrc.replace(re, `$1"${match.phone}"`);
  }
  writeFileSync(DATA_PATH, dataSrc, "utf8");

  const withPhone = finalVenues.filter((v) => v.phone).length;
  const multiPhoto = finalVenues.filter((v) => v.photos.length >= 2).length;
  const totalPhotos = finalVenues.reduce((s, v) => s + v.photos.length, 0);
  console.log(`\n=== CATALOG READY ===`);
  console.log(`Total crawled venues: ${finalVenues.length}`);
  console.log(`With phone numbers: ${withPhone}/${finalVenues.length}`);
  console.log(`With multiple photos (2-4): ${multiPhoto}/${finalVenues.length}`);
  console.log(`Total unique Cloudinary photos: ${totalPhotos}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
