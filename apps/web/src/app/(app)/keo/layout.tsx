import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tuyển kèo đang thiếu người",
  description: "Vào kèo thể thao đang thiếu đúng vị trí của bạn, hoặc mở kèo mới và gửi link mời bạn bè cùng chơi.",
  openGraph: {
    title: "Tuyển kèo đang thiếu người · Sport Community",
    description: "Xem kèo đang mở theo môn, trình độ và vị trí. Vào kèo một chạm, có sẵn nhóm chat và lịch chơi.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: "Tuyển kèo thể thao · Sport Community" }],
  },
  twitter: { card: "summary_large_image", images: ["/assets/og-share.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
