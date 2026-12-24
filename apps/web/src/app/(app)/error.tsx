"use client";
import Link from "next/link";
import { btn, card, cx } from "@/components/ui";

export default function AppError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className={cx(card, "mx-auto max-w-[480px] p-6 text-center")}>
      <h1 className="font-display text-[24px] font-extrabold">Trang tải chưa xong</h1>
      <p className="mt-2 text-muted">Thử tải lại hoặc quay về danh sách.</p>
      <div className="mt-5 flex justify-center gap-2">
        <button type="button" onClick={() => reset()} className={btn.primary}>Tải lại</button>
        <Link href="/nhom/" prefetch={false} className={btn.ghost}>Về nhóm chat</Link>
      </div>
    </div>
  );
}
