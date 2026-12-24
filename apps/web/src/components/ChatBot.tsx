"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Clock, MessageCircleQuestion, X } from "lucide-react";
import { useChat, type Line } from "@/lib/chat";
import { RULES, RULE_SOURCES, venueSource } from "@/lib/policy";
import { published, useStore } from "@/lib/store";
import { cx } from "@/components/ui";

const START = ["gia-san", "dat-san", "huy-san", "dang-san"].map((id) => RULES.find((r) => r.id === id)!);

/** Opens the assistant from a bar that has its own place for it. */
export function ChatButton({ className, label }: { className?: string; label?: string }) {
  const unread = useChat((s) => s.unread);
  if (label) {
    return (
      <button type="button" onClick={() => useChat.getState().setOpen(true)} className={cx("flex w-full items-center gap-2.5 h-9 px-3 rounded-[10px] text-[15px] transition text-left", className)}>
        <MessageCircleQuestion size={17} strokeWidth={1.6} />
        <span className="flex-1 truncate">{label}</span>
        {unread && <span className="size-2 rounded-full bg-bib" aria-label="Có câu trả lời mới" />}
      </button>
    );
  }
  return (
    <button type="button" onClick={() => useChat.getState().setOpen(true)} className={cx("relative grid size-11 place-items-center rounded-full", className)} aria-label={unread ? "Hỏi đáp, có câu trả lời mới" : "Hỏi đáp"}>
      <MessageCircleQuestion size={20} strokeWidth={1.6} />
      {unread && <span className="absolute right-2 top-2 size-2.5 rounded-full bg-bib" />}
    </button>
  );
}

/** Answers from the written rules; anything else waits for a person. `inApp`: phones open it from the top bar instead. */
export function ChatBot({ inApp }: { inApp?: boolean }) {
  const { open, busy, unread, lines, setOpen, ask, say, poll, clear } = useChat();
  const [q, setQ] = useState("");
  const path = usePathname();
  const end = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const venues = useStore((s) => s.venues);
  // Which venue the person is looking at, read when they ask.
  const here = () => {
    const slug = path === "/san/xem/" || path === "/san/xem" ? new URLSearchParams(location.search).get("slug") : path.match(/^\/san\/([^/]+)/)?.[1];
    return slug && published(venues).some((v) => v.slug === slug) ? `san:${slug}` : undefined;
  };
  const waiting = lines.some((l) => l.ticket);

  useEffect(() => {
    if (!waiting) return;
    poll();
    const t = setInterval(() => !document.hidden && poll(), open ? 15_000 : 60_000);
    return () => clearInterval(t);
  }, [waiting, open, poll]);
  useEffect(() => { if (open) end.current?.scrollIntoView({ block: "end" }); }, [open, lines.length, busy]);
  useEffect(() => { if (open) box.current?.focus({ preventScroll: true }); }, [open]);

  const send = () => {
    const text = q.trim();
    if (text.length < 2 || busy) return;
    setQ("");
    ask(text, here());
  };
  const show = (id: string) => {
    const s = sourceOf(id);
    if (!s) return;
    const rule = RULES.find((r) => `quy-dinh:${r.id}` === id);
    say({ who: "bot", text: rule ? rule.a : s.text, sources: s.href ? [s] : undefined });
  };

  return (
    <div data-ui className="font-sans text-ink">
      {!open && !inApp && (
        <button type="button" onClick={() => setOpen(true)} className="fixed bottom-3 right-3 sm:bottom-5 sm:right-5 z-40 flex h-10 sm:h-11 items-center gap-1.5 rounded-full bg-ink px-3.5 sm:px-4 text-[13px] sm:text-[14px] font-medium text-white shadow-[0_10px_28px_rgba(6,20,15,.35)] ring-1 ring-white/20 transition hover:bg-night-2 active:scale-[.97]">
          <MessageCircleQuestion size={17} />Hỏi đáp
          {unread && <span className="size-2 rounded-full bg-bib" aria-label="Có câu trả lời mới" />}
        </button>
      )}
      {open && (
        <section role="dialog" aria-label="Hỏi đáp" onKeyDown={(e) => e.key === "Escape" && setOpen(false)} className="fixed inset-x-0 bottom-0 z-50 flex h-[90dvh] flex-col rounded-t-[20px] bg-ground shadow-[0_18px_60px_rgba(6,20,15,.4)] sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[min(640px,calc(100dvh-40px))] sm:w-[400px] sm:rounded-[20px]">
          <header className="flex items-start justify-between gap-3 rounded-t-[20px] bg-night py-3 pl-5 pr-3 text-white">
            <div>
              <p className="text-[17px] font-semibold">Hỏi đáp</p>
              <p className="text-[13px] text-white/75">Trả lời theo quy định đã ghi. Chưa rõ thì người phụ trách quyết.</p>
            </div>
            <button type="button" onClick={() => setOpen(false)} aria-label="Đóng hỏi đáp" className="grid size-10 shrink-0 place-items-center rounded-full hover:bg-white/10"><X size={19} /></button>
          </header>

          <div className="flex-1 space-y-3 overflow-y-auto overscroll-contain px-4 py-4" aria-live="polite">
            <Bubble who="bot">Bạn muốn biết gì về sân hoặc quy định?</Bubble>
            {!lines.length && (
              <ul className="space-y-2">
                {START.map((r) => <li key={r.id}><Pick onClick={() => { say({ who: "me", text: r.q }); say({ who: "bot", text: r.a }); }}>{r.q}</Pick></li>)}
              </ul>
            )}
            {lines.map((l, i) => <Row key={l.id} l={l} last={i === lines.length - 1} show={show} send={() => ask(l.offer!.q, here(), true)} busy={busy} />)}
            {busy && <Bubble who="bot"><span className="text-muted">Đang tra quy định…</span></Bubble>}
            <div ref={end} />
          </div>

          <form onSubmit={(e) => { e.preventDefault(); send(); }} className="border-t border-line bg-surface p-3 pb-[max(12px,env(safe-area-inset-bottom))] sm:rounded-b-[20px]">
            <div className="flex items-end gap-2">
              <label htmlFor="chat-q" className="sr-only">Câu hỏi</label>
              <textarea id="chat-q" ref={box} rows={1} maxLength={500} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); } }} placeholder="Nhập câu hỏi" className="max-h-28 min-h-11 flex-1 resize-none rounded-ctl border border-control bg-surface px-3 py-2.5 text-[16px] outline-none [field-sizing:content] placeholder:text-faint focus:border-ink" />
              <button disabled={busy || q.trim().length < 2} aria-label="Gửi câu hỏi" className="grid size-11 shrink-0 place-items-center rounded-ctl bg-ink text-white transition hover:bg-night-2 disabled:opacity-40"><ArrowUp size={20} /></button>
            </div>
            <div className="mt-2 flex items-start justify-between gap-3 text-[12px] text-muted">
              <p>Câu hỏi được gửi tới dịch vụ AI và người phụ trách. Đừng gửi mật khẩu, mã OTP hay số thẻ.</p>
              {lines.length > 0 && <button type="button" onClick={clear} className="shrink-0 underline underline-offset-2 hover:text-ink">Xóa</button>}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}

const sourceOf = (id: string) => {
  const v = id.startsWith("san:") && published(useStore.getState().venues).find((x) => `san:${x.slug}` === id);
  return v ? venueSource(v) : RULE_SOURCES.find((s) => s.id === id);
};

function Bubble({ who, children }: { who: Line["who"]; children: React.ReactNode }) {
  return (
    <div className={cx("w-fit max-w-[88%] whitespace-pre-line rounded-[16px] px-3.5 py-2.5 text-[15px]", who === "me" ? "ml-auto bg-ink text-white" : who === "human" ? "bg-accent-pale" : "border border-line bg-surface")}>{children}</div>
  );
}
const Pick = ({ onClick, children, disabled }: { onClick: () => void; children: React.ReactNode; disabled?: boolean }) => (
  <button type="button" onClick={onClick} disabled={disabled} className="rounded-[12px] border border-control bg-surface px-3.5 py-2 text-left text-[15px] font-medium transition hover:border-ink disabled:opacity-40">{children}</button>
);

function Row({ l, last, show, send, busy }: { l: Line; last: boolean; show: (id: string) => void; send: () => void; busy: boolean }) {
  return (
    <div className="space-y-2">
      <Bubble who={l.who}>
        {l.who === "human" && <span className="mb-0.5 block text-[13px] font-semibold text-[#0b4a2a]">Người phụ trách trả lời</span>}
        {l.text}
        {l.ticket && <span className="mt-1.5 flex items-center gap-1.5 text-[13px] text-warn-ink"><Clock size={14} />Đang chờ người quyết</span>}
        {!!l.sources?.length && (
          <span className="mt-1.5 block text-[13px] text-muted">
            Theo: {l.sources.map((s, i) => <span key={s.id}>{i > 0 && ", "}{s.href ? <Link href={s.href} className="font-medium text-accent underline underline-offset-2">{s.label}</Link> : s.label}</span>)}
          </span>
        )}
      </Bubble>
      {l.offer && last && (
        <ul className="space-y-2">
          {l.offer.ids.map((id) => <li key={id}><Pick onClick={() => show(id)}>{sourceOf(id)?.label}</Pick></li>)}
          {l.offer.canSend && <li><Pick onClick={send} disabled={busy}>Gửi câu này cho người phụ trách</Pick></li>}
        </ul>
      )}
    </div>
  );
}
