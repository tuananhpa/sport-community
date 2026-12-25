"use client";
import { createContext, useContext, useId, useRef, useState } from "react";
import { ImagePlus, Pencil, Search, Star, Trash2, X } from "lucide-react";
import type { AdminData } from "@/lib/types";
import { minToHHMM } from "@/lib/pricing";
import { uploadImage } from "@/lib/upload";
import { HALF_HOURS } from "@/components/PriceRows";
import { thumb } from "@/lib/venue";
import { Sheet, btn, card, cx, field, useToast } from "@/components/ui";

/** Pieces every admin list and form is made of. */
export type Call = (op: string, id?: string, data?: unknown) => Promise<{ ok: true; id?: string } | { ok: false; error: string }>;
export type Desk = { data: AdminData; call: Call; adminKey: string; nameOf: (id?: string | null) => string; venueOf: (slug?: string) => string };
export const DeskContext = createContext<Desk | null>(null);
export const useDesk = () => useContext(DeskContext)!;

export const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");

export function Field({ label, hint, children, wide }: { label: string; hint?: string; children: (id: string) => React.ReactNode; wide?: boolean }) {
  const id = useId();
  return <div className={cx(wide && "sm:col-span-2")}><label htmlFor={id} className="mb-1.5 block text-[15px] font-medium">{label}</label>{children(id)}{hint && <p className="mt-1 text-[14px] text-muted">{hint}</p>}</div>;
}
export const Text = ({ label, hint, value, onChange, wide, type = "text", placeholder }: { label: string; hint?: string; value: string | number; onChange: (v: string) => void; wide?: boolean; type?: string; placeholder?: string }) => (
  <Field label={label} hint={hint} wide={wide}>{(id) => <input id={id} type={type} value={value} placeholder={placeholder} autoComplete={type === "password" ? "new-password" : "off"} onChange={(e) => onChange(e.target.value)} className={field} />}</Field>
);
export const Area = ({ label, hint, value, onChange, rows = 3 }: { label: string; hint?: string; value: string; onChange: (v: string) => void; rows?: number }) => (
  <Field label={label} hint={hint} wide>{(id) => <textarea id={id} rows={rows} value={value} onChange={(e) => onChange(e.target.value)} className={cx(field, "h-auto py-2.5")} />}</Field>
);
export const Pick = ({ label, hint, value, onChange, options, wide }: { label: string; hint?: string; value: string | number; onChange: (v: string) => void; options: (readonly [string | number, string])[]; wide?: boolean }) => (
  <Field label={label} hint={hint} wide={wide}>{(id) => <select id={id} value={value} onChange={(e) => onChange(e.target.value)} className={field}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>}</Field>
);
export const Time = ({ label, value, onChange, to = 1440 }: { label: string; value: number; onChange: (v: number) => void; to?: number }) => <Pick label={label} value={value} onChange={(v) => onChange(+v)} options={HALF_HOURS.filter((m) => m <= to).map((m) => [m, minToHHMM(m)] as const)} />;
export const Tick = ({ label, on, onChange }: { label: string; on: boolean; onChange: (v: boolean) => void }) => (
  <label className="flex min-h-11 cursor-pointer items-center gap-2.5"><input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="size-5 accent-[#0b7a45]" />{label}</label>
);

/** A form in a sheet. Stays open with the reason when the server says no. */
export function Editor({ title, onClose, onSave, children }: { title: string; onClose: () => void; onSave: () => Promise<{ ok: true } | { ok: false; error: string }>; children: React.ReactNode }) {
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const toast = useToast((s) => s.show);
  return (
    <Sheet open onClose={onClose} title={title} wide>
      <form noValidate onSubmit={async (e) => { e.preventDefault(); setErr(""); setBusy(true); const r = await onSave(); setBusy(false); if (!r.ok) return setErr(r.error); toast("Đã lưu"); onClose(); }}>
        <div className="grid gap-4 sm:grid-cols-2 [&>*]:min-w-0">{children}</div>
        {err && <p role="alert" className="mt-4 font-medium text-bad-ink">{err}</p>}
        <div className="sticky -bottom-6 z-10 -mx-5 -mb-6 mt-6 flex justify-end gap-2.5 border-t border-line bg-surface px-5 py-3"><button type="button" onClick={onClose} className={btn.ghost}>Đóng</button><button disabled={busy} className={btn.primary}>{busy ? "Đang lưu…" : "Lưu"}</button></div>
      </form>
    </Sheet>
  );
}

/** Asks once more, by name, before anything is gone for good. */
export function Remove({ op, id, name, note, small }: { op: string; id: string; name: string; note?: string; small?: boolean }) {
  const { call } = useDesk();
  const toast = useToast((s) => s.show);
  const [ask, setAsk] = useState(false);
  const [err, setErr] = useState("");
  return (
    <>
      <button type="button" aria-label={`Xóa ${name}`} onClick={() => setAsk(true)} className={cx("grid shrink-0 place-items-center rounded-ctl text-bad-ink transition hover:bg-bad-bg", small ? "size-10 bg-white" : "size-11")}><Trash2 size={18} /></button>
      <Sheet open={ask} onClose={() => { setAsk(false); setErr(""); }} title={`Xóa ${name}?`}>
        <p className="text-muted">{note ?? "Xóa rồi không khôi phục được."}</p>
        {err && <p role="alert" className="mt-3 font-medium text-bad-ink">{err}</p>}
        <div className="mt-5 flex justify-end gap-2.5"><button type="button" onClick={() => setAsk(false)} className={btn.ghost}>Giữ lại</button><button type="button" onClick={async () => { const r = await call(op, id); if (!r.ok) return setErr(r.error); toast("Đã xóa"); setAsk(false); }} className={btn.danger}><Trash2 size={17} />Xóa</button></div>
      </Sheet>
    </>
  );
}

export function Head({ title, count, q, setQ, action, children }: { title: string; count: number; q?: string; setQ?: (v: string) => void; action?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="mb-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><h1 className="font-display text-[28px] font-extrabold leading-tight">{title} <span className="num text-[20px] font-semibold text-muted">{count}</span></h1>{action}</div>
      {(setQ || children) && <div className="mt-3 flex flex-wrap gap-2.5">{setQ && <label className="relative min-w-[220px] flex-1"><Search size={18} className="pointer-events-none absolute left-3 top-3 text-muted" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm" aria-label={`Tìm trong ${title.toLowerCase()}`} className={cx(field, "pl-10")} /></label>}{children}</div>}
    </div>
  );
}
export const Rows = ({ children, empty }: { children: React.ReactNode[]; empty: string }) => (children.length ? <ul className={cx(card, "divide-y divide-line")}>{children}</ul> : <p className={cx(card, "p-8 text-center text-muted")}>{empty}</p>);
export function Row({ pic, title, sub, tags, onEdit, extra, remove }: { pic?: React.ReactNode; title: string; sub?: React.ReactNode; tags?: React.ReactNode; onEdit?: () => void; extra?: React.ReactNode; remove?: React.ReactNode }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 p-3 sm:px-4">
      {pic}
      <div className="min-w-[180px] flex-1"><p className="font-medium">{title}</p>{sub && <div className="text-[15px] text-muted [overflow-wrap:anywhere]">{sub}</div>}</div>
      {tags && <div className="flex flex-wrap gap-1.5">{tags}</div>}
      <div className="ml-auto flex items-center gap-1">{extra}{onEdit && <button type="button" onClick={onEdit} aria-label={`Sửa ${title}`} className="grid size-11 shrink-0 place-items-center rounded-ctl hover:bg-raised"><Pencil size={18} /></button>}{remove}</div>
    </li>
  );
}

/** Photos of a venue: add from this computer, reorder, take away. The first one is the cover. */
export function Photos({ label, value, onChange, max, cover }: { label: string; value: string[]; onChange: (f: (v: string[]) => string[]) => void; max: number; cover?: boolean }) {
  const adminKey = useContext(DeskContext)?.adminKey; // an owner uploads with their own sign-in
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const add = async (files: FileList | null) => {
    setBusy(true);
    setErr("");
    for (const f of Array.from(files ?? []).slice(0, max - value.length)) {
      const r = await uploadImage(f, adminKey);
      if (!r.ok) { setErr(r.error); break; }
      onChange((v) => [...v, r.url]);
    }
    setBusy(false);
  };
  return (
    <div className="sm:col-span-2">
      <p className="mb-1.5 text-[15px] font-medium">{label} <span className="num font-normal text-muted">{value.length}/{max}</span></p>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {value.map((src, i) => (
          <li key={src} className="relative aspect-[4/3] overflow-hidden rounded-ctl bg-raised">
            <img src={thumb(src)} alt="" className="size-full object-cover" />
            <button type="button" aria-label={`Bỏ ảnh ${i + 1}`} onClick={() => onChange((v) => v.filter((x) => x !== src))} className="absolute right-1 top-1 grid size-9 place-items-center rounded-full bg-night/80 text-white"><X size={16} /></button>
            {cover && (i === 0 ? <span className="absolute bottom-1 left-1 rounded-[6px] bg-night/80 px-2 py-0.5 text-[12px] text-white">Ảnh bìa</span> : <button type="button" aria-label={`Lấy ảnh ${i + 1} làm ảnh bìa`} onClick={() => onChange((v) => [src, ...v.filter((x) => x !== src)])} className="absolute left-1 top-1 grid size-9 place-items-center rounded-full bg-night/80 text-white"><Star size={16} /></button>)}
          </li>
        ))}
        {value.length < max && <li><button type="button" disabled={busy} onClick={() => input.current?.click()} className="grid aspect-[4/3] w-full place-items-center rounded-ctl border-[1.5px] border-dashed border-control text-[14px] text-muted hover:border-ink hover:text-ink"><span className="flex flex-col items-center gap-1"><ImagePlus size={22} />{busy ? "Đang tải…" : "Thêm ảnh"}</span></button></li>}
      </ul>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {err && <p role="alert" className="mt-2 text-bad-ink">{err}</p>}
    </div>
  );
}
