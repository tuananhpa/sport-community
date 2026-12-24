# Kiến trúc hệ thống

Liên kết: [[00-Home]] · [[02-Product-Rules]] · [[04-Deploy-And-Ops]]

## Tech Stack
- **Frontend:** Next.js 16 (App Router, `output: "export"`, `trailingSlash: true`), React 19, Tailwind CSS v4, Motion, Three.js, Leaflet + OpenStreetMap, Zustand.
- **Backend:** Cloudflare Workers (`apps/web/worker/index.ts`) + Durable Objects:
  - `Site` (`worker/site.ts`): SQLite lưu users, sessions, venues (seed 60 sân gồm TP.HCM, Đồng Nai, Hà Nội), matches, invites, chats, messages, polls, bookings, notices, inbox, support_msgs, rsvp_log, images.
  - `OtpGate`: rate-limit & OTP SMS (eSMS.vn).
  - `Desk`: Q&A assistant + hàng đợi câu hỏi.

## Kiến trúc Bản đồ & GPS (Hybrid OSM + Google Maps)
- **Hiển thị bản đồ & GPS trong app (`OsmMap.tsx` + `VenueMap.tsx`):** dùng **OpenStreetMap + Leaflet** (miễn phí 100%, không giới hạn API):
  - Ghim đồng thời toàn bộ sân theo 7 màu môn thể thao.
  - Vẽ vòng tròn bán kính (3–35 km) và chấm GPS thời gian thực của người dùng (`Gần tôi`).
  - Hỗ trợ chuyển nhanh 3 cụm khu vực: **TP. Hồ Chí Minh**, **Đồng Nai**, **Hà Nội**.
- **Chỉ đường (`directionsHref`):** mở thẳng **Google Maps deep link** (`https://www.google.com/maps/dir/?api=1&destination=lat,lng`) — miễn phí, dẫn đường hẻm/kẹt xe Việt Nam chính xác nhất mà không tốn phí Google Directions API.

## Công cụ & Skills bổ trợ (`tools/` và `.agents/skills/`)
- **14 Backend Skills** từ `jeffallan/claude-skills` cài trong `.agents/skills/` (`api-designer`, `architecture-designer`, `database-optimizer`, `sql-pro`, `typescript-pro`, `nextjs-developer`, `secure-code-guardian`, `security-reviewer`, `test-master`, `websocket-engineer`, `cloud-architect`, `fullstack-guardian`, `mcp-developer`, `debugging-wizard`).
- **Unsplash Crawler:** Subagent `unsplash-media-crawler`, binary `tools/unsplash-mcp-server/bin/unsplash-mcp-server.exe` (`douglarek/unsplash-mcp-server`) và script `tools/unsplash-crawl.mjs` (cần `UNSPLASH_ACCESS_KEY`).
- **Venue Crawler:** `tools/crawl-osm-venues.mjs` (OpenStreetMap Overpass/Nominatim + merge JSONL từ `gosom/google-maps-scraper`), bộ query `tools/scrape-queries-vn.txt`, binary `tools/google-maps-scraper/bin/google-maps-scraper.exe`.
