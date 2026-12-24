import type { Metadata } from "next";
import { Legal } from "@/components/site/Legal";

export const metadata: Metadata = { title: "Điều khoản sử dụng" };

export default function Terms() {
  return (
    <Legal
      title="Điều khoản sử dụng"
      updated="24/12/2026"
      sections={[
        {
          h: "1. Giới thiệu dịch vụ",
          p: [
            "Sport Community là nền tảng trung gian giúp người chơi thể thao tại Việt Nam tìm sân, mở kèo, ghép người chơi theo vị trí, trao đổi nhóm và đặt sân trực tiếp với chủ sân.",
            "Khi tạo tài khoản và sử dụng dịch vụ, bạn đồng ý tuân thủ các quy định dưới đây.",
          ],
        },
        {
          h: "2. Tài khoản và thông tin chính xác",
          p: [
            "Mỗi người dùng đăng ký bằng số điện thoại đang sử dụng và tự chịu trách nhiệm bảo mật mật khẩu của mình.",
            "Không mạo danh người khác, không tạo nhiều tài khoản để spam hoặc gây rối trên nền tảng.",
          ],
        },
        {
          h: "3. Quy định khi tham gia và mở kèo",
          p: [
            "Thành viên tham gia kèo được tự hủy trước giờ chơi tối thiểu 1 tiếng. Trong vòng 1 tiếng trước giờ chơi, nếu có việc đột xuất, bạn cần bấm báo chủ kèo để chủ kèo sắp xếp người thay thế.",
            "Để tránh spam, mỗi tài khoản chỉ được thao tác tham gia/hủy tối đa 3 lần cho cùng một kèo trong một ngày.",
            "Chủ kèo có trách nhiệm cung cấp thông tin sân, giờ chơi chính xác, công khai số điện thoại liên hệ trong kèo, và có quyền quản lý thành viên (mời rời kèo hoặc chuyển quyền chủ kèo cho thành viên khác).",
          ],
        },
        {
          h: "4. Đặt sân và thanh toán",
          p: [
            "Sport Community không thu tiền hộ và không giữ tiền cọc. Tiền sân và chi phí buổi chơi do người chơi và chủ sân hoặc các thành viên tự thỏa thuận và thanh toán trực tiếp.",
            "Yêu cầu đặt sân chỉ có hiệu lực khi chủ sân xác nhận. Vui lòng tuân thủ chính sách hủy giờ đã công bố của từng sân; hành vi đặt sân rồi bỏ nhiều lần có thể bị tạm khóa tài khoản.",
          ],
        },
        {
          h: "5. Trách nhiệm của chủ sân",
          p: [
            "Chủ sân cam kết hình ảnh, địa chỉ, giờ mở cửa, bảng giá và số liên hệ là thông tin thật, cập nhật đúng thực tế và xử lý yêu cầu đặt sân kịp thời.",
            "Sân cung cấp thông tin sai lệch hoặc bị người chơi phản ánh vi phạm có thể bị ẩn khỏi hệ thống.",
          ],
        },
        {
          h: "6. Quy tắc ứng xử cộng đồng",
          p: [
            "Nghiêm cấm các hành vi lừa đảo, quấy rối, đe dọa, xúc phạm danh dự người khác, quảng cáo trái phép hoặc đăng nội dung vi phạm pháp luật Việt Nam.",
            "Ban quản trị có quyền gỡ bỏ nội dung vi phạm và tạm khóa hoặc khóa vĩnh viễn tài khoản vi phạm để giữ môi trường thể thao văn minh.",
          ],
        },
        {
          h: "7. An toàn và giới hạn trách nhiệm",
          p: [
            "Tính năng theo dõi định vị an toàn là công cụ hỗ trợ thêm dựa trên tín hiệu thiết bị và mạng di động; trong tình huống khẩn cấp, hãy gọi trực tiếp 113 hoặc cơ quan chức năng.",
            "Sport Community là nền tảng kết nối, không chịu trách nhiệm trực tiếp đối với chấn thương thể thao, mất mát tài sản cá nhân tại sân hay các giao dịch chuyển tiền riêng giữa các bên.",
          ],
        },
        {
          h: "8. Cập nhật điều khoản và liên hệ",
          p: [
            "Điều khoản này tuân thủ pháp luật nước Cộng hòa Xã hội Chủ nghĩa Việt Nam và có thể được điều chỉnh khi cần thiết; thay đổi quan trọng sẽ được thông báo trên trang trước khi áp dụng.",
            "Mọi góp ý, khiếu nại hoặc yêu cầu hỗ trợ, vui lòng nhắn trực tiếp tại mục Liên hệ admin.",
          ],
        },
      ]}
    />
  );
}
