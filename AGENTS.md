# Sport Community — Project Rules for All AI Agents

> Áp dụng bắt buộc cho mọi AI agent làm việc trên repository này (Antigravity, Claude, Gemini, Codex, Cursor...).

## 1. Quy tắc ngôn ngữ & UI (Bắt buộc)
- **Ngắn gọn, trực diện, có ý nghĩa:** Bỏ mọi cụm từ thừa thãi hoặc lặp ngữ cảnh (ví dụ: viết *"Tìm sân hoặc kèo ngay"*, KHÔNG viết *"Xong hồ sơ, tìm sân hoặc kèo ngay"*).
- **Cấm lời nhắc nhỏ / disclaimer lộ liễu trên UI đã deploy:**
  - KHÔNG đặt các dòng chú thích nhỏ kiểu tự giải thích hệ thống/AI/dữ liệu mẫu trên màn hình sản phẩm (ví dụ: *"Xếp từ các lựa chọn của bạn. Người khác thấy đây là điều bạn tự khai."*, *"Tên trong danh sách là ví dụ minh họa."*, *"Trang không tự gửi."*, *"Đây là điều người chơi tự khai..."*).
  - Chỉ giữ thông tin thực sự hữu ích cho thao tác của người dùng.
- **Không dùng từ ngữ quá chuyên ngành:** Đặc biệt ở các trang Quyền riêng tư, Điều khoản sử dụng, Hỏi đáp và hướng dẫn — phải viết dễ hiểu với người dùng phổ thông nhưng vẫn chặt chẽ, đúng pháp luật Việt Nam.
- **Phạm vi địa lý:** Ghi **Việt Nam** (không bó hẹp hiển thị ở riêng TP. Hồ Chí Minh trên footer/mô tả chung). Không hiển thị mục **Nguồn ảnh** ra ngoài giao diện người dùng.

## 2. Obsidian Second Brain Vault
- Kho tri thức dự án đặt tại `obsidian-vault/` (mở trực tiếp bằng Obsidian).
- **Khi bắt đầu phiên mới hoặc sau khi full/compact context:** Đọc nhanh `obsidian-vault/00-Home.md` trước để nắm toàn bộ kiến trúc, luật nghiệp vụ và lịch sử thay đổi.
- **Sau mỗi thay đổi lớn:** Cập nhật ghi chú tương ứng trong `obsidian-vault/` (đặc biệt `02-Product-Rules.md` và `04-Deploy-And-Ops.md`).

## 3. Quy tắc nghiệp vụ cốt lõi (Tóm tắt)
- Luồng chính: `Tìm sân / Tìm kèo → Đăng nhập → Hồ sơ cá nhân → Tìm sân / Tìm kèo`.
- Chỉ giữ bản trang chủ **3D** (đã xóa hoàn toàn bản ảnh thật `/ban-2`). Intro 3D lướt qua toàn bộ sân & các môn trước rồi mới đi sâu.
- Kèo chỉ có **Tham gia** hoặc **Hủy tham gia** (không có "Có thể tham gia").
- Hủy kèo trước 1 tiếng mới được tự hủy; dưới 1 tiếng phải **báo chủ kèo xin rời**.
- Chống spam: tối đa **3 lần ra/vào** cho 1 kèo trong 1 ngày.
- **Chủ kèo** bắt buộc công khai SĐT, có quyền **kick thành viên** và **chuyển quyền chủ kèo**.
- **Hồ sơ cá nhân:** chọn tối đa **3 khu vực ưu tiên**; thông tin hồ sơ bắt buộc hiển thị, riêng **SĐT** cho phép người dùng tự tick chọn hiện hay ẩn.
- **An toàn:** Theo dõi GPS chạy ngầm khi đi kèo, phát hiện bất thường tự gửi cảnh báo qua SĐT người thân.
- **Liên hệ admin:** giao diện chat giống chatbot, người dùng nhắn và đợi admin trả lời trực tiếp trong luồng chat.

## 4. Build & Deploy
- Test: `cd apps/web && npm test`
- Build tĩnh (Windows: xóa thư mục `out` cũ trước khi build): `Remove-Item -Recurse -Force out; npm run build`
- Deploy Cloudflare Workers (tài khoản `tuananhha1710@gmail.com`): `npx wrangler deploy`
