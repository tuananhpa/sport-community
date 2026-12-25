# Báo cáo kiểm tra toàn bộ Sport Community

- **Ngày kiểm tra:** 25/12/2026
- **Môi trường:** `http://localhost:8788` (chỉ kiểm tra trên bản thử nội bộ, không chạm trang thật, không sửa code, không commit/push/deploy)
- **Kích thước màn hình đã thử:** Desktop `1440×900` và Mobile `390×844`
- **Tài khoản thử nghiệm đã tạo trên bản nội bộ:** 4 tài khoản — dưới giới hạn 20 lượt đăng ký/giờ.
- **Lỗi đỏ trong Console trình duyệt:** `0` lỗi đỏ trên toàn bộ các trang đã mở kiểm tra.

---

## 1. Bảng kết quả từng mục

| Mục | Nội dung kiểm tra | Kết quả | Ghi chú / Lý do |
|---|---|---|---|
| **1. Lệnh — `npm test`** | Chạy unit test trong `apps/web` | **Chưa thử được** | Môi trường shell PowerShell Windows liên tục thoát ngay với mã `-1073741502` (`STATUS_DLL_INIT_FAILED`) ngay cả với lệnh `Write-Output "ok"`. |
| **1. Lệnh — `npx tsc --noEmit`** | Kiểm tra kiểu TypeScript trong `apps/web` | **Chưa thử được** | Cùng lỗi khởi tạo PowerShell `-1073741502`. Tuy nhiên khi đọc trực tiếp mã nguồn phát hiện **lỗi biên dịch chắc chắn xảy ra** ở `apps/web/src/app/(app)/lich-cua-toi/page.tsx` (dùng `Phone` và `formatPhone` ở dòng 521–522 nhưng không import — xem Lỗi #1). |
| **1. Lệnh — `tools/e2e-local.mjs`** | Chạy kịch bản E2E API trên `http://localhost:8788` | **Chưa thử được** | Cùng lỗi khởi tạo PowerShell `-1073741502`. Toàn bộ các luồng nghiệp vụ tương ứng đã được kiểm tra trực tiếp trên giao diện trình duyệt ở Mục 2. |
| **2.1 Trang chủ (`/`)** | Phim 3D, 2 nút Tìm sân & Tìm kèo, 7 môn tỉ lệ thật, 4 sân giới thiệu, FAQ, chân trang (`1440×900` & `390×844`) | **Lỗi** | Hai nút Tìm sân/Tìm kèo, 7 môn, 4 sân thật, FAQ, chân trang (`Việt Nam`, không có `Nguồn ảnh`), không tràn ngang đều đạt; **lỗi nhẹ**: trên desktop `1440×900`, nhãn `Pickleball` ẩn ở góc nhìn trên cao sau khi cuộn lại lên đầu trang và nhãn `Cầu lông` biến mất ở mốc cuộn `y=900`. |
| **2.2 Tìm sân (`/san/`)** | Tìm không dấu (`"binh thanh"`), lọc môn, lọc khu vực, Xem thêm sân, bản đồ, Gần tôi (`1440×900` & `390×844`) | **Lỗi** | **Thiếu hoàn toàn ô nhập tìm kiếm chữ** (`inputCount = 0`), nên không gõ `"binh thanh"` được (chỉ chọn được từ dropdown khu vực). Lọc môn, lọc khu vực, Xem thêm sân (`12 → 24`), Gần tôi đều hoạt động. Bản đồ OpenFreeMap trên mobile `390×844` ban đầu trắng/be cho tới khi kéo hoặc phóng to/thu nhỏ mới hiện nền đường. |
| **2.3 Trang một sân (10 sân đủ 7 môn & 3 tỉnh)** | Ảnh đúng là sân, địa chỉ, gọi, Zalo, chỉ đường, giờ mở cửa (`1440×900` & `390×844`) | **Lỗi** | 9/10 sân có ảnh đúng môn, đủ địa chỉ, gọi, Zalo (khi là số di động), chỉ đường Google Maps, giờ mở cửa/lời mời hỏi sân, không lộ tọa độ; **lỗi**: `Sân bóng chuyền Thăng Long` ảnh chính 1 là **sân tennis**; nhiều sân hiện mô tả mặt sân chung của môn (`sàn gỗ`, `đất nện`, `cát`) sai với ảnh thực tế của sân; bản đồ nhúng trên mobile ban đầu trắng/be tới khi chạm; thanh Zalo/Gọi dính đáy che mép dưới thẻ Thông tin sân trước khi cuộn hết. |
| **2.4 Tài khoản & Quên mật khẩu** | Đăng ký, lưu mã khôi phục, đăng xuất, đăng nhập, quên mật khẩu bằng mã, đổi mật khẩu (`1440×900` & `390×844`) | **Đạt** | Đăng ký hiện mã khôi phục 8 ký tự  ngay trước khi chuyển trang; đăng xuất/đăng nhập tốt; tự đặt lại mật khẩu bằng mã hoạt động và xoay sang mã mới ; đổi mật khẩu trong `/tai-khoan/` và đăng nhập lại bằng mật khẩu mới thành công. |
| **2.5 Hồ sơ của tôi (`/tu-danh-gia/`, `/tai-khoan/`)** | Chọn môn, vị trí, tối đa 3 khu vực, ẩn/hiện SĐT (`1440×900` & `390×844`) | **Đạt** | Khu vực mới đăng ký để trống (`0/3`, không gán sẵn Quận 3); tên vị trí viết đủ tiếng Việt; chặn chọn khu vực thứ 4 đúng luật (`3/3`); SĐT ẩn mặc định trên `/nguoi-choi/`, bật/tắt đồng bộ giữa `/tu-danh-gia/` và `/tai-khoan/`. |
| **2.6 Mở kèo & Vào kèo (TK A & TK B)** | Mở kèo, tìm kèo, vào kèo, ẩn/hiện SĐT chủ kèo, chat nhóm, bình chọn, hủy tham gia (`1440×900` & `390×844`) | **Lỗi** | Luồng nghiệp vụ đạt toàn bộ: chưa chọn sẵn sân, báo trước SĐT chỉ hiện cho người vào kèo; khách & TK B trước khi vào không thấy SĐT A (cả giao diện lẫn HTML); không có "Có thể tham gia"; vào kèo thấy SĐT A, chat nhóm, tạo/bỏ phiếu bình chọn, hủy tham gia xong lại ẩn SĐT A. **2 lỗi trình bày nhẹ**: nút `Chép đường dẫn` ở `/keo/xem/` bị cạ sát viền phải, và chân thẻ bình chọn dính chữ `"1 người đã bình chọnĐóng bình chọn"`. |
| **2.7 Quyền chủ kèo, Hàng chờ, Chống spam** | Mời ra, chuyển chủ kèo, hủy cả kèo, hàng chờ khi đầy, lần vào/hủy thứ 4 trong ngày (`1440×900` & `390×844`) | **Đạt** | TK C vào kèo đầy bị đưa vào Hàng chờ và không thấy SĐT chủ kèo; TK B bấm ra/vào lần thứ 4 trong ngày bị chặn (`HTTP 429`, thông báo tiếng Việt rõ ràng); chủ kèo mời ra thành công (hàng chờ tự lên), chuyển quyền chủ kèo thành công, chủ mới hủy cả kèo thành công. |
| **2.8 Lịch của tôi, Thông báo, Tìm & Mời người chơi** | Lịch tuần/tháng, chi tiết sự kiện, thông báo, danh sách người chơi, mời vào kèo (`1440×900` & `390×844`) | **Lỗi** | Lịch tuần mobile mở đúng ngày hôm nay (`T6 25`), chuyển tuần/tháng tốt, danh sách người chơi phẳng không xếp sao 1–5, gửi & nhận lời mời thành công. **Lỗi**: bảng chi tiết kèo trong `/lich-cua-toi/` chưa hiện SĐT chủ kèo trên bản đang chạy (và mã nguồn hiện bị thiếu import `Phone`, `formatPhone`); bấm vào từng thông báo chưa đọc trong `/thong-bao/` chuyển trang mà không trừ số chưa đọc; `/nguoi-choi/` mặc định vị trí `Tiền đạo cắm` vẫn hiển thị người chơi chỉ chọn `Tiền vệ`. |
| **2.9 Chủ sân & Admin** | Chủ sân: thêm sân, đợi duyệt, nhập giá, xem lịch, nhận đặt sân. Admin: duyệt sân, sửa sân, trả lời Liên hệ (`1440×900` & `390×844`) | **Lỗi** | Đăng sân 6 bước, tải 3 ảnh lên `/api/img` (`200 OK`), trạng thái chờ duyệt (chưa hiện trên `/san/`), admin duyệt/sửa/trả lời Liên hệ, người chơi đặt sân có giá & chủ sân xác nhận đều chạy được. **Nhiều lỗi**: bước Địa chỉ ở `/quan-ly/san/moi/` từ chối mọi tọa độ Hà Nội; chủ sân không có giao diện nhập/sửa giá sau khi đã gửi sân (phải sửa bằng trang Admin); tên sân dài tràn khỏi `<select>` đè lên nút chọn ngày ở `/quan-ly/lich/`; tab `Đã hủy` bị cắt mép phải trên mobile ở `/quan-ly/dat-san/`; bấm ô giờ `0đ` ở `/san/xem/` tô xanh nhưng không phản hồi/không báo lỗi; hộp thoại sửa sân ở `/admin/` bị nền chân trang trong suốt đè chữ và cắt ô nhập giá. |
| **2.10 Chia tiền, Hỏi đáp, Liên hệ, Pháp lý, 404** | Chia tiền tạm đóng, Hỏi đáp, Liên hệ, Quyền riêng tư, Điều khoản, trang 404 (`1440×900` & `390×844`) | **Lỗi** | `/chia-tien/` tạm đóng đúng yêu cầu; `/lien-he/` dạng chat hoạt động tốt; `/privacy/` và `/terms/` tiếng Việt dễ hiểu, không dùng thuật ngữ kỹ thuật, không nhắc sai tính năng GPS/thẻ ngân hàng; trang 404 trả mã `404` với tiêu đề tiếng Việt `Không tìm thấy trang · Sport Community`. **Lỗi**: hộp thoại Hỏi đáp còn câu nhắc nhỏ trái `AGENTS.md` mục 1 (`"Câu hỏi được gửi tới dịch vụ AI và người phụ trách. Đừng gửi mật khẩu, mã OTP hay số thẻ."`) và nút nổi `Hỏi đáp` che chữ nội dung trên mobile ở `/privacy/` và `/terms/`. |

---

## 2. Danh sách 10 sân đã kiểm tra ở Mục 2.3 (đủ 7 môn & 3 tỉnh)

| # | Tên sân | Môn | Tỉnh / TP | Màn hình | Ảnh | Ghi nhận chính |
|---|---|---|---|---|---|---|
| 1 | Sân Bóng đá Tiểu Ngư (`/san/san-bong-da-tieu-ngu-hcm-6791/`) | Bóng đá mini | TP. Hồ Chí Minh | `1440×900` | 5/5 ảnh sân cỏ mini thật | Đủ địa chỉ, `06:00–23:00`, gọi máy bàn (`028...`, đúng quy tắc không hiện Zalo), Chỉ đường, Rủ người chơi, không lộ tọa độ. |
| 2 | Trung Tâm TDTT Sân Cầu Lông (`/san/trung-tam-tdtt-san-cau-long-ha-noi-9463/`) | Cầu lông | Hà Nội | `1440×900` | 5/5 ảnh sân cầu lông trong nhà thật | Đủ địa chỉ, `05:00–24:00`, Gọi + Zalo di động, Chỉ đường, Rủ người chơi. |
| 3 | SeventySeven Basketball Court (`/san/seventyseven-basketball-court-hcm-2428/`) | Bóng rổ | TP. Hồ Chí Minh | `1440×900` | 1/1 ảnh sân bóng rổ ngoài trời thật | Đủ liên hệ, `Cả ngày`. **Ghi nhận**: mục Kích thước/mô tả chung ghi `sàn gỗ`, lệch với ảnh mặt sân ngoài trời. |
| 4 | CLB bóng bàn 185 (`/san/clb-bong-ban-185-hcm-3518/`) | Bóng bàn | TP. Hồ Chí Minh | `1440×900` | 5/5 ảnh CLB bóng bàn trong nhà thật | `07:00–21:00`, chưa có SĐT → hiện đúng nút `Nhắn admin` kèm link `/lien-he/?san=...`. |
| 5 | Sân bóng chuyền Thăng Long (`/san/san-bong-chuyen-thang-long-hcm-4755/`) | Bóng chuyền | TP. Hồ Chí Minh | `1440×900` | **Lỗi**: 5/5 tải được nhưng **ảnh 1 là sân tennis** có bóng tennis | Đủ liên hệ `0989 266 455`, `19:00–22:00`, Chỉ đường. Mô tả chung ghi `cát` trong khi ảnh phụ là sân cứng. |
| 6 | Sân Pickleball 252 Phan Trung (`/san/san-pickleball-252-phan-trung-dong-nai-2993/`) | Pickleball | Đồng Nai | `390×844` | 5/5 ảnh sân pickleball thật | Đủ địa chỉ Đồng Nai, `05:00–22:00`, Gọi + Hỏi giá qua Zalo, Chỉ đường. |
| 7 | Sân Tennis Học viện - Quận 10 (`/san/san-tennis-hoc-vien-quan-10-hcm-8389/`) | Tennis | TP. Hồ Chí Minh | `390×844` | 5/5 ảnh sân tennis thật | Đủ địa chỉ, `06:00–22:00`, Gọi + Zalo. **Ghi nhận**: mô tả chung ghi `đất nện` trong khi ảnh là mặt sân cứng xanh. |
| 8 | Sân banh ST (`/san/san-banh-st-dong-nai-9464/`) | Bóng đá mini | Đồng Nai | `390×844` | 5/5 tải được (ảnh 1 là biển hiệu sân, ảnh 2 là sân cỏ thật) | Đủ địa chỉ Đồng Nai, `Cả ngày`, Gọi + Zalo, Chỉ đường. |
| 9 | Sân Bóng Rổ 3pts (`/san/san-bong-ro-3pts-ha-noi-7761/`) | Bóng rổ | Hà Nội | `390×844` | 3/3 tải được (**ảnh 1 là mặt ngoài nhà tôn/lối vào**, sân bóng rổ ở ảnh 2) | Đủ địa chỉ Hà Nội, `06:00–23:00`, Gọi + Zalo, nút `Cách tôi bao xa?` hoạt động. |
| 10 | Sân bóng chuyền hơi Sông Hồng (`/san/san-bong-chuyen-hoi-song-hong-ha-noi-3012/`) | Bóng chuyền | Hà Nội | `390×844` | 1/1 ảnh sân bóng chuyền ngoài trời thật | Không có giờ mở cửa → hiện đúng `Chưa rõ, bạn hỏi thẳng sân`. Mô tả chung ghi `cát` lệch với mặt sân sơn ngoài trời. |

---

## 3. Chi tiết từng lỗi phát hiện

### Lỗi 1 — Thiếu import `Phone` và `formatPhone` trong Lịch của tôi, và bảng chi tiết lịch chưa hiện SĐT chủ kèo
- **Trang:** `/lich-cua-toi/` (và lỗi biên dịch TypeScript)
- **Các bước làm lại:**
  1. Đăng nhập tài khoản B đã tham gia kèo của tài khoản A.
  2. Mở `http://localhost:8788/lich-cua-toi/` (ở cả `1440×900` và `390×844`), bấm vào sự kiện kèo đã tham gia.
  3. Kiểm tra mã nguồn `apps/web/src/app/(app)/lich-cua-toi/page.tsx` dòng 5 và dòng 519–524.
- **Thấy gì:** Trên bản đang chạy ở `http://localhost:8788`, khung chi tiết kèo chỉ hiện sân, địa chỉ, giờ, vị trí của bạn và 3 nút (`Xem kèo`, `Nhóm chat`, `Chỉ đường`), **không có SĐT chủ kèo**. Trong mã nguồn hiện tại trên đĩa, dòng 521–522 có thêm đoạn hiển thị `<Phone />` và `formatPhone(m.hostPhone)` nhưng **chưa import `Phone` từ `lucide-react` và chưa import `formatPhone` từ `@/lib/phone`**, nên `tsc --noEmit` / build mới sẽ báo lỗi biên dịch.
- **Đáng lẽ phải thế nào:** Import đủ `Phone` và `formatPhone`, build lại bản mới để khung chi tiết kèo trong Lịch của tôi hiển thị SĐT chủ kèo cho thành viên đã tham gia (đúng như `obsidian-vault/02-Product-Rules.md` mục 5).
- **Mức độ:** Nặng
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/lich-cua-toi/page.tsx` (dòng 5, 519–524)

### Lỗi 2 — Trang Tìm sân thiếu hoàn toàn ô gõ tìm kiếm (không tìm không dấu `"binh thanh"` được)
- **Trang:** `/san/`
- **Các bước làm lại:**
  1. Mở `http://localhost:8788/san/` ở `1440×900` hoặc `390×844`.
  2. Tìm ô nhập chữ để gõ `"binh thanh"` hoặc tên một sân cụ thể.
- **Thấy gì:** Trang không có bất kỳ thẻ `<input>` tìm kiếm nào (`inputCount = 0`). Người dùng chỉ có thể chọn từ dropdown khu vực có sẵn (và Đồng Nai cũng bị tách thành `Biên Hòa, Đồng Nai`, `Long Thành, Đồng Nai`, không có lựa chọn chung `Đồng Nai`).
- **Đáng lẽ phải thế nào:** Có ô tìm kiếm theo tên sân / địa chỉ / quận hỗ trợ tìm không dấu (ví dụ gõ `"binh thanh"` ra các sân Bình Thạnh), tương tự hàm `findVenues` đang dùng ở `/keo/tao/`.
- **Mức độ:** Nặng
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/san/SearchVenues.tsx` (dòng 65–84)

### Lỗi 3 — Bước Địa chỉ khi chủ sân đăng sân từ chối mọi tọa độ ở Hà Nội
- **Trang:** `/quan-ly/san/moi/` (Bước 2: Địa chỉ)
- **Các bước làm lại:**
  1. Đăng nhập tài khoản chủ sân, mở `http://localhost:8788/quan-ly/san/moi/`.
  2. Qua Bước 2 (`Địa chỉ`), chọn khu vực `Cầu Giấy, Hà Nội` (hoặc bất kỳ quận nào ở Hà Nội), dán tọa độ Hà Nội `21.0285, 105.8542` vào ô `Tọa độ trên Google Maps`, rồi bấm Tiếp tục.
- **Thấy gì:** Hệ thống báo lỗi `"Tọa độ chưa đúng, ví dụ 10.7791, 106.6669. Để trống nếu chưa có."` và chặn không cho đi tiếp. Nguyên nhân trong code: `parsePin` kiểm tra cứng `distanceKm(p, DEFAULT_LOCATION) < 60` (60 km tính từ TP.HCM).
- **Đáng lẽ phải thế nào:** Cho phép tọa độ hợp lệ trong lãnh thổ Việt Nam (hoặc trong phạm vi hợp lý quanh khu vực/tỉnh đang chọn ở TP.HCM, Đồng Nai, Hà Nội).
- **Mức độ:** Nặng
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/quan-ly/san/moi/page.tsx` (dòng 20–25, 78)

### Lỗi 4 — Chủ sân không thể nhập hoặc chỉnh sửa giá sân sau khi đã gửi đăng sân
- **Trang:** `/quan-ly/san/`
- **Các bước làm lại:**
  1. Chủ sân đăng sân ở chế độ `"Chưa có giá"` (hoặc đã đăng có giá nhưng muốn đổi giá).
  2. Sau khi admin duyệt, chủ sân vào `http://localhost:8788/quan-ly/san/`.
- **Thấy gì:** Trang ghi `"Cần sửa thông tin thì nhắn admin ở trang Liên hệ"`, thẻ sân chỉ có duy nhất link `Xem trang`, không có nút hay form cho chủ sân nhập/cập nhật bảng giá, ảnh bảng giá hoặc giờ mở cửa. Muốn thêm giá phải vào `/admin/`.
- **Đáng lẽ phải thế nào:** Chủ sân phải tự nhập/cập nhật bảng giá (và ảnh bảng giá) ngay trong khu vực quản lý `/quan-ly/san/` theo đúng luồng kiểm tra mục 2.9 (`thêm sân, đợi duyệt, nhập giá, xem lịch, nhận đặt sân`).
- **Mức độ:** Nặng
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/quan-ly/san/page.tsx` (dòng 10–34)

### Lỗi 5 — Ảnh sai môn ở Sân bóng chuyền Thăng Long và mô tả mặt sân lệch thực tế ở nhiều sân
- **Trang:** `/san/san-bong-chuyen-thang-long-hcm-4755/` và trang chi tiết các sân bóng rổ, tennis, bóng chuyền
- **Các bước làm lại:**
  1. Mở `http://localhost:8788/san/san-bong-chuyen-thang-long-hcm-4755/` và xem Ảnh 1 (ảnh đại diện).
  2. Mở thêm `/san/seventyseven-basketball-court-hcm-2428/`, `/san/san-tennis-hoc-vien-quan-10-hcm-8389/`, `/san/san-bong-chuyen-hoi-song-hong-ha-noi-3012/`, `/san/san-bong-ro-3pts-ha-noi-7761/`.
- **Thấy gì:**
  - `Sân bóng chuyền Thăng Long` dùng ảnh chính là **sân tennis ngoài trời có bóng tennis**.
  - `Sân Bóng Rổ 3pts` ảnh 1 là mặt ngoài nhà kho/lối vào (ảnh sân bóng rổ nằm ở ảnh 2).
  - Các sân bóng rổ/tennis/bóng chuyền đều hiển thị mô tả chung (`sàn gỗ`, `đất nện`, `cát`) vốn là chữ tĩnh theo môn, gây lệch với ảnh thực tế của từng sân (mặt sân cứng ngoài trời).
- **Đáng lẽ phải thế nào:** Ảnh chính phải đúng môn và thấy rõ mặt sân; không hiển thị chất liệu mặt sân đoán sẵn (`sàn gỗ`, `đất nện`, `cát`) nếu không biết chắc của riêng sân đó (đúng nguyên tắc `Điều chưa biết thì không ghi`).
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/lib/crawled-venues.json` (dòng dữ liệu của `san-bong-chuyen-thang-long-hcm-4755`, `san-bong-ro-3pts-ha-noi-7761`), `apps/web/src/components/app/VenueDetail.tsx` (dòng 142), `apps/web/src/components/ui.tsx` (hằng số `COURTS`)

### Lỗi 6 — Tên sân dài tràn khỏi ô chọn sân, đè lên thanh chọn ngày ở Lịch sân của chủ sân
- **Trang:** `/quan-ly/lich/`
- **Các bước làm lại:**
  1. Đổi tên một sân của chủ sân dài ~96 ký tự (ví dụ sân liên hợp nhiều môn).
  2. Mở `http://localhost:8788/quan-ly/lich/` ở cả `1440×900` và `390×844`.
- **Thấy gì:** Ô `<select>` chọn sân có chiều cao cố định `h-11` nhưng nội dung tên sân tràn xuống 3 dòng, đè lên các nút chọn ngày bên dưới (`T5 24/12`, `Hôm nay 25/12`, `T7 26/12` trên mobile và `T6 1/1`, `T7 2/1` trên desktop).
- **Đáng lẽ phải thế nào:** Ô `<select>` cắt gọn 1 dòng bằng `truncate` / `overflow-hidden text-ellipsis whitespace-nowrap` và không bao giờ tràn đè lên hàng chọn ngày bên dưới.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/quan-ly/lich/page.tsx` (dòng 55–57)

### Lỗi 7 — Tab "Đã hủy" bị cắt mép phải trên điện thoại `390×844` ở trang Khách đặt sân
- **Trang:** `/quan-ly/dat-san/`
- **Các bước làm lại:**
  1. Mở `http://localhost:8788/quan-ly/dat-san/` ở kích thước `390×844` bằng tài khoản chủ sân.
- **Thấy gì:** 3 thẻ trạng thái (`Chờ xác nhận`, `Đã xác nhận`, `Đã hủy`) mỗi thẻ `min-w-[132px]` (tổng > `412px`), nên thẻ `Đã hủy` bị cắt mất phần bên phải ở khung nhìn `390px` (độ rộng body đo được `390.4px`).
- **Đáng lẽ phải thế nào:** Khi có 3 tab trên mobile `390px`, chia `grid-cols-3` vừa khít màn hình (không cần cuộn ngang bị cắt mép) hoặc có chỉ báo cuộn rõ ràng mà không làm tràn độ rộng trang.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/quan-ly/dat-san/page.tsx` (dòng 35–42)

### Lỗi 8 — Bản đồ OpenFreeMap trên mobile `390×844` ban đầu hiện nền trắng/be trống cho tới khi chạm/kéo
- **Trang:** `/san/` (chế độ Bản đồ) và các trang chi tiết sân `/san/[slug]/`
- **Các bước làm lại:**
  1. Mở `http://localhost:8788/san/` ở `390×844`, chuyển sang tab `Bản đồ` (hoặc cuộn xuống mục `Bản đồ` ở trang một sân).
- **Thấy gì:** Các chấm ghim sân hiện ra nhưng nền bản đồ đường phố ban đầu là một mảng màu be trống cho đến khi người dùng phóng to/thu nhỏ hoặc kéo bản đồ thì lớp vector OpenFreeMap mới vẽ lên.
- **Đáng lẽ phải thế nào:** Gọi `invalidateSize()` / ép vẽ lại canvas MapLibre sau khi bản đồ mount và style tải xong để bản đồ hiện đầy đủ ngay lần mở đầu tiên trên mobile.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/components/app/mapBase.ts` (dòng 20–32), `apps/web/src/components/app/OsmMap.tsx` (dòng 41–57)

### Lỗi 9 — Bấm vào ô giờ chưa có giá (`0đ`) trên lịch đặt sân tô xanh nhưng không phản hồi hoặc báo lý do
- **Trang:** `/san/xem/` và `/san/[slug]/` (khi sân chỉ có bảng giá một số ngày, ví dụ chỉ ngày thường, chưa có giá cuối tuần)
- **Các bước làm lại:**
  1. Mở sân đã cài giá Thứ 2–Thứ 6 nhưng chưa cài giá Thứ 7–Chủ nhật.
  2. Chọn ngày Thứ 7 trong mục `Lịch trống` rồi bấm vào một ô giờ trống (`0đ một giờ`).
- **Thấy gì:** Ô giờ đổi sang màu xanh như đã chọn, nhưng khung `Đặt sân` bên phải/dưới không cập nhật thông tin đặt và cũng không báo lý do tại sao không đặt được (vì `rangePrice` trả `null`).
- **Đáng lẽ phải thế nào:** Vô hiệu hóa các ô giờ chưa có giá (`price == null`) hoặc hiển thị thông báo rõ `"Khung giờ này chưa có giá, vui lòng liên hệ thẳng sân"`.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/components/app/VenueDetail.tsx` (dòng 76, 221–235)

### Lỗi 10 — Bấm vào từng thông báo chưa đọc trong `/thong-bao/` không đánh dấu đã đọc
- **Trang:** `/thong-bao/`
- **Các bước làm lại:**
  1. Có 2 thông báo chưa đọc trên tài khoản B, mở `http://localhost:8788/thong-bao/`.
  2. Trong vòng dưới 2,5 giây, bấm vào một thông báo để mở trang kèo tương ứng, sau đó nhìn lại số badge trên menu `Thông báo`.
- **Thấy gì:** Số chưa đọc vẫn giữ nguyên là `2` (không giảm về `1` hay `0`), vì `<Link>` không gọi đánh dấu đã đọc khi click còn `setTimeout(..., 2500)` trong `useEffect` bị hủy khi chuyển trang sớm.
- **Đáng lẽ phải thế nào:** Khi người dùng bấm vào một thông báo thì đánh dấu đã đọc ngay (tối thiểu gửi `act("read", ...)` không chặn chuyển trang).
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/app/(app)/thong-bao/page.tsx` (dòng 31–35, 72)

### Lỗi 11 — Hộp thoại sửa sân trong `/admin/` bị nền chân trang trong suốt đè chữ và cắt ô nhập giá
- **Trang:** `/admin/#san`
- **Các bước làm lại:**
  1. Đăng nhập `/admin/`, vào tab `Sân`, bấm `Sửa` một sân và cuộn xuống mục `Giá theo khung giờ`.
- **Thấy gì:**
  - Thanh nút `Đóng` / `Lưu` dính đáy có nền trong suốt nên chữ của các ô phía sau (`Số điện thoại`, `Mở cửa`, `Đóng cửa`) xuyên qua và đè lên nút.
  - Ở hàng `Giá theo khung giờ`, ô chọn ngày bị cắt chữ `"Thứ 2 đến thứ 6"` theo chiều dọc và ô nhập số tiền bị cắt ngang chuỗi `"100000"`.
- **Đáng lẽ phải thế nào:** Thanh chân hộp thoại có nền đục (`bg-surface border-t border-line`) và các cột trong dòng bảng giá đủ chiều cao/chiều rộng để đọc trọn vẹn chữ và số tiền.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/components/admin/forms.tsx`

### Lỗi 12 — Hộp thoại Hỏi đáp còn dòng chú thích nhỏ & thuật ngữ kỹ thuật trái `AGENTS.md` mục 1; nút nổi che chữ trên mobile ở trang pháp lý
- **Trang:** Hộp thoại `Hỏi đáp` (mọi trang), và nút nổi `Hỏi đáp` trên `/privacy/`, `/terms/` ở `390×844`
- **Các bước làm lại:**
  1. Mở hộp thoại `Hỏi đáp` trên `/` hoặc `/lien-he/` và xem dòng chữ nhỏ phía dưới ô nhập câu hỏi.
  2. Mở `/privacy/` và `/terms/` ở `390×844` rồi cuộn đọc nội dung.
- **Thấy gì:**
  - Dưới ô nhập câu hỏi ghi: `"Câu hỏi được gửi tới dịch vụ AI và người phụ trách. Đừng gửi mật khẩu, mã OTP hay số thẻ."` — là lời nhắc nhỏ tự giải thích hệ thống kèm từ kỹ thuật (`"dịch vụ AI"`, `"mã OTP"`), trái quy tắc `AGENTS.md` mục 1.
  - Trên mobile `390×844` ở `/privacy/` và `/terms/`, nút nổi `Hỏi đáp` góc dưới phải che đè lên đoạn chữ nội dung khi đang cuộn đọc.
- **Đáng lẽ phải thế nào:** Bỏ câu tự giải thích `"dịch vụ AI"` / `"mã OTP"` (nếu cần nhắc an toàn chỉ viết ngắn gọn, phổ thông); trên trang tĩnh `/privacy/`, `/terms/` đặt nút Hỏi đáp gọn vào thanh đầu trang hoặc chừa khoảng trống dưới/thu nhỏ để không đè chữ.
- **Mức độ:** Vừa
- **Tệp nghi ngờ:** `apps/web/src/components/ChatBot.tsx` (dòng 73–78, 107–109)

### Lỗi 13 — Nhãn 3D `Pickleball` và `Cầu lông` bị ẩn bất thường ở một số mốc cuộn trên desktop `1440×900`
- **Trang:** `/` (Trang chủ 3D)
- **Các bước làm lại:**
  1. Mở `http://localhost:8788/` ở `1440×900`.
  2. Cuộn xuống mốc `y=900` (`7 môn thể thao quanh bạn`), rồi cuộn ngược lên `y=0`.
- **Thấy gì:** Ở mốc `y=900`, nhãn `Cầu lông` biến mất dù sân cầu lông vẫn nằm trong khung hình; khi cuộn ngược lên `y=0`, nhãn `Pickleball` bị ẩn (`visible: false`). Trên mobile `390×844` cả 7 nhãn đều hiện ở góc nhìn trên cao.
- **Đáng lẽ phải thế nào:** Cả 7 nhãn môn thể thao hiển thị ổn định ở góc nhìn toàn cảnh khi sân tương ứng đang nằm trong khung hình.
- **Mức độ:** Nhẹ
- **Tệp nghi ngờ:** `apps/web/src/components/film/scene.ts`, `apps/web/src/components/film/Film.tsx`

### Lỗi 14 — Các lỗi trình bày nhỏ trên giao diện (`Chép đường dẫn`, chân thẻ bình chọn, khoảng trắng thừa, thanh dính đáy trang sân, mặc định bộ lọc người chơi)
- **Trang:** `/keo/xem/`, `/nhom/xem/`, `/san/`, `/san/[slug]/`, `/nguoi-choi/`
- **Các bước làm lại & Thấy gì:**
  1. `/keo/xem/` (`1440×900`): nút `Chép đường dẫn` trong hộp `Mời thêm người` (`grid-cols-2`, rộng `129.2px`) bị chữ cuối sát/cắt vào mép phải nút.
  2. `/nhom/xem/` (`1440×900` & `390×844`): chân thẻ bình chọn không có `gap` giữa số người chọn và nút đóng (`"1 người đã bình chọnĐóng bình chọn"`).
  3. `/san/`: nút tải thêm có khoảng trắng thừa trước dấu ngoặc đóng (`"Xem thêm sân (còn 193 )"`).
  4. `/san/[slug]/` (`390×844`): thanh dính đáy `Hỏi giá qua Zalo` / `Gọi` che mép dưới thẻ `Thông tin sân` khi chưa cuộn xuống hết.
  5. `/nguoi-choi/`: khi mở mặc định đang chọn vị trí `Tiền đạo cắm`, danh sách vẫn hiện người chơi chỉ chọn `Tiền vệ` (vì `rankForPosition` xếp toàn bộ người chơi của môn thay vì lọc chặt theo vị trí hoặc phân tách rõ nhóm đúng vị trí / vị trí khác).
  6. Một số trang mobile `390×844` (`/tu-danh-gia/` bước Vị trí, `/thong-bao/`, `/quan-ly/san/moi/` bước 3, `/quan-ly/san/`, `/quan-ly/hoi-dap/`, `/chia-tien/`, `/khong-ton-tai-404`) có `body` rộng `390.4px` (lệch subpixel `0.4px`, chưa gây thanh cuộn ngang rõ rệt).
- **Đáng lẽ phải thế nào:** Nút `Chép đường dẫn` đủ chỗ không cạ chữ (`whitespace-nowrap` hoặc xếp 1 cột khi hẹp); thêm `gap-2` ở chân `PollCard`; xóa khoảng trắng thừa trong nhãn nút Xem thêm; tăng `pb-24` hoặc ẩn che thẻ ở mobile `VenueDetail`; tách rõ hoặc lọc đúng vị trí trong `/nguoi-choi/`.
- **Mức độ:** Nhẹ
- **Tệp nghi ngờ:**
  - `apps/web/src/app/(app)/keo/xem/page.tsx` (dòng 259–260)
  - `apps/web/src/app/(app)/nhom/xem/page.tsx` (dòng 46–50)
  - `apps/web/src/app/(app)/san/SearchVenues.tsx` (dòng 119)
  - `apps/web/src/components/app/VenueDetail.tsx` (dòng 98, 255–260)
  - `apps/web/src/app/(app)/nguoi-choi/page.tsx` (dòng 31)

---

XONG
