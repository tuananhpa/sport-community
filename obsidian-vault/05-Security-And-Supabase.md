# Bảo mật và Supabase

Liên kết: [[00-Home]] · [[01-Architecture]] · [[04-Deploy-And-Ops]]

## Đường đi của dữ liệu
Trình duyệt → Worker (`/api/*`) → `Site` (SQLite trong Durable Object) → Supabase.
- Trình duyệt **không bao giờ** nói chuyện với Supabase. Không đưa khóa Supabase nào, kể cả khóa công khai, vào `apps/web/src`.
- `Site` vẫn xử lý mọi việc trực tiếp vì nó làm từng việc một, không thể đặt trùng giờ. Supabase giữ bản dữ liệu đầy đủ, trễ vài giây.
- Gửi khi có người mở trang mà còn mục đang chờ, hoặc theo lịch 3 ngày. Mỗi thay đổi được trigger SQLite ghi vào bảng `outbox`, rồi `worker/sync.ts` gửi đi. Supabase lỗi thì để lại, 5 phút sau gửi tiếp.
- Không gửi sang Supabase: phiên đăng nhập, tệp ảnh, `rsvp_log`.

## Ảnh
- Ảnh chứa ở Cloudinary, thư mục `sport-community/`, nhưng trình duyệt chỉ thấy `/api/img/c/<version>/<đường dẫn>` (ảnh lớn) và `/api/img/s/...` (ảnh nhỏ). Worker đi lấy ảnh (`worker/cloudinary.ts`).
- Chỉ xin được ảnh trong thư mục của mình và đúng hai cỡ, nên không ai xem ảnh khác hay làm tăng phí được.
- Dữ liệu sân, Supabase và mã nguồn đều lưu đường dẫn `/api/img/...`. Không ghi địa chỉ `res.cloudinary.com` vào `crawled-venues.json` (có bài kiểm tra chặn).
- Mỗi ảnh là một lượt gọi Worker; gói miễn phí có 100.000 lượt mỗi ngày. Trình duyệt giữ ảnh một năm nên người quay lại không tốn thêm.
- Bản thử trên máy muốn có ảnh thì thêm `--var CLOUDINARY_CLOUD_NAME:<tên>` khi chạy `wrangler dev`.

## Bảng và RLS (`supabase/migrations/20261225000000_app_store.sql`)
- Project `fzjufpoouopqqdwaweqh`. **Đã chạy trên Supabase thật ngày 25/12/2026**, thử bằng khóa công khai: không thấy bảng nào, không gọi được hàm nào. Cảnh báo "RLS bật mà không có policy" là cố ý.
- Xem dữ liệu trên Supabase: Table Editor mở sẵn `public` nên trông như trống, đổi ô **schema** sang `app`. Chỉ xem, không sửa ở đây: trang không đọc ngược từ Supabase.
- 13 bảng nằm trong schema `app`, không phải `public`, nên API công khai của Supabase không nhìn thấy.
- RLS bật ở mọi bảng, không có policy nào, và mọi quyền của `anon`, `authenticated`, `service_role` bị thu lại.
- Cửa duy nhất là hàm `public.sync_apply`, chỉ `service_role` gọi được, chỉ ghi, không đọc ra được.
- Mật khẩu đã băm và mã khôi phục nằm riêng ở `app.user_secrets`.
- Bảng hay hàm mới trong `public` mặc định đóng. Thêm bảng ở Site thì thêm vào `TABLES` (`sync.ts`) và một migration mới.

## Ai thấy gì
- Số điện thoại: chính chủ, admin, người đã vào kèo (thấy số chủ kèo), chủ sân (thấy số người đặt sân mình), hoặc khi người đó tự bật.
- Lượt đặt của người khác chỉ cho biết giờ đã kín.
- Telegram chỉ báo "có sân mới", "có tin nhắn mới" kèm đường dẫn admin. Không gửi tên, số hay nội dung.
- Nhật ký máy chủ không ghi số điện thoại hay nội dung.

## Khóa (đặt bằng `npx wrangler secret put TÊN` trong `apps/web`)
| Tên | Để làm gì |
| --- | --- |
| `ADMIN_KEY` | Mở trang admin, ít nhất 20 ký tự. Ngắn hơn thì trang admin vẫn đóng |
| `SUPABASE_SECRET_KEY` | Đồng bộ dữ liệu. `SUPABASE_URL` không bí mật, để trong `wrangler.jsonc` |
| `TELEGRAM_API`, `TELEGRAM_CHAT_ID` | Bot `Sport_Community_bot` báo cho admin. Phải nhắn `/start` cho bot trước mới có chat id |
| `RESEND_API_KEY`, `MAIL_FROM` | Gửi email trả lời khách để lại email. Cần tên miền riêng đã xác minh ở Resend; `workers.dev` không dùng được |

Thiếu khóa nào thì phần đó tự tắt, trang vẫn chạy.

## Lịch 3 ngày
`wrangler.jsonc` có `crons = ["0 0 */3 * *"]` (7 giờ sáng giờ Việt Nam). Mỗi lần chạy gửi nốt phần chưa đồng bộ và gọi Supabase một lần để project miễn phí không bị tạm dừng.

## Lỗi đã vá ngày 25/12/2026
- Người chưa đăng nhập tải được ảnh lên Cloudinary. Giờ phải đăng nhập, tối đa 40 ảnh một giờ.
- Xóa tài khoản còn sót tin nhắn hỗ trợ và số điện thoại.
- Đổi mật khẩu không đăng xuất thiết bị khác.
- Thiếu các header bảo vệ trình duyệt (`apps/web/public/_headers`). Thêm dịch vụ ngoài thì nhớ mở trong Content-Security-Policy.
- Giới hạn dung lượng mỗi yêu cầu 100 KB.
- Xóa tài khoản còn sót tên và tin nhắn trong nhóm chat, thông báo của người khác, báo cáo. Giờ `forget()` (`worker/site.ts`) xóa tin nhắn, bình chọn, thay tên bằng "Một người chơi"; sân chưa duyệt bị xóa theo, sân đã đăng thì giữ nhưng gỡ số cá nhân. Thêm chỗ nào ghi tên người chơi vào chữ thì sửa cả `forget()`.
- Mã lượt đặt của người khác được che; mở đường dẫn đó thì báo không tìm thấy.
- `safety-alert` khóa ở cả máy chủ theo cờ `SAFETY_ALERT`.
- Kèo riêng: ai có đường dẫn đều vào được (cố ý), nên lựa chọn đổi tên thành "Ai có đường dẫn".
- Ảnh hỏng trên Chrome mới vì máy chủ chưa cho qua `image/jxl`. Đổi phần ảnh thì phải thử bằng trình duyệt mới nhất, không chỉ bằng `curl`.

## Còn lại
1. Resend cần khóa và tên miền riêng.
2. Kho GitHub còn công khai (25/12/2026), nên chuyển sang riêng tư.
3. So số dòng hai bên thỉnh thoảng. Ngày 25/12/2026 khớp: 2 người dùng, 426 sân.
