"use client";
import Link from "next/link";
import { useState } from "react";
import { BRAND } from "@/lib/data";
import type { Brand } from "@/lib/types";
import { uploadLogo } from "@/lib/upload";
import { Logo } from "@/components/brand";
import { btn, card, cx, useToast } from "@/components/ui";
import { Text, useDesk } from "./kit";

export function BrandTab() {
  const { data, call, adminKey } = useDesk();
  const toast = useToast((s) => s.show);
  const [d, setD] = useState<Brand>(data.brand);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState("");
  const pick = async (k: "logo" | "logoDark", f?: File) => {
    if (!f) return;
    setBusy(k); setErr("");
    const r = await uploadLogo(f, adminKey);
    setBusy("");
    if (r.ok) setD((x) => ({ ...x, [k]: r.url })); else setErr(r.error);
  };
  const name = d.name?.trim() || BRAND;
  const Side = ({ k, title, dark }: { k: "logo" | "logoDark"; title: string; dark?: boolean }) => (
    <div>
      <p className="mb-1.5 text-[15px] font-medium">{title}</p>
      <div className={cx("flex h-28 items-center gap-3 overflow-hidden rounded-ctl px-5 text-[19px] font-semibold", dark ? "bg-night text-white" : "border border-line bg-white")}><Logo brand={d} size={40} dark={dark} fg={dark ? "#3cc46e" : undefined} bg={dark ? "#0f2f23" : "#ffffff"} /><span className="truncate">{name}</span></div>
      <div className="mt-2 flex flex-wrap gap-2">
        <label className={cx(btn.ghost, "tap cursor-pointer")}>{busy === k ? "Đang tải…" : d[k] ? "Đổi logo" : "Tải logo lên"}<input type="file" accept="image/*" className="sr-only" disabled={!!busy} onChange={(e) => { pick(k, e.target.files?.[0]); e.target.value = ""; }} /></label>
        {d[k] && <button type="button" onClick={() => setD({ ...d, [k]: undefined })} className={btn.quiet}>{dark ? "Dùng chung logo nền sáng" : "Về logo gốc"}</button>}
      </div>
    </div>
  );
  return (
    <form noValidate className="max-w-[820px]" onSubmit={async (e) => { e.preventDefault(); const r = await call("put-brand", undefined, d); setErr(r.ok ? "" : r.error); if (r.ok) toast("Đã lưu, trang đã đổi"); }}>
      <h1 className="font-display text-[28px] font-extrabold leading-tight">Logo và tên trang</h1>
      <div className={cx(card, "mt-4 grid gap-5 p-5 sm:grid-cols-2")}>
        {Side({ k: "logo", title: "Logo trên nền sáng" })}
        {Side({ k: "logoDark", title: "Logo trên nền tối", dark: true })}
      </div>
      <div className={cx(card, "mt-4 grid gap-4 p-5")}>
        <Text label="Tên trang" value={d.name ?? ""} onChange={(x) => setD({ ...d, name: x })} placeholder={BRAND} />
        <Text label="Câu lớn đầu trang chủ" value={d.hero ?? ""} onChange={(x) => setD({ ...d, hero: x })} placeholder="Tìm sân, tìm người chơi cùng" />
        <Text label="Câu giới thiệu cuối trang" value={d.tagline ?? ""} onChange={(x) => setD({ ...d, tagline: x })} placeholder="Tìm sân thể thao và người chơi cùng quanh bạn." />
      </div>
      {err && <p role="alert" className="mt-3 font-medium text-bad-ink">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2.5"><button disabled={!!busy} className={btn.primary}>Lưu</button><Link href="/" target="_blank" className={btn.ghost}>Xem trang chủ</Link></div>
    </form>
  );
}
