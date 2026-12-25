# Luật nghiệp vụ sản phẩm

Liên kết: [[00-Home]] · [[01-Architecture]] · [[03-Copywriting-And-AI-Rules]]

## 1. Luồng vào app & Quên mật khẩu
- **Xem tự do:** Các trang `/san/`, `/keo/`, `/nguoi-choi/` mở trực tiếp không chặn đăng nhập (`startFlowHref` chỉ chuyển hướng `/dang-nhap/` khi người dùng thực hiện hành động cần tài khoản như vào kèo, mở kèo `/keo/tao/`, đặt sân `/dat-san/`, xem lịch `/lich-cua-toi/`, nhóm chat `/nhom/`).
- **Nhắc làm hồ sơ:** Đã bỏ thanh 4 bước. Người đã đăng nhập mà chưa có hồ sơ thấy một dòng nhắc ở Tìm sân, Tìm kèo, Tìm người chơi; có hồ sơ rồi thì không thấy gì.
- **Quên mật khẩu tự phục vụ:** Khi đăng ký hoặc tạo mới trong `/tai-khoan/`, hệ thống cấp **mã khôi phục 8 ký tự** (`XXXX-XXXX`, lưu dạng SHA-256 trên server). Người dùng tự đặt lại mật khẩu ngay tại `/dang-nhap/` (chống brute-force theo IP & SĐT, tự xoay mã khôi phục mới và thu hồi phiên cũ sau khi đổi). Trường hợp chưa lưu mã mới cần nhắn admin.
- **Sắp xếp giá sân:** Chỉ hiển thị bộ lọc **Rẻ nhất** khi danh sách sân có sân đã công khai giá thật.

## 2. Kèo & Quyền chủ kèo
- **Trạng thái tham gia:** Chỉ có **Tham gia** (hoặc vào hàng chờ nếu đầy) và **Hủy tham gia**. Đã bỏ hoàn toàn **Có thể tham gia**.
- **Hủy kèo trước 1 tiếng:** Thành viên chỉ được tự hủy khi còn **≥ 60 phút** trước giờ chơi. Dưới 1 tiếng, nút đổi thành **Báo chủ kèo xin rời** (gửi yêu cầu tới chủ kèo & nhóm chat).
- **Kèo đã chơi xong:** không ai vào, nhận lời hay xếp chỗ được nữa.
- **Chống spam:** Mỗi người tối đa **3 lần ra/vào** cho cùng 1 kèo trong 1 ngày (kiểm soát ở server qua bảng `rsvp_log`).
- **Quyền chủ kèo:**
  - **SĐT chủ kèo** chỉ hiện cho người đã vào kèo. Máy chủ không gửi số cho người ngoài, người chưa đăng nhập và hàng chờ. Trang Mở kèo báo trước điều này.
  - Có quyền **Mời ra** (thao tác `kick`) thành viên khỏi kèo & nhóm chat.
  - Có quyền **Chuyển quyền chủ kèo** cho thành viên khác đang tham gia.

- **Trang Tìm kèo khi trống:** chỉ có một câu, nút Mở kèo và Xem sân gần bạn; bộ lọc hiện khi đã có kèo.
- **Mở kèo:** chọn môn, gõ tên sân hoặc quận để tìm sân. Không tự chọn sẵn sân nào.

## 3. Hồ sơ của tôi & Danh sách người chơi
- Mỗi người chọn tối đa **3 khu vực ưu tiên** (`areas: string[]`) để chủ kèo dễ tìm thấy.
- Tên, khu vực, trình độ, vị trí, điểm mạnh là **bắt buộc hiển thị** khi đã có hồ sơ.
- **Số điện thoại:** có checkbox riêng để người chơi chọn hiển thị hay ẩn trên hồ sơ (`showPhone`).
- Danh sách người chơi là **danh sách phẳng**, không xếp hạng 1–5. Người chơi đúng vị trí hiện trước, còn lại nằm dưới mục "Chơi vị trí khác". Trang chủ không còn danh sách mẫu.
- Đăng ký xong chưa có khu vực nào; người chơi tự chọn (trước đây máy chủ tự ghi Quận 3).

## 4. Đi chơi an toàn (GPS ngầm)
- **Đang tạm ẩn** bằng `SAFETY_ALERT = false` (`src/lib/safety.ts`): theo dõi chạy trong trang web nên dừng khi khóa màn hình, và chưa chắc gửi được SMS. Trước khi bật lại: gửi thử một tin thật, chỉ báo "đã nhắn" khi SMS gửi được, và ghi lại vào trang Quyền riêng tư.
- Khi đã lưu SĐT người thân và đang tham gia kèo, trình theo dõi `SafetyMonitor` chạy ngầm bằng `navigator.geolocation.watchPosition`.
- Phát hiện bất thường (rời xa khu vực sân > 2.5 km sau khi đã tới, nhảy tọa độ bất thường > 1.5 km trong < 30 giây, hoặc mất tín hiệu GPS kéo dài) → tự động gọi API `safety-alert` gửi SMS kèm tọa độ Google Maps tới SĐT người thân.

## 5. Lịch của tôi
- Hiển thị dạng **quyển lịch tháng** (T2–CN), tô màu theo môn / loại sự kiện.
- Bấm vào ngày hoặc sự kiện hiện ngay chi tiết kèo, địa điểm, SĐT chủ kèo và **vị trí của bạn**.

## 6. Sân & Liên hệ Admin
- **Ô tìm sân:** gõ tên sân, quận hoặc tên đường, có dấu hay không dấu đều được. Khi đang gõ thì tìm ở mọi nơi, bỏ qua khu vực và khoảng cách.
- **Danh sách sân:** hiện 12 sân mỗi lần, bấm "Xem thêm sân" để xem tiếp. Khu vực chọn ở một ô duy nhất.
- **Điều chưa biết thì không ghi:** không đoán số sân, tiện ích, giờ mở cửa, kích thước và mặt sân. Chưa rõ giờ thì mời hỏi thẳng sân. Sân mở hai buổi thì ghi cả hai, ví dụ "05:00–11:00 và 13:00–23:00".
- **Ảnh sân:** ảnh đầu phải thấy mặt sân đúng môn. Bỏ ảnh ăn uống, xe cộ, thú cưng, chân dung.
- **Giờ chưa có giá** thì không bấm đặt được, trang báo "Sân chưa có giá thứ 7, chủ nhật" hoặc "thứ 2 đến thứ 6".
- **Tọa độ khi đăng sân** phải nằm trong 60 km quanh khu vực đã chọn (cả Hà Nội, Đồng Nai).
- **Chủ sân tự sửa giờ mở cửa và giá** ở `/quan-ly/san/` (nút Sửa giá, Nhập giá), hiện ngay, không cần duyệt lại. Tên, địa chỉ, ảnh sân thì vẫn nhắn admin.
  - Khung giờ không trùng nhau, nằm trong giờ mở cửa, tròn 30 phút, giá từ 10.000đ; có giá thì phải có ảnh bảng giá. Bỏ hết khung giờ thì sân về "chưa có giá". Lượt đã đặt giữ giá cũ.
  - Luật kiểm tra nằm ở `priceListError` (`src/lib/pricing.ts`), màn hình và máy chủ dùng chung.
- **Đổi mật khẩu** thì các thiết bị khác bị đăng xuất. **Xóa tài khoản** thì tin nhắn gửi admin và số điện thoại trong báo cáo cũng mất.
- **Trang một sân:** mỗi việc một nút (gọi, Zalo, chỉ đường, rủ người chơi). Không hiện tọa độ.
- Sân chưa có giá và/hoặc chưa có SĐT hiển thị **in đậm**, luôn kèm vị trí sân + bản đồ Google Maps.
- Trang **Liên hệ admin** (`/lien-he/`) hoạt động như **khung chat**: người dùng nhắn và nhận phản hồi trực tiếp từ admin trong cùng hội thoại. Khách chưa đăng nhập chỉ mở được cuộc chat của chính máy mình.
