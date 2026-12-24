#!/usr/bin/env node
/**
 * Fetches curated landscape sports venue photos from Unsplash API using UNSPLASH_ACCESS_KEY
 * and saves them locally into apps/web/public/assets/unsplash/.
 * Run: $env:UNSPLASH_ACCESS_KEY="your_key"; node d:\Sport_appstore\tools\unsplash-crawl.mjs
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const KEY = process.env.UNSPLASH_ACCESS_KEY;
if (!KEY) {
  console.error("Missing UNSPLASH_ACCESS_KEY. Get a free key at https://unsplash.com/developers and set $env:UNSPLASH_ACCESS_KEY.");
  process.exit(1);
}

const OUT_DIR = "d:/Sport_appstore/apps/web/public/assets/unsplash";
mkdirSync(OUT_DIR, { recursive: true });

const QUERIES = [
  ["bong-da", "artificial turf football pitch night"],
  ["pickleball", "pickleball court"],
  ["cau-long", "badminton court indoor"],
  ["tennis", "tennis court outdoor"],
  ["bong-ro", "basketball court outdoor"],
  ["bong-chuyen", "volleyball court"],
  ["bong-ban", "table tennis ping pong"],
];

const manifest = {};
for (const [sport, q] of QUERIES) {
  const res = await fetch(`https://api.unsplash.com/search/photos?query=${encodeURIComponent(q)}&orientation=landscape&per_page=3`, {
    headers: { Authorization: `Client-ID ${KEY}`, "Accept-Version": "v1" },
  });
  if (!res.ok) {
    console.error(`Unsplash failed for ${sport}: ${res.status}`);
    continue;
  }
  const data = await res.json();
  manifest[sport] = [];
  for (const [i, p] of (data.results ?? []).entries()) {
    const imgRes = await fetch(p.urls.regular);
    if (!imgRes.ok) continue;
    const buf = Buffer.from(await imgRes.arrayBuffer());
    const file = `${sport}-${i + 1}.jpg`;
    writeFileSync(path.join(OUT_DIR, file), buf);
    manifest[sport].push({ file: `/assets/unsplash/${file}`, author: p.user?.name, link: p.links?.html });
    console.log(`Saved ${file} (${Math.round(buf.length / 1024)} KB)`);
  }
}

writeFileSync(path.join(OUT_DIR, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
console.log("Done.");
