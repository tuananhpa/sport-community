"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatVND, splitEven, sumValues } from "@/lib/money";
import { useMyId, useStore, type Expense } from "@/lib/store";
import { Avatar, Segmented, btn, card, cx, field, personOf } from "@/components/ui";

export function ExpenseCard({ e }: { e: Expense }) {
  const me = useStore((s) => s.me);
  const ME = useMyId();
  const done = e.shares.filter((x) => x.payerConfirmed).length;
  const mine = e.shares.find((x) => x.userId === ME);
  return (
    <Link href={`/chia-tien/?id=${e.id}`} className={cx(card, "block p-4 max-w-[340px] hover:border-control transition")}>
      <p className="text-[13px] text-faint">Chia tiền</p>
      <p className="font-medium">{e.note}</p>
      <p className="text-[22px] font-semibold num mt-1">{formatVND(e.total)}</p>
      <p className="text-[14px] text-muted">{personOf(e.payerId, me?.name).name} trả trước · {done}/{e.shares.length} đã xong</p>
      {mine && e.payerId !== ME && (
        <p className={cx("mt-2 text-[14px] font-medium", mine.payerConfirmed ? "text-accent" : "text-ink")}>
          {mine.payerConfirmed ? "Bạn đã trả xong" : mine.debtorPaid ? "Bạn đã báo trả, chờ xác nhận" : `Bạn cần trả ${formatVND(mine.amount)}`}
        </p>
      )}
    </Link>
  );
}

export function SplitForm({ chatId, memberIds, onDone }: { chatId: string; memberIds: string[]; onDone: () => void }) {
  const me = useStore((s) => s.me)!;
  const createExpense = useStore((s) => s.createExpense);
  const [total, setTotal] = useState<number | "">("");
  const [note, setNote] = useState("Tiền sân");
  const [who, setWho] = useState<string[]>(memberIds);
  const [mode, setMode] = useState<"even" | "custom">("even");
  const [custom, setCustom] = useState<Record<string, number>>({});
  const even = useMemo(() => splitEven(Number(total) || 0, who, me.id), [total, who, me.id]);
  const shares = mode === "even" ? even : Object.fromEntries(who.map((u) => [u, custom[u] ?? 0]));
  const diff = (Number(total) || 0) - sumValues(shares);
  const valid = Number(total) > 0 && who.length > 0 && diff === 0;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (!valid) return; createExpense({ chatId, payerId: me.id, total: Number(total), note: note.trim() || "Chia tiền", shares: who.map((u) => ({ userId: u, amount: shares[u] })) }); onDone(); }} className="space-y-4">
      <div className="grid grid-cols-[1fr_1fr] gap-3">
        <div><label htmlFor="tt" className="block text-[15px] font-medium mb-1.5">Tổng tiền (đ)</label><input id="tt" type="number" inputMode="numeric" min={1000} step={1000} value={total} onChange={(e) => setTotal(e.target.value === "" ? "" : +e.target.value)} placeholder="600000" className={cx(field, "num")} autoFocus /></div>
        <div><label htmlFor="nn" className="block text-[15px] font-medium mb-1.5">Ghi chú</label><input id="nn" value={note} onChange={(e) => setNote(e.target.value)} className={field} /></div>
      </div>
      <Segmented label="Cách chia" value={mode} onChange={setMode} options={[{ value: "even", label: "Chia đều" }, { value: "custom", label: "Sửa từng người" }]} />
      <ul className="divide-y divide-line border-y border-line">
        {memberIds.map((u) => {
          const on = who.includes(u);
          return (
            <li key={u} className="flex items-center gap-3 py-2.5">
              <input type="checkbox" checked={on} onChange={(e) => setWho(e.target.checked ? [...who, u] : who.filter((x) => x !== u))} className="size-5 accent-[#1e7a4a]" aria-label={`Chia cho ${personOf(u, me.name).name}`} />
              <Avatar id={u} size={30} />
              <span className="flex-1 font-medium">{personOf(u, me.name).name}{u === me.id && <span className="text-faint font-normal"> (bạn trả)</span>}</span>
              {on && (mode === "even" ? <span className="num">{formatVND(shares[u] ?? 0)}</span> : <input type="number" step={1000} min={0} value={custom[u] ?? ""} onChange={(e) => setCustom({ ...custom, [u]: +e.target.value })} className={cx(field, "w-32 h-9 num text-right")} aria-label={`Số tiền của ${personOf(u, me.name).name}`} />)}
            </li>
          );
        })}
      </ul>
      {mode === "custom" && Number(total) > 0 && diff !== 0 && <p className="text-[14px] text-bad-ink num">{diff > 0 ? `Còn thiếu ${formatVND(diff)}` : `Dư ${formatVND(-diff)}`} so với tổng.</p>}
      <button className={cx(btn.primary, "w-full")} disabled={!valid}>Gửi vào nhóm</button>
    </form>
  );
}
