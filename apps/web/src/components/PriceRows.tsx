"use client";
import { Plus, X } from "lucide-react";
import { minToHHMM, type PriceRule } from "@/lib/pricing";
import { btn, cx, field } from "@/components/ui";

export const HALF_HOURS = Array.from({ length: 49 }, (_, i) => i * 30);

/** The price list as rows: which days, from when to when, how much an hour. */
export function PriceRows({ rules, open, close, onChange }: { rules: PriceRule[]; open: number; close: number; onChange: (rules: PriceRule[]) => void }) {
  const rule = (i: number, p: Partial<PriceRule>) => onChange(rules.map((r, k) => (k === i ? { ...r, ...p } : r)));
  // The next row carries on where the last one ends, or starts the weekend once the weekdays are full.
  const add = () => {
    const last = rules.at(-1);
    const on = last && last.to < close ? { dayType: last.dayType, from: last.to } : { dayType: last?.dayType === "weekday" ? "weekend" as const : "weekday" as const, from: open };
    onChange([...rules, { ...on, to: close, price: 0 }]);
  };
  return (
    <>
      <ul className="grid gap-2">{rules.map((r, i) => (
        <li key={i} className="grid grid-cols-[1fr_1fr_44px] gap-2 rounded-card bg-raised p-2">
          <select aria-label="Ngày" value={r.dayType} onChange={(e) => rule(i, { dayType: e.target.value as PriceRule["dayType"] })} className={cx(field, "col-span-2")}><option value="weekday">Thứ 2 đến thứ 6</option><option value="weekend">Thứ 7, chủ nhật</option></select>
          <button type="button" aria-label="Bỏ khung giờ này" onClick={() => onChange(rules.filter((_, k) => k !== i))} className="grid size-11 place-items-center rounded-ctl hover:bg-line"><X size={18} /></button>
          <select aria-label="Từ" value={r.from} onChange={(e) => rule(i, { from: +e.target.value })} className={field}>{HALF_HOURS.map((m) => <option key={m} value={m}>{minToHHMM(m)}</option>)}</select>
          <select aria-label="Đến" value={r.to} onChange={(e) => rule(i, { to: +e.target.value })} className={field}>{HALF_HOURS.map((m) => <option key={m} value={m}>{minToHHMM(m)}</option>)}</select>
          <span />
          <input aria-label="Giá mỗi giờ, đồng" inputMode="numeric" value={r.price ? r.price.toLocaleString("vi-VN") : ""} onChange={(e) => rule(i, { price: +e.target.value.replace(/\D/g, "").slice(0, 9) })} placeholder="Giá mỗi giờ, ví dụ 100.000" className={cx(field, "num col-span-2")} />
        </li>
      ))}</ul>
      {rules.length < 12 && <button type="button" onClick={add} className={cx(btn.ghost, "mt-2")}><Plus size={17} />Thêm khung giờ</button>}
    </>
  );
}
