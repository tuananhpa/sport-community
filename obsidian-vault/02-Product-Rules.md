# Luật nghiệp vụ sản phẩm

Liên kết: [[00-Home]] · [[01-Architecture]] · [[03-Copywriting-And-AI-Rules]]

## 1. Luồng vào app & Quên mật khẩu
- **Xem tự do:** Các trang `/san/`, `/keo/`, `/nguoi-choi/` mở trực tiếp không chặn đăng nhập (`startFlowHref` chỉ chuyển hướng `/dang-nhap/` khi người dùng thực hiện hành động cần tài khoản như vào kèo, mở kèo `/keo/tao/`, đặt sân `/dat-san/`, xem lịch `/lich-cua-toi/`, nhóm chat `/nhom/`).
- **Quên mật khẩu tự phục vụ:** Khi đăng ký hoặc tạo mới trong `/tai-khoan/`, hệ thống cấp **mã khôi phục 8 ký tự** (`XXXX-XXXX`, lưu dạng SHA-256 trên server). Người dùng tự đặt lại mật khẩu ngay tại `/dang-nhap/` (chống brute-force theo IP & SĐT, tự xoay mã khôi phục mới và thu hồi phiên cũ sau khi đổi). Trường hợp chưa lưu mã mới cần nhắn admin.
- **Sắp xếp giá sân:** Chỉ hiển thị bộ lọc **Rẻ nhất** khi danh sách sân có sân đã công khai giá thật.

## 2. Kèo & Quyền chủ kèo
- **Trạng thái tham gia:** Chỉ có **Tham gia** (hoặc vào hàng chờ nếu đầy) và **Hủy tham gia**. Đã bỏ hoàn toàn **Có thể tham gia**.
- **Hủy kèo trước 1 tiếng:** Thành viên chỉ được tự hủy khi còn **≥ 60 phút** trước giờ chơi. Dưới 1 tiếng, nút đổi thành **Báo chủ kèo xin rời** (gửi yêu cầu tới chủ kèo & nhóm chat).
- **Chống spam:** Mỗi người tối đa **3 lần ra/vào** cho cùng 1 kèo trong 1 ngày (kiểm soát ở server qua bảng `rsvp_log`).
- **Quyền chủ kèo:**
  - **Bắt buộc công khai SĐT** trong chi tiết kèo để thành viên liên hệ.
  - Có quyền **Kick** thành viên khỏi kèo & nhóm chat.
  - Có quyền **Chuyển quyền chủ kèo** cho thành viên khác đang tham gia.

## 3. Hồ sơ cá nhân & Danh sách người chơi
- Mỗi người chọn tối đa **3 khu vực ưu tiên** (`areas: string[]`) để chủ kèo dễ tìm thấy.
- Tên, khu vực, trình độ, vị trí, điểm mạnh là **bắt buộc hiển thị** khi đã có hồ sơ.
- **Số điện thoại:** có checkbox riêng để người chơi chọn hiển thị hay ẩn trên hồ sơ (`showPhone`).
- Trang giới thiệu hiển thị **danh sách người chơi phẳng**, không xếp hạng 1–5.

## 4. Đi chơi an toàn (GPS ngầm)
- Khi đã lưu SĐT người thân và đang tham gia kèo, trình theo dõi `SafetyMonitor` chạy ngầm bằng `navigator.geolocation.watchPosition`.
- Phát hiện bất thường (rời xa khu vực sân > 2.5 km sau khi đã tới, nhảy tọa độ bất thường > 1.5 km trong < 30 giây, hoặc mất tín hiệu GPS kéo dài) → tự động gọi API `safety-alert` gửi SMS kèm tọa độ Google Maps tới SĐT người thân.

## 5. Lịch của tôi
- Hiển thị dạng **quyển lịch tháng** (T2–CN), tô màu theo môn / loại sự kiện.
- Bấm vào ngày hoặc sự kiện hiện ngay chi tiết kèo, địa điểm, SĐT chủ kèo và **vị trí của bạn**.

## 6. Sân & Liên hệ Admin
- Sân chưa có giá và/hoặc chưa có SĐT hiển thị **in đậm**, luôn kèm vị trí sân + bản đồ Google Maps.
- Trang **Liên hệ admin** (`/lien-he/`) hoạt động như **khung chat**: người dùng nhắn và nhận phản hồi trực tiếp từ admin trong cùng hội thoại.
