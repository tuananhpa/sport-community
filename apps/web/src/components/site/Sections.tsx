"use client";

import Link from "next/link";
import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useChat } from "@/lib/chat";
import { RULES } from "@/lib/policy";
import { cx } from "@/components/ui";
import { EASE, Reveal, siteBtn } from "./chrome";

/* ───────────── CTA: the owner's first step, already open ───────────── */

export function OwnerCta() {
  const [name, setName] = useState("");
  const href = `/chu-san/?ten=${encodeURIComponent(name)}#dang-ky`;
  return (
    <section aria-labelledby="cta-h" className="bg-night text-chalk">
      <div className="mx-auto grid max-w-[1440px] gap-8 px-5 py-12 md:grid-cols-12 md:items-center md:px-10 md:py-16">
        <div className="md:col-span-6">
          <p className="text-[14px] font-semibold uppercase tracking-[0.08em] text-bib">Dành cho chủ sân</p>
          <h2 id="cta-h" className="mt-2 text-[clamp(34px,9vw,48px)] font-semibold leading-[1.02] tracking-[-0.03em] md:text-[clamp(44px,4.4vw,68px)]">
            Có sân? Đăng lên miễn phí.
          </h2>
          <p className="mt-4 max-w-[44ch] text-[16px] text-chalk/85 md:text-[17px]">
            Để lại tên sân và số điện thoại, admin liên hệ xác nhận và đưa sân lên trang để người chơi quanh khu vực tìm thấy ngay.
          </p>
        </div>
        <Reveal y={28} className="md:col-span-5 md:col-start-8">
          <form
            data-ui
            onSubmit={(e) => { e.preventDefault(); window.location.href = href; }}
            className="w-full rounded-[20px] bg-white p-6 text-ink shadow-[0_24px_60px_rgba(0,0,0,.35)]"
          >
            <p className="text-[18px] font-semibold">Đăng sân của bạn</p>
            <label className="mt-4 block text-[14px] font-medium" htmlFor="ten-san">Tên sân</label>
            <input id="ten-san" value={name} onChange={(e) => setName(e.target.value)} required placeholder="Ví dụ: Sân cầu lông Ánh Sáng" className="mt-1.5 h-12 w-full rounded-[8px] border border-control px-3 text-[16px] outline-none focus:border-ink" />
            <button className={`${siteBtn} mt-5 h-[50px] w-full bg-ink text-white hover:bg-night-2`}>Tiếp tục đăng sân</button>
          </form>
        </Reveal>
      </div>
    </section>
  );
}


/* ───────────── FAQ: index cards in a drawer ───────────── */

const FAQ = RULES.filter((r) => r.faq);

export function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <section id="hoi-dap" aria-labelledby="hoi-dap-h" className="mx-auto grid max-w-[1440px] gap-8 px-5 py-10 md:grid-cols-12 md:px-10 md:py-16">
      <div className="md:col-span-4">
        <h2 id="hoi-dap-h" className="text-[clamp(30px,8.2vw,42px)] font-semibold leading-[1.04] tracking-[-0.03em] md:text-[clamp(40px,4vw,58px)]">Hay được hỏi</h2>
        <p className="mt-3 max-w-[34ch] text-[15px] sm:text-[16px] text-moss">Chưa thấy câu bạn cần? Mở hỏi đáp hoặc nhắn trực tiếp cho admin.</p>
        <div className="mt-5 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap"><button type="button" onClick={() => useChat.getState().setOpen(true)} className={`${siteBtn} bg-night px-4 text-[14px] sm:px-6 sm:text-[15px] text-chalk hover:bg-night-2`}>Mở hỏi đáp</button><Link href="/lien-he/" className={`${siteBtn} bg-white px-4 text-[14px] sm:px-6 sm:text-[15px] hover:bg-raised`}>Liên hệ admin</Link></div>
      </div>
      <div className="md:col-span-8">
        {FAQ.map((f, i) => {
          const isOpen = open === i;
          return (
            <Reveal key={f.id} delay={i * 0.04} y={16} className="border-b-2 border-night/15 first:border-t-2">
              <h3>
                <button aria-expanded={isOpen} aria-controls={`faq-${i}`} onClick={() => setOpen(isOpen ? -1 : i)} className="group flex w-full items-center gap-4 py-5 text-left md:py-6">
                  <span className="hidden w-28 shrink-0 text-[14px] font-medium text-moss md:block">{f.topic}</span>
                  <span className="flex-1 text-[19px] font-medium md:text-[22px]">{f.q}</span>
                  <span aria-hidden="true" className={cx("grid h-10 w-10 shrink-0 place-items-center rounded-full text-[22px] transition-[transform,background] duration-300", isOpen ? "rotate-45 bg-night text-chalk" : "bg-chalk-2 group-hover:bg-[#a9c4a0]")}>+</span>
                </button>
              </h3>
              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div id={`faq-${i}`} initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.35, ease: EASE }} className="overflow-hidden">
                    <p className="max-w-[60ch] pb-6 text-[17px] md:pl-32">{f.a}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </Reveal>
          );
        })}
      </div>
    </section>
  );
}
