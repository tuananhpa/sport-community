"use client";

import Link from "next/link";
import { useState } from "react";
import { motion, useMotionValueEvent, useScroll } from "motion/react";
import { MapPin, Menu, X } from "lucide-react";
import { Mark, useHydrated } from "@/components/ui";
import { useStore } from "@/lib/store";
import { BRAND, SPORTS } from "@/lib/data";
import { startFlowHref } from "@/lib/flow";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Rises into place once, when it scrolls into view. */
export function Reveal({ children, delay = 0, y = 24, className, as = "div" }: { children: React.ReactNode; delay?: number; y?: number; className?: string; as?: "div" | "li" | "p" | "h2" }) {
  const C = motion[as];
  return (
    <C
      data-reveal
      className={className}
      initial={{ opacity: 0, y }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "0px 0px -12% 0px" }}
      transition={{ duration: 0.7, delay, ease: EASE }}
    >
      {children}
    </C>
  );
}

export const siteBtn =
  "inline-flex items-center justify-center h-12 px-6 rounded-[10px] font-medium transition-[background,transform] duration-200 active:scale-[.97]";

function AppButton({ dark = true }: { dark?: boolean }) {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const href = mine && mine.role === "owner" ? "/quan-ly/" : startFlowHref("/keo/", mine);
  return (
    <Link href={href} className={`${siteBtn} h-10 whitespace-nowrap px-3! text-[15px] sm:px-4! ${dark ? "bg-night text-chalk hover:bg-night-2" : "bg-chalk text-night hover:bg-chalk-2"}`}>
      {mine ? "Mở app" : "Tìm kèo"}
    </Link>
  );
}

const NAV = [
  { href: "/keo/", label: "Tìm kèo", flow: true },
  { href: "/san/", label: "Tìm sân", flow: true },
  { href: "/chu-san/", label: "Chủ sân", flow: false },
  { href: "/#hoi-dap", label: "Hỏi đáp", flow: false },
  { href: "/lien-he/", label: "Liên hệ", flow: false },
] as const;

/**
 * Header of the public intro site (never shown inside the app).
 * `overlay`: fixed over the home page's photo hero, see-through until scrolled, hides while scrolling down.
 */
export function SiteHeader({ overlay }: { overlay?: boolean }) {
  const { scrollY } = useScroll();
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const [solid, setSolid] = useState(!overlay);
  const [hidden, setHidden] = useState(false);
  useMotionValueEvent(scrollY, "change", (y) => {
    if (!overlay) return;
    const prev = scrollY.getPrevious() ?? 0;
    const film = document.getElementById("phim");
    setSolid(film ? film.getBoundingClientRect().bottom < 72 : y > 40);
    setHidden(y > 400 && y > prev);
  });
  const nav = NAV.map((n) => ({ ...n, href: n.flow ? startFlowHref(n.href, mine) : n.href }));
  const light = overlay && !solid;
  const link = `rounded-[8px] px-3 py-2 text-[15px] font-medium ${light ? "hover:bg-white/10" : "hover:bg-chalk-2"}`;

  return (
    <header
      className={`${overlay ? "fixed" : "relative"} inset-x-0 top-0 z-40 transition-[transform,background-color,color,box-shadow] duration-300 ${hidden ? "-translate-y-full" : ""} ${
        light ? "text-white" : "bg-chalk/90 text-night shadow-[0_1px_0_rgba(15,47,35,.08)] backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-5 md:h-[72px] md:px-10">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap text-[16px] sm:text-[17px] font-semibold tracking-[-0.01em]">
          <Mark size={28} />
          {BRAND}
        </Link>
        <nav aria-label="Trang giới thiệu" className="flex items-center gap-1 md:gap-2">
          {nav.map((n) => (
            <Link key={n.label} href={n.href} className={`hidden lg:block ${link}`}>
              {n.label}
            </Link>
          ))}
          {!mine && (
            <Link href="/dang-nhap/" className={`hidden sm:block ${link}`}>
              Đăng nhập
            </Link>
          )}
          {light ? (
            <Link href={startFlowHref("/keo/", mine)} className={`${siteBtn} h-10 whitespace-nowrap bg-white px-3! text-[15px] sm:px-4! text-night hover:bg-chalk`}>
              {mine ? "Mở app" : "Bắt đầu"}
            </Link>
          ) : (
            <AppButton />
          )}
          <details className="group relative lg:hidden">
            <summary aria-label="Mở menu" className={`grid size-10 cursor-pointer list-none place-items-center rounded-[8px] [&::-webkit-details-marker]:hidden ${light ? "hover:bg-white/10" : "hover:bg-chalk-2"}`}>
              <Menu size={22} className="group-open:hidden" />
              <X size={22} className="hidden group-open:block" />
            </summary>
            <div className="absolute right-0 top-12 w-60 rounded-[14px] bg-white p-2 text-night shadow-[0_18px_40px_-12px_rgba(15,47,35,.35)]">
              {[...nav, ...(mine ? [{ href: "/tai-khoan/", label: mine.name }] : [{ href: "/dang-nhap/", label: "Đăng nhập" }])].map((n) => (
                <Link key={n.label} href={n.href} className="flex min-h-11 items-center rounded-[8px] px-3 py-2 text-[15px] font-medium hover:bg-chalk">
                  {n.label}
                </Link>
              ))}
            </div>
          </details>
        </nav>
      </div>
    </header>
  );
}

const WORD = ["S", "P", "O", "R", "T", " ", "C", "O", "M", "M", "U", "N", "I", "T", "Y"];
const HEIGHTS = [82, 64, 100, 72, 90, 0, 76, 96, 66, 88, 70, 100, 62, 84, 74];
const TONES = ["bg-chalk", "bg-chalk-2", "bg-[#a9c4a0]"];

export function SiteFooter() {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;

  const playerLinks = [
    ["Tìm sân gần bạn", startFlowHref("/san/", mine)],
    ["Tìm kèo đang tuyển", startFlowHref("/keo/", mine)],
    ["Mở kèo mới", startFlowHref("/keo/tao/", mine)],
    ["Hồ sơ cá nhân", startFlowHref("/tu-danh-gia/", mine)],
    ["Tìm người chơi", "/nguoi-choi/"],
    ["Nhóm & lịch của tôi", "/nhom/"],
  ] as const;

  const ownerAndSupport = [
    ["Dành cho chủ sân", "/chu-san/"],
    ["Trang quản lý sân", "/quan-ly/"],
    ["Đăng sân mới", "/quan-ly/san/moi/"],
    ["Câu hỏi thường gặp", "/#hoi-dap"],
    ["Liên hệ admin", "/lien-he/"],
    ["Tài khoản của tôi", mine ? "/tai-khoan/" : "/dang-nhap/"],
  ] as const;

  return (
    <footer className="bg-night px-4 pb-24 pt-12 text-chalk sm:px-5 md:px-10 md:pb-12 md:pt-16">
      <div className="mx-auto max-w-[1440px]">
        {/* Architectural block wordmark — crisp single row on both mobile and desktop */}
        <div aria-label={BRAND} role="img" className="flex h-[56px] items-end gap-[2px] sm:h-[96px] sm:gap-1 md:h-[22svh] md:min-h-[140px] md:max-h-[210px]">
          {WORD.map((ch, i) =>
            ch === " " ? (
              <span key={i} className="w-2 sm:w-3.5 md:w-5" />
            ) : (
              <motion.span
                key={i}
                data-reveal
                aria-hidden="true"
                initial={{ scaleY: 0.4, opacity: 0 }}
                whileInView={{ scaleY: 1, opacity: 1 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.035, ease: EASE }}
                style={{ ["--h" as string]: `${HEIGHTS[i]}%` }}
                className={`${TONES[i % 3]} flex h-(--h) flex-1 origin-bottom items-end justify-center text-night`}
              >
                <span className="pb-[0.08em] text-[min(6.2vw,34px)] font-semibold leading-none tracking-[-0.04em] sm:text-[min(6vw,64px)] md:text-[min(6.4vw,104px)]">{ch}</span>
              </motion.span>
            ),
          )}
        </div>

        {/* Balanced, filled multi-column layout */}
        <div className="mt-12 grid gap-10 border-t border-white/12 pt-10 lg:grid-cols-12">
          <div className="flex flex-col justify-between gap-6 lg:col-span-4">
            <div>
              <Link href="/" className="inline-flex items-center gap-2.5 text-[18px] font-semibold text-white">
                <Mark size={28} fg="#3cc46e" bg="#163e2f" />
                {BRAND}
              </Link>
              <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-[#c4d4c0]">
                Tìm sân có ảnh thật, địa chỉ và giờ mở cửa; tạo hồ sơ cá nhân theo vị trí để vào kèo hoặc gọi thêm người chơi cùng khu vực.
              </p>
              <p className="mt-4 inline-flex items-center gap-1.5 text-[14px] text-[#a7bca4]">
                <MapPin size={15} />
                Việt Nam · 7 môn thể thao
              </p>
            </div>
            <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap">
              <Link href="/lien-he/" className={`${siteBtn} h-11 bg-bib px-4 text-[14px] sm:px-5 sm:text-[15px] text-[#2a0d00] hover:bg-[#ff8450]`}>
                Liên hệ admin
              </Link>
              <Link href="/chu-san/" className={`${siteBtn} h-11 bg-white/10 px-4 text-[14px] sm:px-5 sm:text-[15px] text-chalk hover:bg-white/18`}>
                Đăng sân miễn phí
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-8">
            <div>
              <p className="text-[15px] font-semibold text-white">Người chơi</p>
              <ul className="mt-3.5 space-y-2.5">
                {playerLinks.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-[15px] text-[#c4d4c0] underline-offset-4 hover:text-white hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <p className="text-[15px] font-semibold text-white">Môn thể thao</p>
              <ul className="mt-3.5 space-y-2.5">
                {SPORTS.map((s) => (
                  <li key={s.id}>
                    <Link href={startFlowHref(`/san/?mon=${s.id}`, mine)} className="text-[15px] text-[#c4d4c0] underline-offset-4 hover:text-white hover:underline">
                      {s.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="text-[15px] font-semibold text-white">Chủ sân & Hỗ trợ</p>
              <ul className="mt-3.5 space-y-2.5">
                {ownerAndSupport.map(([label, href]) => (
                  <li key={label}>
                    <Link href={href} className="text-[15px] text-[#c4d4c0] underline-offset-4 hover:text-white hover:underline">
                      {label}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Clean legal bar */}
        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-6 text-[14px] text-[#a7bca4] lg:pr-36">
          <span>© 2026 {BRAND} · Việt Nam</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy/" className="hover:text-white hover:underline underline-offset-4">Quyền riêng tư</Link>
            <Link href="/terms/" className="hover:text-white hover:underline underline-offset-4">Điều khoản</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
