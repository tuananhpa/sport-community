# Build, Test & Deploy

Liên kết: [[00-Home]] · [[01-Architecture]]

## Tài khoản Cloudflare
- **Email:** `tuananhha1710@gmail.com`
- **Account ID:** `42a329bcd1bb4efa8f00aca84d43a537`
- **Worker name:** `sport-community`
- **Live URL:** https://sport-community.tuananhha1710.workers.dev

## Quy trình chạy lệnh (Windows PowerShell)
```powershell
cd d:\Sport_appstore\apps\web
if (Test-Path out) { Remove-Item -Recurse -Force out }
npm test
npm run build
npx wrangler deploy
```

> Lưu ý Windows: luôn xóa thư mục `out/` trước `npm run build` để tránh lỗi `ENOTEMPTY` của Next.js static export.

## Cấu hình SMS (eSMS.vn)
- Khi đặt đủ secrets `ESMS_API_KEY`, `ESMS_SECRET_KEY`, `ESMS_BRANDNAME`, Worker tự gửi SMS thật cho cả OTP và cảnh báo GPS an toàn tới SĐT người thân.

## Cấu hình Cloudinary CDN
- **Cloud Name:** `tnywhbyp` (lưu tại `apps/web/.env.local` [gitignored] và Cloudflare Worker secrets `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`, `CLOUDINARY_FOLDER`).
- Ảnh đi qua Worker, không lộ địa chỉ Cloudinary: xem mục Ảnh ở [[05-Security-And-Supabase]].

## Khóa cần đặt
Xem [[05-Security-And-Supabase]].

## Kiểm tra toàn bộ tính năng trên máy
```powershell
cd d:\Sport_appstore\apps\web
npx wrangler dev --local --port 8788 --persist-to $env:TEMP\sport-test
# cửa sổ khác
node d:\Sport_appstore\tools\e2e-local.mjs http://localhost:8788
```
Mỗi lần chạy dùng thư mục dữ liệu mới, vì đăng ký giới hạn 20 lần một giờ. Không chạy trên trang thật.

## Lịch sử triển khai gần nhất
- **Version `4ec4ec1d-0206-40f6-b1e8-bd2b470a3c70`** (25/12/2026): bản Production đầu tiên. Đồng bộ sang Supabase, ảnh đi qua máy chủ, chủ sân tự sửa giá, vá bảo mật, sửa lỗi Antigravity tìm ra. 105 bài kiểm tra tự động, 59 bước trên bản thử, 63 phép thử tấn công đều đạt.
- **Version `9c0c0fac-a524-4348-942b-7c0d5a5ba031`** (25/12/2026, `venue_hours_3`): cập nhật giờ mở cửa của 33 sân, ghi đủ hai buổi cho 5 sân nghỉ giữa ngày (trường `sessions`). Trang thật khớp hoàn toàn với `crawled-venues.json`.
- **Version `55be9cab-97a3-4880-bc67-646b03486af3`** (25/12/2026, `venue_add_2`): thêm 231 sân đã xem ảnh từng sân, tổng **426 sân, 1.199 ảnh** (đã bỏ 92 ảnh lạc đề của các sân cũ).
  - Antigravity kiểm tra toàn bộ (`docs/antigravity-report.md`). Đã sửa: ô tìm sân, tọa độ Hà Nội khi đăng sân, giờ chưa có giá, đọc từng thông báo, SĐT chủ kèo trong Lịch của tôi, ảnh sai môn, bảng giá trong admin, vài chỗ tràn chữ. Câu về dịch vụ AI chuyển từ khung Hỏi đáp sang trang Quyền riêng tư.
  - Nhãn môn trên trang chủ 3D tự ẩn khi đè lên tiêu đề là cố ý. Bản đồ trên điện thoại đã thử lại, hiện ngay.
  - Sửa giờ 59 sân mở cả ngày đang ghi nhầm 06:00–22:00; 22 sân không có giờ thì không ghi giờ. Bỏ "2 sân" và tiện ích điền sẵn. Gỡ sân tennis 7 Tôn Thất Thuyết vì đã đóng cửa vĩnh viễn.
  - Máy chủ làm một lần, không đụng sân đã có chủ hoặc đã có giá, không trả lại sân admin đã xóa.
  - Sửa 3 lỗi: vẫn vào được kèo đã chơi xong; người lạ biết mã là đọc được chat hỗ trợ của người khác; admin xóa trình độ làm mất mã khôi phục.
  - Lịch tuần trên điện thoại mở ngay ngày hôm nay (trước đây mở từ thứ Hai).
  - Ảnh là ảnh khách chụp trên Google Maps. Khi chủ sân nhận trang thì thay bằng ảnh của họ.
- **Cùng version trên (`venue_fix_1`)**: gỡ sân sai, còn 196 sân trước khi thêm đợt 2.
  - Gỡ 4 cửa hàng bán vợt không có sân, chuyển CLB bóng bàn 156 Lạc Trung từ tennis sang bóng bàn, sửa tỉnh của 2 sân và làm sạch địa chỉ.
  - Khi chạy lần đầu, máy chủ sửa từng dòng trong SQLite, giữ nguyên giá, ảnh admin đã nhập và sân đã có chủ.
  - Trang chủ giới thiệu 4 sân chọn sẵn trong `HOME_PICKS` (`src/lib/data.ts`).
  - Mã sân con bị trùng giữa nhiều sân, nên tra giờ trống phải kèm `venueSlug`.
  - Đăng ký xong hiện mã khôi phục rồi mới chuyển trang (trước đây mã được cấp nhưng không hiện).
  - SĐT chủ kèo chỉ gửi cho người đã vào kèo.
  - Tạm ẩn phần báo cho người thân.
  - Rút gọn trang chủ, trang tìm sân, trang một sân, trang tìm kèo; đổi tên cho dễ hiểu và thống nhất (xem `AGENTS.md`).
  - Mở kèo có ô gõ tìm sân; khu vực của tài khoản mới để trống.
  - Đổi hình thức: nền trắng, góc gần vuông, chọn môn bằng hình sân, thẻ sân và thẻ kèo bỏ khung, bỏ hiệu ứng trồi khi cuộn, chân trang gọn (quy tắc ở `AGENTS.md` mục 4).
  - Trang chủ có hàng bảy sân vẽ đúng tỉ lệ (`CourtsToScale` trong `src/components/site/Landing.tsx`), bấm vào là lọc sân theo môn.
  - Khu chủ sân: bỏ nền tím, trang Tổng quan và Lịch sân không còn tràn ngang trên điện thoại khi tên sân dài. Trang admin đổi "Chưa phải sân thật" thành "Chưa xác nhận".
  - Trang kèo: nút chính là Vào nhóm chat; "Hủy kèo" tách thành "Hủy cả kèo" (chủ kèo) và "Hủy tham gia" (thành viên).
  - Nền bản đồ đổi từ `tile.openstreetmap.org` (mạng VNPT không mở được) sang OpenFreeMap, tên địa danh tiếng Việt (`src/components/app/mapBase.ts`). Thêm `maplibre-gl` bản 5 và `@maplibre/maplibre-gl-leaflet`; chưa lên bản 6 vì cần thêm tệp worker riêng.
- **Version `15ceb92e-b604-4a2d-8ac2-d215c244846d`**: Rà soát & sửa toàn bộ danh sách kiểm toán sản phẩm:
  - Xóa hoàn toàn 8 sân mẫu cũ dùng ảnh nước ngoài & SĐT trùng (`BASE_VENUES`); đồng bộ live SQLite `seeded_vn_v7` giữ sạch **200 sân Việt Nam thật** (192 sân có SĐT xác thực, xóa sạch 195 chuỗi điểm đánh giá không rõ nguồn gốc, sửa 2 SĐT trùng khác chuỗi).
  - Bỏ chặn đăng nhập thừa trên trang chủ — cho xem tự do `/san/`, `/keo/`, `/nguoi-choi/`, chỉ hỏi đăng nhập khi vào/mở kèo hoặc đặt sân.
  - Gắn nhãn **Ví dụ** rõ ràng cho danh sách người chơi mẫu trên trang chủ; ẩn lựa chọn **Rẻ nhất** khi chưa có sân công khai giá.
  - Tạo ảnh xem trước chia sẻ `1200×630` (`/assets/og-share.png`) và gắn OpenGraph + Twitter Card đầy đủ cho trang chủ và các trang con (`/san/`, `/keo/`, `/keo/xem/`, `/nguoi-choi/`).
  - Sửa 5 lỗi UI/UX: chuyển nút **Hỏi đáp** vào sidebar desktop (không còn che chữ/SĐT), chống đè nhãn **Bóng bàn** lên tiêu đề khi cửa sổ hẹp, rút gọn chiều dài phim 3D trên mobile (`300svh`), thêm trang 404 tiếng Việt (`not-found.tsx`), và bổ sung tính năng **tự đặt lại mật khẩu bằng mã khôi phục 8 ký tự** (cả Worker API + UI đăng nhập/tài khoản).
- **Version `3bf7515f-ca6e-4b67-8619-50a0f22c4cc7`**: Mở rộng dữ liệu sân quy mô lớn bằng `google-maps-scraper.exe` và lọc sạch shop giày/dụng cụ — tổng **208 sân thể thao thật đang hoạt động** trên TP.HCM, Đồng Nai và Hà Nội (200 sân Google Maps + 8 sân gốc), **200/208 sân có SĐT thật** (hỗ trợ cả di động lẫn máy bàn `028`/`024`/`0251`, chỉ hiện nút Zalo cho số di động), **204/208 sân có nhiều ảnh thật** (tổng **793 ảnh thật** trên **Cloudinary CDN `tnywhbyp`**), đồng bộ SQLite qua `seeded_vn_v6`.
- **Version `db3eb337-62ff-4e81-b610-f376a6cd9afe`**: Chuyển toàn bộ ảnh sân sang **Cloudinary CDN (`tnywhbyp`)** — upload 52/52 ảnh sân crawl + 12/12 ảnh sân gốc, nạp 4 secret Cloudinary trên Cloudflare Worker để `/api/img` upload trực tiếp lên Cloudinary, bật tự động resize WebP/AVIF thumbnail `f_auto,q_auto,w_640,c_fill` (`seeded_vn_v4`).
- **Version `aca55b68-7b55-49b2-bd20-4641365df302`**: Gỡ hoàn toàn thẻ **An toàn khi đi kèo** (`SafetyCard`) khỏi trang chi tiết kèo (giữ `SafetyMonitor` chạy ngầm hoàn toàn), chuyển phần nhập **Tên & SĐT người thân** kèm giải thích rõ ràng vào trang **Hồ sơ cá nhân** (`/tu-danh-gia/`) và **Tài khoản** (`/tai-khoan/`); sửa lỗi hàm `thumb()` không trỏ sai 52 ảnh mới trong `/assets/venues/` sang `/assets/sm/venues/` và xóa lặp tên tỉnh/thành trên 21 địa chỉ (`seeded_vn_v3`).
- **Version `faf27e75-ae2f-47f8-bdf9-975a294224e9`**: Mở rộng **Lịch của tôi** sang lịch theo tuần có cột dọc theo giờ (`05:00–23:00`) tô màu theo thời lượng + nút chuyển `Tuần / Tháng`; đổi nút tham gia kèo sang **1 nút ngang dài** (chưa tham gia: xanh `Tham gia`, đã tham gia: đỏ `Hủy kèo` / báo chủ kèo dưới 1 tiếng); bổ sung **thông báo tin nhắn nhóm chat, bình chọn nhóm, tham gia nhóm** kèm badge chưa đọc + toast nổi theo thời gian thực; sửa chuẩn tọa độ GPS trên đất liền cho 8 sân gốc (Bình Quới `10.827364, 106.736713`), reverse-geocode địa chỉ thực cho 52 sân crawl và tải **60/60 ảnh sân riêng không trùng lặp** (`seeded_vn_v2`).
- **Version `edfdfeb7-9dfb-4306-9e17-c9abdb0726f4`**: Nâng cấp bản đồ 3D trang chủ — gom gọn cụm 7 sân cân đối vào giữa khung hình (không còn cắt mép/góc), cắt bỏ phần viền đế dư quanh từng sân, hạ thấp hàng nhà phía trước sân Pickleball/Bóng bàn, bật kéo bản đồ 3D tự do kèm nút `Về giữa`, và hiển thị bộ chọn nhanh 7 môn trên cả mobile lẫn desktop.
- **Version `66aad341-a316-4dbb-a1a6-3a484940b3d9`**: Tối ưu toàn bộ giao diện mobile (`390×844` không tràn ngang, safe-area inset cho iOS/Android, tránh auto-zoom input 16px, tối ưu bản đồ OpenStreetMap + lịch tháng + chi tiết kèo + chat nhóm + chatbot liên hệ admin).
