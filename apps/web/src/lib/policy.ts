/**
 * The house rules. One list feeds the FAQ, the assistant and its tests, so they can never disagree.
 * The assistant may only answer from these, from venue facts, and from decisions a person has written down.
 * To change what it says, change a rule here (or decide a question at /quan-ly/hoi-dap/).
 */
import { SPORTS, type Venue } from "./data";
import { venueHref, venueText } from "./venue";

export type Rule = { id: string; topic: string; q: string; a: string; faq?: boolean };
export const RULES: Rule[] = [
  { id: "gia-san", topic: "Giá sân", faq: true, q: "Xem giá sân ở đâu?", a: "Sân đã có giá thì trang sân hiện giá theo khung giờ, kèm ảnh bảng giá nếu chủ sân có đăng. Sân chưa có giá thì trang sân hiện số điện thoại và nút Zalo để bạn hỏi thẳng chủ sân. Sân chưa để lại số thì hỏi admin ở trang Liên hệ." },
  { id: "dat-san", topic: "Đặt sân", faq: true, q: "Đặt sân thế nào?", a: "Sân đã có giá: chọn giờ trống trên trang sân rồi gửi yêu cầu, sân sẽ xác nhận. Sân chưa có giá: nhắn Zalo hoặc gọi chủ sân để hỏi giờ trống và đặt trực tiếp." },
  { id: "web-app", topic: "Dùng ở đâu", q: "Đặt trên web hay phải tải app?", a: "Dùng ngay trên trình duyệt điện thoại hoặc máy tính, không cần tải app. Bạn có thể thêm trang vào màn hình chính." },
  { id: "giu-san", topic: "Đặt sân", faq: true, q: "Bấm đặt sân xong thì sao?", a: "Chỉ áp dụng cho sân đã có giá. Bạn chọn giờ trống và gửi yêu cầu, giờ đó được giữ cho bạn trong lúc chờ sân trả lời. Sân xác nhận thì lịch được chốt, bạn thấy trong Lịch của tôi." },
  { id: "gioi-han-giu", topic: "Đặt sân", q: "Được đặt mấy giờ cùng lúc?", a: "Mỗi tài khoản có tối đa 3 yêu cầu đang chờ sân trả lời. Đặt liên tục rồi bỏ có thể bị khóa tài khoản." },
  { id: "tien-coc", topic: "Thanh toán", faq: true, q: "Đặt sân có phải trả tiền trước trên trang không?", a: "Không. Trang không thu tiền và không giữ tiền. Bạn trả trực tiếp cho sân." },
  { id: "huy-san", topic: "Hủy sân", faq: true, q: "Muốn hủy sân thì sao?", a: "Sân đặt trên trang thì hủy trước giờ chơi trong Lịch của tôi. Sân đặt qua Zalo hoặc điện thoại thì báo thẳng chủ sân." },
  { id: "tranh-chap", topic: "Hủy sân", q: "Có tranh chấp với sân thì ai xử lý?", a: "Đổi giờ và chuyện tiền bạc do người chơi và chủ sân tự thỏa thuận theo chính sách ghi trên trang sân. Sport Community không giữ tiền. Cần giúp thì nhắn admin ở trang Liên hệ." },
  { id: "tuyen-keo", topic: "Kèo", faq: true, q: "Tìm người cho đủ kèo thế nào?", a: "Tạo kèo, ghi các vị trí còn thiếu, rồi bấm Mời ở những người hợp vị trí đó. Họ nhận lời là vào kèo và vào nhóm chat luôn. Bạn cũng có thể chép đường dẫn kèo gửi cho bạn bè." },
  { id: "tim-thay", topic: "Hồ sơ", faq: true, q: "Làm sao để được mời vào kèo?", a: "Làm hồ sơ của bạn: chọn trình độ, vị trí và tối đa 4 điểm mạnh. Chủ kèo tìm người theo vị trí sẽ thấy tên, khu vực, trình độ và điểm mạnh của bạn. Không muốn hiện nữa thì tắt trong Tài khoản." },
  { id: "vao-keo", topic: "Kèo", q: "Cần gì để vào kèo hoặc mở kèo?", a: "Cần đăng nhập bằng số điện thoại. Kèo đủ người thì người tới sau vào hàng chờ, có người bận là được lên." },
  { id: "tu-cham", topic: "Hồ sơ", q: "Hồ sơ của tôi được xếp thế nào?", a: "Bạn chọn trình độ mong muốn, vị trí và tối đa 4 điểm mạnh. Trang xếp vị trí hợp nhất từ các lựa chọn đó. Đây là điều người chơi tự khai, chưa có ai kiểm tra." },
  { id: "dang-san", topic: "Chủ sân", faq: true, q: "Đăng sân cần gì, có mất phí không?", a: "Đăng sân miễn phí. Cần ít nhất 3 ảnh thật của sân, địa chỉ, giờ mở cửa và số liên hệ. Có giá thì nhập theo khung giờ, kèm ảnh bảng giá nếu có. Chưa có giá thì để số Zalo cho khách hỏi. Admin duyệt xong thì sân hiện lên trang. Giờ mở cửa và giá bạn tự sửa lúc nào cũng được ở mục Sân của tôi." },
  { id: "chu-san", topic: "Chủ sân", q: "Chủ sân phải cam kết gì?", a: "Ảnh, giá và thông tin sân là thật, trả lời yêu cầu đặt sân sớm và giữ đúng chính sách hủy đã ghi. Sân vi phạm có thể bị ẩn." },
  { id: "hanh-vi", topic: "Ứng xử", q: "Hành vi nào bị cấm?", a: "Không đăng nội dung xúc phạm, lừa đảo, quảng cáo trái phép trong nhóm chat, không tạo kèo hay sân giả. Vi phạm có thể bị gỡ nội dung và khóa tài khoản." },
  { id: "trach-nhiem", topic: "Trách nhiệm", q: "Chấn thương hoặc mất đồ ở sân thì sao?", a: "Sport Community không chịu trách nhiệm về chấn thương, mất mát tài sản tại sân hay các khoản chuyển tiền giữa người dùng. Kiểm tra kỹ thông tin người nhận trước khi chuyển khoản." },
  { id: "rieng-tu", topic: "Riêng tư", q: "Ai thấy số điện thoại của tôi?", a: "Chủ sân thấy tên và số điện thoại của người đặt sân của họ. Khi bạn làm chủ kèo, người đã vào kèo thấy số để liên hệ. Admin thấy số để hỗ trợ tài khoản. Người chơi khác không thấy, trừ khi bạn tự bật hiện số trên hồ sơ." },
  { id: "lien-he", topic: "Hỗ trợ", faq: true, q: "Cần hỗ trợ thì liên hệ ai?", a: "Vào trang Liên hệ admin để nhắn trực tiếp trong khung chat. Quên mật khẩu bạn có thể tự đặt lại bằng mã khôi phục hoặc mã xác thực ngay trên trang Đăng nhập; nếu chưa lưu mã hoặc muốn xóa dữ liệu thì nhắn admin hỗ trợ." },
];

export type Source = { id: string; label: string; href?: string; text: string };
export const ruleSource = (r: Pick<Rule, "id" | "q" | "a">): Source => ({ id: `quy-dinh:${r.id}`, label: r.q, text: `${r.q} ${r.a}` });
export const venueSource = (v: Venue): Source => ({ id: `san:${v.slug}`, label: v.name, href: venueHref(v), text: venueText(v) });
export const RULE_SOURCES: Source[] = RULES.map(ruleSource);

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const FILLER = new Set("co khong la gi the nao thi sao duoc cho toi minh ban nhe a oi muon hoi can cai nay do o va voi cua mot cac nhung bao nhieu san vao".split(" "));
const words = (s: string) => [...new Set(plain(s).split(/[^a-z0-9]+/).filter((w) => w.length > 1 && !FILLER.has(w)))];

/** Close matches for the visitor to pick from when the AI is off. It offers, it never answers by itself. */
export function suggest(q: string, venues: Venue[], n = 3): Source[] {
  const want = words(q);
  const sports = SPORTS.filter((s) => plain(q).includes(plain(s.name).replace(" mini", ""))).map((s) => s.id);
  return [...RULE_SOURCES, ...venues.map(venueSource)].map((s) => {
    const label = words(s.label);
    const all = words(s.text);
    const v = venues.find((x) => s.id === `san:${x.slug}`);
    const venue = !!v && sports.includes(v.sport);
    // One shared word out of several is a coincidence, not a match.
    const near = venue || want.filter((w) => label.includes(w) || all.includes(w)).length >= Math.min(2, want.length);
    return { s, near, score: want.reduce((a, w) => a + (label.includes(w) ? 2 : all.includes(w) ? 1 : 0), 0) + (venue ? 2 : 0) };
  })
    .filter((x) => x.near && x.score >= 2)
    .sort((a, b) => b.score - a.score)
    .slice(0, n)
    .map((x) => x.s);
}
