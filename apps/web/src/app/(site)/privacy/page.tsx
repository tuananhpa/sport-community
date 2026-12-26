import type { Metadata } from "next";
import { Legal } from "@/components/site/Legal";

export const metadata: Metadata = { title: "Quyền riêng tư" };

export default function Privacy() {
  return (
    <Legal
      title="Chính sách quyền riêng tư"
      updated="26/12/2026"
      sections={[
        {
          h: "1. Mục đích của chính sách này",
          p: [
            "Sport Community tôn trọng và bảo vệ thông tin cá nhân của bạn theo quy định pháp luật Việt Nam về bảo vệ dữ liệu cá nhân (Nghị định 13/2023/NĐ-CP và các văn bản liên quan).",
            "Trang này giải thích rõ chúng tôi lưu những thông tin gì, dùng vào việc gì, ai được xem và bạn có thể kiểm soát thông tin của mình ra sao.",
          ],
        },
        {
          h: "2. Thông tin chúng tôi thu thập",
          p: [
            "Thông tin tài khoản: tên hiển thị, số điện thoại và mật khẩu (mật khẩu luôn được mã hóa an toàn, không ai có thể đọc lại).",
            "Hồ sơ thể thao: môn chơi, trình độ, vị trí, điểm mạnh, tối đa 3 khu vực bạn ưu tiên, ảnh đại diện và lời giới thiệu nếu bạn thêm vào.",
            "Email (khi bạn đăng nhập hoặc nhận mã bằng email): địa chỉ email, dùng để gửi mã đăng nhập và trả lời khi bạn cần hỗ trợ. Người chơi khác và chủ sân không thấy email này.",
            "Google (khi bạn đăng nhập bằng Google): tên, email và mã tài khoản Google. Chúng tôi không đọc được mật khẩu, thư hay danh bạ của bạn.",
            "Telegram (chỉ khi bạn chọn nhận mã qua Telegram): số điện thoại bạn bấm chia sẻ và mã cuộc trò chuyện với bot, dùng để gửi mã đăng nhập cho bạn.",
            "Hoạt động trên trang: các kèo bạn mở hoặc tham gia, lịch đặt sân, tin nhắn trong nhóm chat, bình chọn và tin nhắn hỗ trợ gửi admin.",
            "Câu hỏi trong mục Hỏi đáp: được gửi tới một dịch vụ trả lời tự động bằng AI và người phụ trách để trả lời bạn. Đừng gửi mật khẩu hay số thẻ ở đó.",
            "Vị trí định vị (chỉ khi bạn cho phép): dùng để tìm sân gần bạn. Chúng tôi không theo dõi bạn đi đâu.",
            "Chúng tôi không thu thập thông tin thẻ ngân hàng, số tài khoản hay mã xác nhận ngân hàng của bạn.",
          ],
        },
        {
          h: "3. Chúng tôi dùng thông tin vào việc gì",
          p: [
            "Giúp bạn tìm sân, tìm kèo, ghép người chơi đúng vị trí, nhận thông báo lịch chơi và nhắn tin nhóm.",
            "Ngăn chặn hành vi quấy rối, giả mạo, spam kèo và bảo vệ an toàn cho cộng đồng người chơi.",
          ],
        },
        {
          h: "4. Ai có thể xem thông tin của bạn",
          p: [
            "Người chơi khác: thấy tên, ảnh đại diện, lời giới thiệu, khu vực ưu tiên, trình độ, vị trí và điểm mạnh trên hồ sơ của bạn. Số điện thoại chỉ hiện trên hồ sơ khi bạn tự đánh dấu chọn cho phép hiển thị.",
            "Người vào kèo của bạn: khi bạn làm chủ kèo, những người đã vào kèo đó thấy số điện thoại của bạn để liên hệ. Người chưa vào kèo không thấy.",
            "Chủ sân: thấy tên và số điện thoại của người đặt sân để xác nhận giờ chơi.",
            "Ban quản trị: chỉ xem thông tin khi cần hỗ trợ tài khoản, giải quyết khiếu nại, xử lý báo cáo vi phạm hoặc khi có yêu cầu hợp pháp từ cơ quan nhà nước có thẩm quyền.",
            "Chúng tôi cam kết không bán, cho thuê hoặc chia sẻ thông tin cá nhân của bạn cho mục đích quảng cáo trái phép.",
          ],
        },
        {
          h: "5. Thời gian lưu trữ và bảo vệ dữ liệu",
          p: [
            "Thông tin được lưu trữ an toàn trong suốt thời gian tài khoản của bạn hoạt động. Mọi kết nối giữa thiết bị của bạn và hệ thống đều được bảo vệ bằng đường truyền mã hóa.",
            "Dữ liệu và ảnh được lưu trên máy chủ thuê của các nhà cung cấp dịch vụ lưu trữ.",
            "Khi bạn chọn xóa tài khoản, thông tin cá nhân, số điện thoại và hồ sơ của bạn sẽ được xóa khỏi hệ thống trong thời gian sớm nhất, trừ phần dữ liệu bắt buộc phải lưu theo yêu cầu của pháp luật.",
          ],
        },
        {
          h: "6. Quyền của bạn đối với dữ liệu cá nhân",
          p: [
            "Bạn có đầy đủ quyền được biết, xem lại, chỉnh sửa thông tin cá nhân, bật/tắt hiển thị số điện thoại và yêu cầu xóa tài khoản bất cứ lúc nào trong mục Hồ sơ của tôi và Tài khoản.",
            "Nếu có thắc mắc hoặc yêu cầu liên quan đến dữ liệu cá nhân, bạn có thể nhắn trực tiếp cho ban quản trị tại mục Liên hệ admin.",
          ],
        },
      ]}
    />
  );
}
