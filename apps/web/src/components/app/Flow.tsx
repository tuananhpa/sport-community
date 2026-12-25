"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useStore } from "@/lib/store";
import { useHydrated } from "@/components/ui";

/** The one thing a new member still has to do, said once above the lists. */
export function FlowBar() {
  const path = usePathname();
  const ready = useHydrated();
  const me = useStore((s) => s.me);
  if (!ready || !me || Object.keys(me.skills).length > 0 || !/^\/(san|keo|nguoi-choi)\/?$/.test(path)) return null;
  return (
    <p className="border-b border-line bg-bib-pale px-4 py-2.5 text-[15px] sm:px-6 lg:px-10">
      Bạn chưa có hồ sơ nên chủ kèo chưa tìm thấy bạn. <Link href="/tu-danh-gia/" className="font-semibold underline underline-offset-4">Tạo hồ sơ của tôi</Link>
    </p>
  );
}
