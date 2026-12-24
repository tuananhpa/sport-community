# Sport Community

Next.js xuất trang tĩnh (`out/`), Cloudflare Worker (`worker/`) phục vụ trang và dữ liệu.

- `npm run dev`: xem giao diện, không có API.
- `npm run build` rồi `npx wrangler dev`: chạy cả máy chủ. Khóa thử để trong `.dev.vars`.
- `npm test`: kiểm thử. `npx wrangler deploy`: đưa lên mạng.

## Dữ liệu

`worker/site.ts` giữ toàn bộ dữ liệu dùng chung (người dùng, hồ sơ chơi, sân, kèo, lời mời, nhóm chat, đặt sân, ảnh, lời nhắn) trong Durable Object `Site`. Lần chạy đầu tiên nó chép các sân trong `src/lib/data.ts` vào, từ đó trang admin là nơi sửa.

Chưa có khóa SMS thì người dùng đăng nhập bằng số điện thoại và mật khẩu. Có khóa SMS thì đăng nhập bằng mã, ai chưa xác thực số thì chưa vào kèo được.

Cọc và chia tiền đang tắt trong `src/lib/features.ts`.

## Trang admin

`/admin/`: thêm, sửa, xóa sân, ảnh, người dùng, hồ sơ chơi, kèo, lượt đặt; đọc lời nhắn và báo cáo; trả lời hỏi đáp; sửa số Zalo, email ở trang Liên hệ.

Bật: `npx wrangler secret put ADMIN_KEY`, dán một chuỗi ngẫu nhiên từ 20 ký tự. Ai có mã này sửa được mọi thứ, nên đừng gửi qua chat. Nghi bị lộ thì đặt lại mã mới bằng đúng lệnh đó.

## Hồ sơ chơi

Người chơi chọn trình độ, vị trí, tối đa 4 điểm mạnh. `src/lib/assess.ts` xếp vị trí hợp nhất. Có `ANTHROPIC_API_KEY` thì Claude viết lại lời nhận xét, điểm số vẫn lấy từ quy tắc.

## Xác thực số điện thoại (OTP)

`worker/index.ts` phục vụ trang tĩnh và ba API: `/api/otp/status`, `/api/otp/send`, `/api/otp/verify`. SMS gửi qua eSMS.vn.
Chưa có khóa thì trang dùng mật khẩu.

Bật gửi thật:

1. Đăng ký eSMS, đăng ký brandname và mẫu tin OTP.
2. Chạy từng lệnh, dán giá trị khi được hỏi: `npx wrangler secret put OTP_SECRET` (chuỗi ngẫu nhiên dài), rồi `ESMS_API_KEY`, `ESMS_SECRET_KEY`, `ESMS_BRANDNAME`, `ESMS_TEMPLATE` (đúng mẫu đã đăng ký, chỗ mã ghi `{code}`).
3. Thử trước với `ESMS_SANDBOX` = `1`: eSMS nhận yêu cầu nhưng không gửi, mã nằm trong `npx wrangler tail`. Xong thì xóa secret này.
4. Chống bot (nên có): `TURNSTILE_SECRET` cho worker và `NEXT_PUBLIC_TURNSTILE_SITE_KEY` lúc build. Phải đặt cả hai.

Giới hạn: mã sống 5 phút, sai 5 lần thì khóa, gửi lại sau 60 giây, 5 tin/giờ mỗi số, 15 tin/giờ mỗi IP.

Kiểm thử: `npx vitest run`

## Trợ lý hỏi đáp

Trợ lý chỉ nói điều đã ghi trong `src/lib/policy.ts` (quy định), dữ liệu sân, và quyết định người phụ trách lưu lại. Việc chưa rõ vào hộp chờ ở `/quan-ly/hoi-dap/`.

Câu hỏi đi qua các bước, mỗi bước hỏng đều dẫn tới người quyết:

1. `guard` (`worker/chat.ts`): lừa đảo, khiếu nại, tai nạn... chuyển thẳng cho người, AI không đọc.
2. Claude soạn nháp theo khuôn cố định: trả lời, cần người, hoặc ngoài phạm vi. Không có công cụ nào để tự làm việc gì.
3. `gate`: chặn nháp không dẫn nguồn, có con số hoặc đường dẫn không nằm trong nguồn đã dẫn, hoặc hứa làm hộ. Gate không bắt được mọi lỗi diễn đạt, nên vẫn cần xem lại định kỳ.
4. Hộp chờ (`worker/desk.ts`): người phụ trách trả lời, có thể lưu thành quy định.

Bật thật, dán giá trị khi được hỏi:

- `npx wrangler secret put DESK_KEY`: mã trực, chuỗi ngẫu nhiên từ 20 ký tự. Ai có mã này đọc được mọi câu hỏi.
- `npx wrangler secret put ANTHROPIC_API_KEY`: khóa Claude API. Chưa có thì khung chat chỉ gợi ý quy định gần đúng để người dùng bấm.

Giới hạn: 30 câu/giờ mỗi IP, 600 lượt AI/giờ toàn trang, 10 câu chờ/giờ mỗi IP. Xem nhật ký bằng `npx wrangler tail`.
Kiểm thử: `npm test`. Chấm thử trên AI thật, có tính phí: `npm run eval` (cần `ant auth login` hoặc đặt `ANTHROPIC_API_KEY`, ant CLI: https://platform.claude.com/docs/en/cli-sdks-libraries/cli/quickstart).

## Bản đồ

`src/components/app/GoogleMap.tsx` nhúng Google Maps theo tọa độ `lat`, `lng` của sân (sân không có tọa độ thì theo địa chỉ, cờ `byAddress`), không cần khóa. Đường dẫn `output=embed` không có cam kết hỗ trợ từ Google; nếu một ngày nó ngừng chạy thì đổi sang Maps Embed API (miễn phí, cần khóa). Nên nhập tọa độ thật cho mỗi sân: địa chỉ trùng nhiều nơi thì Google không hiện ghim.

## Sân từ Google Maps

`/api/places` đọc trực tiếp Google Places API (New) khi người dùng bấm tìm. Điều khoản Google cấm cào trang Maps, cấm lưu tên, địa chỉ, ảnh, và cấm hiện dữ liệu này trên hoặc cạnh bản đồ không phải của Google. Vì vậy kết quả không được lưu và chỉ hiện ở dạng danh sách. Muốn có dữ liệu lâu dài thì xin thông tin và ảnh từ chủ sân.

Bật: tạo khóa trong Google Cloud, chỉ cho phép Places API (New), đặt hạn mức mỗi ngày, rồi `npx wrangler secret put GOOGLE_PLACES_KEY`. Google tính phí mỗi lượt tìm và mỗi ảnh.
