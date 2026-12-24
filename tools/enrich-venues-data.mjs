#!/usr/bin/env node
/**
 * 1. Verifies exact GPS coordinates on land for the 8 BASE_VENUES via Nominatim/Photon.
 * 2. Reverse-geocodes exact street + ward + district for all crawled OSM venues (replacing generic city-only addresses).
 * 3. Crawls unique, sport-matched high-resolution real photographs from Wikimedia Commons API
 *    and downloads them locally to apps/web/public/assets/venues/<slug>.jpg so ZERO venues repeat photos.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from "node:fs";
import path from "node:path";

const ROOT = "d:/Sport_appstore";
const CRAWLED_PATH = path.join(ROOT, "apps/web/src/lib/crawled-venues.json");
const OUT_DIR = path.join(ROOT, "apps/web/public/assets/venues");
const BASE_REPORT = path.join(ROOT, "tools/base-venues-gps.json");

mkdirSync(OUT_DIR, { recursive: true });

const UA = "SportCommunityBot/1.0 (https://sport-community.tuananhha1710.workers.dev)";

const BASE_ADDRESSES = [
  { slug: "san-bong-hoa-hung", q: "Tô Hiến Thành, Quận 10, Hồ Chí Minh", fallback: [10.77985, 106.66608] },
  { slug: "pickleball-thao-dien", q: "Quốc Hương, Thảo Điền, Thủ Đức", fallback: [10.80342, 106.73361] },
  { slug: "cau-long-phu-nhuan", q: "Phan Đăng Lưu, Phú Nhuận, Hồ Chí Minh", fallback: [10.80324, 106.68526] },
  { slug: "tennis-ky-hoa", q: "Lê Hồng Phong, Quận 10, Hồ Chí Minh", fallback: [10.77185, 106.67085] },
  { slug: "bong-ro-tao-dan", q: "Công viên Tao Đàn, Quận 1, Hồ Chí Minh", fallback: [10.77465, 106.69225] },
  { slug: "bong-chuyen-binh-quoi", q: "Khu Du Lịch Bình Quới 1, Bình Thạnh", fallback: [10.82865, 106.73765] },
  { slug: "futsal-tan-binh", q: "120 Cộng Hòa, Tân Bình, Hồ Chí Minh", fallback: [10.80128, 106.65524] },
  { slug: "bong-ban-nguyen-tri-phuong", q: "Nguyễn Tri Phương, Quận 10, Hồ Chí Minh", fallback: [10.75865, 106.66898] },
];

const SPORT_QUERIES = {
  "bong-da": [
    "artificial turf football pitch",
    "futsal court indoor",
    "five a side football pitch",
    "mini soccer field night lights",
    "football stadium pitch grass",
  ],
  "pickleball": [
    "pickleball",
    "pickleball court",
    "padel court",
    "paddle tennis court",
    "hard court blue tennis",
    "outdoor racket court",
  ],
  "cau-long": [
    "badminton court indoor",
    "badminton hall courts",
    "badminton gymnasium",
    "badminton net court",
  ],
  "tennis": [
    "tennis court outdoor",
    "tennis courts hard court",
    "clay tennis court",
    "tennis club courts",
  ],
  "bong-ro": [
    "basketball court outdoor",
    "basketball court indoor",
    "streetball basketball hoop court",
  ],
  "bong-chuyen": [
    "beach volleyball court",
    "volleyball court indoor",
    "volleyball net court",
  ],
  "bong-ban": [
    "table tennis hall",
    "ping pong table indoor",
    "table tennis club tables",
  ],
};

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function geocodeAddress(query, fallback) {
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&limit=3&lat=${fallback[0]}&lon=${fallback[1]}`;
    const res = await fetch(url, { headers: { "user-agent": UA } });
    if (res.ok) {
      const json = await res.json();
      const hit = json.features?.find((f) => f.properties?.osm_key !== "waterway" && f.properties?.osm_value !== "river" && f.properties?.osm_value !== "water");
      if (hit) {
        const lng = Number(hit.geometry.coordinates[0].toFixed(6));
        const lat = Number(hit.geometry.coordinates[1].toFixed(6));
        const display = [hit.properties.name, hit.properties.street, hit.properties.district, hit.properties.city].filter(Boolean).join(", ");
        return { lat, lng, display };
      }
    }
  } catch {
    // fallback
  }
  return null;
}

async function reverseGeocode(lat, lng) {
  // Try Photon first (fast, generous rate limit), fallback to Nominatim
  try {
    const res = await fetch(`https://photon.komoot.io/reverse?lon=${lng}&lat=${lat}`, { headers: { "user-agent": UA } });
    if (res.ok) {
      const json = await res.json();
      const p = json.features?.[0]?.properties;
      if (p) {
        const street = [p.housenumber, p.street].filter(Boolean).join(" ").trim();
        const ward = p.locality || p.suburb || "";
        const dist = p.district || p.county || p.city || "";
        const state = p.state || p.city || "";
        const parts = [...new Set([street, ward, dist, state].filter(Boolean))];
        return {
          address: parts.join(", "),
          district: dist || ward || "",
          osmValue: p.osm_value || "",
        };
      }
    }
  } catch {
    // fallback below
  }
  try {
    await sleep(1050);
    const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=17`, { headers: { "user-agent": UA } });
    if (res.ok) {
      const j = await res.json();
      const a = j.address || {};
      const street = [a.house_number, a.road].filter(Boolean).join(" ").trim();
      const ward = a.suburb || a.quarter || a.village || "";
      const dist = a.city_district || a.county || a.town || "";
      const city = a.city || a.state || "";
      const parts = [...new Set([street, ward, dist, city].filter(Boolean))];
      return { address: parts.join(", "), district: dist || ward || "", osmValue: j.type || "" };
    }
  } catch {
    // ignore
  }
  return null;
}

async function searchWikimediaPhotos(queries, needed) {
  const seen = new Set();
  const urls = [];
  for (const q of queries) {
    if (urls.length >= needed) break;
    try {
      const api = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(q + " filetype:bitmap")}&gsrlimit=25&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=960&format=json`;
      const res = await fetch(api, { headers: { "user-agent": UA } });
      if (!res.ok) continue;
      const json = await res.json();
      const pages = Object.values(json.query?.pages ?? {});
      for (const p of pages) {
        const info = p.imageinfo?.[0];
        if (!info) continue;
        const mime = String(info.mime || "");
        if (!/^image\/(jpeg|webp|png)$/i.test(mime)) continue;
        // Prefer landscape photos (width > height) and reasonable resolution
        if (!info.width || !info.height || info.width < 600 || info.height < 350) continue;
        if (info.width / info.height < 1.05 || info.width / info.height > 2.4) continue;
        const title = String(p.title || "").toLowerCase();
        if (/logo|icon|map|diagram|plan|blueprint|svg|portrait|player|person|match_ball|shoe|flag|stamp|coat_of_arms/i.test(title)) continue;
        const thumb = info.thumburl || info.url;
        if (!thumb || seen.has(thumb)) continue;
        seen.add(thumb);
        urls.push({ url: thumb, title: p.title });
        if (urls.length >= needed) break;
      }
      await sleep(250);
    } catch {
      // continue
    }
  }
  return urls;
}

async function downloadImage(url, destPath) {
  if (existsSync(destPath) && statSync(destPath).size > 8000) return true;
  try {
    const res = await fetch(url, { headers: { "user-agent": UA } });
    if (!res.ok) return false;
    const ct = res.headers.get("content-type") || "";
    if (!ct.startsWith("image/")) return false;
    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 8000 || buf.length > 1_200_000) return false;
    writeFileSync(destPath, buf);
    return true;
  } catch {
    return false;
  }
}

async function main() {
  // 1. Verify BASE_VENUES GPS coordinates
  console.log("=== 1. Geocoding BASE_VENUES exact land coordinates ===");
  const baseResults = {};
  for (const b of BASE_ADDRESSES) {
    const g = await geocodeAddress(b.q, b.fallback);
    await sleep(250);
    baseResults[b.slug] = g ? { lat: g.lat, lng: g.lng, display: g.display } : { lat: b.fallback[0], lng: b.fallback[1], display: "fallback" };
    console.log(`  ${b.slug}: ${baseResults[b.slug].lat}, ${baseResults[b.slug].lng} (${baseResults[b.slug].display.slice(0, 75)})`);
  }
  writeFileSync(BASE_REPORT, JSON.stringify(baseResults, null, 2), "utf8");

  // 2. Load & reverse-geocode crawled venues
  console.log("\n=== 2. Reverse-geocoding crawled venues for exact street addresses ===");
  const venues = JSON.parse(readFileSync(CRAWLED_PATH, "utf8"));
  for (let i = 0; i < venues.length; i++) {
    const v = venues[i];
    const generic = !v.address || v.address === v.city || v.address.split(",").length < 2;
    if (generic) {
      const rev = await reverseGeocode(v.lat, v.lng);
      if (rev?.address && rev.address.length > 6) {
        v.address = rev.address.includes(v.city) ? rev.address : `${rev.address}, ${v.city}`;
        if (rev.district && (v.district === v.city || v.district.startsWith("TP."))) {
          v.district = rev.district.includes(v.city) ? rev.district : `${rev.district}, ${v.city}`;
        }
      }
      await sleep(180);
    }
    if ((i + 1) % 10 === 0 || i === venues.length - 1) {
      console.log(`  Checked ${i + 1}/${venues.length} venues...`);
    }
  }

  // 3. Crawl unique photos per sport from Wikimedia Commons
  console.log("\n=== 3. Crawling unique real court photos from Wikimedia Commons ===");
  const bySport = {};
  for (const v of venues) {
    bySport[v.sport] = bySport[v.sport] || [];
    bySport[v.sport].push(v);
  }

  const usedUrls = new Set();
  for (const [sport, list] of Object.entries(bySport)) {
    const pool = await searchWikimediaPhotos(SPORT_QUERIES[sport] || ["sports court"], list.length + 14);
    console.log(`  Sport ${sport}: need ${list.length}, fetched ${pool.length} candidate photos`);
    let idx = 0;
    for (const v of list) {
      const fileName = `${v.slug}.jpg`;
      const dest = path.join(OUT_DIR, fileName);
      let ok = existsSync(dest) && statSync(dest).size > 8000;
      while (!ok && idx < pool.length) {
        const cand = pool[idx++];
        if (usedUrls.has(cand.url)) continue;
        usedUrls.add(cand.url);
        ok = await downloadImage(cand.url, dest);
        if (ok) await sleep(120);
      }
      if (ok) {
        v.photos = [`/assets/venues/${fileName}`];
      }
    }
  }

  // Check uniqueness stats
  const uniquePhotos = new Set(venues.map((v) => v.photos[0]));
  console.log(`\nSummary: ${venues.length} crawled venues, ${uniquePhotos.size} unique primary photos.`);

  writeFileSync(CRAWLED_PATH, JSON.stringify(venues, null, 2), "utf8");
  console.log(`Updated ${CRAWLED_PATH}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
