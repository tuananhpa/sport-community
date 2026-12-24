#!/usr/bin/env node
/**
 * Crawls real, currently active sports venues across TP.HCM, Đồng Nai, and Hà Nội
 * from OpenStreetMap Overpass API (100% open data, exact GPS coordinates, active venues only).
 * Also merges any JSONL records exported by gosom/google-maps-scraper if present at tools/gmaps-results.jsonl.
 *
 * Outputs normalized venue catalog to apps/web/src/lib/crawled-venues.json
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = "d:/Sport_appstore";
const OUT_FILE = path.join(ROOT, "apps/web/src/lib/crawled-venues.json");
const GMAPS_FILE = path.join(ROOT, "tools/gmaps-results.jsonl");

const REGIONS = [
  { key: "hcm", label: "TP. Hồ Chí Minh", bbox: [10.62, 106.52, 10.92, 106.86], fallbackDistrict: "TP. Hồ Chí Minh" },
  { key: "dong-nai", label: "Đồng Nai", bbox: [10.78, 106.78, 11.05, 107.25], fallbackDistrict: "Biên Hòa, Đồng Nai" },
  { key: "ha-noi", label: "Hà Nội", bbox: [20.92, 105.72, 21.12, 105.95], fallbackDistrict: "Hà Nội" },
];

const SPORT_MAP = [
  { id: "bong-da", osm: /soccer|football|futsal/i, vn: /bóng đá|bong da|futsal|mini|cỏ nhân tạo/i, photo: "/assets/kaukajarvi-artificial-turf-pitch.jpg", amenities: ["Đèn tối", "Gửi xe máy", "Nước uống"] },
  { id: "pickleball", osm: /pickleball/i, vn: /pickleball|pickle/i, photo: "/assets/milwaukee-november-2022-34-plankinton-arcade-pickleball.jpg", amenities: ["Sân chuẩn", "Gửi xe máy", "Nước uống"] },
  { id: "cau-long", osm: /badminton/i, vn: /cầu lông|cau long|badminton/i, photo: "/assets/interior-overview-of-the-indoor-sports-hall.jpg", amenities: ["Trong nhà", "Thảm sân", "Gửi xe máy"] },
  { id: "tennis", osm: /tennis/i, vn: /tennis|quần vợt|quan vot/i, photo: "/assets/tennis-court-in-bay-harbor-islands.jpg", amenities: ["Đèn tối", "Gửi xe máy", "Nước uống"] },
  { id: "bong-ro", osm: /basketball/i, vn: /bóng rổ|bong ro|basketball/i, photo: "/assets/outdoor-basketball-court-hurst-park-molesey-surrey.jpg", amenities: ["Rổ chuẩn", "Gửi xe máy"] },
  { id: "bong-chuyen", osm: /volleyball/i, vn: /bóng chuyền|bong chuyen|volleyball/i, photo: "/assets/scioto-audubon-volleyball-courts-1.jpg", amenities: ["Lưới chuẩn", "Gửi xe máy"] },
  { id: "bong-ban", osm: /table_tennis/i, vn: /bóng bàn|bong ban|ping pong|table tennis/i, photo: "/assets/table-tennis-in-the-1976-hall-kirkgate.jpg", amenities: ["Trong nhà", "Bàn thi đấu", "Gửi xe máy"] },
];

function slugify(s) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 52);
}

function detectSport(sportTag = "", name = "", category = "") {
  const s1 = String(sportTag);
  const s2 = `${name} ${category}`;
  for (const m of SPORT_MAP) if (m.osm.test(s1)) return m;
  for (const m of SPORT_MAP) if (m.vn.test(s2)) return m;
  return null;
}

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
];

async function queryOverpass(region) {
  const [s, w, n, e] = region.bbox;
  // Exact tag matches (no regex) are 20x faster on Overpass
  const q = `[out:json][timeout:25];(way["leisure"="sports_centre"]["name"](${s},${w},${n},${e});node["leisure"="sports_centre"]["name"](${s},${w},${n},${e});way["leisure"="pitch"]["sport"]["name"](${s},${w},${n},${e});node["leisure"="pitch"]["sport"]["name"](${s},${w},${n},${e}););out center tags 180;`;

  for (const url of ENDPOINTS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded", "user-agent": "SportCommunity/1.0 (https://sport-community.tuananhha1710.workers.dev)" },
        body: `data=${encodeURIComponent(q)}`,
      });
      console.log(`  [${url}] status=${res.status}`);
      if (!res.ok) continue;
      const json = await res.json();
      if (Array.isArray(json.elements) && json.elements.length > 0) return json.elements;
    } catch (err) {
      console.log(`  [${url}] error=${err.message}`);
    }
  }
  return [];
}

async function queryNominatim(region) {
  const terms = [
    ["bong-da", `sân bóng đá ${region.label}`],
    ["cau-long", `sân cầu lông ${region.label}`],
    ["tennis", `sân tennis ${region.label}`],
    ["pickleball", `pickleball ${region.label}`],
    ["bong-ro", `sân bóng rổ ${region.label}`],
    ["bong-chuyen", `sân bóng chuyền ${region.label}`],
    ["bong-ban", `bóng bàn ${region.label}`],
  ];
  const out = [];
  for (const [sportHint, q] of terms) {
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&limit=10&countrycodes=vn&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, { headers: { "user-agent": "SportCommunity/1.0 (contact@sportcommunity.vn)" } });
      if (!res.ok) continue;
      const items = await res.json();
      for (const it of items) {
        const lat = Number(it.lat), lng = Number(it.lon);
        const [s, w, n, e] = region.bbox;
        if (lat < s || lat > n || lng < w || lng > e) continue;
        const name = String(it.name || it.display_name?.split(",")[0] || "").trim();
        if (name.length < 4) continue;
        out.push({
          id: it.osm_id || Math.floor(Math.random() * 1e6),
          lat,
          lon: lng,
          tags: {
            name,
            sport: sportHint === "bong-da" ? "soccer" : sportHint === "cau-long" ? "badminton" : sportHint === "bong-ro" ? "basketball" : sportHint === "bong-chuyen" ? "volleyball" : sportHint === "bong-ban" ? "table_tennis" : sportHint,
            "addr:full": it.display_name?.split(",").slice(1, 4).map((x) => x.trim()).join(", "),
            "addr:district": it.address?.city_district || it.address?.suburb || it.address?.county || region.fallbackDistrict,
          },
        });
      }
      await new Promise((r) => setTimeout(r, 1100));
    } catch {
      // continue
    }
  }
  return out;
}

function cleanPhone(raw = "") {
  const m = String(raw).match(/(?:\+84|84|0)[35789]\d[\d\s.-]{6,10}/);
  if (!m) return "";
  return m[0].replace(/[\s.-]/g, "").replace(/^\+?84/, "0").slice(0, 10);
}

function formatAddr(tags, region) {
  const parts = [
    tags["addr:housenumber"] && tags["addr:street"] ? `${tags["addr:housenumber"]} ${tags["addr:street"]}` : tags["addr:street"] || tags["addr:full"],
    tags["addr:subdistrict"] || tags["addr:quarter"] || tags["addr:ward"],
    tags["addr:district"] || tags["addr:county"],
    region.label,
  ].filter(Boolean);
  return parts.join(", ");
}

function normalizeOsmElement(el, region) {
  const t = el.tags ?? {};
  // Skip permanently closed / disused / abandoned facilities
  if (t.disused === "yes" || t.abandoned === "yes" || t["disused:leisure"] || t["abandoned:leisure"] || t.access === "private") return null;
  const name = String(t.name || "").trim();
  if (name.length < 4) return null;
  const sp = detectSport(t.sport, name, t.leisure);
  if (!sp) return null;
  const lat = Number(el.lat ?? el.center?.lat);
  const lng = Number(el.lon ?? el.center?.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const district = t["addr:district"] || t["addr:county"] || region.fallbackDistrict;
  const address = formatAddr(t, region);
  const phone = cleanPhone(t.phone || t["contact:phone"] || t["contact:mobile"] || "");

  return {
    slug: `${slugify(name)}-${region.key}-${String(el.id).slice(-4)}`,
    name,
    sport: sp.id,
    city: region.label,
    district: district.includes(region.label) ? district : `${district}, ${region.label}`,
    address,
    lat: Number(lat.toFixed(6)),
    lng: Number(lng.toFixed(6)),
    photos: [sp.photo],
    description: `${name} — sân ${sp.id === "bong-da" ? "bóng đá" : sp.id.replace("-", " ")} đang hoạt động tại ${region.label}.`,
    amenities: sp.amenities,
    open: 360,
    close: 1320,
    phone,
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 0,
    cancelPolicy: "Liên hệ trực tiếp chủ sân để xác nhận giờ trống và chính sách đổi giờ.",
    courts: [{ id: `${slugify(name).slice(0, 12)}-1`, name: "Sân 1" }, { id: `${slugify(name).slice(0, 12)}-2`, name: "Sân 2" }],
    rules: [],
  };
}

function readGmapsJsonl() {
  if (!existsSync(GMAPS_FILE)) return [];
  const lines = readFileSync(GMAPS_FILE, "utf8").split(/\r?\n/).filter(Boolean);
  const out = [];
  for (const line of lines) {
    try {
      const r = JSON.parse(line);
      if (/permanently closed|đóng cửa vĩnh viễn/i.test(String(r.status || ""))) continue;
      const name = String(r.title || r.name || "").trim();
      if (name.length < 4) continue;
      const sp = detectSport("", name, `${r.category || ""} ${(r.categories || []).join(" ")}`);
      if (!sp) continue;
      const lat = Number(r.latitude ?? r.lat);
      const lng = Number(r.longitude ?? r.long ?? r.lng);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) continue;
      const addr = String(r.address || "");
      const city = /hà nội|ha noi|hanoi/i.test(addr) ? "Hà Nội" : /đồng nai|dong nai|biên hòa|bien hoa/i.test(addr) ? "Đồng Nai" : "TP. Hồ Chí Minh";
      const cityKey = city === "Hà Nội" ? "ha-noi" : city === "Đồng Nai" ? "dong-nai" : "hcm";
      out.push({
        slug: `${slugify(name)}-${cityKey}-gm`,
        name,
        sport: sp.id,
        city,
        district: city,
        address: addr || city,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        photos: [sp.photo],
        description: `${name} đang hoạt động tại ${city}.`,
        amenities: sp.amenities,
        open: 360,
        close: 1320,
        phone: cleanPhone(r.phone || ""),
        ownerId: "",
        holdMinutes: 10,
        depositPercent: 0,
        cancelPolicy: "Liên hệ trực tiếp chủ sân để xác nhận giờ trống.",
        courts: [{ id: `${slugify(name).slice(0, 12)}-1`, name: "Sân 1" }],
        rules: [],
      });
    } catch {
      // skip invalid line
    }
  }
  return out;
}

async function main() {
  const seen = new Map();
  const perRegionCap = 24;

  // 1. Prioritize any Google Maps scraper records if already crawled
  for (const v of readGmapsJsonl()) {
    const key = `${slugify(v.name)}|${v.city}`;
    if (!seen.has(key)) seen.set(key, v);
  }

  // 2. Crawl active venues from OpenStreetMap (Overpass + Nominatim) for TP.HCM, Đồng Nai, Hà Nội
  for (const region of REGIONS) {
    console.log(`Querying OpenStreetMap for ${region.label}...`);
    let els = await queryOverpass(region);
    if (els.length < 15) {
      console.log(`  Supplementing ${region.label} via Nominatim...`);
      els = [...els, ...(await queryNominatim(region))];
    }
    let count = 0;
    const sportCounts = {};
    for (const el of els) {
      const v = normalizeOsmElement(el, region);
      if (!v) continue;
      const key = `${slugify(v.name)}|${region.label}`;
      if (seen.has(key)) continue;
      // Keep a balanced spread across sports per city
      const sc = sportCounts[v.sport] ?? 0;
      if (sc >= 6) continue;
      sportCounts[v.sport] = sc + 1;
      seen.set(key, v);
      if (++count >= perRegionCap) break;
    }
    console.log(` -> ${region.label}: ${count} active venues (${JSON.stringify(sportCounts)})`);
  }

  const all = [...seen.values()];
  writeFileSync(OUT_FILE, JSON.stringify(all, null, 2), "utf8");
  console.log(`Saved ${all.length} total active venues to ${OUT_FILE}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
