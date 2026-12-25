import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { CourtsToScale, HalfWay, VenueLoop } from "@/components/site/Landing";
import { Faq, OwnerCta } from "@/components/site/Sections";
import { Film } from "@/components/film/Film";
import { BRAND } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: `${BRAND}: tìm sân, tìm kèo quanh bạn` },
  description: "Tìm sân có ảnh, địa chỉ và số liên hệ, vào kèo đang thiếu người, hoặc mở kèo rồi mời đúng vị trí. Bóng đá, pickleball, cầu lông, tennis, bóng rổ, bóng chuyền, bóng bàn.",
  openGraph: {
    title: `${BRAND}: tìm sân, tìm kèo quanh bạn`,
    description: "Xem sân và kèo tự do. Gần 200 sân thể thao có địa chỉ, ảnh sân và số liên hệ tại TP.HCM, Đồng Nai, Hà Nội.",
    images: [{ url: "/assets/og-share.png", width: 1200, height: 630, alt: `${BRAND} — Tìm sân, tuyển kèo quanh bạn` }],
    locale: "vi_VN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: `${BRAND}: tìm sân, tìm kèo quanh bạn`,
    description: "Xem sân và kèo tự do. Gần 200 sân thể thao có địa chỉ, ảnh sân và số liên hệ.",
    images: ["/assets/og-share.png"],
  },
};

export default function Home() {
  return (
    <>
      <SiteHeader overlay />
      <main>
        <Film />
        <HalfWay />
        <CourtsToScale />
        <VenueLoop />
        <Faq />
        <OwnerCta />
      </main>
      <SiteFooter />
    </>
  );
}
