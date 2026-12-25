import type { Metadata } from "next";
import { Suspense } from "react";
import SearchVenues from "./SearchVenues";
import { ScreenSkeleton } from "@/components/ui";

export const metadata: Metadata = {
  title: "Tìm sân gần bạn",
  description: "Tìm sân bóng đá mini, pickleball, cầu lông, tennis, bóng rổ, bóng chuyền, bóng bàn gần bạn: ảnh sân, địa chỉ, giờ mở cửa và số liên hệ chủ sân.",
  openGraph: {
    title: "Tìm sân thể thao gần bạn · Sport Community",
    description: "Gần 200 sân đang hoạt động tại TP.HCM, Đồng Nai và Hà Nội — có bản đồ, ảnh sân, giờ mở cửa và số liên hệ.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: "Tìm sân thể thao gần bạn" }],
  },
  twitter: { card: "summary_large_image", images: ["/assets/og-share.png"] },
};

export default function Page() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <SearchVenues />
    </Suspense>
  );
}
