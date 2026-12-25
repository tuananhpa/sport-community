# Báo cáo kiểm thử trước khi lên Production — Sport Community

- **Ngày kiểm tra:** 25/12/2026
- **Môi trường:** `http://localhost:8788` (chỉ chạy trên bản thử nội bộ; không chạm trang thật, Supabase thật hay bot Telegram thật; không mở `.env.local` và `.dev.vars`; không sửa code, không commit/push/deploy)
- **Kích thước màn hình đã thử:** `390×844` (mobile) và `1440×900` (desktop)
- **Tài khoản thử nghiệm đã đăng ký:** 4/8 tài khoản tối đa (`0903771101`, `0903771102` [đã xóa], `0903771103`, `0903771104`)
- **Hạn chế môi trường trong phiên này:**
  - Máy Windows đang lỗi khởi tạo tiến trình con (`0xc0000142` / `STATUS_DLL_INIT_FAILED` ở cả PowerShell lẫn Python), còn trình duyệt webview không hỗ trợ `page.evaluate`, chỉ có 1 `BrowserContext` duy nhất và không đọc được body JSON nén gzip của `POST /api/app`.
  - Vì vậy mọi mục cần tự tạo gói `POST` giả mạo (`look`/`thread`/IDOR thô), chụp body JSON thô của `/api/app`, hoặc mở đồng thời 2 phiên trình duyệt song song đều được ghi trung thực là **Chưa thử được** (kèm phân tích mã nguồn đối chiếu riêng, **không ghi Đạt cho phần chưa tự chạy**).

---

## 1. Bảng kết quả từng mục

| Mục | Nội dung kiểm tra | Kết quả | Chi tiết / Lý do |
|---|---|---|---|
| **1.1 Lộ SĐT (C & khách chưa đăng nhập, cả kèo riêng)** | Kiểm tra màn hình, HTML và gói tin `/api/app` với A (chủ kèo), B (vào kèo), C (người lạ) và khách | **Lỗi** *(chưa đọc được body JSON thô của `/api/app`)* | Trên giao diện & HTML đầy đủ (`page.content()`), khách chưa đăng nhập và C trước khi vào kèo **không thấy** SĐT của A hay B (kể cả kèo riêng `m-13f45dfaa8254159`). **Tuy nhiên**, khi C mở thẳng link kèo riêng tư (`visibility: "private"`) dù không được mời vẫn bấm **Tham gia** thành công (`HTTP 200`) và **thấy ngay SĐT cá nhân của A** (`0903 771 101`) — xem **Lỗi #1**. Phần đọc body JSON thô của `POST /api/app` chưa thử được do hạn chế công cụ webview. |
| **1.2 Đọc trộm chat nhóm, hỗ trợ, lượt đặt sân của người khác** | C thử mở chat nhóm, `/lien-he/`, `/dat-san/?id=...` và đổi `id`, `look`, `thread` | **Chưa thử được phần đổi `look`/`thread` thô** *(UI: có 1 lỗi nhẹ)* | Qua trình duyệt, C mở thẳng link chat kèo A (`c-019680b4685f447a`) bị chặn (`Không tìm thấy nhóm`); mở `/lien-he/` không thấy tin của A/B; mở thẳng link đặt sân của B (`b-ff10b338c0c34658`) không lộ tên, SĐT hay mã `SCBF11E` nhưng giao diện dựng nhầm thẻ `Tổng tiền sân 0đ` (xem **Lỗi #5**). Phần gửi `POST /api/app` giả mạo `look`/`thread` chưa chạy được do lỗi `0xc0000142` và giới hạn webview. |
| **1.3 C sửa/hủy/xóa kèo, lượt đặt, sân, giá của người khác (IDOR)** | Thử gọi các lệnh thay đổi tài nguyên của A, B bằng phiên của C | **Chưa thử được** *(ngoại trừ lỗi C tự vào kèo riêng ở 1.1)* | Không gửi được gói `POST /api/app` tùy biến từ phiên C do lỗi `0xc0000142` và webview không có `page.evaluate`. Đã đối chiếu mã nguồn `worker/site.ts` (xem mục 3 bên dưới). |
| **1.4 Tải ảnh qua `/api/img`** | Chưa đăng nhập, ảnh giả đuôi, ảnh quá 1,5 MB | **Chưa thử được phần gọi thẳng `/api/img`** *(client UI đã chặn)* | Trên giao diện `/quan-ly/san/moi/`, tải `fake.png` (`<script>alert(1)</script>`) và `big.png` bị trình duyệt chặn ngay ở `uploadImage` (`createImageBitmap`) trước khi gọi `/api/img`; ảnh PNG hợp lệ `1,6 MB` bị canvas nén lại còn `759 byte` nên không gửi được payload > 1,5 MB tới máy chủ. Các kiểm tra gọi thẳng `POST /api/img` (chưa đăng nhập `401`, giả đuôi `415`, > 1,5 MB `413`) chưa chạy được do lỗi `0xc0000142`. |
| **1.5 B xóa tài khoản → kiểm tra `/admin/` và nơi khác** | Xóa tài khoản B rồi soi tên, SĐT, tin nhắn, lượt đặt của B | **Lỗi** | Trên toàn bộ các tab `/admin/` (`Người dùng`, `Kèo`, `Đặt sân`, `Tin nhắn`, `Hình ảnh`): tên, SĐT, tin nhắn hỗ trợ và form `/chu-san/` của B đã sạch, lượt đặt ẩn danh thành `Tài khoản đã xóa`. **Nhưng vẫn còn sót tên thật và nội dung tin nhắn của B** trong nhóm chat kèo (`"Binh Thanh Vien tham gia kèo."`, `"Binh Thanh Vien hủy tham gia."`, `"Chao A, minh la Binh"`) và **4 thông báo** của tài khoản A — xem **Lỗi #2**. (Ngoài ra rà mã nguồn còn thấy lỗ hổng sót tên B trong `inbox` dạng báo cáo và sót SĐT nếu ghi có dấu cách — xem **Lỗi #3**.) |
| **1.6 Đổi mật khẩu ở 1 trình duyệt → trình duyệt kia đăng xuất** | Đăng nhập A ở 2 trình duyệt độc lập, đổi mật khẩu ở bên 1, kiểm tra bên 2 | **Chưa thử được** | Webview chỉ có 1 `BrowserContext` duy nhất (không có `browser.newContext()`) và máy Windows lỗi `0xc0000142` khi chạy script 2 cookie độc lập. Đã đối chiếu mã nguồn `worker/site.ts` dòng 476 (`DELETE FROM sessions WHERE user=? AND token<>?`) — logic đúng trên code nhưng **chưa tự xác nhận chạy thực tế**. |
| **1.7 Đọc mã nguồn Supabase RLS, `sync.ts`, `notify.ts`, `_headers`** | Tìm cách khóa `anon` đọc/ghi, lộ thông tin sang Telegram hoặc nhật ký máy chủ | **Lỗi** *(phát hiện 2 điểm cần lưu ý trước Production)* | **Supabase SQL (`20261225000000_app_store.sql`)**: Đạt — schema `app` đóng hoàn toàn, bật RLS không policy trên 13 bảng, thu hồi mọi quyền của `public`/`anon`/`authenticated`/`service_role`, hàm `public.sync_apply` chỉ `service_role` gọi được và chỉ ghi không trả dữ liệu. **Telegram (`notify.ts`)**: Đạt — chỉ gửi câu thông báo tĩnh + link `/admin/`, không gửi tên/SĐT/nội dung. **Lỗi phát hiện trong mã nguồn**: (a) `worker/index.ts` dòng 101 & 126 vẫn ghi thẳng SĐT, mã OTP và nội dung cảnh báo GPS ra `console.log` khi `ESMS_SANDBOX="1"` (xem **Lỗi #4**); (b) `worker/site.ts` dòng 564–576 vẫn mở API `op: "safety-alert"` dù UI đã ẩn (xem **Lỗi #4**); (c) `public/_headers` chỉ áp dụng cho tài nguyên tĩnh, chưa gắn cho `/api/*` (nhẹ). |
| **1.8 Ẩn `cloudinary` & thử sửa `/api/img/c/...`** | Không lộ chữ `cloudinary`; chặn lấy ảnh ngoài thư mục hoặc cỡ khác | **Đạt (UI & 6 mẫu tấn công GET)** *(chưa đọc được header phản hồi ảnh `/api/img/c/...` thật và body JSON `/api/app`)* | Không thấy chữ `cloudinary` trong HTML của `/`, `/san/`, `/san/xem/?slug=...`. Toàn bộ **6 đường dẫn tấn công** (`/api/img/c/v1/../../etc/passwd.jpg`, `..%2f..%2fsecret.jpg`, `/api/img/x/...`, `/api/img/c/w_9999/...`, `/api/img/c/v1/other-folder/test.jpg`, `.svg`) đều bị chặn **HTTP `404`** `{"error":"not_found"}`. Chưa kiểm tra được header phản hồi thực tế của một ảnh `/api/img/c/...` trả `200` do webview không giữ response headers của tài nguyên ảnh. |
| **2. Chủ sân tự sửa giá (`/quan-ly/san/`)** | Nút Nhập/Sửa giá ở `390×844` & `1440×900`: giờ mở cửa, thêm/bỏ khung giờ, trùng giờ, ngoài giờ, giá thấp, thiếu ảnh bảng giá, bỏ hết giá, tải lại, lượt đặt cũ giữ giá cũ / lượt mới theo giá mới | **Đạt** | Toàn bộ các trường hợp kiểm tra hợp lệ/không hợp lệ, lưu & F5 giữ dữ liệu, trang sân cập nhật tức thì, lượt đặt cũ (`SCD4F1D`) giữ nguyên `100.000đ` còn lượt mới (`SCF1306`) áp giá mới `180.000đ`, bỏ hết giá chuyển về `"Nhập giá"` & chế độ chưa có giá đều hoạt động chính xác, không tràn ngang ở cả `390×844` và `1440×900`. |
| **3. Các luồng chính & lỗi đỏ Console / CSP** | Trang chủ 3D, tìm sân (`"binh thanh"`), bản đồ, đăng ký, đăng nhập, quên mật khẩu, mở kèo, vào kèo, chat, đặt sân, chủ sân xác nhận, admin duyệt sân | **Đạt** *(có 1 lưu ý nhỏ về SĐT máy bàn khi đăng sân)* | Tất cả các luồng chính đều chạy thông suốt ở cả `390×844` và `1440×900`. Tìm sân không dấu `"binh thanh"` ra 18 sân, bản đồ OpenFreeMap tải `200 OK`, quên mật khẩu xoay mã mới hoạt động tốt. **0 lỗi đỏ Console** và **0 lỗi Content Security Policy** trên mọi trang đã mở. (Ghi nhận thêm 1 lỗi nhẹ ở bước 1 `/quan-ly/san/moi/`: không nhập được số máy bàn `028...` — xem **Lỗi #6**.) |

---

## 2. Chi tiết từng lỗi phát hiện

### Lỗi 1 — Kèo riêng tư (`visibility: "private"`) vẫn cho người lạ có đường dẫn tự vào kèo và thấy ngay SĐT cá nhân của chủ kèo
- **Các bước làm lại:**
  1. Đăng nhập tài khoản A (`0903771101`), mở kèo mới ở `/keo/tao/` chọn chế độ riêng tư (`visibility: "private"`), lấy đường dẫn kèo (`http://localhost:8788/keo/xem/?id=m-13f45dfaa8254159`).
  2. Đăng nhập tài khoản người lạ C (`0903771103`, không hề được A mời), mở thẳng đường dẫn kèo trên.
  3. Trước khi bấm nút: C chưa thấy SĐT A. Bấm nút **Tham gia**.
- **Thấy gì:** Máy chủ trả về `HTTP 200`, C được thêm ngay vào danh sách tham gia (`2/4`) của kèo riêng tư và **nhìn thấy ngay SĐT cá nhân của A (`0903 771 101`)** kèm nút Gọi / Zalo.
- **Đáng lẽ phải thế nào:** Nếu kèo riêng tư chỉ dành cho người được mời (hoặc nếu coi lộ SĐT chủ kèo là rủi ro khi link bị chuyển tiếp), `op: "rsvp"` với `visibility === "private"` nên yêu cầu người đó có tên trong bảng `invites` (hoặc có bước chủ kèo duyệt) trước khi vào kèo và nhận `hostPhone`. Nếu sản phẩm cố ý cho bất kỳ ai có đường dẫn đều tự vào được, cần ghi rõ cảnh báo ở nút chọn chế độ kèo (`"Ai có đường dẫn đều vào được và thấy SĐT của bạn"`).
- **Mức độ:** Nặng *(nếu mục tiêu kèo riêng là chỉ người được mời mới vào và thấy SĐT)* / Vừa *(nếu thiết kế cố ý là ai có link đều vào được)*
- **Tệp và dòng nghi ngờ:** `apps/web/worker/site.ts` dòng 302–309 (`snapshot` cho `look` tải kèo riêng và cấp `hostPhone` ngay khi `status === "going"`), dòng 492–518 (`rsvp` không kiểm tra `m.visibility === "private"` hay lời mời trong `invites`).

### Lỗi 2 — Sau khi người chơi B xóa tài khoản, tên thật và nội dung tin nhắn của B vẫn còn sót trong chat nhóm và thông báo của người khác
- **Các bước làm lại:**
  1. Tài khoản B (`Binh Thanh Vien`) vào kèo công khai của A, gửi tin nhắn `"Chao A, minh la Binh"` trong nhóm chat, và đặt sân của A.
  2. B vào `/tai-khoan/` → **Xóa tài khoản** → **Xóa vĩnh viễn**.
  3. Đăng nhập lại tài khoản A, mở nhóm chat kèo (`/nhom/xem/?id=c-019680b4685f447a`) và trang **Thông báo** (`/thong-bao/`).
- **Thấy gì:**
  - Dù `/admin/` đã xóa sạch tài khoản B, tin nhắn hỗ trợ và ẩn danh lượt đặt sân, trong nhóm chat của A vẫn còn tin nhắn `"Chao A, minh la Binh"` và các dòng tin hệ thống ghi rõ tên thật `"Binh Thanh Vien tham gia kèo."`, `"Binh Thanh Vien hủy tham gia."`.
  - Trang `/thong-bao/` (và toast tức thời) của A vẫn còn 4 thông báo chứa đầy đủ tên thật `"Binh Thanh Vien"` và nội dung tin nhắn của B (`"Binh Thanh Vien hủy tham gia..."`, `"Binh Thanh Vien xin đặt..."`, `"Binh Thanh Vien (kèo ...): Chao A, minh la Binh"`, `"Binh Thanh Vien tham gia kèo..."`).
- **Đáng lẽ phải thế nào:** Khi `dropUser(id)` chạy, cần ẩn danh hoặc xóa tin nhắn do người đó gửi trong `messages`, thay tên thật của họ trong tin hệ thống/thông báo liên quan (hoặc không tạo thêm thông báo mang tên thật `"Binh Thanh Vien hủy tham gia"` khi đang thực thi `dropUser`).
- **Mức độ:** Vừa
- **Tệp và dòng nghi ngờ:** `apps/web/worker/site.ts` dòng 837–865 (`dropUser` gọi `this.join(m, u, "declined")` ở dòng 842 — vô tình bắn thêm thông báo & tin hệ thống chứa `u.name` ngay lúc xóa tài khoản — và không dọn bảng `messages` lẫn `notices` của người nhận khác).

### Lỗi 3 — Rà mã nguồn `dropUser`: có nguy cơ còn sót tên thật trong `inbox` (báo cáo) và sót SĐT nếu lưu ở định dạng có dấu cách hoặc trên sân do B đăng
- **Các bước làm lại (phát hiện qua rà soát mã nguồn `apps/web/worker/site.ts`):**
  1. Kiểm tra `op: "report"` (dòng 712): lưu vào `inbox.text` chuỗi `"Báo cáo ${who.name} (${who.phone}): ..."`.
  2. Kiểm tra `dropUser(id)` (dòng 857–863):
     - Dòng 860 chỉ `replace(text, phone, 'đã xóa')` — **không xóa `who.name`** trong `inbox.text`.
     - Dòng 858–859 chỉ so khớp chính xác `WHERE reach=?` với `u.phone` (dạng liền 10 số `0903771102`); nếu người dùng từng gửi form khi chưa đăng nhập và gõ có dấu cách (`0903 771 102`) thì `reach=?` không khớp, dòng đó vẫn nằm nguyên trong `inbox` trên `/admin/`.
     - Dòng 863 chỉ đặt `UPDATE venues SET owner='' WHERE owner=?`, không kiểm tra/gỡ SĐT cá nhân trong `venues.data` nếu sân đang ở trạng thái `pending_review` (chưa duyệt).
- **Thấy gì:** Trên mã nguồn có 3 khe hở khiến tên hoặc SĐT của tài khoản đã xóa vẫn có thể còn lại trong `/admin/` ở các kịch bản trên.
- **Đáng lẽ phải thế nào:** Trong `dropUser(id)`: chuẩn hóa so khớp `replace(reach, ' ', '') = ?` khi dọn `inbox`, thay cả tên lẫn SĐT trong `inbox.text` (hoặc lưu `target_id` thay vì chèn PII trực tiếp vào chuỗi), và xóa hoặc ẩn SĐT trên các sân `pending_review` do tài khoản đó tạo.
- **Mức độ:** Vừa
- **Tệp và dòng nghi ngờ:** `apps/web/worker/site.ts` dòng 710–714, 853–864.

### Lỗi 4 — Nhật ký máy chủ (`console.log`) vẫn ghi SĐT/OTP/tọa độ GPS khi bật `ESMS_SANDBOX="1"`, và API `safety-alert` vẫn mở dù UI đang tạm ẩn
- **Các bước làm lại (phát hiện qua rà soát mã nguồn `apps/web/worker/index.ts` và `apps/web/worker/site.ts`):**
  1. Đọc `apps/web/worker/index.ts` dòng 100–101 và 125–126.
  2. Đọc `apps/web/worker/site.ts` dòng 564–576.
- **Thấy gì:**
  - Nếu biến `ESMS_SANDBOX="1"` vô tình bị đặt trên Production, dòng 101 ghi `[sandbox] OTP ${phone}: ${code}` và dòng 126 ghi `[sandbox] ALERT ${phone}: ${text}` (chứa SĐT, tên, vị trí GPS) thẳng ra nhật ký Worker — trái với cam kết ở `05-Security-And-Supabase.md` (`"Nhật ký máy chủ không ghi số điện thoại hay nội dung"`).
  - Ngoài ra, dù `SAFETY_ALERT = false` đã ẩn tính năng ở frontend, endpoint `op: "safety-alert"` vẫn nhận lệnh từ bất kỳ tài khoản nào đã đăng nhập (cho phép ghi vào `inbox` dạng `report` và kích hoạt `sendAlertSms` tới bất kỳ SĐT nào tới 3 lần/giờ nếu đã đặt khóa eSMS).
- **Đáng lẽ phải thế nào:** Bỏ in `${phone}`, `${code}`, `${text}` ra `console.log` (hoặc chỉ in trạng thái sandbox không kèm PII), và khóa cứng `op: "safety-alert"` ở backend bằng cùng cờ `SAFETY_ALERT` cho tới khi tính năng chính thức mở lại.
- **Mức độ:** Vừa
- **Tệp và dòng nghi ngờ:** `apps/web/worker/index.ts` dòng 100–101, 123–126, 279–287; `apps/web/worker/site.ts` dòng 564–576.

### Lỗi 5 — Người lạ mở đường dẫn lượt đặt sân của người khác (`/dat-san/?id=...`) thấy giao diện hỏng `Tổng tiền sân 0đ` thay vì báo không tìm thấy
- **Các bước làm lại:**
  1. Tài khoản B đặt sân ở `San Test Bao Mat A` → được đường dẫn `http://localhost:8788/dat-san/?id=b-ff10b338c0c34658`.
  2. Đăng nhập tài khoản người lạ C, mở thẳng đường dẫn trên.
- **Thấy gì:** Không lộ tên, SĐT hay mã chuyển khoản `SCBF11E` của B (an toàn về PII), nhưng trang vẫn tìm thấy bản ghi đã che thông tin trong `s.bookings` (có `total: 0, payCode: "", userId: null`) nên hiển thị thẻ đặt sân với `Tổng tiền sân 0đ` và ô `Mã đặt sân` trống rỗng. (Đồng thời bản ghi che trong `snap.bookings` vẫn giữ nguyên `id` thật của lượt đặt người khác.)
- **Đáng lẽ phải thế nào:** `BookingDetail` chỉ hiển thị lượt đặt khi đó là của chính người đang đăng nhập (`b.userId === me?.id`) hoặc của chủ sân (`v.ownerId === me?.id`), ngược lại hiện `"Không tìm thấy lượt đặt"`. Ở server `snapshot()`, có thể thay `id` của các lượt đặt người khác bằng chuỗi giả/ẩn để không lộ mã đặt sân nội bộ.
- **Mức độ:** Nhẹ
- **Tệp và dòng nghi ngờ:** `apps/web/src/components/app/BookingDetail.tsx` dòng 28–35; `apps/web/worker/site.ts` dòng 322.

### Lỗi 6 — Trang đăng sân của chủ sân (`/quan-ly/san/moi/`) không cho nhập số điện thoại máy bàn (`028...`)
- **Các bước làm lại:**
  1. Chủ sân mở `/quan-ly/san/moi/`, ở Bước 1 nhập số máy bàn hợp lệ `028 3811 2233` hoặc `02838112233` vào ô Số điện thoại rồi bấm Tiếp tục.
- **Thấy gì:** Form báo lỗi `"Số điện thoại chưa đúng, ví dụ 0903 214 615."` và không cho đi tiếp, dù trên trang hiện có nhiều sân thật dùng số máy bàn (`028`, `024`, `0251`).
- **Đáng lẽ phải thế nào:** Cho phép chủ sân nhập cả số di động và số máy bàn Việt Nam ở ô liên hệ sân (chỉ riêng số Zalo mới yêu cầu số di động).
- **Mức độ:** Nhẹ
- **Tệp và dòng nghi ngờ:** `apps/web/src/app/(app)/quan-ly/san/moi/page.tsx` dòng 75 (dùng `normalizePhone` chỉ nhận di động).

### Lưu ý bổ sung (nhẹ, không chặn Production)
- **Security headers trên `/api/*`:** `apps/web/public/_headers` có đủ `Strict-Transport-Security`, `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, `Content-Security-Policy` và `/admin/*` `X-Robots-Tag: noindex, nofollow` cho trang tĩnh, còn phản hồi `/api/*` hiện đặt `cache-control: no-store` và `x-content-type-options: nosniff` (`worker/index.ts` dòng 56). Có thể bổ sung thêm `Strict-Transport-Security` trên phản hồi API nếu muốn đồng bộ toàn bộ domain.
- **Nhắc rõ giới hạn kích thước ảnh ở UI:** Giao diện tải ảnh ghi tối đa `15 MB` (do trình duyệt tự nén qua canvas trước khi gửi lên `/api/img` vốn giới hạn `1,5 MB`). Điều này giúp trải nghiệm tốt, chỉ cần chạy lại bài test gọi thẳng `POST /api/img` (unauth `401`, giả đuôi `415`, > 1,5 MB `413`) trên một máy chạy được terminal trước khi bấm nút deploy cuối.

---

## 3. Tóm tắt đối chiếu mã nguồn cho các mục chưa chạy được API thô (1.2, 1.3, 1.4, 1.6, 1.7)

*Lưu ý: Phần dưới đây là kết quả đọc mã nguồn để hỗ trợ đánh giá rủi ro; các mục chưa tự chạy thực tế vẫn giữ nguyên trạng thái **Chưa thử được** trong bảng mục 1.*

- **1.2 & 1.3 (`worker/site.ts`):**
  - `snapshot()` dòng 312–315: chỉ trả `messages`/`polls` cho `chats` mà `memberIds.includes(me)`; không trả `match_id <> ''` cho `look` của người ngoài.
  - `snapshot()` dòng 327–330: `support` luôn khóa theo `u.id` nếu đã đăng nhập (bỏ qua tham số `thread` người dùng gửi lên), và với khách chỉ nhận `guestThread(thread)` bắt đầu bằng `sup-` (không đọc được `u-...` của tài khoản).
  - `snapshot()` dòng 322: lượt đặt của người khác bị xóa sạch `guestName`, `guestPhone`, `payCode`, `userId`, `total`, `deposit`.
  - Các lệnh ghi (`cancel-match`, `kick`, `transfer-host`, `invite`, `set-prices`, `owner-add`, `confirm-booking`, `cancel-booking`, `paid`, `send`, `poll`, `vote`, `close-poll`) đều kiểm tra quyền chủ sở hữu / thành viên nhóm chat ở server trước khi sửa dữ liệu (ngoại trừ `rsvp` vào kèo `private` đã nêu ở **Lỗi #1**).
- **1.4 (`worker/index.ts` dòng 308–316):** Kiểm tra phiên đăng nhập (`401`) trước khi đọc body, giới hạn 40 ảnh/giờ/người (`429`), chặn `content-length` và `bytes.length > 1.5 MB` (`413`), và kiểm tra 3–12 byte đầu (magic bytes JPG/PNG/WEBP, trả `415`) chứ không tin phần mở rộng hay header `Content-Type`.
- **1.6 (`worker/site.ts` dòng 476):** `change-password` chạy `DELETE FROM sessions WHERE user=? AND token<>?`, thu hồi mọi phiên ở trình duyệt khác và giữ lại phiên hiện tại.
- **1.7 (`20261225000000_app_store.sql`, `sync.ts`, `notify.ts`):**
  - Không tìm thấy cách nào để khóa công khai (`anon`) đọc hay ghi dữ liệu trên Supabase: schema `app` không nằm trong `public`, toàn bộ 13 bảng bật RLS không policy và đã `revoke all` mọi quyền; `public.sync_apply` chỉ `grant execute ... to service_role`, dùng `set search_path = ''`, danh sách bảng cố định (`case when t in (...)`) và tham số hóa `$1` nên không bị SQL injection; không trả về dữ liệu dòng nào.
  - `sync.ts` tách riêng `salt`, `hash`, `recovery_hash` sang `app.user_secrets` và chỉ ghi log mã trạng thái HTTP khi lỗi (`sync.failed`).
  - `notify.ts` chỉ gửi 4 chuỗi thông báo tĩnh sang Telegram kèm đường dẫn `/admin/`, tuyệt đối không đính kèm tên, SĐT hay nội dung tin nhắn khách.

XONG
