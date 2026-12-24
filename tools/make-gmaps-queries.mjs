import { readFileSync, writeFileSync } from "node:fs";

const crawled = JSON.parse(readFileSync("d:/Sport_appstore/apps/web/src/lib/crawled-venues.json", "utf8"));
const baseQueries = [
  "Sân bóng đá Hòa Hưng 214 Tô Hiến Thành Quận 10 TP. Hồ Chí Minh",
  "Pickleball Thảo Điền Quốc Hương Thủ Đức TP. Hồ Chí Minh",
  "Sân cầu lông Phú Nhuận Phan Đăng Lưu TP. Hồ Chí Minh",
  "Sân Tennis Kỳ Hòa Lê Hồng Phong Quận 10 TP. Hồ Chí Minh",
  "Sân bóng rổ Tao Đàn Quận 1 TP. Hồ Chí Minh",
  "Bình Quới 1 Bình Thạnh TP. Hồ Chí Minh",
  "Futsal Cộng Hòa Tân Bình TP. Hồ Chí Minh",
  "CLB Bóng bàn Nguyễn Tri Phương Quận 10 TP. Hồ Chí Minh",
];

const queries = [
  ...baseQueries,
  ...crawled.map((v) => `${v.name} ${v.city}`),
];

writeFileSync("d:/Sport_appstore/tools/gmaps-all-queries.txt", queries.join("\n") + "\n", "utf8");
console.log(`Wrote ${queries.length} Google Maps queries.`);
