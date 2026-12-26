"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ArrowUp, Clock, Globe, Mail, MessageCircle, Phone } from "lucide-react";
import { clock } from "@/lib/date";
import { formatPhone } from "@/lib/phone";
import { useStore } from "@/lib/store";
import { Live } from "@/components/Live";
import { ScreenSkeleton, Title, card, cx, field, useHydrated } from "@/components/ui";

const TOPICS = ["Hỏi về sân", "Quên mật khẩu", "Báo lỗi", "Báo người xấu", "Góp ý"];

function SupportChat() {
  const params = useSearchParams();
  const me = useStore((s) => s.me);
  const support = useStore((s) => s.support);
  const venue = useStore((s) => s.venues.find((v) => v.slug === params.get("san")));
  const guestThread = useStore((s) => s.guestThread);
  const { act, setGuestThread } = useStore.getState();

  const [name, setName] = useState(me?.name ?? "");
  const [reach, setReach] = useState(me ? formatPhone(me.phone) || me.mail || "" : "");
  const [text, setText] = useState(venue ? `Cho mình hỏi giá và giờ trống của ${venue.name}.` : "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);

  useEffect(() => {
    end.current?.scrollIntoView({ block: "end" });
  }, [support.length]);

  const send = async (overrideText?: string) => {
    const body = (overrideText ?? text).trim();
    if (!body || busy) return;
    const senderName = me ? me.name : name.trim();
    const senderReach = me ? me.phone || me.mail || "" : reach.trim();
    if (senderName.length < 2 || senderReach.length < 6) {
      setErr("Nhập tên và số điện thoại, Zalo hoặc email để admin liên hệ lại.");
      return;
    }
    setErr("");
    setBusy(true);
    const r = await act("contact", { name: senderName, reach: senderReach, text: body, thread: guestThread }, true);
    setBusy(false);
    if (!r.ok) {
      setErr(r.error);
      return;
    }
    if (!me && r.thread) setGuestThread(r.thread);
    setText("");
  };

  const waitingReply = support.length > 0 && support[support.length - 1].sender === "user";

  return (
    <section className={cx(card, "flex flex-col overflow-hidden h-[calc(100dvh-235px)] min-h-[420px] sm:h-[600px]")} aria-label="Trò chuyện với admin">
      <Live ms={6000} />
      <header className="flex items-center justify-between gap-3 bg-night px-5 py-3.5 text-white">
        <div>
          <p className="font-semibold text-[16px]">Hỗ trợ trực tiếp từ Admin</p>
          <p className="text-[13px] text-white/75">Nhắn tin và nhận phản hồi ngay trong khung này</p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-white/12 px-2.5 py-1 text-[12px] font-medium">
          <i className="size-2 rounded-full bg-[#35c46f]" />
          Online
        </span>
      </header>

      <div className="flex-1 overflow-y-auto bg-ground/70 p-4 space-y-3" role="log" aria-live="polite">
        <div className="flex justify-start">
          <div className="max-w-[85%] rounded-card rounded-bl-[6px] border border-line bg-surface px-4 py-2.5 text-[15px]">
            Chào bạn, bạn cần hỏi về sân, tài khoản hay báo lỗi cứ nhắn tại đây. Admin sẽ trả lời sớm nhất.
          </div>
        </div>

        {support.length === 0 && (
          <div className="flex flex-wrap gap-2 pt-1">
            {TOPICS.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setText((prev) => (prev ? `${prev} ` : `${t}: `))}
                className="rounded-full border border-control bg-surface px-3.5 py-1.5 text-[14px] font-medium text-ink transition hover:border-ink"
              >
                {t}
              </button>
            ))}
          </div>
        )}

        {support.map((m) => {
          const isUser = m.sender === "user";
          return (
            <div key={m.id} className={cx("flex flex-col rise", isUser ? "items-end" : "items-start")}>
              <span className="mb-1 px-1 text-[12px] text-faint">
                {isUser ? "Bạn" : "Admin"} · {clock(m.at)}
              </span>
              <div
                className={cx(
                  "max-w-[85%] whitespace-pre-wrap break-words rounded-card px-4 py-2.5 text-[15px] leading-snug",
                  isUser ? "bg-ink text-white rounded-br-[6px]" : "bg-accent-pale text-ink rounded-bl-[6px]",
                )}
              >
                {m.text}
              </div>
            </div>
          );
        })}

        {waitingReply && (
          <p className="flex items-center gap-1.5 text-[13px] text-warn-ink px-1">
            <Clock size={14} />
            Đã gửi tin nhắn · Đang chờ admin trả lời
          </p>
        )}
        <div ref={end} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
        className="border-t border-line bg-surface p-3 space-y-2.5"
      >
        {!me && (
          <div className="grid gap-2 sm:grid-cols-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Tên của bạn" aria-label="Tên của bạn" className={cx(field, "h-10 text-[14px]")} />
            <input value={reach} onChange={(e) => setReach(e.target.value)} placeholder="Số điện thoại, Zalo hoặc email" aria-label="Số điện thoại, Zalo hoặc email" className={cx(field, "h-10 text-[14px]")} />
          </div>
        )}
        {err && <p role="alert" className="text-[13px] font-medium text-bad-ink">{err}</p>}
        <div className="flex items-end gap-2">
          <label htmlFor="admin-chat-msg" className="sr-only">Tin nhắn gửi admin</label>
          <textarea
            id="admin-chat-msg"
            rows={1}
            maxLength={1900}
            value={text}
            onChange={(e) => { setText(e.target.value); if (err) setErr(""); }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void send();
              }
            }}
            placeholder="Nhập tin nhắn cho admin…"
            className="max-h-28 min-h-11 flex-1 resize-none rounded-ctl border border-control bg-surface px-3 py-2.5 text-[16px] outline-none [field-sizing:content] placeholder:text-faint focus:border-ink"
          />
          <button
            disabled={busy || !text.trim()}
            aria-label="Gửi tin nhắn"
            className="grid size-11 shrink-0 place-items-center rounded-ctl bg-ink text-white transition hover:bg-night-2 disabled:opacity-40"
          >
            <ArrowUp size={20} />
          </button>
        </div>
      </form>
    </section>
  );
}

export function ContactAdmin() {
  const hydrated = useHydrated();
  const c = useStore((s) => s.contact);
  if (!hydrated) return <ScreenSkeleton />;
  const digits = (s = "") => s.replace(/\D/g, "");
  const ways = [
    c.zalo && { Icon: MessageCircle, t: "Nhắn Zalo", d: c.zalo, href: `https://zalo.me/${digits(c.zalo)}`, tone: "bg-[#0a5fd6]" },
    c.phone && { Icon: Phone, t: "Gọi điện", d: c.phone, href: `tel:${digits(c.phone)}`, tone: "bg-accent" },
    c.email && { Icon: Mail, t: "Gửi email", d: c.email, href: `mailto:${c.email}`, tone: "bg-[#c2410c]" },
    c.facebook && { Icon: Globe, t: "Facebook", d: "Mở trang Facebook", href: c.facebook, tone: "bg-[#1f3f8f]" },
  ].filter((x) => !!x);
  return (
    <div>
      <Title sub="Nhắn trực tiếp và nhận phản hồi từ admin ngay tại đây.">Liên hệ admin</Title>
      <div className={cx("grid gap-5", ways.length > 0 ? "lg:grid-cols-[1.5fr_1fr]" : "max-w-[780px]")}>
        <SupportChat />
        {ways.length > 0 && (
          <section aria-labelledby="lh-nhanh" className="lg:order-none max-lg:order-first">
            <h2 id="lh-nhanh" className="font-semibold">Kênh liên hệ nhanh</h2>
            <ul className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1">
              {ways.map(({ Icon, t, d, href, tone }) => (
                <li key={t}><a href={href} {...(href.startsWith("https") ? { target: "_blank", rel: "noreferrer" } : {})} className={cx(card, "flex items-center gap-4 p-4 transition hover:border-control")}><span className={cx("grid size-13 shrink-0 place-items-center rounded-card text-white", tone)}><Icon size={24} /></span><span className="min-w-0"><b className="block font-semibold">{t}</b><span className="block truncate text-muted">{d}</span></span></a></li>
              ))}
            </ul>
            {c.hours && <p className="mt-3 text-[15px] text-muted">Giờ hỗ trợ: {c.hours}</p>}
          </section>
        )}
      </div>
    </div>
  );
}
