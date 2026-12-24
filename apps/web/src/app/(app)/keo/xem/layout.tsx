import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Mời bạn vào kèo",
  description: "Bấm vào link để xem sân, giờ chơi, vị trí đang thiếu và tham gia kèo ngay trên Sport Community.",
  openGraph: {
    title: "Mời bạn vào kèo · Sport Community",
    description: "Xem đội hình, vị trí còn trống, địa chỉ sân và bấm Tham gia ngay.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: "Mời bạn vào kèo · Sport Community" }],
  },
  twitter: { card: "summary_large_image", images: ["/assets/og-share.png"] },
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
