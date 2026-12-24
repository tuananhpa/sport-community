import { readFileSync, writeFileSync } from "node:fs";

const PATH = "d:/Sport_appstore/apps/web/src/lib/crawled-venues.json";
const venues = JSON.parse(readFileSync(PATH, "utf8"));

const SHOP_OR_NON_COURT = /giày đá|giay da|shop giày|shop vợt|cửa hàng|bán vợt|phụ kiện|chính hãng|căng vợt|dụng cụ thể thao|đồng phục|quần áo thể thao|sportswear|store|bể bơi|hồ bơi|khách sạn|hotel|karaoke|quán ăn|nhà hàng|cà phê|coffee|spa |salon/i;

const removed = [];
const clean = [];
for (const v of venues) {
  const n = v.name || "";
  // Drop clear retail shops / non-court businesses unless explicitly named "Sân ..." without "giày / shop giày / cửa hàng"
  const isRetail = /giày đá|giay da|shop giày|cửa hàng|dụng cụ|phụ kiện|đồng phục|quần áo|sportswear|chính hãng|căng vợt/i.test(n)
    || (SHOP_OR_NON_COURT.test(n) && !/sân |clb |câu lạc bộ |court|club|arena|complex/i.test(n));
  if (isRetail) {
    removed.push(n);
    continue;
  }
  clean.push(v);
}

writeFileSync(PATH, JSON.stringify(clean, null, 2), "utf8");
console.log(`Removed ${removed.length} non-court retail/shop entries:`, removed);
console.log(`Clean real venues remaining: ${clean.length} | With phone: ${clean.filter((v) => v.phone).length} | Multi-photo: ${clean.filter((v) => v.photos.length >= 2).length} | Total photos: ${clean.reduce((s, v) => s + v.photos.length, 0)}`);
