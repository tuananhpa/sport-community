import { existsSync } from "node:fs";
import path from "node:path";
import type { Metadata } from "next";
import { SiteFooter, SiteHeader } from "@/components/site/chrome";
import credits from "../../../../public/assets/credits.json";

export const metadata: Metadata = { title: "Nguồn ảnh", robots: { index: false } };

/** The licences (CC BY-SA) ask for the author's name somewhere people can reach. Remove a line only with its photo. */
export default function PhotoCredits() {
  const used = credits.filter((c) => existsSync(path.join(process.cwd(), "public", c.file)));
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1440px] px-5 pb-24 pt-12 md:px-10 md:pt-20">
        <h1 className="text-[clamp(40px,9vw,48px)] leading-[1] md:text-[clamp(48px,4.4vw,72px)]">Nguồn ảnh</h1>
        <p className="mt-4 max-w-[60ch] text-[17px]">Ảnh minh họa lấy từ Wikimedia Commons, một số ảnh được cắt và chỉnh màu.</p>
        <ul className="mt-8 max-w-[80ch] divide-y divide-night/12 [&_a]:underline [&_a]:underline-offset-2">
          {used.map((c) => (
            <li key={c.file} className="py-3 text-[16px]"><a href={c.page}>{c.title}</a>, {c.creator}, <a href={c.licenseUrl}>{c.license}</a></li>
          ))}
        </ul>
      </main>
      <SiteFooter />
    </>
  );
}
