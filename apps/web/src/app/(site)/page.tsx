import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import { Doors, SkillDemo, VenueLoop } from "@/components/site/Landing";
import { Faq, OwnerCta } from "@/components/site/Sections";
import { Film } from "@/components/film/Film";
import { BRAND } from "@/lib/data";

export const metadata: Metadata = {
  title: { absolute: `${BRAND}: tìm sân, tuyển kèo quanh bạn` },
  description: "Tìm sân có ảnh, địa chỉ và số liên hệ, vào kèo đang thiếu người, hoặc mở kèo rồi mời đúng vị trí. Bóng đá, pickleball, cầu lông, tennis, bóng rổ, bóng chuyền, bóng bàn.",
  openGraph: { title: `${BRAND}: tìm sân, gọi kèo quanh bạn`, images: ["/assets/film-poster.webp"], locale: "vi_VN", type: "website" },
};

export default function Home() {
  return (
    <>
      <SiteHeader overlay />
      <main>
        <Film />
        <Doors />
        <VenueLoop />
        <SkillDemo />
        <OwnerCta />
        <Faq />
      </main>
      <SiteFooter />
    </>
  );
}
