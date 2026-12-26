"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { Plus } from "lucide-react";
import { formatDay, fromISO, todayISO, weekdayShort } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { RequireOwner, lastDays, useOwnerVenues } from "@/components/app/owner";
import { Avatar, Empty, Pill, btn, card, cx, personOf, useToast } from "@/components/ui";

function Overview() {
  const all = useOwnerVenues();
  const venues = all.filter((v) => !v.status || v.status === "published");
  const bookings = useStore((s) => s.bookings);
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const [scope, setScope] = useState<string>("all");
  const today = todayISO();
  const vs = scope === "all" ? venues : venues.filter((v) => v.slug === scope);
  const slugs = new Set(vs.map((v) => v.slug));
  const mine = bookings.filter((b) => slugs.has(b.venueSlug));

  const days = lastDays(today, 7);
  const series = useMemo(
    () =>
      days.map((d) => {
        const sum = mine.filter((b) => b.date === d && (b.status === "confirmed" || b.status === "completed")).reduce((a, b) => a + b.total, 0);
        return { d, sum };
      }),
    [days.join(), vs, mine], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const week = series.reduce((a, x) => a + x.sum, 0);
  const fill = vs.reduce(
    (a, v) => {
      days.forEach((d) => {
        a.sold += mine.filter((b) => b.venueSlug === v.slug && b.date === d && b.source !== "block" && (b.status === "confirmed" || b.status === "completed")).reduce((n, b) => n + b.slots, 0);
        a.total += ((v.close - v.open) / 30) * v.courts.length;
      });
      return a;
    },
    { sold: 0, total: 0 },
  );
  const pending = mine.filter((b) => b.status === "pending").sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start));
  const todayList = mine.filter((b) => b.date === today && ["confirmed", "pending", "held"].includes(b.status));
  const max = Math.max(...series.map((x) => x.sum), 1);
  const nameOf = (slug: string) => venues.find((v) => v.slug === slug)?.name ?? "";

  if (!all.length) return <Empty title="Đăng sân đầu tiên của bạn" text="Điền thông tin, tải ảnh sân và nhập giá nếu có. Admin duyệt xong là người chơi tìm thấy." action={<Link href="/quan-ly/san/moi/" className={btn.primary}><Plus size={18} />Đăng sân</Link>} />;
  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
        <div>
          <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Tổng quan</h1>
          <p className="text-muted">{formatDay(today)} · {venues.length} sân đang hiển thị</p>
        </div>
        <div className="flex w-full gap-2 sm:w-auto">
          {venues.length > 1 && <><label className="sr-only" htmlFor="scope">Sân</label>
          <select id="scope" value={scope} onChange={(e) => setScope(e.target.value)} className="h-11 min-w-0 flex-1 rounded-ctl border border-control bg-surface px-3 font-medium sm:max-w-[320px]">
            <option value="all">Tất cả sân</option>
            {venues.map((v) => <option key={v.slug} value={v.slug}>{v.name}</option>)}
          </select></>}
          <Link href="/quan-ly/san/moi/" className={btn.primary}><Plus size={18} />Đăng sân</Link>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_384px]">
        <div className="space-y-4 min-w-0">
          <div className={cx(card, "grid grid-cols-2 md:grid-cols-4 divide-line [&>*]:p-4 md:divide-x max-md:[&>*:nth-child(-n+2)]:border-b max-md:[&>*:nth-child(odd)]:border-r border-line")}>
            <div><p className="text-[14px] text-muted">Doanh thu 7 ngày</p><p className="text-[24px] font-semibold num">{formatVND(week)}</p><p className="text-[12px] text-faint">Từ các giờ đã xác nhận</p></div>
            <div><p className="text-[14px] text-muted">Giờ đã bán</p><p className="text-[24px] font-semibold num">{(fill.sold / 2).toLocaleString("vi-VN")}</p><p className="text-[12px] text-faint">7 ngày qua</p></div>
            <div><p className="text-[14px] text-muted">Tỷ lệ lấp sân</p><p className="text-[24px] font-semibold num">{fill.total ? Math.round((fill.sold / fill.total) * 100) : 0}%</p><p className="text-[12px] text-faint">Trên giờ mở cửa</p></div>
            <div><p className="text-[14px] text-muted">Chờ xác nhận</p><p className={cx("text-[24px] font-semibold num", pending.length > 0 && "text-warn-ink")}>{pending.length}</p><p className="text-[12px] text-faint">Cần xử lý</p></div>
          </div>

          <section className={cx(card, "p-5")} aria-labelledby="rev">
            <h2 id="rev" className="font-semibold">Doanh thu theo ngày</h2>
            <p className="text-[14px] text-muted">{week ? <>Cao nhất {formatVND(max)} vào {formatDay(series.find((x) => x.sum === max)!.d)}</> : "Chưa có giờ đặt nào trong 7 ngày. Khách gọi điện thì thêm tay ở Lịch sân để số này đúng."}</p>
            {week > 0 && <div className="mt-5 h-[220px] flex items-end gap-2 sm:gap-4" role="img" aria-label={series.map((x) => `${formatDay(x.d)} ${formatVND(x.sum)}`).join(", ")}>
              {series.map((x) => (
                <div key={x.d} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
                  <span className="whitespace-nowrap text-[12px] text-muted num">{x.sum ? `${(Math.round(x.sum / 100000) / 10).toLocaleString("vi-VN")} triệu` : "0"}</span>
                  <div className={cx("w-full max-w-[56px] rounded-t-[6px] transition-[height] duration-700", x.d === today ? "bg-accent" : "bg-[#b9d6c4]")} style={{ height: `${(x.sum / max) * 160}px` }} />
                  <span className={cx("whitespace-nowrap text-[12px] num", x.d === today ? "text-ink font-medium" : "text-faint")}>{x.d === today ? "Hôm nay" : `${weekdayShort(x.d)} ${fromISO(x.d).getDate()}`}</span>
                </div>
              ))}
            </div>}
          </section>

          <section className={cx(card, "p-5")} aria-labelledby="td">
            <h2 id="td" className="font-semibold mb-2">Khách đặt hôm nay</h2>
            {todayList.length === 0 ? <p className="text-muted">Chưa có lượt đặt nào hôm nay. Khách gọi điện thì thêm tay ở Lịch sân.</p> : (
              <ul className="divide-y divide-line">
                {todayList.map((b) => (
                  <li key={b.id} className="flex items-center gap-3 py-3">
                    <span className="w-14 font-semibold num">{minToHHMM(b.start)}</span>
                    <span className="flex-1 min-w-0 truncate">{b.guestName ?? personOf(b.userId ?? "").name} · {nameOf(b.venueSlug)}</span>
                    <Pill tone={b.status === "confirmed" ? "ok" : b.status === "pending" ? "info" : "warn"}>{b.status === "confirmed" ? "Đã xác nhận" : b.status === "pending" ? "Chờ xác nhận" : "Đang giữ"}</Pill>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <aside>
          <h2 className="font-semibold mb-2">Chờ xác nhận <span className="text-faint font-normal num">{pending.length}</span></h2>
          <div className={cx(card, "overflow-hidden")}>
            {pending.length === 0 ? <p className="p-4 text-muted">Không có yêu cầu nào đang chờ.</p> : (
              <ul className="divide-y divide-line">
                {pending.slice(0, 5).map((b) => (
                  <li key={b.id} className="p-4">
                    <div className="flex items-center gap-2.5">
                      <Avatar id={b.userId ?? ""} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="font-medium truncate">{b.guestName ?? personOf(b.userId ?? "").name}</p>
                        <p className="text-[13px] text-muted truncate num">{nameOf(b.venueSlug)} · {formatDay(b.date)} {minToHHMM(b.start)}</p>
                      </div>
                      <span className="num font-medium">{formatVND(b.total)}</span>
                    </div>
                    <p className="text-[13px] text-faint mt-1.5">{b.deposit ? `Báo đã chuyển cọc ${formatVND(b.deposit)} · nội dung ${b.payCode}` : b.guestPhone ? `Gọi khách: ${b.guestPhone}` : `Mã ${b.payCode}`}</p>
                    <div className="grid grid-cols-2 gap-2 mt-3">
                      <button className={cx(btn.accent, "h-10")} onClick={async () => { if ((await act("confirm-booking", { id: b.id })).ok) toast("Đã xác nhận, người chơi được báo"); }}>Xác nhận</button>
                      <button className={cx(btn.ghost, "h-10")} onClick={() => { const r = prompt("Lý do từ chối (người chơi sẽ thấy):", "Giờ này sân đã kín"); if (r) act("cancel-booking", { id: b.id, reason: r }); }}>Từ chối</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {pending.length > 0 && <Link href="/quan-ly/dat-san/" className="block text-center py-3 border-t border-line text-[15px] font-medium hover:bg-raised">Xem tất cả</Link>}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function Page() {
  return <RequireOwner><Overview /></RequireOwner>;
}
