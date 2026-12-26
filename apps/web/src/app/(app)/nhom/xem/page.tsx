"use client";
import { useShallow } from "zustand/react/shallow";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { BarChart3, Link2, ReceiptText, SendHorizontal } from "lucide-react";
import { clock, relativeDay } from "@/lib/date";
import { minToHHMM } from "@/lib/pricing";
import { FEATURES } from "@/lib/features";
import { useMyId, useStore, type Poll } from "@/lib/store";
import { Live } from "@/components/Live";
import { RequireLogin, matchHref, placeOf } from "@/components/app/common";
import { ExpenseCard, SplitForm } from "@/components/app/Split";
import { profileFirst } from "@/components/app/Flow";
import { Avatar, Empty, ScreenSkeleton, Sheet, SportChip, btn, card, cx, field, personOf, useToast } from "@/components/ui";

function PollCard({ p }: { p: Poll }) {
  const me = useStore((s) => s.me);
  const ME = useMyId();
  const { act } = useStore.getState();
  const voters = new Set(p.options.flatMap((o) => o.votes)).size;
  const max = Math.max(1, ...p.options.map((o) => o.votes.length));
  return (
    <div className={cx(card, "p-4 w-full max-w-[360px]")}>
      <p className="text-[13px] text-faint">{p.closed ? "Bình chọn đã đóng" : p.multi ? "Bình chọn, chọn nhiều" : "Bình chọn"}</p>
      <p className="font-medium mb-3">{p.question}</p>
      <ul className="space-y-2">
        {p.options.map((o) => {
          const mine = o.votes.includes(ME);
          const lead = o.votes.length === max && o.votes.length > 0;
          return (
            <li key={o.id}>
              <button disabled={p.closed} onClick={() => act("vote", { id: p.id, optionId: o.id })} aria-pressed={mine} className={cx("relative w-full overflow-hidden rounded-ctl border text-left px-3 h-11 transition", mine ? "border-accent" : "border-control hover:border-ink", p.closed && "cursor-default")}>
                <span className={cx("absolute inset-y-0 left-0 transition-[width] duration-500", lead ? "bg-accent-pale" : "bg-raised")} style={{ width: `${voters ? (o.votes.length / voters) * 100 : 0}%` }} />
                <span className="relative flex items-center justify-between gap-2">
                  <span className={cx(mine && "font-medium")}>{o.text}</span>
                  <span className="flex items-center gap-1.5">
                    <span className="flex -space-x-1.5">{o.votes.slice(0, 3).map((u) => <Avatar key={u} id={u} size={20} ring />)}</span>
                    <span className="num text-[14px] text-muted">{o.votes.length}</span>
                  </span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <div className="flex flex-wrap justify-between items-center gap-x-3 gap-y-1 mt-3 text-[13px] text-faint">
        <span>{voters} người đã bình chọn</span>
        {p.by === ME && !p.closed && <button onClick={() => act("close-poll", { id: p.id })} className="text-ink font-medium hover:underline">Đóng bình chọn</button>}
        {me && p.by !== ME && <span>Tạo bởi {personOf(p.by).name}</span>}
      </div>
    </div>
  );
}

function PollForm({ chatId, onDone }: { chatId: string; onDone: () => void }) {
  const act = useStore((s) => s.act);
  const [q, setQ] = useState("");
  const [opts, setOpts] = useState(["", ""]);
  const [multi, setMulti] = useState(false);
  const clean = opts.map((o) => o.trim()).filter(Boolean);
  const valid = q.trim().length > 2 && clean.length >= 2;
  return (
    <form onSubmit={async (e) => { e.preventDefault(); if (valid && (await act("poll", { id: chatId, question: q.trim(), options: clean, multi })).ok) onDone(); }} className="space-y-4">
      <div><label htmlFor="pq" className="block text-[15px] font-medium mb-1.5">Câu hỏi</label><input id="pq" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tuần này đá tối nào?" className={field} autoFocus /></div>
      <fieldset className="space-y-2">
        <legend className="text-[15px] font-medium mb-1.5">Lựa chọn (2 đến 6)</legend>
        {opts.map((o, i) => <input key={i} value={o} onChange={(e) => setOpts(opts.map((x, k) => (k === i ? e.target.value : x)))} placeholder={`Lựa chọn ${i + 1}`} className={field} aria-label={`Lựa chọn ${i + 1}`} />)}
        {opts.length < 6 && <button type="button" onClick={() => setOpts([...opts, ""])} className="text-accent font-medium text-[15px]">+ Thêm lựa chọn</button>}
      </fieldset>
      <label className="flex items-center gap-2 text-[15px]"><input type="checkbox" checked={multi} onChange={(e) => setMulti(e.target.checked)} className="size-4 accent-[#1e7a4a]" />Cho chọn nhiều</label>
      <button className={cx(btn.primary, "w-full")} disabled={!valid}>Gửi bình chọn</button>
    </form>
  );
}

function Room() {
  const id = useSearchParams().get("id") ?? "";
  const me = useStore((s) => s.me);
  const ME = me?.id ?? "";
  const [asked, setAsked] = useState(false);
  const chat = useStore((s) => s.chats.find((c) => c.id === id));
  const messages = useStore(useShallow((s) => s.messages.filter((m) => m.chatId === id)));
  const polls = useStore((s) => s.polls);
  const expenses = useStore((s) => s.expenses);
  const match = useStore((s) => s.matches.find((m) => m.id === chat?.matchId));
  const { act, sync, markRead } = useStore.getState();
  const [sending, setSending] = useState(false);
  const toast = useToast((s) => s.show);
  const [text, setText] = useState("");
  const [sheet, setSheet] = useState<"poll" | "split" | null>(null);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (id) markRead(id);
  }, [id, messages.length, markRead]);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  useEffect(() => {
    let alive = true;
    if (!id) {
      setAsked(true);
      return;
    }
    sync(id).finally(() => { if (alive) setAsked(true); });
    return () => { alive = false; };
  }, [id, sync]);

  if (!me) return null;
  if (!id) return <Empty title="Không tìm thấy nhóm" action={<Link href="/nhom/" prefetch={false} className={btn.primary}>Về danh sách nhóm</Link>} />;
  if (!chat && !asked) return <ScreenSkeleton />;
  if (!chat) return <Empty title="Không tìm thấy nhóm" action={<Link href="/nhom/" prefetch={false} className={btn.primary}>Về danh sách nhóm</Link>} />;

  const member = chat.memberIds.includes(ME);
  const going = match?.members.filter((x) => x.status === "going").length ?? 0;
  const myStatus = match?.members.find((x) => x.userId === ME)?.status;

  return (
    <div className="max-w-[820px] flex flex-col min-h-[calc(100dvh-210px)] lg:min-h-[calc(100dvh-140px)]">
      <Live ms={5000} look={id} />
      <Link href="/nhom/" prefetch={false} className="inline-flex items-center gap-1 text-muted hover:text-ink mb-3 text-[15px]">
        ← Nhóm chat
      </Link>
      <div className="flex items-center justify-between gap-3 mb-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold truncate">{match ? placeOf(match) : chat.name}</h1>
          <p className="text-[14px] text-muted">{chat.memberIds.length} thành viên</p>
        </div>
        <button className={btn.quiet} onClick={() => { navigator.clipboard?.writeText(`${location.origin}/nhom/xem/?id=${chat.id}`); toast("Đã chép đường dẫn mời vào nhóm, giờ dán vào tin nhắn"); }}><Link2 size={16} />Mời</button>
      </div>

      {match && (
        <div className={cx(card, "p-3.5 mb-3 flex items-center gap-3 sticky top-14 lg:top-2 z-10")}>
          <SportChip id={match.sport} />
          <div className="min-w-0 flex-1">
            <p className="font-medium text-[15px] truncate num">{relativeDay(match.date)} · {minToHHMM(match.start)}–{minToHHMM(match.start + match.duration)}</p>
            <p className="text-[13px] text-muted num">{going}/{match.max} người{match.cancelled ? " · đã hủy" : ""}</p>
          </div>
          {myStatus !== "going" && myStatus !== "waitlist" && !match.cancelled ? (
            <button className={cx(btn.accent, "h-9 px-3 text-[14px]")} onClick={async () => { if (!(await profileFirst())) return; const r = await act("rsvp", { id: match.id, want: "going" }); if (r.ok) toast(r.status === "waitlist" ? "Đã vào hàng chờ" : "Đã tham gia"); }}>Tham gia</button>
          ) : (
            <Link href={matchHref(match)} prefetch={false} className="text-[14px] font-medium text-accent">Chi tiết</Link>
          )}
        </div>
      )}

      <div className="flex-1 space-y-3 pb-4" role="log" aria-label="Tin nhắn">
        {messages.map((m, i) => {
          if (m.system) return <p key={m.id} className="text-center text-[13px] text-faint py-1">{m.text}</p>;
          const mine = m.userId === ME;
          const prev = messages[i - 1];
          const head = !prev || prev.userId !== m.userId || prev.system || m.at - prev.at > 600000;
          const poll = m.pollId && polls.find((p) => p.id === m.pollId);
          const ex = m.expenseId && expenses.find((e) => e.id === m.expenseId);
          return (
            <div key={m.id} className={cx("flex gap-2 rise", mine ? "justify-end" : "justify-start")}>
              {!mine && <span className="w-8 shrink-0">{head && <Avatar id={m.userId} size={32} />}</span>}
              <div className={cx("max-w-[80%] flex flex-col", mine ? "items-end" : "items-start")}>
                {head && <p className="text-[13px] text-faint mb-1 px-1">{mine ? "" : `${personOf(m.userId, me.name).name} · `}{clock(m.at)}</p>}
                {poll ? <PollCard p={poll} /> : ex ? <ExpenseCard e={ex} /> : (
                  <p className={cx("px-3.5 py-2 rounded-card text-[16px] leading-snug break-words", mine ? "bg-ink text-white rounded-br-[6px]" : "bg-surface border border-line rounded-bl-[6px]")}>{m.text}</p>
                )}
              </div>
            </div>
          );
        })}
        <div ref={end} />
      </div>

      {member ? (
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom)+8px)] lg:bottom-4 z-10">
          <form onSubmit={async (e) => { e.preventDefault(); if (!text.trim() || sending) return; setSending(true); const r = await act("send", { id, text: text.trim() }); setSending(false); if (r.ok) setText(""); }} className="flex items-center gap-1.5 sm:gap-2 p-1.5 sm:p-2 rounded-card bg-surface border border-line shadow-[0_6px_24px_rgba(16,35,26,.12)]">
            <button type="button" onClick={() => setSheet("poll")} className="grid place-items-center size-11 rounded-full hover:bg-raised text-muted" aria-label="Tạo bình chọn"><BarChart3 size={20} /></button>
            {FEATURES.split && <button type="button" onClick={() => setSheet("split")} className="grid place-items-center size-11 rounded-full hover:bg-raised text-muted" aria-label="Chia tiền"><ReceiptText size={20} /></button>}
            <label htmlFor="msg" className="sr-only">Tin nhắn</label>
            <input id="msg" value={text} onChange={(e) => setText(e.target.value)} placeholder="Nhắn cho nhóm…" autoComplete="off" className="flex-1 min-w-0 h-11 px-2.5 sm:px-3 bg-transparent text-[16px] outline-none" />
            <button disabled={!text.trim() || sending} className="grid place-items-center size-11 rounded-full bg-ink text-white disabled:opacity-30 transition active:scale-95" aria-label="Gửi"><SendHorizontal size={18} /></button>
          </form>
        </div>
      ) : (
        <button className={cx(btn.primary, "w-full")} onClick={() => act("join-chat", { id })}>Vào nhóm để nhắn tin</button>
      )}

      <Sheet open={sheet === "poll"} onClose={() => setSheet(null)} title="Tạo bình chọn"><PollForm chatId={id} onDone={() => setSheet(null)} /></Sheet>
      <Sheet open={sheet === "split"} onClose={() => setSheet(null)} title="Chia tiền"><SplitForm chatId={id} memberIds={chat.memberIds} onDone={() => setSheet(null)} /></Sheet>
    </div>
  );
}

export default function Page() {
  return (
    <RequireLogin what="vào nhóm chat">
      <Suspense fallback={<ScreenSkeleton />}>
        <Room />
      </Suspense>
    </RequireLogin>
  );
}
