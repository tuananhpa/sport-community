"use client";
import { useEffect, useState } from "react";
import { ExternalLink, Send } from "lucide-react";
import { checkTelegram, startTelegram } from "@/lib/otp";
import { formatPhone, looksFake, normalizePhone } from "@/lib/phone";
import { Qr, btn, cx, field } from "@/components/ui";

/** Six drawn boxes over one real input, so paste, autofill and screen readers behave. */
export function CodeBoxes({ id, value, onChange, bad, locked, note }: { id: string; value: string; onChange: (v: string) => void; bad?: boolean; locked?: boolean; note?: string }) {
  return (
    <div className="relative">
      <input id={id} autoFocus inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={value} disabled={locked} onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, 6))} className="peer absolute inset-0 z-10 h-full w-full cursor-text opacity-0" aria-describedby={note} aria-invalid={!!bad} />
      <div aria-hidden="true" className="grid grid-cols-6 gap-2 rounded-ctl peer-focus-visible:outline-2 peer-focus-visible:outline-offset-4 peer-focus-visible:outline-ink">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className={cx("num grid h-14 place-items-center rounded-ctl border-2 font-display text-[24px] font-extrabold transition-colors", bad ? "border-bad-ink/50" : i === value.length ? "border-ink" : value[i] ? "border-control" : "border-line", locked && "opacity-50")}>{value[i]}</span>
        ))}
      </div>
    </div>
  );
}

/** The same bot link for a computer without the Telegram app. */
const onWeb = (link: string) => { const u = new URL(link); return `https://web.telegram.org/k/#?tgaddr=${encodeURIComponent(`tg://resolve?domain=${u.pathname.slice(1)}&start=${u.searchParams.get("start") ?? ""}`)}`; };

/** Proves a phone number with a code from Telegram. `auto` asks for it without a tap. `onProof` gets the server's word for it and says what went wrong, if anything. */
export function TelegramCode({ phone: first = "", auto, onProof }: { phone?: string; auto?: boolean; onProof: (proof: string, phone: string) => Promise<string | void> }) {
  const [phone, setPhone] = useState(first);
  const [at, setAt] = useState<{ link?: string; chat?: string } | null>(null);
  const [code, setCode] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  const clean = normalizePhone(phone);

  const start = async (fresh = false) => {
    if (!clean || looksFake(clean)) return setErr("Số di động chưa đúng, ví dụ 0901 234 567.");
    setErr("");
    setBusy(true);
    const r = await startTelegram(clean, fresh);
    setBusy(false);
    if (!r.ok) { if (r.retry) setWait(Math.min(r.retry, 3600)); return setErr(r.message); }
    setCode("");
    setLocked(false);
    setWait(r.link ? 0 : 60);
    setAt({ link: r.link, chat: r.chat });
  };
  const enter = async (v: string) => {
    setCode(v);
    if (v) setErr("");
    if (v.length !== 6 || busy || !clean) return;
    setBusy(true);
    const r = await checkTelegram(clean, v);
    if (!r.ok) { setBusy(false); setErr(r.message); setLocked(!!r.locked); return setCode(""); }
    const wrong = await onProof(r.token, clean);
    setBusy(false);
    if (wrong) { setErr(wrong); setLocked(true); }
  };

  // Right after signing up the number is known, so the code is asked for at once.
  useEffect(() => { if (auto) start(); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  if (!at) {
    return (
      <form onSubmit={(e) => { e.preventDefault(); start(); }}>
        <label htmlFor="tg-phone" className="mb-1.5 block text-[15px] font-medium">Số điện thoại dùng cho Telegram</label>
        <input id="tg-phone" inputMode="tel" autoComplete="tel" placeholder="0901 234 567" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }} className={cx(field, "num h-12 text-[18px]")} aria-invalid={!!err} />
        {err && <p role="alert" className="mt-1.5 text-[15px] text-bad-ink">{err}</p>}
        <button className={cx(btn.primary, "mt-4 h-12 w-full")} disabled={busy || wait > 0}><Send size={17} />{busy ? "Đang gửi…" : wait ? `Thử lại sau ${wait > 90 ? `${Math.ceil(wait / 60)} phút` : `${wait}s`}` : "Nhận mã qua Telegram"}</button>
      </form>
    );
  }
  return (
    <div>
      {at.link ? (
        <>
          <ol className="list-decimal space-y-1 pl-5 text-[16px]">
            <li>Mở Telegram, bấm <b className="font-semibold">Bắt đầu</b>.</li>
            <li>Bấm <b className="font-semibold">Chia sẻ số điện thoại</b>.</li>
            <li>Nhập mã 6 số bạn nhận được vào đây.</li>
          </ol>
          <a href={at.link} target="_blank" rel="noopener noreferrer" className={cx(btn.primary, "mt-4 h-12 w-full")}><ExternalLink size={17} />Mở Telegram</a>
          <a href={onWeb(at.link)} target="_blank" rel="noopener noreferrer" className={cx(btn.ghost, "mt-2 hidden h-12 w-full sm:inline-flex")}>Mở Telegram trên web</a>
          <div className="mt-4 hidden items-center gap-4 sm:flex">
            <Qr value={at.link} size={132} label="Mã QR mở bot Sport Community trong Telegram" />
            <p className="text-[15px]">Hoặc dùng camera điện thoại quét mã này để mở Telegram trên điện thoại.</p>
          </div>
        </>
      ) : <p className="text-[16px]">Mã đã gửi vào Telegram của số <b className="num whitespace-nowrap font-semibold">{formatPhone(clean!)}</b>.{at.chat && <> Mở Telegram, vào khung chat <b className="font-semibold">{at.chat}</b> để lấy mã.</>}</p>}
      <label htmlFor="tg-code" className="mb-1.5 mt-5 block text-[15px] font-medium">Mã 6 số</label>
      <CodeBoxes id="tg-code" value={code} onChange={enter} bad={!!err} locked={locked} note="tg-note" />
      <p id="tg-note" role={err ? "alert" : undefined} className={cx("mt-2 min-h-[21px] text-[14px]", err ? "text-bad-ink" : "text-muted")}>{err || (busy ? "Đang kiểm tra…" : "Mã dùng trong 5 phút.")}</p>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-2 text-[15px]">
        <button type="button" className="text-muted hover:text-ink" onClick={() => { setAt(null); setErr(""); }}>Đổi số</button>
        {at.link
          ? <button type="button" className="font-medium text-accent disabled:text-faint" disabled={busy} onClick={() => start(true)}>Làm lại từ đầu</button>
          : <button type="button" className="font-medium text-accent disabled:text-faint" disabled={busy || wait > 0} onClick={() => start()}>{wait ? `Gửi lại sau ${wait}s` : "Gửi lại mã"}</button>}
      </div>
      {!at.link && <button type="button" className="mt-3 text-[14px] text-muted underline underline-offset-4 hover:text-ink" disabled={busy} onClick={() => start(true)}>Không nhận được mã</button>}
    </div>
  );
}
