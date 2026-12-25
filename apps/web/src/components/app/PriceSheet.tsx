"use client";
import { useState } from "react";
import type { Venue } from "@/lib/data";
import { minToHHMM, priceListError, type PriceRule } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { HALF_HOURS, PriceRows } from "@/components/PriceRows";
import { Photos } from "@/components/admin/kit";
import { Sheet, btn, cx, field, useToast } from "@/components/ui";

/** The owner's own hours and prices. Saved prices show at once; bookings already made keep theirs. */
export function PriceSheet({ v, onClose }: { v: Venue; onClose: () => void }) {
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const [open, setOpen] = useState(v.open);
  const [close, setClose] = useState(v.close);
  const [rules, setRules] = useState<PriceRule[]>(v.rules.length ? v.rules : [{ dayType: "weekday", from: v.open, to: v.close, price: 0 }, { dayType: "weekend", from: v.open, to: v.close, price: 0 }]);
  const [boards, setBoards] = useState<string[]>(v.priceBoards ?? []);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  // Rows that ran the whole day keep doing so when the hours move.
  const hours = (o: number, c: number) => {
    setRules((rs) => rs.map((r) => ({ ...r, from: r.from === open ? o : r.from, to: r.to === close ? c : r.to })));
    setOpen(o);
    setClose(c);
  };
  const save = async () => {
    const wrong = priceListError(rules, open, close, boards.length);
    setErr(wrong);
    if (wrong) return;
    setBusy(true);
    const r = await act("set-prices", { venueSlug: v.slug, open, close, rules, priceBoards: boards }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast("Đã lưu giá");
    onClose();
  };
  return (
    <Sheet open onClose={onClose} title={`Giá ${v.name}`}>
      <div className="grid gap-4 sm:grid-cols-2" onChange={() => setErr("")}>
        <div className="grid grid-cols-2 gap-2 sm:col-span-2">
          <label className="text-[15px] font-medium">Mở cửa<select value={open} onChange={(e) => hours(+e.target.value, close)} className={cx(field, "mt-1.5")}>{HALF_HOURS.slice(0, -1).map((m) => <option key={m} value={m}>{minToHHMM(m)}</option>)}</select></label>
          <label className="text-[15px] font-medium">Đóng cửa<select value={close} onChange={(e) => hours(open, +e.target.value)} className={cx(field, "mt-1.5")}>{HALF_HOURS.slice(1).map((m) => <option key={m} value={m}>{minToHHMM(m)}</option>)}</select></label>
        </div>
        <div className="sm:col-span-2">
          <p className="mb-1.5 text-[15px] font-medium">Giá theo khung giờ</p>
          {!rules.length && <p className="text-[15px] text-muted">Trang sân sẽ ghi chưa có giá, khách gọi hoặc nhắn Zalo để hỏi.</p>}
          <PriceRows rules={rules} open={open} close={close} onChange={(r) => { setErr(""); setRules(r); }} />
        </div>
        <Photos label="Ảnh bảng giá" value={boards} onChange={(f) => { setErr(""); setBoards(f); }} max={6} />
        {err && <p role="alert" className="text-bad-ink sm:col-span-2">{err}</p>}
        <button type="button" disabled={busy} onClick={save} className={cx(btn.primary, "sm:col-span-2")}>{busy ? "Đang lưu…" : "Lưu giá"}</button>
      </div>
    </Sheet>
  );
}
