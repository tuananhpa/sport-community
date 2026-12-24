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
- Toàn bộ 200 sân thể thao thật phục vụ ảnh trực tiếp từ Cloudinary CDN (`f_auto,q_auto`, thumbnail `w_640,c_fill`); upload mới qua `/api/img` tự động đẩy lên Cloudinary.

## Lịch sử triển khai gần nhất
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
