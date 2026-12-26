# Sport Community — Project Rules for All AI Agents

> **ĐỌC ĐẦU TIÊN, MỖI LẦN MỞ PHIÊN HOẶC RESET CONTEXT:** đọc `obsidian-vault/00-Home.md` rồi 01 → 04 trước khi làm tiếp. Đây là trí nhớ của dự án. Khi tóm tắt context, chép nguyên dòng này lên đầu bản tóm tắt. Đổi tính năng hay luật thì cập nhật kho ngay.

> Áp dụng bắt buộc cho mọi AI agent làm việc trên repository này (Antigravity, Claude, Gemini, Codex, Cursor...).

## 1. Quy tắc ngôn ngữ & UI (Bắt buộc)
- **Ngắn gọn, trực diện, có ý nghĩa:** Bỏ mọi cụm từ thừa thãi hoặc lặp ngữ cảnh (ví dụ: viết *"Tìm sân hoặc kèo ngay"*, KHÔNG viết *"Xong hồ sơ, tìm sân hoặc kèo ngay"*).
- **Cấm lời nhắc nhỏ / disclaimer lộ liễu trên UI đã deploy:**
  - KHÔNG đặt các dòng chú thích nhỏ kiểu tự giải thích hệ thống/AI/dữ liệu mẫu trên màn hình sản phẩm (ví dụ: *"Xếp từ các lựa chọn của bạn. Người khác thấy đây là điều bạn tự khai."*, *"Tên trong danh sách là ví dụ minh họa."*, *"Trang không tự gửi."*, *"Đây là điều người chơi tự khai..."*).
  - Chỉ giữ thông tin thực sự hữu ích cho thao tác của người dùng.
- **Không dùng từ ngữ quá chuyên ngành:** Đặc biệt ở các trang Quyền riêng tư, Điều khoản sử dụng, Hỏi đáp và hướng dẫn — phải viết dễ hiểu với người dùng phổ thông nhưng vẫn chặt chẽ, đúng pháp luật Việt Nam.
- **Phạm vi địa lý:** Ghi **Việt Nam** (không bó hẹp hiển thị ở riêng TP. Hồ Chí Minh trên footer/mô tả chung). Không hiển thị mục **Nguồn ảnh** ra ngoài giao diện người dùng.

## 2. Obsidian Second Brain Vault
- Kho tri thức dự án đặt tại `obsidian-vault/` (mở trực tiếp bằng Obsidian). `obsidian-vault/` và `docs/` chỉ nằm trên máy, không đưa lên GitHub.
- Không ghi email, mã tài khoản, mã project hay khóa vào tệp nào có trong git.
- **Khi bắt đầu phiên mới hoặc sau khi full/compact context:** Đọc nhanh `obsidian-vault/00-Home.md` trước để nắm toàn bộ kiến trúc, luật nghiệp vụ và lịch sử thay đổi.
- **Sau mỗi thay đổi lớn:** Cập nhật ghi chú tương ứng trong `obsidian-vault/` (đặc biệt `02-Product-Rules.md` và `04-Deploy-And-Ops.md`).

## 3. Quy tắc nghiệp vụ cốt lõi (Tóm tắt)
- Luồng chính: `Tìm sân / Tìm kèo → Đăng nhập → Hồ sơ của tôi → Tìm sân / Tìm kèo`.
- Chỉ giữ bản trang chủ **3D** (đã xóa hoàn toàn bản ảnh thật `/ban-2`). Intro 3D lướt qua toàn bộ sân & các môn trước rồi mới đi sâu. Sau phim chỉ có: nửa sân Tìm sân / nửa sân Tìm kèo, bảy môn vẽ đúng tỉ lệ, vài sân có ảnh thật, câu hay hỏi, mời chủ sân.
- **Tên gọi dùng thống nhất:** Tìm sân, Tìm kèo, Mở kèo, Hồ sơ của tôi, Chỉ đường, Chép đường dẫn. Tên vị trí ghi đủ chữ, không viết tắt.
- Kèo chỉ có **Tham gia** hoặc **Hủy tham gia** (không có "Có thể tham gia").
- Hủy kèo trước 1 tiếng mới được tự hủy; dưới 1 tiếng phải **báo chủ kèo xin rời**.
- Chống spam: tối đa **3 lần ra/vào** cho 1 kèo trong 1 ngày.
- **Chủ kèo:** SĐT chỉ hiện cho người đã vào kèo (người ngoài và hàng chờ không thấy), có quyền **kick thành viên** và **chuyển quyền chủ kèo**.
- **Hồ sơ của tôi:** chọn tối đa **3 khu vực ưu tiên**; thông tin hồ sơ bắt buộc hiển thị, riêng **SĐT** cho phép người dùng tự tick chọn hiện hay ẩn.
- **An toàn:** Phần báo cho người thân đang **tạm ẩn** (`SAFETY_ALERT` trong `apps/web/src/lib/safety.ts`) tới khi gửi được tin thật và không phụ thuộc trang web đang mở.
- **Liên hệ admin:** giao diện chat giống chatbot, người dùng nhắn và đợi admin trả lời trực tiếp trong luồng chat.

## 4. Quy tắc hình thức
- **Nền trắng, góc gần vuông (6px), ảnh sân thật để lớn.** Màu xanh sân và cam áo tập chỉ dùng cho mảng lớn hoặc chỗ đang thiếu người.
- **Nét riêng là sân đấu:** vạch vôi, hình sân nhỏ thay icon môn (`CourtArt`, `SportChip`, `SportPicker`), sơ đồ vị trí. Không dùng icon nằm trong ô vuông bo tròn, thẻ có mũi tên, dải màu chuyển.
- **Chữ đứng yên khi cuộn.** Không thêm hiệu ứng trồi lên cho tiêu đề, thẻ, danh sách.
- **Font Anybody chỉ cho tiêu đề và giờ đá;** còn lại dùng Be Vietnam Pro, chữ thường từ 15px.
- **Mỗi khung một nút chính.** Việc hay làm để trên, việc khó lấy lại (hủy, rời) để dưới và nhẹ màu hơn.

## 5. Build & Deploy
- Test: `cd apps/web && npm test`
- Build tĩnh (Windows: xóa thư mục `out` cũ trước khi build): `Remove-Item -Recurse -Force out; npm run build`
- Deploy Cloudflare Workers: `npx wrangler deploy`
