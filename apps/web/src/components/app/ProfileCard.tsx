"use client";
import { useRef, useState } from "react";
import { Camera, Pencil, Trash2, X } from "lucide-react";
import { DISTRICTS } from "@/lib/data";
import { formatPhone } from "@/lib/phone";
import { useStore } from "@/lib/store";
import { uploadAvatar } from "@/lib/upload";
import { PhoneForm } from "./SignIn";
import { TelegramCode } from "./TelegramCode";
import { Verified } from "./players";
import { Avatar, Sheet, btn, card, cx, field, useToast } from "@/components/ui";

/** Who the person is, for everyone they play with. What they play sits below it. */
export function ProfileCard() {
  const me = useStore((s) => s.me)!;
  const tg = useStore((s) => s.tg);
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const pick = useRef<HTMLInputElement>(null);
  const saved = { name: me.name, bio: me.bio ?? "", areas: me.areas?.length ? me.areas : me.area ? [me.area] : [], showPhone: !!me.showPhone };
  const [d, setD] = useState<typeof saved | null>(null);
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState(false);
  const [err, setErr] = useState("");
  const [number, setNumber] = useState(false);
  const up = (p: Partial<typeof saved>) => { setErr(""); setD((x) => ({ ...(x ?? saved), ...p })); };

  const setAvatar = async (file?: File) => {
    if (!file) return;
    setPhoto(true);
    const r = await uploadAvatar(file);
    if (!r.ok) toast(r.error);
    else if ((await act("save-me", { avatar: r.url })).ok) toast("Đã đổi ảnh đại diện");
    setPhoto(false);
  };
  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!d) return;
    if (d.name.trim().length < 2) return setErr("Tên cần ít nhất 2 ký tự.");
    setBusy(true);
    const r = await act("save-me", { ...d, name: d.name.trim(), bio: d.bio.trim() }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setD(null);
    toast("Đã lưu");
  };

  return (
    <section className={cx(card, "mb-6 p-5 sm:p-6")} aria-labelledby="toi">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-4">
        <button type="button" disabled={photo} onClick={() => pick.current?.click()} className="group relative shrink-0 rounded-full" aria-label={me.avatar ? "Đổi ảnh đại diện" : "Thêm ảnh đại diện"}>
          <Avatar id={me.id} size={88} />
          <span className={cx("absolute -bottom-0.5 -right-0.5 grid size-9 place-items-center rounded-full bg-ink text-white ring-[3px] ring-surface transition group-hover:bg-night-2", photo && "animate-pulse")}><Camera size={17} /></span>
        </button>
        <input ref={pick} type="file" accept="image/*" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(e) => { setAvatar(e.target.files?.[0]); e.target.value = ""; }} />
        <div className="min-w-0 flex-1 basis-[200px]">
          <h2 id="toi" className="truncate font-display text-[26px] font-extrabold leading-tight">{me.name}</h2>
          <p className="num mt-0.5 text-[16px] text-muted">{[me.phone && formatPhone(me.phone), ...saved.areas].filter(Boolean).join(" · ")}</p>
          {me.verified && <p className="mt-1"><Verified on /></p>}
          {me.bio && !d && <p className="mt-2 max-w-[60ch] text-[16px] [overflow-wrap:anywhere]">{me.bio}</p>}
        </div>
        {!d && <button type="button" className={btn.ghost} onClick={() => up({})}><Pencil size={16} />Sửa thông tin</button>}
      </div>

      {d && (
        <form onSubmit={save} className="mt-5 grid gap-5 border-t border-line pt-5 sm:grid-cols-2">
          <label className="block text-[15px] font-medium">Tên mọi người gọi bạn
            <input value={d.name} maxLength={40} autoComplete="nickname" onChange={(e) => up({ name: e.target.value })} className={cx(field, "mt-1.5 font-normal")} />
          </label>
          <div>
            <p className="text-[15px] font-medium">Số điện thoại</p>
            <div className="mt-1.5 flex h-11 items-center justify-between gap-3">
              <span className="num">{formatPhone(me.phone)}</span>
              <button type="button" className="text-[15px] font-medium text-accent hover:underline" onClick={() => setNumber(true)}>{!me.phone ? "Thêm số" : !tg || me.verified === "sms" ? "Đổi số" : "Xác thực hoặc đổi số"}</button>
            </div>
          </div>
          <label className="block text-[15px] font-medium sm:col-span-2">Giới thiệu
            <textarea value={d.bio} maxLength={160} rows={2} placeholder="Ví dụ: Đá tối thứ 3 và thứ 5, thích chơi vui là chính." onChange={(e) => up({ bio: e.target.value })} className={cx(field, "mt-1.5 h-auto py-2.5 font-normal")} />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-[15px] font-medium">Khu vực hay chơi, nhiều nhất 3</legend>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              {d.areas.map((x) => <button key={x} type="button" onClick={() => up({ areas: d.areas.filter((a) => a !== x) })} aria-label={`Bỏ ${x}`} className="inline-flex h-11 items-center gap-1.5 rounded-full bg-ink px-4 text-[15px] font-medium text-white">{x}<X size={15} /></button>)}
              {d.areas.length < 3 && (
                <select value="" onChange={(e) => up({ areas: [...d.areas, e.target.value] })} aria-label="Thêm khu vực" className={cx(field, "w-auto max-w-full")}>
                  <option value="" disabled>Thêm khu vực</option>
                  {DISTRICTS.filter((x) => !d.areas.includes(x.label)).map((x) => <option key={x.label}>{x.label}</option>)}
                </select>
              )}
            </div>
          </fieldset>
          <label className="flex cursor-pointer items-center gap-3 sm:col-span-2">
            <input type="checkbox" checked={d.showPhone} onChange={(e) => up({ showPhone: e.target.checked })} className="size-5 accent-[#1e7a4a]" />
            <span className="text-[15px] font-medium">Hiện số điện thoại trên hồ sơ</span>
          </label>
          {err && <p role="alert" className="text-[15px] text-bad-ink sm:col-span-2">{err}</p>}
          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4 sm:col-span-2">
            <button className={btn.primary} disabled={busy}>{busy ? "Đang lưu…" : "Lưu"}</button>
            <button type="button" className={btn.ghost} onClick={() => { setD(null); setErr(""); }}>Hủy</button>
            {me.avatar && <button type="button" className="ml-auto inline-flex h-11 items-center gap-1.5 text-[15px] text-muted hover:text-bad-ink" onClick={async () => { if ((await act("save-me", { avatar: "" })).ok) toast("Đã gỡ ảnh đại diện"); }}><Trash2 size={16} />Gỡ ảnh</button>}
          </div>
        </form>
      )}

      <Sheet open={number} onClose={() => setNumber(false)} title="Số điện thoại">
        {!tg ? <PhoneForm onDone={() => { setNumber(false); toast("Đã lưu số điện thoại"); }} /> : <TelegramCode phone={me.phone} onProof={async (proof) => {
          const r = await act("verify-phone", { proof }, true);
          if (!r.ok) return r.error;
          setNumber(false);
          toast("Đã xác thực số điện thoại");
        }} />}
      </Sheet>
    </section>
  );
}
