"use client";
import Script from "next/script";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { Check, Copy, KeyRound, Mail, Send } from "lucide-react";
import { profileHref } from "@/lib/flow";
import { sendCode, verifyCode } from "@/lib/otp";
import { carrierOf, formatPhone, looksFake, maskPhone, normalizePhone } from "@/lib/phone";
import { useStore } from "@/lib/store";
import { CodeBoxes } from "@/components/app/CodeBoxes";
import { GoogleButton, MailCode, PhoneForm } from "@/components/app/SignIn";
import { TelegramCode } from "@/components/app/TelegramCode";
import { ScreenSkeleton, Segmented, btn, card, cx, field, useHydrated } from "@/components/ui";

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
type Turnstile = { render(el: HTMLElement, o: { sitekey: string; callback(t: string): void }): string; reset(id?: string): void };
declare global { interface Window { turnstile?: Turnstile } }

/** Only paths of this site: "//evil.com" and full URLs are ignored. */
function useNext() {
  const raw = useSearchParams().get("next") ?? "";
  return /^\/(?![/\\])/.test(raw) ? raw : "";
}
/** Where the form is. Signing in fills `me` at once, so the page must hold the form until the code has been read. */
type Stage = "form" | "sending" | "phone" | "mail" | "number" | "code";

/** Phone and password: sign in, register, or self-service password reset with recovery code. */
function Password({ onStage }: { onStage: (s: Stage) => void }) {
  const router = useRouter();
  const next = useNext();
  const params = useSearchParams();
  const act = useStore((s) => s.act);
  const [mode, setMode] = useState<"in" | "up" | "reset">(params.get("moi") !== null ? "up" : "in");
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [pass, setPass] = useState("");
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const tg = useStore((s) => s.tg);
  const mail = useStore((s) => s.mail);
  const google = useStore((s) => s.google);
  const by = mail ? "email" : "Telegram";
  /** Signing in, or setting a new password, with a code by email or Telegram instead of what is on this form. */
  const [byTg, setByTg] = useState<"in" | "reset" | null>(null);
  const [proof, setProof] = useState("");
  const [issued, setIssued] = useState<string | null>(null);
  /** Just registered: a number or an email address still has to be proved. */
  const [prove, setProve] = useState(false);
  const [copied, setCopied] = useState(false);
  /** Came in by email or Google: the number is still missing. */
  const [asking, setAsking] = useState(false);
  const clean = normalizePhone(phone);

  const finishRoute = (skip = false) => {
    const me = useStore.getState().me;
    if (me && !me.phone && !skip) { setAsking(true); return onStage("number"); }
    if (me && !Object.keys(me.skills).length && !next.startsWith("/quan-ly")) router.push(profileHref(next));
    else router.push(next || "/keo/");
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clean || looksFake(clean)) return setErr("Số di động chưa đúng, ví dụ 0901 234 567.");
    if (mode === "up" && name.trim().length < 2) return setErr("Nhập tên mọi người gọi bạn.");
    if (mode === "reset" && code.replace(/[^a-zA-Z0-9]/g, "").length !== 8) return setErr("Nhập đủ mã khôi phục 8 ký tự (ví dụ: ABCD-2345).");
    if (pass.length < 8) return setErr("Mật khẩu cần từ 8 ký tự.");
    setErr("");
    setBusy(true);
    onStage("sending");
    const r =
      mode === "reset"
        ? await act("reset-password", { phone: clean, code, pass }, true)
        : await act(mode === "up" ? "register" : "login", { phone: clean, name: name.trim(), pass }, true);
    if (!r.ok) { setBusy(false); onStage("form"); if (r.code === "taken") setMode("in"); return setErr(r.error); }
    if (r.recoveryCode) {
      setBusy(false);
      setIssued(r.recoveryCode);
      setProve(mode === "up" && (tg || mail));
      onStage(mode !== "up" ? "code" : mail ? "mail" : tg ? "phone" : "code");
      return;
    }
    finishRoute();
  };

  const enter = async (p: string, more: { name?: string; pass?: string } = {}): Promise<string | void> => {
    onStage("sending");
    const r = await act(mail ? "login-mail" : "login-sms", { proof: p, ...more }, true);
    if (!r.ok) { onStage("form"); return r.error; }
    if (r.needName) { onStage("form"); setByTg("in"); return void setProof(p); }
    if (r.recoveryCode) { setIssued(r.recoveryCode); return onStage("code"); }
    finishRoute();
  };
  const withGoogle = async (credential: string) => {
    setErr("");
    setBusy(true);
    onStage("sending");
    const r = await act("login-google", { credential }, true);
    setBusy(false);
    if (!r.ok) { onStage("form"); return setErr(r.error); }
    finishRoute();
  };
  if (asking) {
    return (
      <div className="space-y-3">
        <PhoneForm onDone={() => { setAsking(false); finishRoute(); }} />
        <button type="button" onClick={() => finishRoute(true)} className={cx(btn.ghost, "h-12 w-full")}>Để sau</button>
      </div>
    );
  }
  if (byTg && !issued) {
    const asks = proof ? (byTg === "reset" ? "pass" : "name") : null;
    return (
      <div className="space-y-5">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <p className="text-[16px] font-semibold">{byTg === "reset" ? `Đặt lại mật khẩu bằng ${by}` : `Đăng nhập bằng ${by}`}</p>
          <button type="button" onClick={() => { setByTg(null); setProof(""); setErr(""); }} className="shrink-0 text-[14px] font-medium text-accent hover:underline">Dùng mật khẩu</button>
        </div>
        {!asks && mail ? <MailCode onProof={async (p) => { if (byTg === "reset") return setProof(p); return enter(p); }} /> : !asks ? <TelegramCode phone={phone} onProof={async (p) => { if (byTg === "reset") return setProof(p); return enter(p); }} /> : (
          <form onSubmit={async (e) => {
            e.preventDefault();
            if (asks === "name" && name.trim().length < 2) return setErr("Nhập tên mọi người gọi bạn.");
            if (asks === "pass" && pass.length < 8) return setErr("Mật khẩu cần từ 8 ký tự.");
            setErr("");
            setBusy(true);
            const wrong = await enter(proof, asks === "name" ? { name: name.trim() } : { pass });
            setBusy(false);
            if (wrong) setErr(wrong);
          }}>
            <label htmlFor="tg-more" className="mb-1.5 block text-[15px] font-medium">{asks === "name" ? "Tên mọi người gọi bạn" : "Mật khẩu mới, từ 8 ký tự"}</label>
            {asks === "name"
              ? <input id="tg-more" autoFocus autoComplete="nickname" placeholder="Ví dụ: Minh Anh" maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} className={cx(field, "h-12")} />
              : <input id="tg-more" autoFocus type="password" autoComplete="new-password" value={pass} onChange={(e) => { setPass(e.target.value); setErr(""); }} className={cx(field, "h-12")} />}
            {err && <p role="alert" className="mt-1.5 text-[15px] text-bad-ink">{err}</p>}
            <button className={cx(btn.primary, "mt-4 h-12 w-full")} disabled={busy}>{busy ? "Đang xử lý…" : "Tiếp tục"}</button>
          </form>
        )}
      </div>
    );
  }

  if (issued && prove) {
    const done = () => { setProve(false); onStage("code"); };
    return (
      <div className="space-y-4">
        {mail ? <MailCode onProof={async (p) => { const r = await act("link-mail", { proof: p }, true); if (!r.ok) return r.error; done(); }} /> : <TelegramCode auto phone={phone} onProof={async (p) => { const r = await act("verify-phone", { proof: p }, true); if (!r.ok) return r.error; done(); }} />}
        <button type="button" onClick={done} className={cx(btn.ghost, "h-12 w-full")}>Để sau</button>
      </div>
    );
  }

  if (issued) {
    return (
      <div className="space-y-4">
        <div className="rounded-card border border-accent/25 bg-accent-pale/60 p-4">
          <p className="flex items-start gap-2 text-[16px] leading-relaxed">
            <KeyRound size={18} className="mt-1 shrink-0 text-accent" />Quên mật khẩu thì dùng mã này để đặt lại. Chụp màn hình hoặc chép ra giấy, vì mã chỉ hiện một lần.
          </p>
          <div className="mt-3 flex items-center justify-between gap-2 rounded-ctl border border-line bg-surface px-3.5 py-2.5">
            <code className="num text-[20px] font-extrabold tracking-[0.12em] text-ink">{issued}</code>
            <button
              type="button"
              onClick={() => { navigator.clipboard?.writeText(issued).then(() => setCopied(true), () => {}); }}
              className="inline-flex h-9 items-center gap-1.5 rounded-ctl border border-control px-3 text-[13px] font-medium hover:bg-raised"
            >
              {copied ? <><Check size={14} className="text-accent" />Đã chép</> : <><Copy size={14} />Chép mã</>}
            </button>
          </div>
        </div>
        <button type="button" onClick={() => finishRoute()} className={cx(btn.primary, "h-12 w-full")}>Tôi đã lưu mã, tiếp tục</button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {mode !== "reset" ? (
        <div className="[&>div]:grid [&>div]:w-full [&>div]:grid-cols-2"><Segmented label="Bạn đã có tài khoản chưa" value={mode} onChange={(m) => { setMode(m); setErr(""); }} options={[{ value: "in", label: "Đăng nhập" }, { value: "up", label: "Tạo tài khoản" }]} /></div>
      ) : (
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <p className="font-semibold text-[16px]">Đặt lại mật khẩu</p>
          <button type="button" onClick={() => { setMode("in"); setErr(""); }} className="text-[14px] font-medium text-accent hover:underline">Quay lại đăng nhập</button>
        </div>
      )}
      <div>
        <label htmlFor="phone" className="mb-1.5 block text-[15px] font-medium">Số điện thoại</label>
        <input id="phone" inputMode="tel" autoComplete="username" placeholder="0901 234 567" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }} className={cx(field, "num h-12 text-[18px]")} />
        {mode === "up" && !next.startsWith("/quan-ly") && <p className="mt-1 text-[14px] text-muted">Chỉ người vào kèo bạn mở và chủ sân bạn đặt mới thấy số này.</p>}
      </div>
      {mode === "up" && (
        <div>
          <label htmlFor="name" className="mb-1.5 block text-[15px] font-medium">Tên mọi người gọi bạn</label>
          <input id="name" autoComplete="nickname" placeholder="Ví dụ: Minh Anh" maxLength={40} value={name} onChange={(e) => { setName(e.target.value); setErr(""); }} className={cx(field, "h-12")} />
        </div>
      )}
      {mode === "reset" && (
        <div>
          <label htmlFor="code" className="mb-1.5 block text-[15px] font-medium">Mã khôi phục 8 ký tự</label>
          <input id="code" placeholder="XXXX-XXXX" maxLength={12} value={code} onChange={(e) => { setCode(e.target.value.toUpperCase()); setErr(""); }} className={cx(field, "num h-12 uppercase tracking-wider")} />
        </div>
      )}
      <div>
        <div className="mb-1.5 flex items-baseline justify-between gap-3">
          <label htmlFor="pass" className="text-[15px] font-medium">{mode === "reset" ? "Mật khẩu mới" : "Mật khẩu"}</label>
          <button type="button" onClick={() => setShow(!show)} className="text-[14px] text-muted hover:text-ink" aria-pressed={show}>{show ? "Ẩn" : "Hiện"}</button>
        </div>
        <input id="pass" type={show ? "text" : "password"} autoComplete={mode === "in" ? "current-password" : "new-password"} value={pass} onChange={(e) => { setPass(e.target.value); setErr(""); }} className={cx(field, "h-12")} />
        {mode !== "in" && <p className="mt-1 text-[14px] text-muted">Từ 8 ký tự.</p>}
      </div>
      {err && <p role="alert" className="text-[15px] text-bad-ink">{err}</p>}
      <button className={cx(btn.primary, "h-12 w-full")} disabled={busy}>
        {busy ? "Đang xử lý…" : mode === "up" ? "Tạo tài khoản" : mode === "reset" ? "Đặt lại mật khẩu" : "Đăng nhập"}
      </button>
      {(tg || mail || google) && <p className="flex items-center gap-3 text-[14px] text-muted before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">hoặc</p>}
      {mode !== "reset" && <GoogleButton onCredential={withGoogle} />}
      {(tg || mail) && (
        <button type="button" className={cx(btn.ghost, "h-12 w-full")} disabled={busy} onClick={() => { setErr(""); setPass(""); setByTg(mode === "reset" ? "reset" : "in"); }}>
          {mail ? <Mail size={17} /> : <Send size={17} />}{mode === "reset" ? `Đặt lại bằng ${by}` : mode === "up" ? `Tạo tài khoản bằng ${by}` : `Đăng nhập bằng ${by}`}
        </button>
      )}
      <p className="text-center text-[14px] text-muted">
        {mode === "in" ? (
          <button type="button" onClick={() => { setMode("reset"); setErr(""); }} className="font-medium text-accent hover:underline">
            Quên mật khẩu? Tự đặt lại ngay
          </button>
        ) : mode === "reset" ? (
          <>Chưa lưu mã khôi phục? <Link href="/lien-he/" className="font-medium text-accent hover:underline">Liên hệ admin hỗ trợ</Link></>
        ) : (
          <>Tạo tài khoản là bạn đồng ý với <Link href="/terms/" className="font-medium text-accent hover:underline">điều khoản</Link> và <Link href="/privacy/" className="font-medium text-accent hover:underline">quyền riêng tư</Link>.</>
        )}
      </p>
    </form>
  );
}

/** Phone and a code by SMS. */
function Sms() {
  const router = useRouter();
  const next = useNext();
  const me = useStore((s) => s.me);
  const act = useStore((s) => s.act);
  const [step, setStep] = useState<"phone" | "otp" | "name">("phone");
  const [phone, setPhone] = useState(me?.phone ?? "");
  const [otp, setOtp] = useState("");
  const [name, setName] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [locked, setLocked] = useState(false);
  const [wait, setWait] = useState(0);
  const proof = useRef("");
  const robot = useRef<HTMLDivElement>(null);
  const token = useRef<string>(undefined);
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const clean = normalizePhone(phone);
  const send = async () => {
    if (!clean) return setErr("Số di động chưa đúng, ví dụ 0901 234 567.");
    if (looksFake(clean)) return setErr("Số này trông không thật. Nhập số bạn đang dùng.");
    setErr("");
    setBusy(true);
    const r = await sendCode(clean, token.current);
    setBusy(false);
    window.turnstile?.reset();
    if (!r.ok) { if (r.retry) setWait(r.retry); return setErr(r.message); }
    setOtp("");
    setLocked(false);
    setWait(60);
    setStep("otp");
  };
  const enter = async (as?: string) => {
    setBusy(true);
    const r = await act("login-sms", { proof: proof.current, name: as }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    if (r.needName) return setStep("name");
    router.push(Object.keys(useStore.getState().me?.skills ?? {}).length ? next || "/keo/" : profileHref(next));
  };
  const check = async (code: string) => {
    if (busy || !clean) return;
    setBusy(true);
    const r = await verifyCode(clean, code);
    setBusy(false);
    if (!r.ok) { setErr(r.message); setLocked(!!r.locked); setOtp(""); return; }
    setErr("");
    proof.current = r.token;
    await enter();
  };

  return (
    <>
      {SITE_KEY && <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" onReady={() => { if (robot.current && !robot.current.childElementCount) window.turnstile?.render(robot.current, { sitekey: SITE_KEY, callback: (t) => { token.current = t; } }); }} />}
          {step === "phone" && (
            <form onSubmit={(e) => { e.preventDefault(); send(); }}>
              <label htmlFor="phone" className="mb-1.5 block text-[15px] font-medium">Số điện thoại</label>
              <input id="phone" inputMode="tel" autoComplete="tel" placeholder="0901 234 567" value={phone} onChange={(e) => { setPhone(e.target.value); setErr(""); }} className={cx(field, "num h-14 text-[20px]")} aria-invalid={!!err} aria-describedby="phone-note" />
              <p id="phone-note" role={err ? "alert" : undefined} className={cx("mt-1.5 min-h-[21px] text-[14px]", err ? "text-bad-ink" : "text-muted")}>{err || (clean ? `Đầu số ${carrierOf(clean)}` : "Số di động Việt Nam, 10 số.")}</p>
              <div ref={robot} />
              <button className={cx(btn.primary, "mt-3 h-12 w-full")} disabled={busy || wait > 0}>{busy ? "Đang gửi…" : wait ? `Gửi lại sau ${wait}s` : "Gửi mã 6 số"}</button>
            </form>
          )}
          {step === "otp" && clean && (
            <form onSubmit={(e) => { e.preventDefault(); if (otp.length === 6) check(otp); }}>
              <label htmlFor="otp" className="mb-1.5 block text-[15px] font-medium">Mã 6 số gửi tới {maskPhone(clean)}</label>
              <CodeBoxes id="otp" value={otp} onChange={(v) => { setOtp(v); if (v) setErr(""); if (v.length === 6) check(v); }} bad={!!err} locked={locked} note="otp-note" />
              <p id="otp-note" role={err ? "alert" : undefined} className={cx("mt-2 min-h-[21px] text-[14px]", err ? "text-bad-ink" : "text-muted")}>{err || (busy ? "Đang kiểm tra…" : "Mã hết hạn sau 5 phút. Đừng đọc mã cho ai.")}</p>
              <div className="mt-4 flex justify-between text-[15px]">
                <button type="button" className="text-muted hover:text-ink" onClick={() => { setStep("phone"); setOtp(""); setErr(""); }}>Đổi số</button>
                <button type="button" className="font-medium text-accent disabled:text-faint" disabled={wait > 0 || busy} onClick={send}>{wait ? `Gửi lại sau ${wait}s` : "Gửi lại mã"}</button>
              </div>
            </form>
          )}
          {step === "name" && clean && (
            <form onSubmit={(e) => { e.preventDefault(); if (name.trim().length < 2) return setErr("Nhập tên hiển thị, ít nhất 2 ký tự."); enter(name.trim()); }}>
              <p className="mb-4 rounded-ctl bg-accent-pale px-3 py-2.5 text-[15px] font-medium text-accent">Đã xác thực {formatPhone(clean)}</p>
              <label htmlFor="name" className="mb-1.5 block text-[15px] font-medium">Tên mọi người gọi bạn</label>
              <input id="name" autoFocus autoComplete="nickname" placeholder="Ví dụ: Minh Anh" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} className={cx(field, "h-12")} />
              {err && <p role="alert" className="mt-1.5 text-[14px] text-bad-ink">{err}</p>}
              <button className={cx(btn.primary, "mt-4 h-12 w-full")} disabled={busy}>Tiếp tục</button>
            </form>
          )}
    </>
  );
}

const AFTER = [
  { title: "Tạo hồ sơ của tôi", text: "Chọn môn, trình độ, vị trí và vài điểm mạnh." },
  { title: "Tìm sân hoặc tìm kèo", text: "Xem sân gần bạn, hoặc vào kèo đang thiếu người." },
  { title: "Ra sân", text: "Vào kèo là có nhóm chat để hẹn nhau. Chủ kèo xem hồ sơ rồi cũng có thể mời bạn." },
];

const AFTER_OWNER = [
  { title: "Điền thông tin sân", text: "Tên, địa chỉ, ảnh thật, số sân và bảng giá nếu có." },
  { title: "Chờ admin duyệt", text: "Duyệt xong là người chơi tìm thấy sân của bạn." },
  { title: "Nhận lượt đặt", text: "Xem lịch, xác nhận khách và sửa giá bất cứ lúc nào." },
];

function Login() {
  const next = useNext();
  const me = useStore((s) => s.me);
  const sms = useStore((s) => s.sms);
  const [stage, setStage] = useState<Stage>("form");
  const wantVenue = next.startsWith("/san");
  const wantMatch = next.startsWith("/keo");
  const owner = next.startsWith("/quan-ly");
  if (me && !me.mustVerify && stage === "form") {
    const hasProfile = Object.keys(me.skills).length > 0;
    return (
      <div className={cx(card, "max-w-[480px] p-6")}>
        <h1 className="font-display text-[26px] font-extrabold leading-tight">Bạn đang đăng nhập</h1>
        <p className="mt-1 text-muted">{[me.name, formatPhone(me.phone) || me.mail].filter(Boolean).join(" · ")}</p>
        <div className="mt-5 flex flex-wrap gap-2">
          {!hasProfile ? (
            <Link href={profileHref(next)} className={btn.primary}>Tạo hồ sơ của tôi</Link>
          ) : (
            <>
              <Link href={next || "/keo/"} className={btn.primary}>{wantVenue ? "Tìm sân ngay" : "Tìm kèo ngay"}</Link>
              <Link href={wantVenue ? "/keo/" : "/san/"} className={btn.ghost}>{wantVenue ? "Tìm kèo" : "Tìm sân"}</Link>
            </>
          )}
          <Link href="/tai-khoan/" className={btn.ghost}>Tài khoản</Link>
        </div>
      </div>
    );
  }
  const heading = stage === "phone" ? "Xác thực số điện thoại" : stage === "mail" ? "Thêm email" : stage === "number" ? "Số điện thoại của bạn" : stage === "code" ? "Lưu mã khôi phục" : me?.mustVerify ? "Xác thực số điện thoại" : owner ? "Đăng nhập để quản lý sân" : wantVenue ? "Đăng nhập để tìm sân" : wantMatch ? "Đăng nhập để tìm kèo" : "Đăng nhập để bắt đầu";
  return (
    <div className="mx-auto grid max-w-[940px] gap-6 pt-2 lg:grid-cols-[440px_1fr] lg:gap-14">
      <div>
        <h1 className="font-display text-[30px] font-extrabold leading-[1.1] sm:text-[36px]">{heading}</h1>
        <div className={cx(card, "mt-5 p-5")}>{sms ? <Sms /> : <Password onStage={setStage} />}</div>
      </div>
      <aside className="lg:mt-[76px]">
        <h2 className="text-[20px] font-semibold">Đăng nhập xong thì làm gì?</h2>
        <ol className="mt-3 border-t border-line">
          {(owner ? AFTER_OWNER : AFTER).map(({ title, text }, i) => (
            <li key={title} className="flex gap-4 border-b border-line py-4">
              <span className="num w-7 shrink-0 font-display text-[24px] font-extrabold leading-none text-bib-ink">{i + 1}</span>
              <span><b className="block text-[17px] font-semibold leading-tight">{title}</b><span className="mt-1 block text-[16px] text-muted">{text}</span></span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

function Ready() {
  return useHydrated() ? <Login /> : <ScreenSkeleton />;
}

export default function Page() {
  return <Suspense><Ready /></Suspense>;
}
