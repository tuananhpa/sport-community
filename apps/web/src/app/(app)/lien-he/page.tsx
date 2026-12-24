import type { Metadata } from "next";
import { Suspense } from "react";
import { ContactAdmin } from "@/components/app/ContactAdmin";
import { ScreenSkeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Liên hệ admin", description: "Hỏi về sân, báo lỗi, quên mật khẩu hoặc góp ý: để lại lời nhắn, admin sẽ trả lời bạn." };

export default function Page() {
  return <Suspense fallback={<ScreenSkeleton />}><ContactAdmin /></Suspense>;
}
