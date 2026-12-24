import type { Metadata } from "next";
import { Suspense } from "react";
import SearchVenues from "./SearchVenues";
import { ScreenSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Tìm sân gần bạn", description: "Tìm sân bóng đá mini, pickleball, cầu lông, tennis, bóng rổ, bóng chuyền gần bạn: ảnh sân, địa chỉ, giờ mở cửa, giá hoặc số Zalo chủ sân." };

export default function Page() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <SearchVenues />
    </Suspense>
  );
}
