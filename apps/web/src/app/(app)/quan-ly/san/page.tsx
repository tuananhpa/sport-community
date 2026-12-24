"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
import { minPrice } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { hasContact, hasPrice, thumb, venueHref } from "@/lib/venue";
import { RequireOwner, useOwnerVenues } from "@/components/app/owner";
import { Empty, Pill, SportChip, Title, btn, card, cx } from "@/components/ui";

function MyVenues() {
  const venues = useOwnerVenues();
  return (
    <div className="max-w-[1000px]">
      <Title sub="Cần sửa thông tin thì nhắn admin ở trang Liên hệ" action={<Link href="/quan-ly/san/moi/" className={btn.primary}><Plus size={18} />Đăng sân</Link>}>Sân của tôi</Title>
      {!venues.length && <Empty title="Bạn chưa đăng sân nào" text="Điền thông tin, tải ảnh sân và bảng giá. Admin duyệt xong là người chơi tìm thấy." />}
      <ul className="grid gap-4 sm:grid-cols-2">
        {venues.map((v) => (
          <li key={v.slug} className={cx(card, "overflow-hidden flex")}>
            <img src={thumb(v.photos[0])} alt="" width={160} height={160} className="w-[120px] sm:w-[150px] object-cover bg-line" />
            <div className="p-4 flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2"><p className="font-semibold leading-snug">{v.name}</p><SportChip id={v.sport} /></div>
              <p className="text-[14px] text-muted">{v.district} · {v.courts.length} sân con · {hasPrice(v) ? `từ ${formatVND(minPrice(v)!)}` : hasContact(v) ? "chưa có giá, khách hỏi qua Zalo" : "chưa có giá"}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {v.status === "pending_review" ? <Pill tone="warn">Chờ admin duyệt</Pill> : v.status === "hidden" ? <Pill tone="neutral">Đang ẩn</Pill> : <Pill tone="ok">Đang hiển thị</Pill>}
                <Link href={venueHref(v)} className="text-[14px] font-medium text-accent">Xem trang</Link>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function Page() {
  return <RequireOwner><MyVenues /></RequireOwner>;
}
