#!/usr/bin/env node
/**
 * Merges real phone numbers (mobile + landline), opening hours, exact street addresses,
 * and verified GPS coordinates from Google Maps scraper output (gmaps-all.jsonl + gmaps-test.jsonl)
 * into apps/web/src/lib/crawled-venues.json and apps/web/src/lib/data.ts.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";

const CRAWLED_PATH = "d:/Sport_appstore/apps/web/src/lib/crawled-venues.json";
const DATA_PATH = "d:/Sport_appstore/apps/web/src/lib/data.ts";
const SOURCES = [
  "d:/Sport_appstore/tools/gmaps-all.jsonl",
  "d:/Sport_appstore/tools/gmaps-test.jsonl",
];

function norm(s = "") {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokens(s) {
  const stop = new Set(["san", "clb", "cau", "lac", "bo", "the", "thao", "mini", "co", "nhan", "tao", "court", "club", "tp", "ho", "chi", "minh", "ha", "noi", "dong", "nai", "quan", "phuong", "duong"]);
  return norm(s).split(" ").filter((w) => w.length >= 2 && !stop.has(w));
}

function tokenOverlap(a, b) {
  const ta = tokens(a);
  const tb = new Set(tokens(b));
  if (!ta.length || !tb.size) return 0;
  let hits = 0;
  for (const w of ta) if (tb.has(w)) hits++;
  return hits / Math.max(ta.length, tb.size);
}

function distKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

function cleanVnPhone(raw = "") {
  let d = String(raw || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0084")) d = d.slice(2);
  if (d.startsWith("84") && (d.length === 11 || d.length === 12)) d = "0" + d.slice(2);
  // Mobile (03/05/07/08/09, 10 digits) or landline (02x, 10-11 digits)
  if (/^0[35789]\d{8}$/.test(d)) return d;
  if (/^02\d{8,9}$/.test(d)) return d;
  return "";
}

function cleanGmapsAddress(addr = "") {
  return String(addr || "")
    .replace(/,\s*Việt Nam$/i, "")
    .replace(/\s+\d{5,6}(?=,|$)/g, "")
    .replace(/,\s*Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .trim();
}

function parseHours(openHours) {
  if (!openHours || typeof openHours !== "object") return null;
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
  return null;
}

const SPORT_CAT_MATCH = {
  "bong-da": /bóng đá|bong da|futsal|soccer|football|thể thao|sports/i,
  "pickleball": /pickleball|thể thao|sports|tennis|quần vợt/i,
  "cau-long": /cầu lông|cau long|badminton|thể thao|sports/i,
  "tennis": /tennis|quần vợt|quan vot|thể thao|sports/i,
  "bong-ro": /bóng rổ|bong ro|basketball|thể thao|sports|công viên/i,
  "bong-chuyen": /bóng chuyền|bong chuyen|volleyball|thể thao|sports|bình quới|du lịch/i,
  "bong-ban": /bóng bàn|bong ban|table tennis|ping pong|thể thao|sports/i,
};

function loadPlaces() {
  const byCid = new Map();
  for (const f of SOURCES) {
    if (!existsSync(f)) continue;
    for (const line of readFileSync(f, "utf8").split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const p = JSON.parse(line);
        if (/đóng cửa vĩnh viễn|permanently closed/i.test(String(p.status || ""))) continue;
        const key = p.cid || p.place_id || `${p.title}|${p.latitude}`;
        if (!byCid.has(key) || (cleanVnPhone(p.phone) && !cleanVnPhone(byCid.get(key).phone))) {
          byCid.set(key, p);
        }
      } catch {}
    }
  }
  return [...byCid.values()];
}

function findBestMatch(venue, places) {
  let best = null;
  let bestScore = 0;
  const sportRe = SPORT_CAT_MATCH[venue.sport] || /.*/;

  for (const p of places) {
    const lat = Number(p.latitude);
    const lng = Number(p.longitude ?? p.longtitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    const d = distKm(venue.lat, venue.lng, lat, lng);
    if (d > 6) continue;

    const catText = `${p.title || ""} ${p.category || ""} ${(p.categories || []).join(" ")}`;
    if (!sportRe.test(catText)) continue;

    const ov = tokenOverlap(venue.name, p.title || "");
    const exactSub = norm(p.title || "").includes(norm(venue.name)) || norm(venue.name).includes(norm(p.title || ""));
    const phone = cleanVnPhone(p.phone);

    // Must either be very close (< 0.45 km) OR have strong name overlap within 3 km
    if (d > 0.45 && ov < 0.34 && !exactSub) continue;

    let score = 0;
    if (exactSub) score += 5;
    score += ov * 6;
    score += Math.max(0, 3.5 - d * 2.5);
    if (phone) score += 1.5;

    if (score > bestScore) {
      bestScore = score;
      best = { p, d, ov, phone, score };
    }
  }
  return bestScore >= 2.8 ? best : null;
}

function main() {
  const places = loadPlaces();
  console.log(`Loaded ${places.length} unique Google Maps places (${places.filter((p) => cleanVnPhone(p.phone)).length} with phones).`);

  // 1. Enrich 52 crawled venues
  const venues = JSON.parse(readFileSync(CRAWLED_PATH, "utf8"));
  let matchedCount = 0;
  let phoneCount = 0;

  for (const v of venues) {
    const hit = findBestMatch(v, places);
    if (!hit) continue;
    matchedCount++;
    const { p, d, phone } = hit;
    if (phone) {
      v.phone = phone;
      phoneCount++;
    }
    const hrs = parseHours(p.open_hours);
    if (hrs) {
      v.open = hrs.open;
      v.close = hrs.close;
    }
    const addr = cleanGmapsAddress(p.address);
    if (addr && addr.length > 10 && d < 1.2) {
      v.address = addr;
    }
    if (d < 0.8 && Number.isFinite(p.latitude) && Number.isFinite(p.longitude ?? p.longtitude)) {
      v.lat = Number(Number(p.latitude).toFixed(6));
      v.lng = Number(Number(p.longitude ?? p.longtitude).toFixed(6));
    }
    console.log(`  [MATCH ${d.toFixed(2)}km] ${v.name} <- "${p.title}" | phone=${v.phone || "(none)"}`);
  }

  writeFileSync(CRAWLED_PATH, JSON.stringify(venues, null, 2), "utf8");
  const totalCrawledPhones = venues.filter((v) => v.phone).length;
  console.log(`\nCrawled venues matched: ${matchedCount}/${venues.length} | With phone numbers: ${totalCrawledPhones}/${venues.length}`);

  // 2. Also enrich BASE_VENUES in data.ts where real matching Google Maps listings exist
  let dataSrc = readFileSync(DATA_PATH, "utf8");
  const baseLookup = [
    { slug: "san-bong-hoa-hung", name: "Sân bóng Hòa Hưng", sport: "bong-da", lat: 10.778255, lng: 106.665465 },
    { slug: "pickleball-thao-dien", name: "Pickleball Thảo Điền", sport: "pickleball", lat: 10.801418, lng: 106.733107 },
    { slug: "cau-long-phu-nhuan", name: "Cầu lông Phú Nhuận", sport: "cau-long", lat: 10.80282, lng: 106.690426 },
    { slug: "tennis-ky-hoa", name: "Tennis Kỳ Hòa", sport: "tennis", lat: 10.769747, lng: 106.673816 },
    { slug: "bong-ro-tao-dan", name: "Bóng rổ Tao Đàn", sport: "bong-ro", lat: 10.774522, lng: 106.692804 },
    { slug: "bong-chuyen-binh-quoi", name: "Khu Du Lịch Bình Quới 1", sport: "bong-chuyen", lat: 10.827364, lng: 106.736713 },
    { slug: "futsal-tan-binh", name: "Futsal Tân Bình Cộng Hòa", sport: "bong-da", lat: 10.8011, lng: 106.6543 },
    { slug: "bong-ban-nguyen-tri-phuong", name: "CLB Bóng bàn Nguyễn Tri Phương", sport: "bong-ban", lat: 10.761354, lng: 106.668717 },
  ];
  let basePhones = 0;
  for (const bv of baseLookup) {
    const hit = findBestMatch(bv, places);
    if (!hit?.phone) continue;
    const re = new RegExp(`(slug:\\s*"${bv.slug}"[\\s\\S]*?phone:\\s*)"[^"]*"`);
    if (re.test(dataSrc)) {
      dataSrc = dataSrc.replace(re, `$1"${hit.phone}"`);
      basePhones++;
      console.log(`  [BASE] ${bv.slug} <- "${hit.p.title}" | phone=${hit.phone}`);
    }
  }
  writeFileSync(DATA_PATH, dataSrc, "utf8");
  console.log(`Base venues enriched with phones: ${basePhones}/8`);
}

main();
