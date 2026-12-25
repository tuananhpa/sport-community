"use client";
import { bookableCourts } from "@/lib/venue";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatDay, fromISO, nowMinutes, todayISO, weekdayShort } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { slotTaken, useStore, type Booking } from "@/lib/store";
import { RequireOwner, useOwnerVenues } from "@/components/app/owner";
import { Empty, Segmented, Sheet, btn, card, cx, field, personOf, useToast } from "@/components/ui";

const MARK: Record<string, { cls: string; label: string }> = {
  ...(FEATURES.deposit ? { held: { cls: "bg-warn-bg text-warn-ink border border-dashed border-[#e2b85c]", label: "Đang giữ" } } : {}),
  pending: { cls: "bg-[#dcecff] text-[#0a3a80] border border-dashed border-[#7aa7e6]", label: "Chờ xác nhận" },
  confirmed: { cls: "bg-accent text-white", label: "Đã xác nhận" },
  manual: { cls: "bg-night text-white", label: "Khách gọi điện" },
  block: { cls: "bg-[repeating-linear-gradient(135deg,#cfd8ca_0_3px,#e8ede4_3px_6px)] text-muted", label: "Chặn" },
};

function Schedule() {
  const venues = useOwnerVenues().filter((v) => !v.status || v.status === "published");
  const bookings = useStore((s) => s.bookings);
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const [slug, setSlug] = useState(venues[0]?.slug);
  const [date, setDate] = useState(todayISO());
  const [pick, setPick] = useState<{ courtId: string; start: number } | null>(null);
  const [open, setOpen] = useState<Booking | null>(null);
  const [mode, setMode] = useState<"manual" | "block">("manual");
  const [slots, setSlots] = useState(2);
  const [guest, setGuest] = useState("");
  const [phone, setPhone] = useState("");
  const v = venues.find((x) => x.slug === slug) ?? venues[0];
  if (!v) return <Empty title="Chưa có sân nào đang hiển thị" text="Sân được admin duyệt xong thì lịch hiện ở đây." action={<Link href="/quan-ly/san/" className={btn.primary}>Xem sân của tôi</Link>} />;
  const courts = bookableCourts(v);
  const times: number[] = [];
  for (let t = v.open; t < v.close; t += 30) times.push(t);
  const past = date === todayISO() ? nowMinutes() : -1;

  const stateOf = (courtId: string, t: number): { key: keyof typeof MARK | "free"; b?: Booking; first?: boolean } => {
    const tk = slotTaken(bookings, v.slug, courtId, date, t);
    if (!tk) return { key: "free" };
    const key = tk.source === "manual" ? "manual" : tk.source === "block" ? "block" : (tk.status as "held" | "pending" | "confirmed");
    return { key, b: tk, first: tk.start === t };
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Lịch sân</h1>
          <p className="text-muted">{formatDay(date)} · chạm ô trống để thêm khách hoặc chặn giờ</p>
        </div>
        <select value={v.slug} onChange={(e) => setSlug(e.target.value)} className="h-11 w-full truncate rounded-ctl border border-control bg-surface px-3 font-medium sm:w-auto sm:max-w-[380px]" aria-label="Chọn sân">
          {venues.map((x) => <option key={x.slug} value={x.slug}>{x.name}</option>)}
        </select>
      </div>
      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" role="radiogroup" aria-label="Ngày">
        {Array.from({ length: 10 }, (_, i) => addDays(todayISO(), i - 1)).map((d) => (
          <button key={d} role="radio" aria-checked={d === date} onClick={() => setDate(d)} className={cx("shrink-0 w-[66px] h-[58px] rounded-card border text-center", d === date ? "bg-ink text-white border-ink" : "bg-surface border-line hover:border-control")}>
            <span className="block text-[13px] opacity-80">{d === todayISO() ? "Hôm nay" : weekdayShort(d)}</span>
            <span className="block font-semibold num">{fromISO(d).getDate()}/{fromISO(d).getMonth() + 1}</span>
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5 mt-3 text-[13px] text-muted" aria-label="Chú thích">
        {Object.values(MARK).map((m) => <span key={m.label} className="flex items-center gap-1.5"><i className={cx("w-5 h-3 rounded-[3px]", m.cls)} />{m.label}</span>)}
      </div>

      <div className={cx(card, "mt-3 overflow-hidden")}>
        <div className="overflow-auto max-h-[70dvh]">
          <table className="w-full border-separate border-spacing-0 text-[13px]">
            <thead className="sticky top-0 z-10 bg-surface">
              <tr>
                <th className="sticky left-0 bg-surface w-16 px-3 py-2.5 text-left font-normal text-faint border-b border-line">Giờ</th>
                {courts.map((c) => <th key={c.id} className="px-1 py-2.5 font-medium border-b border-line min-w-[96px]">{c.name}</th>)}
              </tr>
            </thead>
            <tbody>
              {times.map((t) => (
                <tr key={t} className={t <= past ? "opacity-50" : ""}>
                  <th scope="row" className="sticky left-0 bg-surface px-3 text-left font-normal num text-muted">{t % 60 === 0 ? minToHHMM(t) : ""}</th>
                  {courts.map((c) => {
                    const s = stateOf(c.id, t);
                    return (
                      <td key={c.id} className="p-[2px]">
                        {s.key === "free" ? (
                          <button disabled={t <= past} onClick={() => { setPick({ courtId: c.id, start: t }); setSlots(2); setGuest(""); setPhone(""); }} className="w-full h-8 rounded-[6px] border border-dashed border-control hover:bg-accent-pale hover:border-accent transition" aria-label={`${c.name} ${minToHHMM(t)} trống, thêm lượt đặt`} />
                        ) : (
                          <button onClick={() => s.b && setOpen(s.b)} disabled={!s.b} className={cx("w-full h-8 rounded-[6px] px-1.5 text-left truncate", MARK[s.key].cls)} aria-label={`${c.name} ${minToHHMM(t)}: ${MARK[s.key].label}`}>
                            {s.first ? (s.b?.guestName ?? (s.b?.userId ? personOf(s.b.userId).name : MARK[s.key].label)) : ""}
                          </button>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Sheet open={!!pick} onClose={() => setPick(null)} title={pick ? `${courts.find((c) => c.id === pick.courtId)?.name} · ${minToHHMM(pick.start)}` : ""}>
        {pick && (
          <form className="space-y-4" onSubmit={async (e) => { e.preventDefault(); if (mode === "manual" && guest.trim().length < 2) return toast("Nhập tên khách"); const r = await act("owner-add", { venueSlug: v.slug, courtId: pick.courtId, date, start: pick.start, slots, source: mode, guestName: mode === "manual" ? guest.trim() : undefined, guestPhone: phone }); if (!r.ok) return; toast(mode === "manual" ? "Đã thêm lượt đặt" : "Đã chặn giờ"); setPick(null); }}>
            <Segmented label="Loại" value={mode} onChange={setMode} options={[{ value: "manual", label: "Khách gọi điện" }, { value: "block", label: "Chặn giờ" }]} />
            <div><label htmlFor="sl" className="block text-[15px] font-medium mb-1.5">Thời lượng</label><select id="sl" value={slots} onChange={(e) => setSlots(+e.target.value)} className={field}>{[1, 2, 3, 4, 6].map((n) => <option key={n} value={n}>{minToHHMM(pick.start)}–{minToHHMM(pick.start + n * 30)} ({n * 30} phút)</option>)}</select></div>
            {mode === "manual" && (
              <div className="grid grid-cols-2 gap-3">
                <div><label htmlFor="gn" className="block text-[15px] font-medium mb-1.5">Tên khách</label><input id="gn" value={guest} onChange={(e) => setGuest(e.target.value)} className={field} autoFocus /></div>
                <div><label htmlFor="gp" className="block text-[15px] font-medium mb-1.5">Số điện thoại</label><input id="gp" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={field} /></div>
              </div>
            )}
            <button className={cx(btn.primary, "w-full")}>{mode === "manual" ? "Thêm lượt đặt" : "Chặn giờ này"}</button>
          </form>
        )}
      </Sheet>

      <Sheet open={!!open} onClose={() => setOpen(null)} title="Chi tiết lượt đặt">
        {open && (
          <div className="space-y-4">
            <dl className="grid grid-cols-2 gap-y-2 text-[15px]">
              <dt className="text-muted">Khách</dt><dd className="text-right font-medium">{open.guestName ?? (open.userId ? personOf(open.userId).name : "Chặn giờ")}</dd>
              {open.guestPhone && <><dt className="text-muted">Điện thoại</dt><dd className="num text-right">{open.guestPhone}</dd></>}
              <dt className="text-muted">Giờ</dt><dd className="text-right num">{minToHHMM(open.start)}–{minToHHMM(open.start + open.slots * 30)}</dd>
              <dt className="text-muted">Tổng tiền</dt><dd className="text-right num">{formatVND(open.total)}</dd>
              {open.deposit > 0 && <><dt className="text-muted">Cọc</dt><dd className="text-right num">{formatVND(open.deposit)} · {open.payCode}</dd></>}
              <dt className="text-muted">Trạng thái</dt><dd className="text-right">{open.source === "block" ? "Chặn" : open.source === "manual" ? "Khách gọi điện" : MARK[open.status]?.label ?? open.status}</dd>
            </dl>
            <div className="grid grid-cols-2 gap-2">
              {open.status === "pending" && <button className={btn.accent} onClick={async () => { if ((await act("confirm-booking", { id: open.id })).ok) toast("Đã xác nhận"); setOpen(null); }}>Xác nhận</button>}
              <button className={btn.danger} onClick={async () => { const r = open.source === "app" ? prompt("Lý do hủy (người chơi sẽ thấy):", "Sân bảo trì") : "Chủ sân bỏ"; if (r) { if ((await act("cancel-booking", { id: open.id, reason: r })).ok) toast(open.source === "block" ? "Đã bỏ chặn" : "Đã hủy"); setOpen(null); } }}>{open.source === "block" ? "Bỏ chặn" : "Hủy lượt đặt"}</button>
            </div>
          </div>
        )}
      </Sheet>
    </div>
  );
}

export default function Page() {
  return <RequireOwner><Schedule /></RequireOwner>;
}
