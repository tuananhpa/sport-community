"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { formatDay, toISO } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { FEATURES } from "@/lib/features";
import { useStore } from "@/lib/store";
import { RequireLogin } from "@/components/app/common";
import { Avatar, BackLink, Empty, Pill, btn, card, cx, personOf, useToast } from "@/components/ui";

function ExpenseView() {
  const id = useSearchParams().get("id");
  const me = useStore((s) => s.me)!;
  const ME = me.id;
  const e = useStore((s) => s.expenses.find((x) => x.id === id));
  const chat = useStore((s) => s.chats.find((c) => c.id === e?.chatId));
  const { markDebtorPaid, confirmReceived, remind } = useStore.getState();
  const toast = useToast((s) => s.show);
  if (!e) return <Empty title="Không tìm thấy khoản chia tiền" action={<Link href="/nhom/" className={btn.primary}>Về nhóm chat</Link>} />;
  const payer = personOf(e.payerId, me.name);
  const iAmPayer = e.payerId === ME;
  const mine = e.shares.find((x) => x.userId === ME);
  const owed = e.shares.filter((x) => x.userId !== e.payerId);
  const doneN = owed.filter((x) => x.payerConfirmed).length;
  const collected = owed.filter((x) => x.payerConfirmed).reduce((a, x) => a + x.amount, 0);

  return (
    <div className="max-w-[880px]">
      <BackLink href={chat ? `/nhom/xem/?id=${chat.id}` : "/nhom/"}>{chat?.name || "Nhóm"}</BackLink>
      <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">{e.note}</h1>
      <p className="text-muted">{payer.name} trả trước · {formatDay(toISO(new Date(e.at)))}</p>

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_300px]">
        <section className={cx(card, "p-5")} aria-labelledby="who">
          <div className="flex items-end justify-between gap-3 mb-1">
            <h2 id="who" className="font-semibold">Ai trả bao nhiêu</h2>
            <p className="text-[14px] text-muted num">{doneN}/{owed.length} đã xong</p>
          </div>
          <div className="h-2 rounded-full bg-line overflow-hidden my-3"><div className="h-full bg-accent transition-[width] duration-700" style={{ width: `${owed.length ? (collected / owed.reduce((a, x) => a + x.amount, 0)) * 100 : 100}%` }} /></div>
          <ul className="divide-y divide-line">
            {e.shares.map((x) => (
              <li key={x.userId} className="flex items-center gap-3 py-3">
                <Avatar id={x.userId} size={34} />
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{personOf(x.userId, me.name).name}{x.userId === ME && " (bạn)"}</p>
                  <p className="text-[14px] text-muted num">{formatVND(x.amount)}</p>
                </div>
                {x.userId === e.payerId ? <Pill tone="neutral">Người trả</Pill> : x.payerConfirmed ? <Pill tone="ok">Đã nhận</Pill> : x.debtorPaid ? (
                  iAmPayer ? <button className={cx(btn.accent, "h-9 px-3 text-[14px]")} onClick={() => confirmReceived(e.id, x.userId)}>Xác nhận đã nhận</button> : <Pill tone="info">Đã báo trả</Pill>
                ) : iAmPayer ? <button className={cx(btn.ghost, "h-9 px-3 text-[14px]")} onClick={() => confirmReceived(e.id, x.userId)}>Đánh dấu đã nhận</button> : <Pill tone="warn">Chưa trả</Pill>}
              </li>
            ))}
          </ul>
          <dl className="mt-2 pt-3 border-t border-line flex justify-between"><dt className="text-muted">Tổng</dt><dd className="font-semibold num">{formatVND(e.total)}</dd></dl>
          {iAmPayer && doneN < owed.length && (
            <button className={cx(btn.ghost, "mt-4")} onClick={() => toast(remind(e.id) ? "Đã nhắc những người chưa trả" : "Mỗi ngày chỉ nhắc được 1 lần")}>Nhắc người chưa trả</button>
          )}
        </section>

        {!iAmPayer && mine && (
          <aside className={cx(card, "p-5 text-center h-fit")}>
            {mine.payerConfirmed ? (
              <><p className="text-lg font-semibold">Bạn đã trả xong</p><p className="text-muted mt-1">{payer.name} đã xác nhận nhận {formatVND(mine.amount)}.</p></>
            ) : (
              <>
                <p className="text-muted">Bạn cần trả {payer.name}</p>
                <p className="text-[32px] font-semibold num leading-tight">{formatVND(mine.amount)}</p>
                {mine.debtorPaid ? <p className="mt-4 text-[15px] text-accent font-medium">Đã báo trả, chờ {payer.name.split(" ").pop()} xác nhận</p> : <button className={cx(btn.primary, "w-full mt-4")} onClick={() => { markDebtorPaid(e.id); toast(`Đã báo ${payer.name}`); }}>Tôi đã trả</button>}
              </>
            )}
          </aside>
        )}
      </div>
    </div>
  );
}

export default function Page() {
  if (!FEATURES.split) return <Empty title="Tính năng này đang tạm đóng" action={<Link href="/keo/" className={btn.primary}>Tới Tuyển kèo</Link>} />;
  return <RequireLogin what="xem khoản chia tiền"><Suspense><ExpenseView /></Suspense></RequireLogin>;
}
