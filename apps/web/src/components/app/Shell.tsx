"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Bell, CalendarDays, LifeBuoy, IdCard, UserSearch, LayoutGrid, MapPin, MessagesSquare, ClipboardCheck, Store, User, Users, CalendarRange } from "lucide-react";
import { BrandName, Logo } from "@/components/brand";
import { useStore } from "@/lib/store";
import { Live } from "@/components/Live";
import { ProfileAsk } from "@/components/app/Flow";
import { SafetyMonitor } from "@/components/app/SafetyMonitor";
import { SAFETY_ALERT } from "@/lib/safety";
import { ChatBot, ChatButton } from "@/components/ChatBot";
import { Avatar, Slide, Toaster, cx } from "@/components/ui";

const PLAYER = [
  { href: "/san/", label: "Tìm sân", icon: MapPin },
  { href: "/keo/", label: "Tìm kèo", icon: Users },
  { href: "/nhom/", label: "Nhóm chat", short: "Nhóm", icon: MessagesSquare },
  { href: "/lich-cua-toi/", label: "Lịch của tôi", short: "Lịch", icon: CalendarDays },
];
// On the wide sidebar only; phones reach these from the step bar, the game list and the account screen.
const PLAY = [
  { href: "/nguoi-choi/", label: "Tìm người chơi", icon: UserSearch },
  { href: "/tu-danh-gia/", label: "Hồ sơ của tôi", icon: IdCard },
];
const OWNER = [
  { href: "/quan-ly/", label: "Tổng quan", icon: LayoutGrid },
  { href: "/quan-ly/lich/", label: "Lịch sân", icon: CalendarRange },
  { href: "/quan-ly/dat-san/", label: "Đặt sân", icon: ClipboardCheck },
  { href: "/quan-ly/san/", label: "Sân của tôi", short: "Sân", icon: Store },
];

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const me = useStore((s) => s.me);
  const online = useStore((s) => s.online);
  const unread = useStore((s) => s.notices.filter((n) => n.userId === s.me?.id && !n.read).length);
  const unreadChats = useStore((s) => {
    const uid = s.me?.id;
    if (!uid) return 0;
    let count = 0;
    for (const c of s.chats) {
      if (!c.memberIds.includes(uid)) continue;
      const seen = s.lastRead[c.id] ?? 0;
      if (s.messages.some((m) => m.chatId === c.id && !m.system && m.userId !== uid && m.at > seen)) count++;
    }
    return count;
  });

  const owner = me?.role === "owner";
  // Two separate areas: the player app, and the owner's admin under /quan-ly (its own nav and dark frame).
  const admin = path.startsWith("/quan-ly");
  const isOn = (href: string) => (href === "/quan-ly/" ? path === "/quan-ly/" || path === "/quan-ly" : path.startsWith(href.replace(/\/$/, "")));
  const ACCOUNT = { href: "/tai-khoan/", label: "Tài khoản", icon: User };
  const mobile = admin ? [...OWNER, { href: "/san/", label: "App", icon: MapPin }] : [...PLAYER, ACCOUNT];
  const switchTo = admin ? { href: "/san/", label: "Về app người chơi" } : owner ? { href: "/quan-ly/", label: "Trang quản lý sân" } : null;

  const NavLink = ({ href, label, icon: Icon, badge }: { href: string; label: string; icon: typeof MapPin; badge?: number }) => (
    <Link
      href={href}
      aria-current={isOn(href) ? "page" : undefined}
      className={cx(
        "flex items-center gap-2.5 h-10 px-3 rounded-ctl text-[15px] transition",
        admin
          ? isOn(href) ? "bg-white/12 text-white font-medium" : "text-[#b8c9bf] hover:text-white hover:bg-white/8"
          : isOn(href) ? "bg-ink text-white font-medium" : "text-muted hover:text-ink hover:bg-[#f4f6f2]",
      )}
    >
      <Icon size={17} strokeWidth={1.6} />
      <span className="flex-1 truncate">{label}</span>
      {!!badge && badge > 0 && (
        <span className="num min-w-[20px] h-5 px-1.5 rounded-full bg-[#c62828] text-white text-[11px] font-bold grid place-items-center">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
    </Link>
  );

  const Brand = ({ dark }: { dark?: boolean }) => (
    <Link href={admin ? "/quan-ly/" : "/san/"} className="flex items-center gap-2.5 min-w-0">
      <Logo size={26} dark={dark} fg={dark ? "#3cc46e" : undefined} bg={dark ? "#0f2f23" : "#ffffff"} />
      <span className="min-w-0 leading-tight">
        <span className="block font-semibold tracking-[-0.02em] truncate"><BrandName /></span>
        {admin && <span className="block text-[12px] font-semibold text-white/75">Khu quản lý sân</span>}
      </span>
    </Link>
  );

  return (
    <div className={cx("min-h-dvh lg:grid lg:grid-cols-[256px_1fr]", admin && "bg-ground")}>
      <aside className={cx("hidden lg:flex flex-col sticky top-0 h-dvh px-3 py-5", admin ? "bg-night text-white" : "border-r border-line")}>
        <div className="px-3 mb-7">
          <Brand dark={admin} />
        </div>
        {admin ? (
          <nav className="space-y-0.5" aria-label="Quản lý sân">
            <p className="px-3 mb-1.5 text-[13px] text-[#8fa89a]">Quản lý sân</p>
            {OWNER.map((n) => <NavLink key={n.href} {...n} />)}
            <NavLink href="/thong-bao/" label="Thông báo" icon={Bell} badge={unread} />
            <NavLink href="/lien-he/" label="Liên hệ admin" icon={LifeBuoy} />
          </nav>
        ) : (
          <nav className="space-y-0.5" aria-label="Người chơi">
            {[...PLAYER.slice(0, 2), ...PLAY, ...PLAYER.slice(2)].map((n) => (
              <NavLink key={n.href} {...n} badge={n.href === "/nhom/" ? unreadChats : undefined} />
            ))}
            <NavLink href="/thong-bao/" label="Thông báo" icon={Bell} badge={unread} />
            <ChatButton label="Hỏi đáp" className="text-muted hover:text-ink hover:bg-[#f4f6f2]" />
            <NavLink href="/lien-he/" label="Liên hệ admin" icon={LifeBuoy} />
          </nav>
        )}
        {switchTo && (
          <Link href={switchTo.href} className={cx("mt-8 mx-1 flex items-center justify-between rounded-card px-3 py-2.5 text-[14px] font-medium", admin ? "bg-white/8 text-white hover:bg-white/12" : "bg-[#efeafc] text-[#4b2fb0] hover:bg-[#e6defb]")}>
            {switchTo.label}
            <span aria-hidden="true">→</span>
          </Link>
        )}
        <div className="mt-auto space-y-2">
          <Link href="/" className={cx("block px-3 text-[13px]", admin ? "text-[#8fa89a] hover:text-white" : "text-faint hover:text-ink")}>
            ← Trang giới thiệu
          </Link>
          {me ? (
            <Link href="/tai-khoan/" className={cx("flex items-center gap-2.5 p-2 rounded-card", admin ? "hover:bg-white/8" : "hover:bg-[#f4f6f2]", isOn("/tai-khoan/") && !admin && "bg-[#e4e9de]")}>
              <Avatar id={me.id} size={34} />
              <span className="min-w-0">
                <span className="block text-[15px] font-medium truncate">{me.name}</span>
                <span className={cx("block text-[13px]", admin ? "text-[#8fa89a]" : "text-faint")}>{owner ? "Chủ sân" : "Người chơi"}</span>
              </span>
            </Link>
          ) : !path.startsWith("/dang-nhap") && (
            <Link href="/dang-nhap/" className="flex items-center justify-center h-10 rounded-ctl bg-ink text-white font-medium">Đăng nhập</Link>
          )}
        </div>
      </aside>

      <div className="min-w-0 flex flex-col">
        <header className={cx("lg:hidden sticky top-0 z-30 h-14 px-4 flex items-center justify-between gap-2 border-b backdrop-blur-md", admin ? "bg-night/95 text-white border-white/10" : "bg-ground/90 border-line")}>
          <Brand dark={admin} />
          <div className="flex items-center">
            {switchTo && (
              <Link href={switchTo.href} className={cx("mr-1 rounded-full px-3 py-1.5 text-[13px] font-medium whitespace-nowrap", admin ? "bg-white/10" : "bg-[#efeafc] text-[#4b2fb0]")}>
                {admin ? "Về app" : "Quản lý"}
              </Link>
            )}
            {!admin && <ChatButton className="hover:bg-raised" />}
            <Link href="/thong-bao/" className={cx("relative grid place-items-center size-11 -mr-2 rounded-full", admin ? "hover:bg-white/10" : "hover:bg-raised")} aria-label={unread ? `Thông báo, ${unread} chưa đọc` : "Thông báo"}>
              <Bell size={20} strokeWidth={1.6} />
              {unread > 0 && <span className="num absolute top-1.5 right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#c62828] text-white text-[11px] font-bold grid place-items-center">{unread > 99 ? "99+" : unread}</span>}
            </Link>
          </div>
        </header>
        {!online && <p role="status" className="bg-warn-bg px-4 py-2 text-[14px] text-warn-ink lg:px-10">Chưa kết nối được máy chủ nên chỉ xem được danh sách sân. Trang sẽ tự thử lại.</p>}
        <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-10 pt-4 sm:pt-5 lg:pt-8 pb-[calc(6.5rem+env(safe-area-inset-bottom))] lg:pb-12">{children}</main>
      </div>

      <nav aria-label="Điều hướng chính" className={cx("lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 border-t backdrop-blur-md pb-[env(safe-area-inset-bottom)]", admin ? "bg-night/95 border-white/10" : "bg-surface/95 border-line")}>
        <Slide on={path} className="grid justify-center"><span className={cx("h-[3px] w-8 rounded-b-full", admin ? "bg-bib" : "bg-accent")} /></Slide>
        {mobile.map(({ href, label, icon: Icon, ...rest }) => {
          const on = isOn(href);
          return (
            <Link key={href} href={href} aria-current={on ? "page" : undefined} className={cx("tap relative flex flex-col items-center justify-center gap-0.5 h-16 text-[12px]", admin ? (on ? "text-white font-semibold" : "text-[#8fa89a]") : on ? "text-ink font-semibold" : "text-faint")}>
              {on && <span aria-hidden="true" className={cx("slide-own absolute top-0 h-[3px] w-8 rounded-b-full", admin ? "bg-bib" : "bg-accent")} />}
              <span className="relative">
                <Icon size={21} strokeWidth={on ? 2.1 : 1.6} />
                {href === "/nhom/" && unreadChats > 0 && (
                  <span className="num absolute -top-1 -right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#c62828] text-white text-[10px] font-bold grid place-items-center">
                    {unreadChats > 9 ? "9+" : unreadChats}
                  </span>
                )}
              </span>
              <span className="truncate max-w-full px-1">{"short" in rest ? (rest as { short: string }).short : label}</span>
            </Link>
          );
        })}
      </nav>
      <Live />
      {SAFETY_ALERT && <SafetyMonitor />}
      <Toaster />
      <ProfileAsk />
      {!admin && <ChatBot inApp />}
    </div>
  );
}
