# Sport Community — Second Brain Index

> **LƯU VÀO ĐẦU MỌI ĐOẠN RESET CONTEXT:** hết context thì đọc lại kho này trước (00 → 04), rồi mới làm tiếp. Dòng này cũng nằm trong `CLAUDE.md`, `AGENTS.md`, `GEMINI.md`; Claude Code tự in trang này khi mở phiên (`.claude/settings.json`).

> Đọc file này đầu tiên khi mở phiên mới hoặc sau khi full context. Mở thư mục `obsidian-vault/` trực tiếp trong **Obsidian** để duyệt đồ thị liên kết.

## Bản đồ ghi chú
- [[01-Architecture]] — Stack kỹ thuật, cấu trúc thư mục, Durable Objects, API
- [[02-Product-Rules]] — Toàn bộ luật nghiệp vụ (kèo, hồ sơ, GPS an toàn, lịch, chat)
- [[03-Copywriting-And-AI-Rules]] — Quy tắc câu chữ, cấm lời nhắc nhỏ, pháp lý dễ hiểu
- [[05-Security-And-Supabase]] — Ai thấy gì, bảng và RLS trên Supabase, khóa, Telegram, Resend, lịch 3 ngày
- [[04-Deploy-And-Ops]] — Lệnh test, build tĩnh Windows, Cloudflare Workers `tuananhha1710@gmail.com`

## Đang ở đâu (25/12/2026)
- Bản mới **đã lên mạng và đã push**: version `4ec4ec1d-0206-40f6-b1e8-bd2b470a3c70`. Chi tiết ở [[04-Deploy-And-Ops]].
- 2 luật đang chạy: số chủ kèo chỉ hiện cho người đã vào kèo; phần báo người thân đang tạm ẩn.
- **Đã lên Production** (25/12/2026): vá bảo mật, chủ sân tự sửa giá, đồng bộ Supabase, lịch 3 ngày. Còn chờ khóa: `ADMIN_KEY` (đủ 20 ký tự), `TELEGRAM_API`, Resend. Xem [[05-Security-And-Supabase]].
- Việc chưa làm: gọi hỏi lại các số trong `huong-dan-sua.md`; tìm ảnh thật cho Sân Tennis Mega Ruby Khang Điền và các sân mới chỉ có 1–2 ảnh.
- AI khác kiểm tra: việc ở `docs/antigravity-check.md`, kết quả ở `docs/antigravity-report.md`.

## Tóm tắt 30 giây
- **Dữ liệu:** 426 sân thật ở TP. Hồ Chí Minh, Hà Nội, Đồng Nai.
- **Sản phẩm:** Sport Community — tìm sân thể thao & ghép kèo theo vị trí tại Việt Nam (7 môn: Bóng đá mini, Pickleball, Cầu lông, Tennis, Bóng rổ, Bóng chuyền, Bóng bàn).
- **Live URL:** https://sport-community.tuananhha1710.workers.dev
- **Luồng người dùng chính:** `Tìm sân / Tìm kèo` → `Đăng nhập` → `Hồ sơ của tôi` → `Tìm sân / Tìm kèo ngay`.
- **Trang chủ:** Chỉ dùng bản **3D** (`Film.tsx` + `scene.ts`), intro lướt toàn cảnh 7 sân thể thao trước rồi mới đi sâu.
