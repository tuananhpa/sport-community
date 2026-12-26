"use client";
import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { checkMail, startMail } from "@/lib/mail";
import { looksFake, normalizePhone } from "@/lib/phone";
import { useStore } from "@/lib/store";
import { btn, cx, field } from "@/components/ui";
import { CodeBoxes } from "./CodeBoxes";

/** Proves an email address with a code. `onProof` gets the server's word for it and says what went wrong, if anything. */
export function MailCode({ email: first = "", onProof }: { email?: string; onProof: (proof: string) => Promise<string | void> }) {
  const [email, setEmail] = useState(first);
  const [sent, setSent] = useState(false);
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

  const start = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErr("Email chưa đúng, ví dụ ten@gmail.com.");
    setErr("");
    setBusy(true);
    const r = await startMail(email.trim());
    setBusy(false);
    if (!r.ok) { if (r.retry) setWait(Math.min(r.retry, 3600)); return setErr(r.message); }
    setCode("");
    setLocked(false);
    setWait(60);
    setSent(true);
  };
  const enter = async (v: string) => {
    setCode(v);
    if (v) setErr("");
    if (v.length !== 6 || busy) return;
    setBusy(true);
    const r = await checkMail(email.trim(), v);
    if (!r.ok) { setBusy(false); setErr(r.message); setLocked(!!r.locked); return setCode(""); }
    const wrong = await onProof(r.token);
    setBusy(false);
    if (wrong) { setErr(wrong); setLocked(true); }
  };
  const left = wait > 90 ? `${Math.ceil(wait / 60)} phút` : `${wait}s`;

  if (!sent) return (
    <form noValidate onSubmit={(e) => { e.preventDefault(); start(); }}>
      <label htmlFor="mail-to" className="mb-1.5 block text-[15px] font-medium">Email của bạn</label>
      <input id="mail-to" type="email" inputMode="email" autoComplete="email" placeholder="ten@gmail.com" maxLength={100} value={email} onChange={(e) => { setEmail(e.target.value); setErr(""); }} className={cx(field, "h-12 text-[17px]")} aria-invalid={!!err} />
      {err && <p role="alert" className="mt-1.5 text-[15px] text-bad-ink">{err}</p>}
      <button className={cx(btn.primary, "mt-4 h-12 w-full")} disabled={busy || wait > 0}><Mail size={17} />{busy ? "Đang gửi…" : wait ? `Thử lại sau ${left}` : "Gửi mã qua email"}</button>
    </form>
  );
  return (
    <div>
      <p className="text-[16px]">Mã đã gửi tới <b className="font-semibold [overflow-wrap:anywhere]">{email.trim()}</b>. Không thấy thì tìm trong thư rác.</p>
      <label htmlFor="mail-code" className="mb-1.5 mt-5 block text-[15px] font-medium">Mã 6 số</label>
      <CodeBoxes id="mail-code" value={code} onChange={enter} bad={!!err} locked={locked} note="mail-note" />
      <p id="mail-note" role={err ? "alert" : undefined} className={cx("mt-2 min-h-[21px] text-[14px]", err ? "text-bad-ink" : "text-muted")}>{err || (busy ? "Đang kiểm tra…" : "Mã dùng trong 5 phút.")}</p>
      <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-2 text-[15px]">
        <button type="button" className="text-muted hover:text-ink" onClick={() => { setSent(false); setErr(""); }}>Đổi email</button>
        <button type="button" className="font-medium text-accent disabled:text-faint" disabled={busy || wait > 0} onClick={start}>{wait ? `Gửi lại sau ${left}` : "Gửi lại mã"}</button>
      </div>
    </div>
  );
}

type Gsi = { accounts: { id: { initialize(o: object): void; renderButton(el: HTMLElement, o: object): void } } };
let script: Promise<void> | null = null;
const loadGoogle = () => (script ??= new Promise<void>((ok, no) => {
  const s = document.createElement("script");
  s.src = "https://accounts.google.com/gsi/client";
  s.async = true;
  s.onload = () => ok();
  s.onerror = () => { script = null; no(); };
  document.head.append(s);
}));

/** Google draws its own button and hands back a signed note, which the server checks. */
export function GoogleButton({ onCredential }: { onCredential: (credential: string) => void }) {
  const id = useStore((s) => s.google);
  const box = useRef<HTMLDivElement>(null);
  const take = useRef(onCredential);
  useEffect(() => { take.current = onCredential; });
  useEffect(() => {
    if (!id) return;
    let gone = false;
    loadGoogle().then(() => {
      const g = (window as unknown as { google?: Gsi }).google;
      if (gone || !g || !box.current) return;
      g.accounts.id.initialize({ client_id: id, callback: (r: { credential: string }) => take.current(r.credential) });
      g.accounts.id.renderButton(box.current, { theme: "outline", size: "large", text: "continue_with", locale: "vi", logo_alignment: "center", width: Math.min(400, Math.max(200, box.current.clientWidth)) });
    }, () => {});
    return () => { gone = true; };
  }, [id]);
  return id ? <div ref={box} className="flex min-h-11 w-full justify-center" /> : null;
}

/** People who come in by email still need a number: that is how a game finds them. */
export function PhoneForm({ onDone }: { onDone: () => void }) {
  const me = useStore((s) => s.me);
  const act = useStore((s) => s.act);
  const [phone, setPhone] = useState(me?.phone ?? "");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form onSubmit={async (e) => {
      e.preventDefault();
      const clean = normalizePhone(phone);
      if (!clean || looksFake(clean)) return setErr("Số di động chưa đúng, ví dụ 0901 234 567.");
      setBusy(true);
      const r = await act("set-phone", { phone: clean }, true);
      setBusy(false);
      if (!r.ok) return setErr(r.error);
      onDone();
    }}>
      <label htmlFor="my-number" className="mb-1.5 block text-[15px] font-medium">Số điện thoại</label>
      <input id="my-number" inputMode="tel" autoComplete="tel" placeholder="0901 234 567" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }} className={cx(field, "num h-12 text-[18px]")} aria-invalid={!!err} />
      <p className="mt-1 text-[14px] text-muted">Chỉ người vào kèo bạn mở và chủ sân bạn đặt mới thấy số này.</p>
      {err && <p role="alert" className="mt-1.5 text-[15px] text-bad-ink">{err}</p>}
      <button className={cx(btn.primary, "mt-4 h-12 w-full")} disabled={busy}>{busy ? "Đang lưu…" : "Lưu số"}</button>
    </form>
  );
}
