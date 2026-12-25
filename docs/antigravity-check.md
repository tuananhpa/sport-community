# Việc cho Antigravity: test trước khi lên Production

Bạn là người kiểm thử. Đọc `AGENTS.md` và `obsidian-vault/00-Home.md` đến `04` trước.

## Giới hạn
- Chỉ kiểm tra và viết báo cáo. **Không sửa code, không commit, không push, không deploy.**
- Chỉ dùng `http://localhost:8788` (dữ liệu trống, đang chạy sẵn, đừng tắt). Không thử gì trên trang thật, Supabase thật hay bot Telegram thật.
- **Không mở `.dev.vars`, `.env.local`**, không in khóa nào ra báo cáo.
- Mã admin của bản thử: `local-only-admin-test-key-8788-aaaa`. Mỗi giờ chỉ đăng ký được 20 tài khoản, dùng tối đa 8.

## 1. Lộ thông tin khách hàng (quan trọng nhất)
Tạo A (chủ kèo), B (vào kèo), C (người lạ). Xem phần trả về của `/api/app` trong tab Network, không chỉ nhìn màn hình.
1. C và khách chưa đăng nhập có thấy số điện thoại của A, B ở bất cứ đâu không? Thử cả khi mở thẳng đường dẫn kèo riêng.
2. C có đọc được tin nhắn nhóm, tin nhắn hỗ trợ, lượt đặt sân (tên, số, mã chuyển khoản) của người khác không? Thử đổi `id`, `look`, `thread` trong yêu cầu.
3. C có sửa, hủy, xóa được kèo, lượt đặt, sân, giá của người khác không?
4. Tải ảnh qua `/api/img` khi chưa đăng nhập, ảnh giả đuôi, ảnh quá 1,5 MB.
5. B xóa tài khoản: vào `/admin/` xem còn sót tên, số, tin nhắn của B không.
6. Đổi mật khẩu ở một trình duyệt thì trình duyệt kia có bị đăng xuất không.
7. Đọc `supabase/migrations/20261225000000_app_store.sql`, `apps/web/worker/sync.ts`, `apps/web/worker/notify.ts`, `apps/web/public/_headers`: tìm cách nào để người dùng khóa công khai (`anon`) đọc hoặc ghi được dữ liệu, hoặc để thông tin khách lọt sang Telegram, nhật ký máy chủ.

8. Ảnh: không trang nào, không câu trả lời nào của máy chủ được có chữ `cloudinary`. Thử sửa `/api/img/c/...` để lấy ảnh ngoài thư mục hoặc cỡ khác.

## 2. Chủ sân tự sửa giá (mới)
`/quan-ly/san/`, nút Nhập giá hoặc Sửa giá, ở 390×844 và 1440×900: giờ mở cửa, thêm và bỏ khung giờ, trùng giờ, ngoài giờ mở cửa, giá quá thấp, thiếu ảnh bảng giá, bỏ hết giá, tải lại trang. Trang sân và lượt đặt mới phải theo giá mới, lượt đặt cũ giữ giá cũ.

## 3. Các luồng chính còn chạy
Trang chủ 3D, tìm sân, bản đồ, đăng ký, đăng nhập, quên mật khẩu, mở kèo, vào kèo, chat, đặt sân, chủ sân xác nhận, admin duyệt sân. Xem console có lỗi đỏ, nhất là lỗi "Content Security Policy".

## 4. Báo cáo
Ghi đè `docs/antigravity-report.md`:
- Bảng kết quả từng mục: Đạt, Lỗi, hoặc Chưa thử được (kèm lý do). Không ghi Đạt cho thứ chưa tự thử.
- Mỗi lỗi: các bước làm lại, thấy gì, đáng lẽ thế nào, mức độ (nặng, vừa, nhẹ), tệp và dòng nghi ngờ.
- Dòng cuối cùng của tệp ghi đúng chữ: `XONG`
