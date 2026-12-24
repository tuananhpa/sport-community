# Plan: Sport Community: pilot web production, rồi mới tới app mobile

## Bối cảnh
App kết nối người chơi thể thao với nhau và với chủ sân, mọi môn, thị trường **Việt Nam**. Người chơi tìm sân/nhóm theo vị trí, đặt giữ sân, tạo kèo + chat + vote tham gia, chia tiền sân. Chủ sân đăng sân (ảnh thật + bảng giá), quản lý lịch, nhận đặt sân. Thư mục `D:\Sport_appstore` đang trống, làm từ đầu.

Đã chốt: 1 người code, **TypeScript**; **VN** (VND, tiếng Việt); MVP **cả 2 phía, bản gọn**; tiền là **ghi nợ + QR VietQR**, app **không giữ tiền**; **Drizzle ORM + Supabase**; domain + deploy trên **Cloudflare**.

**Thứ tự mới:** làm **pilot web production chạy thật trước** (website giới thiệu + web app đủ tính năng, dùng với sân thật), vận hành pilot để đo, rồi mới làm app mobile Expo dùng lại đúng API + DB đó.

## Approaches đã cân nhắc
- **Web app trước (chọn)**: ra thị trường nhanh nhất, không chờ duyệt store, sửa lỗi deploy trong vài phút; API + DB dựng một lần, mobile sau chỉ là lớp giao diện mới.
- Mobile trước: trải nghiệm tốt hơn (push, camera) nhưng chậm hơn vài tuần + chờ duyệt store, sai sản phẩm thì sửa đắt.
- Demo mock data trước: rẻ để duyệt UX nhưng không kiểm được với sân thật; bạn đã chọn chạy thật.

## Kiến trúc
```
D:\Sport_appstore
├─ apps/web         Next.js: website giới thiệu + web app (người chơi + chủ sân), PWA   → <domain> (Cloudflare Workers, OpenNext)
├─ apps/api         Hono trên Cloudflare Workers: API nghiệp vụ, webhooks, cron          → api.<domain>
├─ apps/mobile      Expo: giai đoạn C, dùng lại apps/api
├─ packages/db      Drizzle schema + migrations (nguồn sự thật của DB)
└─ packages/shared  zod schemas, tính giá, chia tiền, VietQR payload, format VND/ngày giờ
```
pnpm workspace, không thêm Turborepo cho tới khi build chậm.

**Ai nói chuyện với ai**
- Web (sau này mobile) → **Supabase Auth** để đăng nhập, nhận JWT.
- Web → **apps/api** (Hono RPC client, gửi JWT) cho mọi thao tác ghi: giữ sân, xác nhận, tham gia kèo, chat gửi tin, chia tiền, upload ảnh. Mobile sau này gọi y hệt.
- Trang công khai SEO (`/san/[slug]`, `/keo/[id]`) đọc DB bằng Drizzle trong Server Component.
- Web → **Supabase Realtime** cho chat, thông báo, lịch sân cập nhật trực tiếp; RLS bảo vệ phần đọc này.
- api/web → Postgres qua **Drizzle + Cloudflare Hyperdrive**. Drizzle chạy bằng role server (bỏ qua RLS), nên **phân quyền trong API làm bằng code** (user id từ JWT đã verify).

---

## Đặc tả sản phẩm: website + web app (pilot)

Quy ước chung cho mọi trang:
- **Mobile-first** (đa số người dùng mở bằng điện thoại), cài được như app (PWA). Thanh điều hướng dưới cùng trên mobile: *Tìm sân · Kèo · Nhóm · Lịch của tôi · Tài khoản*. Chủ sân có thêm mục *Quản lý*.
- Mọi danh sách có đủ 4 trạng thái: **đang tải** (skeleton), **rỗng** (câu hướng dẫn + nút hành động), **lỗi** (thông báo + nút thử lại), **có dữ liệu**.
- Tiền hiển thị `150.000đ`, giờ 24h, ngày `T7, 12/12`. Múi giờ `Asia/Ho_Chi_Minh`.
- Trang cần đăng nhập: khách bấm hành động thì chuyển sang đăng nhập rồi quay lại đúng chỗ.

### A. Trang công khai (không cần đăng nhập, phục vụ SEO + giới thiệu)

**`/` Trang chủ**
- Mục đích: giải thích app trong 5 giây, đưa người chơi vào tìm sân, đưa chủ sân sang `/chu-san`.
- Khối: hero ("Tìm sân, tìm kèo quanh bạn") + ô chọn môn + nút "Tìm sân gần tôi"; 4 tính năng (tìm sân, giữ sân, tạo kèo & vote, chia tiền QR) có ảnh chụp màn hình thật; sân nổi bật gần đây (khi đã có dữ liệu); khối cho chủ sân; FAQ; footer (liên hệ, privacy, terms).
- Đã đăng nhập: vẫn xem được, nút chính đổi thành "Mở app".

**`/chu-san` Dành cho chủ sân**
- Khối: lợi ích (lấp giờ trống, lịch rõ ràng, khỏi trực điện thoại, không mất phí giai đoạn pilot), cách hoạt động 3 bước, form đăng ký (tên sân, khu vực, SĐT, môn, số sân con) có Turnstile, ghi `owner_leads`, báo "Chúng tôi sẽ gọi lại trong 24h".
- Nút "Tôi đã có tài khoản, bắt đầu đăng sân" → `/quan-ly/bat-dau`.

**`/san` Tìm sân** (công khai, đăng nhập để đặt)
- Bộ lọc: môn, ngày, khung giờ, bán kính (2/5/10/20 km), khoảng giá, sắp xếp (gần nhất / rẻ nhất / còn trống).
- Vị trí: hỏi quyền Geolocation; từ chối thì cho chọn quận/huyện hoặc gõ địa chỉ (Goong autocomplete).
- Hiển thị: chuyển đổi **Danh sách / Bản đồ**. Thẻ sân: ảnh bìa, tên, khoảng cách, "từ 120.000đ/giờ", môn, số slot trống trong ngày đã chọn.
- Quy tắc: chỉ hiện venue `published`; lọc trống theo ngày + giờ đã chọn.

**`/san/[slug]` Chi tiết sân**
- Khối: gallery ảnh thật (vuốt, xem toàn màn hình), tên, địa chỉ + nút "Chỉ đường" (Google Maps), tiện ích (gửi xe, nước, đèn, thay đồ...), giờ mở cửa, **bảng giá theo khung giờ / ngày thường / cuối tuần** cho từng sân con, chính sách cọc + hủy của chủ sân, SĐT chủ sân.
- **Lịch trống**: chọn ngày (7 ngày tới), lưới sân con × giờ (ô 30 phút), ô đã đặt bị khóa. Chọn ô liền nhau, hiện tổng giá tính sẵn, nút "Giữ sân".
- SEO: meta + OG image (ảnh sân + giá), JSON-LD `SportsActivityLocation`.

**`/keo` Kèo gần bạn** (công khai, đăng nhập để tham gia)
- Lọc: môn, ngày, trình độ, bán kính, còn chỗ. Thẻ kèo: môn, giờ, sân, "6/10 người", trình độ, phí/người, avatar chủ kèo.
- Chỉ hiện kèo `public`, chưa diễn ra, chưa hủy.

**`/keo/[id]` Chi tiết kèo** (đích của link + QR chia sẻ)
- Khối: thông tin (môn, giờ, sân + link sân, trình độ, phí/người, ghi chú), danh sách thành viên theo nhóm *Tham gia / Có thể / Hàng chờ*, nút **Tham gia / Có thể / Không**, nút chia sẻ (copy link, QR).
- Đã tham gia: nút "Vào nhóm chat"; chủ kèo: sửa, hủy kèo, mời ra.
- Kèo riêng tư: chỉ ai có link mới xem được, không lên `/keo`.

**`/privacy`, `/terms`**: theo Nghị định 13/2023 (mục đích thu thập, quyền xóa dữ liệu, liên hệ), bắt buộc cho store sau này.

### B. Đăng nhập & tài khoản

**`/dang-nhap`**
- SĐT + OTP (mặc định), Google, Apple. Turnstile trước khi gửi OTP. OTP 6 số, hết hạn 5 phút, gửi lại sau 60 giây, tối đa 5 lần/giờ/SĐT.
- Lỗi: sai OTP (còn X lần), hết hạn, SĐT không hợp lệ.

**`/onboarding`** (lần đầu): tên hiển thị, avatar (tùy chọn), môn hay chơi + trình độ mỗi môn (Mới chơi / Trung bình / Khá / Giỏi), khu vực mặc định.

**`/tai-khoan`**
- Hồ sơ (tên, avatar, môn + trình độ), **tài khoản nhận tiền** (chọn ngân hàng từ danh sách VietQR + STK + tên chủ TK) để người khác trả nợ qua QR; nút xem thử QR của mình.
- **Bảo mật**: bật/tắt MFA (TOTP, quét QR bằng Google Authenticator), danh sách thiết bị/phiên, đăng xuất tất cả.
- **Xóa tài khoản**: xác nhận 2 bước; chặn nếu còn booking sắp tới hoặc khoản nợ chưa xong (hiện danh sách cần xử lý).

**`/u/[id]` Hồ sơ công khai**: tên, avatar, môn + trình độ, số kèo đã chơi. Không hiện SĐT.

### C. Người chơi (đã đăng nhập)

**Luồng giữ sân** (`/san/[slug]` → `/dat-san/[id]`)
1. Chọn ô trống, bấm "Giữ sân". API tính lại giá từ `price_rules` + kiểm trùng trong 1 transaction, tạo booking `held`, `expires_at = now + thời gian giữ của chủ sân (mặc định 10 phút)`.
2. **`/dat-san/[id]`**: đồng hồ đếm ngược, tóm tắt (sân, giờ, tổng giá, tiền cọc theo % chủ sân đặt), **QR VietQR của chủ sân** (đã điền số tiền cọc + nội dung `SC8F3K2`), nút tải ảnh QR, nút **"Tôi đã chuyển khoản"** chuyển sang `pending`.
3. Chủ sân xác nhận → `confirmed`, người chơi nhận thông báo; nút "Tạo kèo từ sân này".
4. Hết giờ giữ mà chưa bấm đã chuyển → `expired`, ô trống lại. Chủ sân không phản hồi `pending` trong 2 giờ → nhắc chủ sân; người chơi được hủy.
5. Chủ sân đặt cọc 0%: bỏ bước QR, vào thẳng `pending`.
- Hủy: người chơi hủy được trước giờ chơi; hoàn cọc làm ngoài app theo chính sách hiển thị của chủ sân (pilot không xử lý hoàn tiền).

**`/lich-cua-toi`**: tab *Sắp tới / Đã qua*; gộp booking + kèo đã tham gia, mỗi mục hiện trạng thái (Đang giữ, Chờ xác nhận, Đã xác nhận, Đã hủy) và hành động tương ứng.

**`/keo/tao` Tạo kèo**
- Trường: môn, thời gian, địa điểm (chọn từ booking của tôi / chọn sân trong app / nhập địa điểm tự do), số người cần (tối thiểu để chốt + tối đa), trình độ, phí/người (gợi ý = tổng tiền sân / số người tối đa), công khai/riêng tư, ghi chú.
- Tạo xong: tự tạo nhóm chat, chủ kèo là thành viên `going`, mở màn chia sẻ link/QR.
- Quy tắc tham gia: đầy thì vào **hàng chờ**; ai rút thì người đầu hàng chờ tự lên + thông báo; kèo khóa tham gia lúc bắt đầu; chủ kèo hủy thì báo tất cả.

**`/nhom` Danh sách nhóm**: nhóm của kèo + nhóm cố định (vd "Cầu lông T3-T5"), tin cuối, số chưa đọc. Nút "Tạo nhóm" (tên, mời bằng link).

**`/nhom/[id]` Phòng chat**
- Tin nhắn text realtime, hiển thị đã gửi / lỗi gửi lại, tải thêm tin cũ khi cuộn lên.
- Thẻ kèo ghim trên đầu (giờ, sân, số người, nút tham gia nhanh).
- **Poll**: câu hỏi + 2-6 lựa chọn, một hoặc nhiều lựa chọn, hạn chót; kết quả cập nhật trực tiếp; người tạo đóng poll.
- Nút **"Chia tiền"** mở form chia tiền ngay trong nhóm.
- Quyền: chỉ thành viên đọc/gửi; chủ nhóm mời ra / đổi tên.

**Chia tiền** (`/chia-tien/[id]` + form trong nhóm)
- Form: người trả (mặc định là tôi), tổng tiền, chia cho ai (mặc định thành viên `going`), **chia đều** hoặc **sửa tay từng người**, ghi chú ("Tiền sân T7").
- Chia đều theo đồng, phần lẻ dồn cho người trả; tổng các phần luôn = tổng tiền (validate ở API).
- Màn chi tiết: danh sách ai nợ bao nhiêu; người nợ thấy **QR VietQR của người trả** (số tiền + nội dung sẵn) và nút "Tôi đã trả"; **người trả** bấm "Đã nhận" mới tính là xong; nhắc nợ (gửi thông báo, tối đa 1 lần/ngày).
- Người trả chưa khai tài khoản nhận tiền: nhắc thêm ở `/tai-khoan` trước khi tạo.

**`/so-no` Sổ nợ**: tổng *Tôi nợ* / *Nợ tôi*, theo từng người và từng khoản, lọc chưa xong / đã xong.

**`/thong-bao`**: chuông thông báo realtime (booking được xác nhận/hủy, sắp hết giờ giữ, có người tham gia kèo, lên từ hàng chờ, poll mới, nhắc nợ, nhắc kèo trước 2 giờ). Đánh dấu đã đọc.

### D. Chủ sân (`/quan-ly/*`, bắt buộc bật MFA)

**`/quan-ly/bat-dau`**: chuyển tài khoản thành chủ sân, bắt buộc bật MFA TOTP, khai tài khoản nhận cọc.

**`/quan-ly` Tổng quan**: booking hôm nay, **chờ xác nhận** (nổi bật, xác nhận nhanh ngay tại đây), tỷ lệ lấp sân tuần này, doanh thu tuần (từ booking `confirmed/completed`).

**`/quan-ly/san/moi` Đăng sân (wizard 6 bước, lưu nháp từng bước)**
1. Thông tin: tên, môn, mô tả, SĐT liên hệ, tiện ích.
2. Địa chỉ: Goong autocomplete + kéo ghim trên bản đồ.
3. **Ảnh thật: tối thiểu 3, tối đa 15**, jpg/png/webp ≤10MB, sắp xếp, chọn ảnh bìa. Hướng dẫn chụp (toàn cảnh, mặt sân, khu tiện ích).
4. Sân con: tên ("Sân 1"), môn, ảnh riêng (tùy chọn).
5. **Bảng giá**: theo sân con (hoặc áp dụng cho tất cả), khung giờ × ngày thường/cuối tuần, VND/giờ; báo lỗi nếu khung giờ chồng nhau hoặc bỏ trống giờ mở cửa.
6. Giờ mở cửa + chính sách: thời lượng tối thiểu (1h mặc định), thời gian giữ (5-30 phút), % cọc (0-100), chính sách hủy (text). Gửi duyệt → `pending_review`.
- Bạn duyệt trong Supabase dashboard (pilot); kết quả `published` hoặc `rejected` + lý do, chủ sân được thông báo.

**`/quan-ly/san/[id]`**: sửa các mục trên; đổi giá không ảnh hưởng booking đã tạo (giá đã chốt lưu trong booking).

**`/quan-ly/lich` Lịch sân**
- Lưới theo ngày: cột = sân con, hàng = ô 30 phút; màu theo trạng thái (trống / đang giữ / chờ xác nhận / đã xác nhận / chặn). Cập nhật realtime.
- Bấm ô trống: **chặn giờ** hoặc **thêm booking tay** (khách gọi điện: tên + SĐT + giá).
- Bấm booking: xem chi tiết, xác nhận, hủy (bắt buộc lý do, người chơi được thông báo).

**`/quan-ly/dat-san`**: danh sách booking, lọc theo trạng thái / ngày / sân con, xác nhận hoặc hủy hàng loạt "chờ xác nhận".

**`/quan-ly/doanh-thu`**: doanh thu và số giờ đã bán theo ngày/tuần/tháng, theo sân con; giờ vàng (khung đặt nhiều nhất). Tính từ booking, không phải sổ sách kế toán.

**`/quan-ly/cai-dat`**: tài khoản nhận cọc, chính sách mặc định, MFA.

### E. Quy tắc nghiệp vụ cốt lõi (API ép, không tin client)
- Trạng thái booking: `held → pending → confirmed → completed`, nhánh `expired` / `cancelled`. Exclusion constraint chặn chồng giờ khi `held/pending/confirmed`.
- Giá = tổng giá từng ô 30 phút theo `price_rules` lúc giữ, lưu vào booking.
- Chỉ chủ venue (đã `aal2`) xác nhận/hủy/chặn giờ của venue đó.
- Mỗi người tối đa 3 booking `held` cùng lúc (chống giữ sân phá).
- Kèo: `going` không vượt tối đa; tham gia/rút xử lý trong transaction để không vượt chỗ khi nhiều người bấm cùng lúc.
- Chia tiền: tổng shares = tổng tiền; chỉ người trả đánh dấu "Đã nhận".
- Xóa tài khoản: ẩn danh hóa tin nhắn, giữ lịch sử booking cho chủ sân.

### F. Tiêu chí "production" của pilot
- 2 môi trường **staging / production** (2 Supabase project, 2 env Workers), migrate qua CI, backup DB hằng ngày (Supabase Pro).
- Sentry cho web + api, uptime check `api.<domain>/health`, log có request id.
- Rate limit + Turnstile + MFA chủ sân; secret chỉ trong `wrangler secret`.
- Lighthouse mobile ≥90, đạt cơ bản WCAG AA (tương phản, nhãn form, dùng được bằng bàn phím).
- Test tự động cho mọi logic tiền + booking (mục Kiểm tra).
- Privacy/terms, cookie tối thiểu, xóa tài khoản hoạt động.
- Hỗ trợ: nút Zalo/SĐT hỗ trợ trong app.

---

## Tech stack chi tiết

### Frontend: Web (`apps/web`, pilot)
| Phần | Công nghệ | Ghi chú |
|---|---|---|
| Framework | **Next.js** (App Router) + TypeScript strict, deploy bằng **@opennextjs/cloudflare** | |
| UI | **Tailwind CSS** + **shadcn/ui**, animation nhẹ **Motion** | dựng bằng skill `design-taste-frontend` |
| Gọi API | **Hono RPC client** (`hc<AppType>`) + **TanStack Query** | type end-to-end; mobile sau dùng lại y hệt |
| Auth / Realtime | `@supabase/ssr` + `@supabase/supabase-js` | |
| Đọc SEO | Drizzle trong Server Component | |
| Form | react-hook-form + zod (schema chung `packages/shared`) | |
| Bản đồ | **MapLibre GL** + tiles **Goong** | bản đồ + địa chỉ VN tốt |
| Vị trí | Geolocation API của trình duyệt, fallback chọn quận | |
| QR | `qrcode` (vẽ VietQR + QR chia sẻ) | |
| Ngày giờ | `date-fns` + `date-fns-tz` (locale `vi`) | |
| PWA | `manifest.webmanifest` + service worker tối thiểu | cài lên màn hình chính; Web Push để sau pilot |

### Frontend: Mobile (`apps/mobile`, giai đoạn C)
**Expo** + expo-router + TypeScript, **NativeWind**, Hono RPC client + TanStack Query (dùng lại), supabase-js, `react-native-maps` + `expo-location`, `expo-image(-picker)`, `expo-secure-store`, `expo-notifications` (Expo Push), `react-native-qrcode-svg` + `expo-camera`, `expo-local-authentication`, `@shopify/flash-list`.

### Backend
| Phần | Công nghệ | Dùng để |
|---|---|---|
| API | **Hono** trên **Cloudflare Workers** | REST + RPC; verify JWT Supabase bằng JWKS (`jose`) |
| ORM | **Drizzle ORM** + driver `postgres` | query + transaction |
| Migrations | **drizzle-kit**; phần Drizzle không biểu diễn được (extension, exclusion constraint, pg_cron, trigger) viết bằng `drizzle-kit generate --custom` | schema TS là nguồn sự thật |
| Kết nối DB | **Cloudflare Hyperdrive** | pool tới Supabase |
| Database | **Supabase Postgres**, region **Singapore** | |
| Extensions | **PostGIS** (bán kính, `geography` qua `customType`), **btree_gist** (chống trùng giờ), **pg_cron** (hết hạn giữ sân mỗi phút) | |
| Auth | **Supabase Auth** | OTP SĐT, Google, Apple, MFA TOTP |
| Realtime | **Supabase Realtime** | chat, thông báo, lịch sân |
| Ảnh | **Cloudflare R2** (`img.<domain>`) + presigned upload từ API + **Cloudflare Images** resize | |
| Việc định kỳ | **Cloudflare Cron Triggers** (nhắc kèo, nhắc chủ sân, nhắc nợ) + pg_cron | |
| Supabase CLI | chỉ để chạy Supabase local khi dev; migrations do drizzle-kit chạy | tránh lệch schema |

### Đăng nhập, MFA, chống spam
| Nhu cầu | Bên thứ 3 / cách làm |
|---|---|
| OTP SĐT | Supabase **Send SMS Hook** → endpoint trên `apps/api` → **eSMS.vn** / **SpeedSMS** (SMS brandname, VN bắt buộc đăng ký) hoặc **Zalo ZNS** (OTP qua Zalo, thường rẻ hơn) |
| Google / Apple | Supabase Auth có sẵn (Apple bắt buộc khi lên App Store) |
| **MFA** | **Supabase Auth MFA - TOTP** (Google/Microsoft Authenticator, Authy), miễn phí; **bắt buộc chủ sân**, tùy chọn người chơi; API kiểm claim `aal = 'aal2'` cho thao tác chủ sân |
| Chống bot / SMS pumping | **Cloudflare Turnstile** (Supabase Auth hỗ trợ sẵn) |
| Rate limit | Supabase Auth + **Cloudflare Rate Limiting** trên `api.<domain>` + giới hạn OTP/SĐT trong SMS Hook |

### QR và tiền
| Nhu cầu | Cách làm |
|---|---|
| **QR chuyển khoản** | Tự sinh payload **VietQR** (NAPAS/EMVCo: TLV + CRC16, ~50 dòng có unit test) trong `packages/shared`; không gửi STK ra bên thứ 3; mọi app ngân hàng VN quét được với số tiền + nội dung sẵn |
| Dự phòng | `img.vietqr.io` quick link nếu cần gấp |
| Danh sách ngân hàng | `api.vietqr.io/v2/banks`, lưu JSON tĩnh |
| Tự xác nhận chuyển khoản (sau pilot) | **SePay** / **Casso** webhook theo tài khoản ngân hàng của chủ sân, khớp mã nội dung |
| Thanh toán online (giai đoạn 2) | **PayOS**, mỗi chủ sân tài khoản riêng, tiền về thẳng chủ sân |

### Dịch vụ khác
| Nhu cầu | Bên thứ 3 |
|---|---|
| Địa chỉ / geocode / tiles bản đồ | **Goong.io** (key giấu sau API khi gọi geocode) |
| Email gửi đi | **Resend** + React Email |
| Email nhận `contact@<domain>` | **Cloudflare Email Routing** |
| Lỗi | **Sentry** (`@sentry/nextjs` / `@sentry/cloudflare`) |
| Analytics | **Cloudflare Web Analytics** (landing) + **PostHog** (hành vi trong app, funnel đặt sân) |
| CI/CD | **GitHub Actions**: typecheck, Biome, Vitest, `drizzle-kit migrate`, `wrangler deploy` |
| Lint / format | **Biome** |
| Mobile build (giai đoạn C) | **EAS Build / Submit / Update** |

### Cloudflare: domain + deploy
`<domain>` (Next.js trên Workers), `api.<domain>` (Hono), `img.<domain>` (R2 + Images), Hyperdrive, Turnstile, WAF + Rate Limiting, Email Routing, Web Analytics.

### Chi phí ước tính khi chạy pilot (kiểm lại giá trước khi mua)
Supabase Pro ~25 USD/tháng · Cloudflare Workers Paid ~5 USD/tháng (R2 free 10 GB) · SMS OTP vài trăm đồng/tin + phí brandname (ZNS thường rẻ hơn) · Goong, Sentry, PostHog, Resend, Turnstile: free tier. Apple 99 USD/năm + Google Play 25 USD chỉ cần ở giai đoạn C.

## Data model (Drizzle, `packages/db`)
- `profiles` (id = auth user, tên, avatar, sđt, `role`, khu vực, `bank_bin`, `bank_account`, `bank_holder`) + `profile_sports` (môn, trình độ)
- `sports` (seed, không hardcode)
- `venues` (owner_id, tên, slug, địa chỉ, `location geography`, mô tả, tiện ích, giờ mở cửa, `hold_minutes`, `deposit_percent`, `min_duration`, `cancel_policy`, `status`: draft/pending_review/published/rejected, `reject_reason`) + `venue_photos` (key R2, thứ tự, ảnh bìa)
- `courts` (venue_id, sport_id, tên)
- `price_rules` (court_id, `day_type`: weekday/weekend, giờ bắt đầu/kết thúc, giá)
- `bookings` (court_id, user_id null nếu đặt tay, tên/SĐT khách tay, `slot tstzrange`, giá chốt, tiền cọc, `status`, `expires_at`, `pay_code`, `cancel_reason`, `source`: app/manual/block)
- `matches` (host_id, sport_id, venue_id/court_id/`booking_id` hoặc địa điểm tự do + `location`, thời gian, `min_players`, `max_players`, trình độ, phí/người, `visibility`, `status`)
- `match_members` (match_id, user_id, `status`: going/maybe/declined/waitlist, `joined_at` để xếp hàng chờ)
- `chats` (match_id null nếu nhóm cố định, tên), `chat_members`, `messages`
- `polls`, `poll_options`, `poll_votes`
- `expenses` (chat_id/match_id, payer_id, tổng tiền, ghi chú) + `expense_shares` (user_id, số tiền, `debtor_marked_paid`, `payer_confirmed`)
- `notifications` (user_id, loại, payload, `read_at`), `owner_leads`, `push_tokens` (giai đoạn C)
- RLS (`pgPolicy` của Drizzle) cho bảng web đọc thẳng qua Realtime: `messages`, `chat_members`, `match_members`, `notifications`, `bookings` của venue mình.

## Lộ trình
### Giai đoạn A: Pilot web production (1 người, ~10 tuần)
| Tuần | Kết quả |
|---|---|
| 1 | pnpm workspace; Supabase local + staging/prod; Drizzle schema + migrate; Hono API + Hyperdrive lên `api.<domain>`; Next.js lên `<domain>`; CI; Sentry; auth OTP + Google + Apple + MFA |
| 2-3 | Chủ sân: bắt đầu, wizard đăng sân, ảnh R2, bảng giá, `/quan-ly/lich` (chặn giờ, đặt tay), duyệt venue |
| 4-5 | Người chơi: `/san` (danh sách + bản đồ), `/san/[slug]`, giữ sân → QR cọc → xác nhận, pg_cron hết hạn, `/lich-cua-toi`, thông báo trong app |
| 6-7 | Kèo: tạo, `/keo`, `/keo/[id]`, tham gia/hàng chờ, chia sẻ link/QR; nhóm + chat realtime + poll |
| 8 | Chia tiền, `/so-no`, nhắc nợ; `/tai-khoan` đầy đủ (tài khoản nhận tiền, xóa tài khoản) |
| 9 | Trang chủ, `/chu-san`, SEO (sitemap, OG, JSON-LD), privacy/terms, PWA, Lighthouse + a11y |
| 10 | Đưa 5-10 sân thật ở 1 quận lên, test với người chơi thật, sửa lỗi, khóa tiêu chí production |

### Giai đoạn B: Vận hành pilot (4-6 tuần)
Đo bằng PostHog: số sân `published`, booking/tuần, tỷ lệ giữ sân → xác nhận, kèo đủ người, người dùng quay lại sau 7 ngày, số khoản chia tiền tạo/xong. Phỏng vấn chủ sân + người chơi, sửa sản phẩm trước khi làm mobile.

### Giai đoạn C: App mobile Expo (~6-8 tuần)
Dùng lại `apps/api`, `packages/shared`; thêm Expo Push, quét QR bằng camera, đăng nhập Apple native; TestFlight/Play internal → submit store.

### Sau đó
SePay/Casso tự xác nhận chuyển khoản → PayOS cọc online → đánh giá sân/người chơi → xếp kèo theo trình độ → Zalo login → gói trả phí cho chủ sân.

## Cố tình chưa làm trong pilot
Thanh toán online/ví, hoàn cọc trong app, đánh giá, đa ngôn ngữ, chat ảnh/voice (chỉ text + poll), Web Push, admin panel riêng (duyệt trong Supabase dashboard).

## Kiểm tra (verification)
- **Test tích hợp API + DB** (Vitest, Supabase local): 2 booking chồng giờ bị chặn (kể cả gửi đồng thời); `held` hết hạn → `expired`; giá luôn từ `price_rules`; tối đa 3 `held`/người; 20 người cùng bấm tham gia kèo 10 chỗ thì đúng 10 `going` + 10 hàng chờ; rút thì người đầu hàng chờ lên; user A không xem/sửa booking/chat của B; chủ sân chưa `aal2` bị chặn.
- **RLS test** (pgTAP): người ngoài nhóm không đọc/subscribe được `messages`.
- **Unit test** `packages/shared`: tính giá qua nhiều khung giờ, chia tiền (lẻ, tổng = tổng tiền), VietQR payload (CRC16 đúng, so mẫu NAPAS).
- **E2E web** (Playwright, chạy trên staging): đăng sân → duyệt → người chơi tìm thấy → giữ sân → chủ sân xác nhận → tạo kèo → người thứ 2 tham gia → chat → chia tiền → đánh dấu xong.
- **Thử thật**: quét QR bằng 3 app ngân hàng khác nhau ra đúng STK + số tiền + nội dung; dùng trên điện thoại thật qua 4G.
- **Web**: `opennextjs-cloudflare build` sạch, preview `wrangler dev`, Lighthouse mobile ≥90, trang `/san/[slug]` có meta/OG/JSON-LD.
