"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, Check } from "lucide-react";
import { todayISO } from "@/lib/date";
import { useStore } from "@/lib/store";
import { cx, useHydrated } from "@/components/ui";

/** Where someone is on the way from signing in to standing on a court, and the one button that takes them further. */
export function FlowBar() {
  const path = usePathname();
  const ready = useHydrated();
  const me = useStore((s) => s.me);
  const playing = useStore((s) => s.matches.some((m) => !m.cancelled && m.date >= todayISO() && m.members.some((x) => x.userId === s.me?.id && (x.status === "going" || x.status === "waitlist"))));
  if (!ready || !/^\/(san|keo|nguoi-choi|tu-danh-gia|dang-nhap|lich-cua-toi)/.test(path)) return null;
  const steps = [
    { label: "Đăng nhập", href: "/dang-nhap/", go: "Đăng nhập hoặc tạo tài khoản", done: !!me },
    { label: "Hồ sơ cá nhân", href: "/tu-danh-gia/", go: "Tạo hồ sơ cá nhân", done: !!me && Object.keys(me.skills).length > 0 },
    { label: "Tìm sân / kèo", href: "/keo/", go: "Tìm sân hoặc tìm kèo", done: playing },
    { label: "Ra sân", href: "/lich-cua-toi/", go: "Xem lịch của tôi", done: false },
  ];
  const at = steps.findIndex((s) => !s.done);
  const next = steps[at];
  const here = path.startsWith(next.href.replace(/\/$/, "")) || (at === 2 && path.startsWith("/san"));
  return (
    <nav aria-label="Các bước" className="border-b border-line bg-surface">
      <div className="mx-auto flex max-w-[1180px] items-center gap-3 px-4 py-2 sm:px-6 lg:px-10">
        <ol className="flex min-w-0 flex-1 items-center">
          {steps.map((s, i) => (
            <li key={s.label} className={cx("flex items-center", i > 0 && "min-w-0 flex-1 sm:flex-none")}>
              {i > 0 && <span aria-hidden="true" className={cx("mx-2 h-0.5 w-full min-w-2 rounded-full sm:w-8 lg:w-12", i <= at ? "bg-accent" : "bg-line")} />}
              <Link href={s.href} aria-current={i === at ? "step" : undefined} className="flex min-h-10 shrink-0 items-center gap-2">
                <span className={cx("num grid size-7 place-items-center rounded-full text-[13px] font-bold", s.done ? "bg-accent text-white" : i === at ? "bg-bib text-[#2a0d00]" : "bg-line text-muted")}>{s.done ? <Check size={15} strokeWidth={3} aria-label="Đã xong" /> : i + 1}</span>
                <span className={cx("whitespace-nowrap text-[14px]", i === at ? "font-semibold" : "text-muted max-sm:sr-only")}>{s.label}</span>
              </Link>
            </li>
          ))}
        </ol>
        {!here && <Link href={next.href} className="hidden h-10 shrink-0 items-center gap-1.5 rounded-ctl bg-bib px-4 text-[15px] font-semibold text-[#2a0d00] transition hover:bg-[#ff8450] md:inline-flex">{next.go}<ArrowRight size={16} /></Link>}
      </div>
    </nav>
  );
}
