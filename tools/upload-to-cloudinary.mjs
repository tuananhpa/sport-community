#!/usr/bin/env node
/**
 * Uploads all 60 venue photos (52 crawled venues + 8 base venues) to Cloudinary
 * using signed REST uploads and rewrites crawled-venues.json + data.ts to serve from Cloudinary CDN.
 */
import crypto from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = "d:/Sport_appstore";
const PUBLIC_DIR = path.join(ROOT, "apps/web/public");
const CRAWLED_PATH = path.join(ROOT, "apps/web/src/lib/crawled-venues.json");
const DATA_PATH = path.join(ROOT, "apps/web/src/lib/data.ts");
const FOLDER = process.env.CLOUDINARY_FOLDER || "sport-community/venues";

function loadCredentials() {
  let cloud = process.env.CLOUDINARY_CLOUD_NAME || "";
  let key = process.env.CLOUDINARY_API_KEY || "";
  let secret = process.env.CLOUDINARY_API_SECRET || "";
  const rawUrl = process.env.CLOUDINARY_URL || "";

  const envFile = path.join(ROOT, "apps/web/.env.local");
  if ((!cloud || !key || !secret) && existsSync(envFile)) {
    for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
      const m = line.match(/^\s*(CLOUDINARY_[A-Z_]+)\s*=\s*(.+?)\s*$/);
      if (!m) continue;
      const val = m[2].replace(/^["']|["']$/g, "");
      if (m[1] === "CLOUDINARY_CLOUD_NAME" && !cloud) cloud = val;
      if (m[1] === "CLOUDINARY_API_KEY" && !key) key = val;
      if (m[1] === "CLOUDINARY_API_SECRET" && !secret) secret = val;
      if (m[1] === "CLOUDINARY_URL" && !rawUrl) {
        const u = val.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
        if (u) { key = key || u[1]; secret = secret || u[2]; cloud = cloud || u[3]; }
      }
    }
  }
  if (rawUrl && (!cloud || !key || !secret)) {
    const u = rawUrl.match(/^cloudinary:\/\/([^:]+):([^@]+)@(.+)$/);
    if (u) { key = key || u[1]; secret = secret || u[2]; cloud = cloud || u[3]; }
  }
  if (!cloud || !key || !secret) {
    console.error("Missing Cloudinary credentials.");
    process.exit(1);
  }
  return { cloud, key, secret };
}

async function uploadFile(creds, localPath, publicId) {
  const bytes = readFileSync(localPath);
  const ext = path.extname(localPath).toLowerCase();
  const mime = ext === ".png" ? "image/png" : ext === ".webp" ? "image/webp" : "image/jpeg";
  const timestamp = Math.floor(Date.now() / 1000);
  const params = { folder: FOLDER, overwrite: "true", public_id: publicId, timestamp: String(timestamp) };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join("&");
  const signature = crypto.createHash("sha1").update(toSign + creds.secret).digest("hex");

  const form = new FormData();
  form.set("file", `data:${mime};base64,${bytes.toString("base64")}`);
  form.set("api_key", creds.key);
  form.set("timestamp", String(timestamp));
  form.set("folder", FOLDER);
  form.set("public_id", publicId);
  form.set("overwrite", "true");
  form.set("signature", signature);

  const res = await fetch(`https://api.cloudinary.com/v1_1/${encodeURIComponent(creds.cloud)}/image/upload`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    const err = await res.text();
    throw new Error(`Upload failed (${res.status}): ${err.slice(0, 240)}`);
  }
  const json = await res.json();
  // Insert f_auto,q_auto for crisp fast delivery
  return json.secure_url.replace("/image/upload/", "/image/upload/f_auto,q_auto/");
}

async function main() {
  const creds = loadCredentials();
  console.log(`Uploading to Cloudinary cloud: ${creds.cloud} (folder: ${FOLDER})`);

  // 1. Upload all 52 crawled venues in parallel batches of 5
  const venues = JSON.parse(readFileSync(CRAWLED_PATH, "utf8"));
  let ok = 0;
  for (let i = 0; i < venues.length; i += 5) {
    const batch = venues.slice(i, i + 5);
    await Promise.all(
      batch.map(async (v) => {
        const src = v.photos?.[0];
        if (!src || src.startsWith("https://res.cloudinary.com/")) {
          ok++;
          return;
        }
        const localPath = path.join(PUBLIC_DIR, src);
        if (!existsSync(localPath)) {
          console.warn(`Missing local file for ${v.slug}: ${localPath}`);
          return;
        }
        const url = await uploadFile(creds, localPath, v.slug);
        v.photos = [url];
        ok++;
      }),
    );
    console.log(`  Crawled venues uploaded: ${ok}/${venues.length}`);
  }
  writeFileSync(CRAWLED_PATH, JSON.stringify(venues, null, 2), "utf8");

  // 2. Upload all base venue images referenced by img("...") in data.ts
  let dataSrc = readFileSync(DATA_PATH, "utf8");
  const matches = [...dataSrc.matchAll(/img\("([^"]+)"\)/g)];
  const files = [...new Set(matches.map((m) => m[1]))];
  let baseOk = 0;
  for (const file of files) {
    const localPath = path.join(PUBLIC_DIR, "assets", file);
    if (!existsSync(localPath)) continue;
    const pubId = `base-${path.basename(file, path.extname(file))}`;
    const url = await uploadFile(creds, localPath, pubId);
    dataSrc = dataSrc.replaceAll(`img("${file}")`, `"${url}"`);
    baseOk++;
  }
  writeFileSync(DATA_PATH, dataSrc, "utf8");
  console.log(`Done! Crawled: ${ok}/${venues.length}, Base images: ${baseOk}/${files.length}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
