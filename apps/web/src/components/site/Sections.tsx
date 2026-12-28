"use client";

import Link from "next/link";
import { RULES } from "@/lib/policy";
import { Named } from "@/components/brand";
import { siteBtn } from "./chrome";

/* ───────────── For venue owners ───────────── */

export function OwnerCta() {
  return (
    <section aria-labelledby="cta-h" className="bg-chalk-2">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-5 px-5 py-8 md:px-10 md:py-12">
        <div>
          <h2 id="cta-h" className="text-[clamp(26px,7vw,34px)] leading-[1.08] md:text-[42px]">Bạn có sân cho thuê?</h2>
          <p className="mt-2 text-[16px] text-moss md:text-[18px]">Đăng sân miễn phí để người chơi tìm thấy.</p>
        </div>
        <Link href="/chu-san/#dang-ky" className={`${siteBtn} bg-night text-chalk hover:bg-night-2 max-sm:w-full`}>Đăng sân của tôi</Link>
      </div>
    </section>
  );
}

/* ───────────── FAQ ───────────── */

/** The five a newcomer asks first; the rest are one tap away in the Hỏi đáp button. */
const FIRST = ["gia-san", "dat-san", "tien-coc", "tuyen-keo", "tim-thay"];
const FAQ = FIRST.map((id) => RULES.find((r) => r.id === id)!);

export function Faq() {
  return (
    <section id="hoi-dap" aria-labelledby="hoi-dap-h" className="mx-auto max-w-[1360px] px-5 py-14 md:grid md:grid-cols-12 md:gap-8 md:px-10 md:py-24 xl:px-0">
      <div className="md:col-span-4">
        <h2 id="hoi-dap-h" className="text-[clamp(28px,7.6vw,36px)] leading-[1.08] md:text-[42px]">Hay được hỏi</h2>
        <p className="mt-3 max-w-[30ch] text-[17px] text-moss">Còn thắc mắc thì <Link href="/lien-he/" className="font-semibold text-night underline underline-offset-4">nhắn cho admin</Link>.</p>
      </div>
      <div className="mt-6 md:col-span-8 md:mt-0">
        {FAQ.map((f, i) => (
          <details key={f.id} open={i === 0} className="group border-b border-night/20 first:border-t">
            <summary className="flex cursor-pointer list-none items-baseline justify-between gap-6 py-4 text-[19px] font-semibold md:text-[21px] [&::-webkit-details-marker]:hidden">
              {f.q}
              <span aria-hidden="true" className="text-[26px] font-normal leading-none text-moss group-open:hidden">+</span>
              <span aria-hidden="true" className="hidden text-[26px] font-normal leading-none text-moss group-open:block">–</span>
            </summary>
            <p className="max-w-[62ch] pb-6 text-[17px]"><Named>{f.a}</Named></p>
          </details>
        ))}
      </div>
    </section>
  );
}
