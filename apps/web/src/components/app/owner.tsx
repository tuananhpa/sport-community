"use client";
import { useMemo } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { addDays } from "@/lib/date";
import { Empty, ScreenSkeleton, btn, useHydrated } from "@/components/ui";
import { loginHref } from "./common";

export function RequireOwner({ children }: { children: React.ReactNode }) {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const act = useStore((s) => s.act);
  const path = usePathname();
  if (!hydrated) return <ScreenSkeleton />;
  if (!me) return <Empty title="Khu vực dành cho chủ sân" text="Đăng nhập để đăng sân, xem lịch và xác nhận giờ đặt." action={<Link className={btn.primary} href={loginHref(path)}>Đăng nhập hoặc tạo tài khoản</Link>} />;
  // Listing a first court is what makes someone an owner, so that page is open to everyone.
  if (me.role !== "owner" && !path.startsWith("/quan-ly/san/moi")) return <Empty title="Bạn đang ở vai trò người chơi" text="Chuyển sang chủ sân để đăng sân và quản lý lịch. Bạn vẫn vào kèo như thường." action={<button className={btn.primary} onClick={() => act("save-me", { role: "owner" })}>Chuyển sang chủ sân</button>} />;
  return <>{children}</>;
}

/** The venues of the signed-in owner, also the ones still waiting for approval. */
export function useOwnerVenues() {
  const venues = useStore((s) => s.venues);
  const me = useStore((s) => s.me?.id);
  return useMemo(() => venues.filter((v) => !!me && v.ownerId === me), [venues, me]);
}
export const lastDays = (today: string, n: number) => Array.from({ length: n }, (_, i) => addDays(today, i - n + 1));
