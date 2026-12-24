import { existsSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";

const CRAWLED = "d:/Sport_appstore/apps/web/src/lib/crawled-venues.json";
const OUT_DIR = "d:/Sport_appstore/apps/web/public/assets/venues";
const UA = "SportCommunityBot/1.0 (https://sport-community.tuananhha1710.workers.dev)";

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function fromCategory(cat) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=${encodeURIComponent(cat)}&gcmtype=file&gcmlimit=40&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=960&format=json`;
  const res = await fetch(url, { headers: { "user-agent": UA } });
  if (!res.ok) { console.log(cat, "status", res.status); return []; }
  const j = await res.json();
  const out = [];
  for (const p of Object.values(j.query?.pages ?? {})) {
    const info = p.imageinfo?.[0];
    if (!info || !/^image\/(jpeg|webp|png)$/i.test(info.mime || "")) continue;
    if (info.width < 500 || info.height < 300 || info.width / info.height < 0.9) continue;
    if (/logo|icon|map|diagram|svg|chart/i.test(p.title || "")) continue;
    out.push({ url: info.thumburl || info.url, title: p.title });
  }
  return out;
}

async function main() {
  const venues = JSON.parse(readFileSync(CRAWLED, "utf8"));
  const missing = venues.filter((v) => !v.photos[0].startsWith("/assets/venues/"));
  console.log("Venues still needing unique photos:", missing.length);
  if (!missing.length) return;

  const cats = [
    "Category:Pickleball courts",
    "Category:Pickleball",
    "Category:Padel courts",
    "Category:Hard tennis courts",
  ];
  const pool = [];
  const seen = new Set();
  for (const c of cats) {
    const items = await fromCategory(c);
    console.log(`  ${c}: ${items.length} photos`);
    for (const it of items) {
      if (!seen.has(it.url)) { seen.add(it.url); pool.push(it); }
    }
    await sleep(600);
  }

  let idx = 0;
  for (const v of missing) {
    const fileName = `${v.slug}.jpg`;
    const dest = path.join(OUT_DIR, fileName);
    let ok = existsSync(dest) && statSync(dest).size > 8000;
    while (!ok && idx < pool.length) {
      const cand = pool[idx++];
      try {
        const res = await fetch(cand.url, { headers: { "user-agent": UA } });
        if (!res.ok) continue;
        const ct = res.headers.get("content-type") || "";
        if (!ct.startsWith("image/")) continue;
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.length < 8000 || buf.length > 1_200_000) continue;
        writeFileSync(dest, buf);
        ok = true;
        await sleep(200);
      } catch {
        // continue
      }
    }
    if (ok) v.photos = [`/assets/venues/${fileName}`];
  }

  writeFileSync(CRAWLED, JSON.stringify(venues, null, 2), "utf8");
  const uniq = new Set(venues.map((v) => v.photos[0]));
  console.log(`Done! ${venues.length} crawled venues, ${uniq.size} unique primary photos.`);
}
main();
