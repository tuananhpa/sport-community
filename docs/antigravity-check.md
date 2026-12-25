# Việc cho Antigravity: kiểm tra toàn bộ Sport Community

Đọc `AGENTS.md` và `obsidian-vault/00-Home.md` đến `04` trước.

## Giới hạn
- Chỉ kiểm tra và viết báo cáo. **Không sửa code, không commit, không push, không deploy.**
- Chỉ dùng `http://localhost:8788`. Không tạo tài khoản, kèo hay tin nhắn trên trang thật.
- Không gọi điện, không đoán số điện thoại, không thêm sân hay kèo giả vào dữ liệu dự án.
- Không in nội dung `.dev.vars` và `.env.local` ra báo cáo.

## 1. Lệnh
Trong `apps/web`: `npm test`, `npx tsc --noEmit`. Bản thử đang chạy sẵn ở `http://localhost:8788` với dữ liệu trống, đừng tắt. Từ thư mục gốc chạy một lần:
```powershell
$env:ADMIN_KEY='local-only-admin-test-key-8788-aaaa'; node tools/e2e-local.mjs http://localhost:8788
```
Mã trên chỉ dùng cho bản thử này, cũng là mã vào trang `/admin/`. Nếu báo đăng ký quá nhiều thì ghi lại, đừng chạy lại liên tục.

## 2. Mở trình duyệt, thử ở 390×844 và 1440×900
1. Trang chủ: phim 3D, hai nút Tìm sân và Tìm kèo, bảy môn, bốn sân giới thiệu, câu hay hỏi, chân trang.
2. Tìm sân: tìm không dấu ("binh thanh"), lọc môn, lọc khu vực, Xem thêm sân, bản đồ, Gần tôi.
3. Trang một sân (thử 10 sân, đủ 7 môn và 3 tỉnh): ảnh đúng là sân, địa chỉ, gọi, Zalo, chỉ đường, giờ mở cửa.
4. Đăng ký, lưu mã khôi phục, đăng xuất, đăng nhập, quên mật khẩu bằng mã, đổi mật khẩu.
5. Hồ sơ của tôi: chọn môn, vị trí, tối đa 3 khu vực, ẩn hoặc hiện số điện thoại.
6. Mở kèo bằng tài khoản A. Dùng cửa sổ ẩn danh cho tài khoản B: tìm kèo, vào kèo, thấy số chủ kèo sau khi vào (trước đó không thấy), chat nhóm, bình chọn, hủy tham gia.
7. A: mời ra, chuyển chủ kèo, hủy cả kèo. Thử hàng chờ khi kèo đầy, và lần vào thứ tư trong ngày.
8. Lịch của tôi (tuần, tháng), thông báo, tìm người chơi, mời người chơi.
9. Chủ sân: thêm sân, đợi duyệt, nhập giá, xem lịch, nhận đặt sân. Admin: duyệt sân, sửa sân, trả lời Liên hệ.
10. Chia tiền đang tạm đóng (đúng như vậy). Hỏi đáp, Liên hệ, Quyền riêng tư, Điều khoản, trang 404.

Ở mỗi trang xem thêm: chữ bị cắt, tràn ngang, nút bấm không ăn, lỗi đỏ trong console, câu chữ trái với `AGENTS.md` mục 1.

## 3. Báo cáo
Ghi vào `docs/antigravity-report.md`:
- Bảng kết quả từng mục ở trên: Đạt, Lỗi, hoặc Chưa thử được (kèm lý do). Không ghi Đạt cho thứ chưa mở ra xem.
- Mỗi lỗi: trang, các bước làm lại, thấy gì, đáng lẽ phải thế nào, mức độ (nặng, vừa, nhẹ), tệp nghi ngờ.
- Dòng cuối cùng của tệp ghi đúng chữ: `XONG`
