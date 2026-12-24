import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const CRAWLED = "d:/Sport_appstore/apps/web/src/lib/crawled-venues.json";
const PUBLIC = "d:/Sport_appstore/apps/web/public";

const vs = JSON.parse(readFileSync(CRAWLED, "utf8"));
const bad = [];
for (const v of vs) {
  const p = v.photos[0];
  const full = path.join(PUBLIC, p);
  if (!existsSync(full)) {
    bad.push({ slug: v.slug, sport: v.sport, p, why: "MISSING" });
    continue;
  }
  const b = readFileSync(full);
  const isJpg = b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
  const isPng = b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47;
  const isWebp = b.slice(0, 4).toString() === "RIFF" && b.slice(8, 12).toString() === "WEBP";
  if (!isJpg && !isPng && !isWebp) {
    bad.push({ slug: v.slug, sport: v.sport, p, why: "BAD_BYTES", head: b.slice(0, 24).toString("hex"), size: b.length });
  }
}

// Also clean duplicate city suffixes like "Thành phố Hồ Chí Minh, TP. Hồ Chí Minh" or "Hà Nội, Hà Nội"
let cleanedAddr = 0;
for (const v of vs) {
  const old = v.address;
  let next = old
    .replace(/,\s*Thành phố Hồ Chí Minh,\s*TP\. Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/,\s*Ho Chi Minh City,\s*TP\. Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/,\s*Thành phố Hà Nội,\s*Hà Nội$/i, ", Hà Nội")
    .replace(/,\s*Tỉnh Đồng Nai,\s*Đồng Nai$/i, ", Đồng Nai")
    .replace(/,\s*TP\. Hồ Chí Minh,\s*TP\. Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/,\s*Hà Nội,\s*Hà Nội$/i, ", Hà Nội")
    .replace(/,\s*Đồng Nai,\s*Đồng Nai$/i, ", Đồng Nai");
  if (next !== old) {
    v.address = next;
    cleanedAddr++;
  }
  // Clean duplicate district city suffixes
  v.district = v.district
    .replace(/,\s*Thành phố Hồ Chí Minh$/i, ", TP. Hồ Chí Minh")
    .replace(/^Thành phố Hồ Chí Minh,\s*TP\. Hồ Chí Minh$/i, "TP. Hồ Chí Minh")
    .replace(/,\s*TP\. Hồ Chí Minh,\s*TP\. Hồ Chí Minh$/i, ", TP. Hồ Chí Minh");
}

if (cleanedAddr > 0) writeFileSync(CRAWLED, JSON.stringify(vs, null, 2), "utf8");
console.log(`Total venues: ${vs.length} | Bad images: ${bad.length} | Cleaned duplicate city addresses: ${cleanedAddr}`);
if (bad.length) console.log(JSON.stringify(bad, null, 2));
