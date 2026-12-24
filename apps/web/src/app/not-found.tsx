import type { Metadata } from "next";
import Link from "next/link";
import { Home, MapPin, Users } from "lucide-react";

export const metadata: Metadata = {
  title: "Không tìm thấy trang",
  description: "Đường dẫn bạn mở không tồn tại hoặc đã được chuyển đi.",
};

export default function NotFound() {
  return (
    <main className="grid min-h-dvh place-items-center bg-ground px-5 py-16 text-ink">
      <div className="w-full max-w-[460px] rounded-[24px] border border-line bg-surface p-7 text-center shadow-sm sm:p-9">
        <p className="num font-display text-[56px] font-black leading-none text-accent">404</p>
        <h1 className="mt-3 font-display text-[26px] font-extrabold leading-tight">Không tìm thấy trang</h1>
        <p className="mt-2 text-[15px] leading-relaxed text-muted">
          Trang này không còn hoặc đường dẫn chưa đúng. Bạn có thể quay về trang chủ hoặc tìm sân, tìm kèo ngay.
        </p>
        <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
          <Link href="/san/" className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-ink px-4 text-[15px] font-medium text-white hover:bg-night-2">
            <MapPin size={17} />Tìm sân
          </Link>
          <Link href="/keo/" className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] bg-bib px-4 text-[15px] font-semibold text-[#2a0d00] hover:bg-[#ff8450]">
            <Users size={17} />Tìm kèo
          </Link>
          <Link href="/" className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-control bg-surface px-4 text-[15px] font-medium text-ink hover:bg-raised sm:col-span-2">
            <Home size={17} />Về trang chủ
          </Link>
        </div>
      </div>
    </main>
  );
}
