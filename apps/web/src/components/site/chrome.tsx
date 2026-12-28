"use client";

import Link from "next/link";
import { useState } from "react";
import { useMotionValueEvent, useScroll } from "motion/react";
import { Menu, X } from "lucide-react";
import { useHydrated } from "@/components/ui";
import { useStore } from "@/lib/store";
import { BrandName, Logo, Tagline } from "@/components/brand";
import { startFlowHref } from "@/lib/flow";

export const EASE = [0.22, 1, 0.36, 1] as const;

/** Text stands still while the page scrolls; only the film and the courts move. */
export function Reveal({ children, className, as: C = "div" }: { children: React.ReactNode; className?: string; as?: "div" | "li" | "p" | "h2" }) {
  return <C className={className}>{children}</C>;
}

export const siteBtn =
  "inline-flex items-center justify-center h-12 px-6 rounded-ctl font-medium transition-[background,transform] duration-200";

/** One button: sign in, or go to where a signed-in person needs to be. */
function AccountButton({ light }: { light?: boolean }) {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const [href, label] = !mine ? ["/dang-nhap/", "Đăng nhập"] : mine.role === "owner" ? ["/quan-ly/", "Quản lý sân"] : ["/tai-khoan/", "Tài khoản"];
  return (
    <Link href={href} className={`${siteBtn} h-10 whitespace-nowrap px-3! text-[15px] sm:px-4! ${light ? "bg-white text-night hover:bg-chalk" : "bg-night text-chalk hover:bg-night-2"}`}>
      {label}
    </Link>
  );
}

const NAV = [
  { href: "/san/", label: "Tìm sân", flow: true },
  { href: "/keo/", label: "Tìm kèo", flow: true },
  { href: "/chu-san/", label: "Dành cho chủ sân", flow: false },
  { href: "/#hoi-dap", label: "Hỏi đáp", flow: false },
  { href: "/lien-he/", label: "Liên hệ admin", flow: false },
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
  const link = `rounded-ctl px-3 py-2 text-[15px] font-medium ${light ? "hover:bg-white/10" : "hover:bg-chalk-2"}`;

  return (
    <header
      className={`${overlay ? "fixed" : "relative"} inset-x-0 top-0 z-40 transition-[transform,background-color,color,box-shadow] duration-300 ${hidden ? "-translate-y-full" : ""} ${
        light ? "text-white" : "bg-chalk/90 text-night shadow-[0_1px_0_rgba(15,47,35,.08)] backdrop-blur-md"
      }`}
    >
      <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 sm:px-5 md:h-[72px] md:px-10">
        <Link href="/" className="flex items-center gap-2 whitespace-nowrap text-[16px] sm:text-[17px] font-semibold tracking-[-0.01em]">
          <Logo size={28} dark={light} />
          <BrandName />
        </Link>
        <nav aria-label="Trang giới thiệu" className="flex items-center gap-1 md:gap-2">
          {nav.map((n) => (
            <Link key={n.label} href={n.href} className={`hidden lg:block ${link}`}>
              {n.label}
            </Link>
          ))}
          <AccountButton light={light} />
          <details className="group relative lg:hidden">
            <summary aria-label="Mở menu" className={`grid size-10 cursor-pointer list-none place-items-center rounded-ctl [&::-webkit-details-marker]:hidden ${light ? "hover:bg-white/10" : "hover:bg-chalk-2"}`}>
              <Menu size={22} className="group-open:hidden" />
              <X size={22} className="hidden group-open:block" />
            </summary>
            <div className="absolute right-0 top-12 w-60 rounded-card bg-white p-2 text-night shadow-[0_18px_40px_-12px_rgba(15,47,35,.35)]">
              {nav.map((n) => (
                <Link key={n.label} href={n.href} className="flex min-h-11 items-center rounded-ctl px-3 py-2 text-[15px] font-medium hover:bg-chalk">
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

export function SiteFooter() {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;

  const playerLinks = [
    ["Tìm sân", "/san/"],
    ["Tìm kèo", "/keo/"],
    ["Mở kèo", startFlowHref("/keo/tao/", mine)],
    ["Tìm người chơi", "/nguoi-choi/"],
    ["Hồ sơ của tôi", startFlowHref("/tu-danh-gia/", mine)],
  ] as const;

  const ownerAndSupport = [
    ["Dành cho chủ sân", "/chu-san/"],
    ["Quản lý sân", "/quan-ly/"],
    ["Câu hỏi thường gặp", "/#hoi-dap"],
    ["Liên hệ admin", "/lien-he/"],
  ] as const;

  return (
    <footer className="bg-night px-5 pb-24 pt-12 text-chalk md:px-10 md:pb-12 md:pt-16">
      <div className="mx-auto max-w-[1360px]">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <Link href="/" className="font-display text-[clamp(34px,4.6vw,64px)] font-extrabold leading-[1]"><BrandName /></Link>
            <p className="mt-4 max-w-[34ch] text-[18px] text-[#c4d4c0]"><Tagline>Tìm sân thể thao và người chơi cùng quanh bạn.</Tagline></p>
          </div>
          <div className="grid grid-cols-2 gap-8 lg:col-span-6">
            {([["Người chơi", playerLinks], ["Chủ sân và hỗ trợ", ownerAndSupport]] as const).map(([title, links]) => (
              <div key={title}>
                <p className="text-[16px] font-semibold text-white">{title}</p>
                <ul className="mt-2">
                  {links.map(([label, href]) => (
                    <li key={label}><Link href={href} className="inline-flex min-h-10 items-center text-[16px] text-[#c4d4c0] underline-offset-4 hover:text-white hover:underline">{label}</Link></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-white/12 pt-6 text-[14px] text-[#a7bca4] lg:pr-36">
          <span>© 2026 <BrandName /> · Việt Nam</span>
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            <Link href="/privacy/" className="inline-flex min-h-11 items-center hover:text-white hover:underline underline-offset-4">Quyền riêng tư</Link>
            <Link href="/terms/" className="inline-flex min-h-11 items-center hover:text-white hover:underline underline-offset-4">Điều khoản</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
