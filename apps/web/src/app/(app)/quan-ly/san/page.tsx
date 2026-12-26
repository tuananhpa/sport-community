"use client";
import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { minPrice } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { hasContact, hasPrice, thumb, venueHref } from "@/lib/venue";
import { PriceSheet } from "@/components/app/PriceSheet";
import { RequireOwner, useOwnerVenues } from "@/components/app/owner";
import { Empty, Pill, SportChip, Title, btn, card, cx } from "@/components/ui";

function MyVenues() {
  const venues = useOwnerVenues();
  const [pricing, setPricing] = useState("");
  const priced = venues.find((v) => v.slug === pricing);
  return (
    <div className="max-w-[1000px]">
      <Title sub={<>Muốn đổi tên, địa chỉ hoặc ảnh sân thì <Link href="/lien-he/" className="font-medium text-accent underline underline-offset-4">nhắn admin</Link>.</>} action={<Link href="/quan-ly/san/moi/" className={btn.primary}><Plus size={18} />Đăng sân</Link>}>Sân của tôi</Title>
      {!venues.length && <Empty title="Bạn chưa đăng sân nào" text="Điền thông tin, tải ảnh sân và nhập giá nếu có. Admin duyệt xong là người chơi tìm thấy." />}
      <ul className="grid gap-4 sm:grid-cols-2">
        {venues.map((v) => (
          <li key={v.slug} className={cx(card, "overflow-hidden flex")}>
            <img src={thumb(v.photos[0])} alt="" width={160} height={160} className="w-[120px] shrink-0 object-cover sm:w-[150px] bg-line" />
            <div className="p-4 flex-1 min-w-0">
              <SportChip id={v.sport} />
              <p className="mt-1 text-[17px] font-semibold leading-snug">{v.name}</p>
              <p className="text-[14px] text-muted">{v.district} · {v.courts.length > 0 && `${v.courts.length} sân con · `}{hasPrice(v) ? `từ ${formatVND(minPrice(v)!)}` : hasContact(v) ? "chưa có giá, khách hỏi qua Zalo" : "chưa có giá"}</p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {v.status === "pending_review" ? <Pill tone="warn">Chờ admin duyệt</Pill> : v.status === "hidden" ? <Pill tone="neutral">Đang ẩn</Pill> : <Pill tone="ok">Đang hiển thị</Pill>}
                <Link href={venueHref(v)} className="text-[14px] font-medium text-accent">Xem trang</Link>
              </div>
              <button type="button" onClick={() => setPricing(v.slug)} className={cx(btn.ghost, "mt-2")}>{hasPrice(v) ? "Sửa giá" : "Nhập giá"}</button>
            </div>
          </li>
        ))}
      </ul>
      {priced && <PriceSheet key={priced.slug} v={priced} onClose={() => setPricing("")} />}
    </div>
  );
}

export default function Page() {
  return <RequireOwner><MyVenues /></RequireOwner>;
}
