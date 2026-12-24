import { readFileSync, writeFileSync } from "node:fs";

const PATH = "d:/Sport_appstore/apps/web/src/lib/crawled-venues.json";
const venues = JSON.parse(readFileSync(PATH, "utf8"));

let strippedRatings = 0;
for (const v of venues) {
  const before = v.description || "";
  const after = before.replace(/\s*Đánh giá\s+\d+(?:\.\d+)?\/5\s*\(\d+\s*lượt\)\.?/gi, "").trim();
  if (after !== before) {
    v.description = after;
    strippedRatings++;
  }
}

// Audit duplicate phone numbers across all venues
const byPhone = new Map();
for (const v of venues) {
  if (!v.phone) continue;
  const list = byPhone.get(v.phone) || [];
  list.push(v);
  byPhone.set(v.phone, list);
}

let clearedDupPhones = 0;
for (const [phone, list] of byPhone.entries()) {
  if (list.length <= 1) continue;
  // Check if same brand chain (share >= 1 distinctive token)
  const firstTokens = new Set(list[0].name.toLowerCase().split(/\s+/).filter((w) => w.length >= 3 && !["sân", "san", "clb", "câu", "lạc", "bộ", "club", "court", "bóng", "bong", "cầu", "lông", "tennis", "pickleball", "mini"].includes(w)));
  for (let i = 1; i < list.length; i++) {
    const tokens = list[i].name.toLowerCase().split(/\s+/);
    const sameBrand = tokens.some((w) => firstTokens.has(w));
    if (!sameBrand) {
      console.log(`  Cleared mismatched duplicate phone ${phone} from "${list[i].name}" (kept on "${list[0].name}")`);
      list[i].phone = "";
      clearedDupPhones++;
    } else {
      console.log(`  Same-brand chain shares phone ${phone}: "${list[0].name}" & "${list[i].name}"`);
    }
  }
}

writeFileSync(PATH, JSON.stringify(venues, null, 2), "utf8");
console.log(`Done! Venues: ${venues.length} | Stripped unattributed ratings: ${strippedRatings} | Cleared mismatched duplicate phones: ${clearedDupPhones} | Venues with phone: ${venues.filter((v) => v.phone).length}`);
