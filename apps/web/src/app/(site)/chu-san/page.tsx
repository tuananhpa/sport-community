import type { Metadata } from "next";
import { Suspense } from "react";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { OwnerPage } from "@/components/site/Owner";

export const metadata: Metadata = {
  title: "Dành cho chủ sân",
  description: "Đăng sân lên Sport Community miễn phí: ảnh thật, giờ mở cửa, bảng giá và số Zalo để người chơi quanh khu vực tìm thấy.",
};

export default function ChuSan() {
  return (
    <>
      <SiteHeader />
      <main>
        <Suspense>
          <OwnerPage />
        </Suspense>
      </main>
      <SiteFooter />
    </>
  );
}
