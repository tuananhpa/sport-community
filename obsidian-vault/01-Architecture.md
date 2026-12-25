# Kiến trúc hệ thống

Liên kết: [[00-Home]] · [[02-Product-Rules]] · [[04-Deploy-And-Ops]]

## Tech Stack
- **Frontend:** Next.js 16 (App Router, `output: "export"`, `trailingSlash: true`), React 19, Tailwind CSS v4, Motion, Three.js, Leaflet + OpenFreeMap (dữ liệu OpenStreetMap), Zustand.
- **Backend:** Cloudflare Workers (`apps/web/worker/index.ts`) + Durable Objects:
  - `Site` (`worker/site.ts`): SQLite lưu users, sessions, venues (nạp từ `src/lib/crawled-venues.json`), matches, invites, chats, messages, polls, bookings, notices, inbox, support_msgs, rsvp_log, images.
  - `OtpGate`: rate-limit & OTP SMS (eSMS.vn).
  - `Desk`: Q&A assistant + hàng đợi câu hỏi.

## Dữ liệu sân
- `apps/web/src/lib/crawled-venues.json`: mỗi sân một dòng, chỉ ghi điều biết thật (tên, môn, địa chỉ, tọa độ, SĐT, giờ, ảnh). `data.ts` thêm phần còn lại lúc chạy.
- `noHours: true` là chưa biết giờ mở cửa. `open: 0, close: 1440` là mở cả ngày. `courts` rỗng là chưa biết số sân.
- `batch` là số đợt thêm. Sân đợt mới phải có một bước trong `worker/site.ts` thì trang đang chạy mới nhận (xem `venue_add_2`), nhờ vậy sân admin đã xóa không quay lại.
- **Thêm sân:** tìm trên Google Maps bằng `tools/google-maps-scraper` (chế độ nhanh), xem từng ảnh bằng mắt, ghi tệp đã duyệt rồi chạy `node tools/add-venues.mjs <tệp.json> <số đợt>`. Công cụ tự đẩy ảnh lên Cloudinary, bỏ sân trùng và làm sạch địa chỉ. Không chạy lại `build-gmaps-cloudinary-catalog.mjs`: nó ghi đè cả danh sách và điền số liệu đoán.
- Trình duyệt giữ `venueTag`; danh sách sân không đổi thì máy chủ không gửi lại.

## Kiến trúc Bản đồ & GPS (Hybrid OSM + Google Maps)
- **Hiển thị bản đồ & GPS trong app (`OsmMap.tsx` + `VenueMap.tsx`):** dùng **Leaflet + OpenFreeMap** (dữ liệu OpenStreetMap, miễn phí, không cần mã khóa, không cam kết luôn chạy):
  - Ghim đồng thời toàn bộ sân theo 7 màu môn thể thao.
  - Vẽ vòng tròn bán kính (3–35 km) và chấm GPS thời gian thực của người dùng (`Gần tôi`).
  - Hỗ trợ chuyển nhanh 3 cụm khu vực: **TP. Hồ Chí Minh**, **Đồng Nai**, **Hà Nội**.
- **Chỉ đường (`directionsHref`):** mở thẳng **Google Maps deep link** (`https://www.google.com/maps/dir/?api=1&destination=lat,lng`) — miễn phí, dẫn đường hẻm/kẹt xe Việt Nam chính xác nhất mà không tốn phí Google Directions API.

## Công cụ & Skills bổ trợ (`tools/` và `.agents/skills/`)
- **14 Backend Skills** từ `jeffallan/claude-skills` cài trong `.agents/skills/` (`api-designer`, `architecture-designer`, `database-optimizer`, `sql-pro`, `typescript-pro`, `nextjs-developer`, `secure-code-guardian`, `security-reviewer`, `test-master`, `websocket-engineer`, `cloud-architect`, `fullstack-guardian`, `mcp-developer`, `debugging-wizard`).
- **Unsplash Crawler:** Subagent `unsplash-media-crawler`, binary `tools/unsplash-mcp-server/bin/unsplash-mcp-server.exe` (`douglarek/unsplash-mcp-server`) và script `tools/unsplash-crawl.mjs` (cần `UNSPLASH_ACCESS_KEY`).
- **Venue Crawler:** `tools/crawl-osm-venues.mjs` (OpenStreetMap Overpass/Nominatim + merge JSONL từ `gosom/google-maps-scraper`), bộ query `tools/scrape-queries-vn.txt`, binary `tools/google-maps-scraper/bin/google-maps-scraper.exe`.
