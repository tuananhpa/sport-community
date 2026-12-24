import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Tìm người chơi cùng khu vực",
  description: "Xem danh sách người chơi theo môn, trình độ và vị trí để gửi lời mời vào kèo.",
  openGraph: {
    title: "Tìm người chơi · Sport Community",
    description: "Tìm đúng vị trí đang thiếu theo môn và khu vực của bạn.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: "Tìm người chơi · Sport Community" }],
  },
  twitter: { card: "summary_large_image", images: ["/assets/og-share.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
