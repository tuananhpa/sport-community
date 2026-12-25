"use client";
import { useShallow } from "zustand/react/shallow";
import { useState } from "react";
import { formatDay } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { useStore, type BookingStatus } from "@/lib/store";
import { STATUS } from "@/components/app/BookingDetail";
import { RequireOwner, useOwnerVenues } from "@/components/app/owner";
import { Avatar, Empty, Pill, Title, btn, card, cx, personOf, useToast } from "@/components/ui";

const TABS: { key: BookingStatus; label: string }[] = [
  { key: "pending", label: "Chờ xác nhận" },
  ...(FEATURES.deposit ? [{ key: "held" as const, label: "Đang giữ" }] : []),
  { key: "confirmed", label: "Đã xác nhận" },
  { key: "cancelled", label: "Đã hủy" },
];

function OwnerBookings() {
  const venues = useOwnerVenues();
  const slugs = new Set(venues.map((v) => v.slug));
  const all = useStore(useShallow((s) => s.bookings.filter((b) => slugs.has(b.venueSlug) && b.source === "app")));
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const [tab, setTab] = useState<BookingStatus>("pending");
  const live = (b: (typeof all)[number]) => (b.status === "held" && b.expiresAt < Date.now() ? "expired" : b.status);
  const count = (k: BookingStatus) => all.filter((b) => live(b) === k).length;
  const rows = all.filter((b) => live(b) === tab).sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const nameOf = (slug: string) => venues.find((v) => v.slug === slug)?.name;

  return (
    <div className="max-w-[1000px]">
      <Title action={tab === "pending" && rows.length > 1 ? <button className={btn.accent} onClick={async () => { for (const b of rows) if (!(await act("confirm-booking", { id: b.id })).ok) return; toast(`Đã xác nhận ${rows.length} lượt`); }}>Xác nhận {rows.length} lượt</button> : undefined}>Khách đặt sân</Title>
      <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1 sm:grid sm:auto-cols-fr sm:grid-flow-col" role="tablist" aria-label="Trạng thái">
        {TABS.map((t) => (
          <button key={t.key} role="tab" aria-selected={tab === t.key} onClick={() => setTab(t.key)} className={cx("h-[61px] min-w-[106px] flex-1 px-2.5 sm:px-3 rounded-card border text-left transition", tab === t.key ? "border-accent border-[1.5px] bg-accent-pale" : "bg-surface border-line hover:border-control")}>
            <span className="block whitespace-nowrap text-[13px] text-muted">{t.label}</span>
            <span className="block font-semibold num">{count(t.key)}</span>
          </button>
        ))}
      </div>
      <div className="mt-4">
        {rows.length === 0 ? <Empty title={`Không có lượt nào ${TABS.find((t) => t.key === tab)?.label.toLowerCase()}`} /> : (
          <ul className={cx(card, "divide-y divide-line overflow-hidden")}>
            {rows.map((b) => (
              <li key={b.id} className="flex flex-wrap items-center gap-3 p-4">
                <Avatar id={b.userId ?? ""} size={36} />
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{b.guestName ?? personOf(b.userId ?? "").name} <span className="text-faint font-normal num">· {b.payCode}</span></p>
                  <p className="text-[14px] text-muted num">{nameOf(b.venueSlug)} · {formatDay(b.date)} · {minToHHMM(b.start)}–{minToHHMM(b.start + b.slots * 30)}</p>
                  {b.cancelReason && <p className="text-[13px] text-faint">Lý do: {b.cancelReason}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold num">{formatVND(b.total)}</p>
                  <p className="text-[13px] text-faint num">{b.deposit ? `cọc ${formatVND(b.deposit)}` : b.guestPhone}</p>
                </div>
                {tab === "pending" ? (
                  <div className="flex gap-2 w-full sm:w-auto">
                    <button className={cx(btn.accent, "h-10 flex-1")} onClick={() => act("confirm-booking", { id: b.id })}>Xác nhận</button>
                    <button className={cx(btn.ghost, "h-10 flex-1")} onClick={() => { const r = prompt("Lý do từ chối (người chơi sẽ thấy):", "Giờ này sân đã kín"); if (r) act("cancel-booking", { id: b.id, reason: r }); }}>Từ chối</button>
                  </div>
                ) : <Pill tone={STATUS[live(b)].tone}>{STATUS[live(b)].label}</Pill>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  return <RequireOwner><OwnerBookings /></RequireOwner>;
}
