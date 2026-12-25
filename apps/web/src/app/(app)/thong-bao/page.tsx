"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Bell, BellRing, CalendarCheck2, CheckCheck, LifeBuoy, MessagesSquare, Users } from "lucide-react";
import { timeAgo } from "@/lib/date";
import { useStore } from "@/lib/store";
import { RequireLogin } from "@/components/app/common";
import { Empty, Title, btn, card, cx, useToast } from "@/components/ui";

function iconFor(href: string) {
  if (href.startsWith("/nhom")) return { Icon: MessagesSquare, bg: "bg-[#dcecff]", fg: "text-[#0a3a80]" };
  if (href.startsWith("/keo")) return { Icon: Users, bg: "bg-[#dff3e4]", fg: "text-[#0d4d2b]" };
  if (href.startsWith("/dat-san") || href.startsWith("/quan-ly")) return { Icon: CalendarCheck2, bg: "bg-[#f6ecd2]", fg: "text-[#5e4508]" };
  if (href.startsWith("/lien-he")) return { Icon: LifeBuoy, bg: "bg-[#fbe3d6]", fg: "text-[#8a3412]" };
  return { Icon: Bell, bg: "bg-raised", fg: "text-ink" };
}

function Notices() {
  const notices = useStore((s) => s.notices);
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const fresh = notices.some((n) => !n.read);
  const [pushState, setPushState] = useState<string>("unsupported");

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushState(Notification.permission);
    }
  }, []);

  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => act("read", {}, true), 2500);
    return () => clearTimeout(t);
  }, [act, fresh]);

  const askBrowserNotify = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const p = await Notification.requestPermission();
    setPushState(p);
    if (p === "granted") toast("Đã bật thông báo trên thiết bị");
  };

  return (
    <div className="max-w-[780px]">
      <Title
        action={
          <div className="flex items-center gap-2">
            {pushState === "default" && (
              <button type="button" onClick={askBrowserNotify} className={cx(btn.ghost, "h-10 px-3.5 text-[14px]")}>
                <BellRing size={16} />Bật thông báo máy
              </button>
            )}
            {fresh && (
              <button type="button" onClick={() => act("read", {}, true)} className={cx(btn.ghost, "h-10 px-3.5 text-[14px]")}>
                <CheckCheck size={16} />Đã đọc hết
              </button>
            )}
          </div>
        }
      >
        Thông báo
      </Title>
      {notices.length === 0 ? (
        <Empty title="Chưa có thông báo" text="Khi có tin nhắn nhóm chat, lời mời vào kèo, thay đổi kèo hay sân xác nhận giờ đặt, bạn sẽ thấy ngay ở đây." />
      ) : (
        <ul className={cx(card, "divide-y divide-line overflow-hidden")}>
          {notices.map((n) => {
            const { Icon, bg, fg } = iconFor(n.href);
            return (
              <li key={n.id}>
                <Link href={n.href} prefetch={false} onClick={() => { if (!n.read) void act("read", { id: n.id }, true); }} className={cx("flex items-start gap-3 p-4 transition hover:bg-raised", !n.read && "bg-accent-pale/30")}>
                  <span className={cx("grid size-9 shrink-0 place-items-center rounded-full", bg, fg)}>
                    <Icon size={17} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={cx("block text-[15px] leading-snug", !n.read && "font-semibold text-ink")}>{n.text}</span>
                    <span className="mt-0.5 block text-[13px] text-faint">{timeAgo(n.at)}</span>
                  </span>
                  {!n.read && <span className="mt-2 size-2.5 shrink-0 rounded-full bg-[#c62828]" aria-label="Chưa đọc" />}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="xem thông báo"><Notices /></RequireLogin>;
}
