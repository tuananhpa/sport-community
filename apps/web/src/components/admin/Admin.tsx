"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarCheck, Contact, Eye, EyeOff, IdCard, Images, Inbox as InboxIcon, LayoutGrid, LogOut, MapPin, MessageCircleQuestion, MessagesSquare, Palette, Plus, Upload, Users, UsersRound } from "lucide-react";
import { SPORTS, sportById, type SportId, type Venue } from "@/lib/data";
import { formatDay, timeAgo, todayISO } from "@/lib/date";
import { formatPhone } from "@/lib/phone";
import { minToHHMM } from "@/lib/pricing";
import type { AdminData, Contact as ContactInfo } from "@/lib/types";
import { uploadImage } from "@/lib/upload";
import { thumb } from "@/lib/venue";
import { QaDesk } from "@/components/app/QaDesk";
import { BrandName, Logo } from "@/components/brand";
import { Pill, ScreenSkeleton, Toaster, btn, card, cx, field, useToast } from "@/components/ui";
import { BrandTab } from "./BrandTab";
import { BookingForm, GroupForm, MatchForm, STATUS, SkillsForm, UserForm, VenueForm } from "./forms";
import { DeskContext, Head, Remove, Row, Rows, Text, plain, useDesk, type Call } from "./kit";

const SLOT = "sportcom-admin-key";
const TABS = [
  ["tong-quan", "Tổng quan", LayoutGrid], ["logo", "Logo và tên", Palette], ["san", "Sân", MapPin], ["hinh-anh", "Hình ảnh", Images], ["nguoi-dung", "Người dùng", Users], ["keo", "Kèo", UsersRound], ["nhom", "Nhóm chat", MessagesSquare],
  ["dat-san", "Đặt sân", CalendarCheck], ["tin-nhan", "Tin nhắn", InboxIcon], ["hoi-dap", "Hỏi đáp", MessageCircleQuestion], ["lien-he", "Thông tin liên hệ", Contact],
] as const;
type Tab = (typeof TABS)[number][0];
const isTab = (x: string): x is Tab => TABS.some(([id]) => id === x);

type Answer = { error?: string; code?: string; id?: string; all?: AdminData };
const ask = async (key: string, op: string, id?: string, data?: unknown): Promise<Answer> => {
  const r = await fetch("/api/admin", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify({ op, id, data }) }).catch(() => null);
  if (!r) return { error: "Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại." };
  if (!r.headers.get("content-type")?.includes("json")) return { error: "Trang admin cần chạy cùng máy chủ của trang." };
  return (await r.json()) as Answer;
};

export function Admin() {
  // An empty key is not a legal header value, so it never leaves the page.
  const [key, setKey] = useState("");
  const [data, setData] = useState<AdminData | null>(null);
  const [tab, setTab] = useState<Tab>("tong-quan");
  const [err, setErr] = useState("");
  const [checking, setChecking] = useState(true);

  const leave = useCallback((why = "") => { sessionStorage.removeItem(SLOT); setKey(""); setData(null); setErr(why); }, []);
  const enter = useCallback(async (k: string) => {
    const a = await ask(k, "all");
    setChecking(false);
    if (!a.all) return a.code === "key" ? leave(a.error) : setErr(a.error ?? "Chưa mở được, thử lại nhé.");
    sessionStorage.setItem(SLOT, k);
    setErr("");
    setKey(k);
    setData(a.all);
  }, [leave]);
  useEffect(() => {
    const k = sessionStorage.getItem(SLOT);
    const at = () => { const h = location.hash.slice(1); if (isTab(h)) setTab(h); };
    at();
    addEventListener("hashchange", at);
    queueMicrotask(() => (k ? enter(k) : setChecking(false)));
    return () => removeEventListener("hashchange", at);
  }, [enter]);

  const open = !!data;
  // On a phone the row of sections is wider than the screen.
  useEffect(() => { document.querySelector('nav[aria-label="Quản trị"] [aria-current]')?.scrollIntoView({ inline: "center", block: "nearest" }); }, [tab, open]);

  const call = useCallback<Call>(async (op, id, body) => {
    const a = await ask(key, op, id, body);
    if (a.all) setData(a.all);
    if (a.code === "key") leave(a.error);
    return a.error ? { ok: false, error: a.error } : { ok: true, id: a.id };
  }, [key, leave]);
  const desk = useMemo(() => data && {
    data, call, adminKey: key,
    nameOf: (id?: string | null) => data.users.find((u) => u.id === id)?.name ?? "Tài khoản đã xóa",
    venueOf: (slug?: string) => data.venues.find((v) => v.slug === slug)?.name ?? "Sân đã xóa",
  }, [data, call, key]);

  if (checking) return <main className="mx-auto max-w-[1100px] p-6"><ScreenSkeleton /></main>;
  if (!desk || !data)
    return (
      <main className="grid min-h-dvh place-items-center bg-night p-5">
        <form onSubmit={(e) => { e.preventDefault(); const k = String(new FormData(e.currentTarget).get("key") ?? "").trim(); if (/^[\x21-\x7e]+$/.test(k)) enter(k); else setErr("Nhập mã admin."); }} className="w-full max-w-[420px] rounded-card bg-white p-6 sm:p-8">
          <Logo size={36} bg="#fff" />
          <h1 className="mt-4 font-display text-[28px] font-extrabold leading-tight">Trang quản trị</h1>
          <label htmlFor="ad-key" className="mt-5 block font-medium">Mã admin</label>
          <input id="ad-key" name="key" type="password" autoComplete="current-password" autoFocus className={cx(field, "mt-1.5")} />
          {err && <p role="alert" className="mt-3 font-medium text-bad-ink">{err}</p>}
          <button className={cx(btn.primary, "mt-5 h-12 w-full")}>Vào quản trị</button>
          <Link href="/" className="mt-4 block text-center text-[15px] text-muted hover:text-ink">Về trang chủ</Link>
        </form>
      </main>
    );

  const todo: Partial<Record<Tab, number>> = { san: data.venues.filter((v) => v.status === "pending_review").length, "tin-nhan": data.inbox.filter((i) => !i.done).length, "dat-san": data.bookings.filter((b) => b.status === "pending" && b.date >= todayISO()).length };
  const Screen = { "tong-quan": Overview, logo: BrandTab, san: VenuesTab, "hinh-anh": ImagesTab, "nguoi-dung": UsersTab, keo: MatchesTab, nhom: GroupsTab, "dat-san": BookingsTab, "tin-nhan": InboxTab, "hoi-dap": QaTab, "lien-he": ContactTab }[tab];
  return (
    <DeskContext.Provider value={desk}>
      <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr] [&>*]:min-w-0">
        <aside className="bg-night text-white lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-4">
          <div className="flex items-center justify-between px-4 py-3 lg:px-2 lg:pb-6">
            <span className="flex items-center gap-2.5"><Logo size={26} dark fg="#3cc46e" bg="#0f2f23" brand={data.brand} /><span className="leading-tight"><b className="block font-semibold">{data.brand.name ?? <BrandName />}</b><span className="text-[13px] text-white/75">Quản trị</span></span></span>
            <button type="button" onClick={() => leave()} aria-label="Thoát quản trị" className="grid size-11 place-items-center rounded-full hover:bg-white/10 lg:hidden"><LogOut size={19} /></button>
          </div>
          <nav aria-label="Quản trị" className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:px-0">
            {TABS.map(([id, t, Icon]) => (
              <a key={id} href={`#${id}`} aria-current={tab === id ? "page" : undefined} className={cx("flex h-11 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-ctl px-3 text-[15px] transition", tab === id ? "bg-white font-medium text-night" : "text-white/85 hover:bg-white/10")}>
                <Icon size={18} />{t}{!!todo[id] && <span className="num ml-auto rounded-full bg-bib px-2 text-[13px] font-semibold text-[#2a0d00]">{todo[id]}</span>}
              </a>
            ))}
          </nav>
          <div className="mt-auto hidden gap-1 lg:grid">
            <Link href="/" className="rounded-ctl px-3 py-2 text-[15px] text-white/85 hover:bg-white/10">Xem trang</Link>
            <button type="button" onClick={() => leave()} className="flex items-center gap-2 rounded-ctl px-3 py-2 text-left text-[15px] text-white/85 hover:bg-white/10"><LogOut size={17} />Thoát</button>
          </div>
        </aside>
        <main className="mx-auto w-full max-w-[1120px] px-4 py-6 lg:px-8 lg:py-8"><Screen /></main>
      </div>
      <Toaster />
    </DeskContext.Provider>
  );
}

function Overview() {
  const { data } = useDesk();
  const today = todayISO();
  const samples = data.venues.filter((v) => v.sample).length;
  const waiting = [
    [data.venues.filter((v) => v.status === "pending_review").length, "sân chờ duyệt", "san"],
    [data.inbox.filter((i) => !i.done && i.kind === "report").length, "báo cáo chưa xử lý", "tin-nhan"],
    [data.inbox.filter((i) => !i.done && i.kind !== "report").length, "lời nhắn chưa trả lời", "tin-nhan"],
    [data.bookings.filter((b) => b.status === "pending" && b.date >= today).length, "yêu cầu đặt sân đang chờ", "dat-san"],
  ].filter(([n]) => n) as [number, string, Tab][];
  const has = !!Object.values(data.contact).some(Boolean);
  const stats = [[data.users.length, "người dùng", "nguoi-dung"], [data.venues.length, "sân", "san"], [data.matches.filter((m) => m.date >= today && !m.cancelled).length, "kèo sắp tới", "keo"], [data.images.length, "ảnh tải lên", "hinh-anh"]] as const;
  return (
    <div>
      <h1 className="font-display text-[28px] font-extrabold leading-tight">Tổng quan</h1>
      <section className={cx(card, "mt-4 p-5")} aria-labelledby="can">
        <h2 id="can" className="font-semibold">Cần xử lý</h2>
        <ul className="mt-2 divide-y divide-line">
          {waiting.map(([n, t, to]) => <li key={t}><a href={`#${to}`} className="flex min-h-12 items-center justify-between gap-4 hover:text-accent"><span><b className="num">{n}</b> {t}</span><span className="font-medium">Mở</span></a></li>)}
          {!has && <li><a href="#lien-he" className="flex min-h-12 items-center justify-between gap-4 hover:text-accent"><span>Chưa có số Zalo hay email của admin trên trang Liên hệ</span><span className="font-medium">Điền</span></a></li>}
          {samples > 0 && <li><a href="#san" className="flex min-h-12 items-center justify-between gap-4 hover:text-accent"><span><b className="num">{samples}</b> sân chưa gọi xác nhận, nên hỏi lại chủ sân trước khi mời người dùng</span><span className="font-medium">Mở</span></a></li>}
          {!waiting.length && has && !samples && <li className="py-3 text-muted">Không còn việc nào.</li>}
        </ul>
      </section>
      <ul className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">{stats.map(([n, t, to]) => <li key={t}><a href={`#${to}`} className={cx(card, "block p-5 hover:border-control")}><b className="num font-display text-[36px] font-extrabold leading-none">{n}</b><span className="mt-1 block text-muted">{t}</span></a></li>)}</ul>
    </div>
  );
}

function VenuesTab() {
  const { data, call } = useDesk();
  const toast = useToast((s) => s.show);
  const [q, setQ] = useState("");
  const [sport, setSport] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const list = data.venues.filter((v) => (!sport || v.sport === sport) && plain(`${v.name} ${v.address} ${v.district} ${v.phone}`).includes(plain(q)));
  const open = data.venues.find((v) => v.slug === edit);
  const show = async (slug: string, status: string, said: string) => { const r = await call("put-venue", slug, { status }); toast(r.ok ? said : r.error); };
  return (
    <div>
      <Head title="Sân" count={list.length} q={q} setQ={setQ} action={<button type="button" onClick={() => setEdit("new")} className={btn.primary}><Plus size={18} />Thêm sân</button>}>
        <select aria-label="Môn" value={sport} onChange={(e) => setSport(e.target.value)} className={cx(field, "w-auto")}><option value="">Mọi môn</option>{SPORTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
      </Head>
      <Rows empty="Chưa có sân nào.">{list.map((v) => (
        <Row key={v.slug} title={v.name} pic={<img src={thumb(v.photos[0])} alt="" className="h-14 w-20 shrink-0 rounded-ctl object-cover" />} sub={<>{sportById(v.sport).name} · {v.address}<br />{v.phone || v.zalo || "Chưa có số liên hệ"}{v.rules.length ? "" : " · chưa có giá"}</>}
          tags={<>{v.status === "pending_review" && <Pill tone="warn">Chờ duyệt</Pill>}{v.status === "hidden" && <Pill tone="neutral">Đang ẩn</Pill>}{v.sample && <Pill tone="info">Chưa xác nhận</Pill>}</>}
          extra={v.status === "pending_review" ? <button type="button" onClick={() => show(v.slug, "published", "Đã duyệt, sân đang hiện trên trang")} className={btn.accent}>Duyệt</button> : <button type="button" aria-label={v.status === "hidden" ? `Hiện ${v.name}` : `Ẩn ${v.name}`} onClick={() => show(v.slug, v.status === "hidden" ? "published" : "hidden", v.status === "hidden" ? "Sân đã hiện lại" : "Sân đã ẩn khỏi trang")} className="grid size-11 place-items-center rounded-ctl hover:bg-raised">{v.status === "hidden" ? <EyeOff size={18} /> : <Eye size={18} />}</button>}
          onEdit={() => setEdit(v.slug)} remove={<Remove op="del-venue" id={v.slug} name={v.name} note="Sân mất khỏi trang và không khôi phục được. Chỉ muốn tạm giấu thì bấm nút ẩn." />} />
      ))}</Rows>
      {(edit === "new" || open) && <VenueForm key={edit} v={open} onClose={() => setEdit(null)} />}
    </div>
  );
}

const PAGE = 48;
function ImagesTab() {
  const { data, call, adminKey, nameOf } = useDesk();
  const toast = useToast((s) => s.show);
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState("");
  const [q, setQ] = useState("");
  const [loose, setLoose] = useState(false);
  const [shown, setShown] = useState(PAGE);
  // What was uploaded here, and every photo a venue shows.
  const all = useMemo(() => {
    const at = new Map<string, Venue[]>();
    for (const v of data.venues) for (const p of new Set([...v.photos, ...(v.priceBoards ?? [])])) if (p.startsWith("/api/img/")) at.set(p, [...(at.get(p) ?? []), v]);
    const mine = new Set(data.images.map((i) => i.url));
    return [...data.images.map((i) => ({ ...i, at: at.get(i.url) ?? [] })), ...[...at].filter(([url]) => !mine.has(url)).map(([url, vs]) => ({ id: url.slice("/api/img/".length), url, size: 0, by: "", at: vs }))];
  }, [data.venues, data.images]);
  const list = all.filter((i) => (!loose || !i.at.length) && (!q || plain(i.at.map((v) => v.name).join(" ")).includes(plain(q))));
  const add = async (files: FileList | null) => {
    const picked = Array.from(files ?? []);
    for (const [i, f] of picked.entries()) {
      setBusy(`Đang tải ${i + 1}/${picked.length}`);
      const r = await uploadImage(f, adminKey);
      if (!r.ok) { toast(r.error); break; }
    }
    setBusy("");
    call("all");
  };
  const attach = async (url: string, slug: string) => {
    const v = data.venues.find((x) => x.slug === slug)!;
    if (v.photos.length >= 15) return toast(`${v.name} đã đủ 15 ảnh. Bỏ bớt trước khi thêm.`);
    const r = await call("put-venue", slug, { photos: [...v.photos, url] });
    toast(r.ok ? `Đã thêm vào ${v.name}` : r.error);
  };
  return (
    <div>
      <Head title="Hình ảnh" count={list.length} q={q} setQ={(x) => { setQ(x); setShown(PAGE); }} action={<button type="button" disabled={!!busy} onClick={() => input.current?.click()} className={btn.primary}><Upload size={18} />{busy || "Tải ảnh lên"}</button>}>
        <label className="flex h-11 items-center gap-2"><input type="checkbox" checked={loose} onChange={(e) => { setLoose(e.target.checked); setShown(PAGE); }} className="size-5 accent-[#0b7a45]" />Chưa gắn vào sân</label>
      </Head>
      <input ref={input} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ""; }} />
      {!list.length ? <p className={cx(card, "p-8 text-center text-muted")}>{q || loose ? "Không có ảnh nào." : "Chưa có ảnh nào được tải lên."}</p> : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {list.slice(0, shown).map((i) => {
            const logo = i.url === data.brand.logo || i.url === data.brand.logoDark;
            const place = i.at.map((v) => v.name).join(", ");
            return (
              <li key={i.id} className={cx(card, "relative overflow-hidden")}>
                <a href={i.url} target="_blank" rel="noreferrer"><img src={thumb(i.url)} alt={place ? `Ảnh ${place}` : "Ảnh chưa gắn vào sân"} loading="lazy" className={cx("aspect-[4/3] w-full bg-raised", logo ? "object-contain p-4" : "object-cover")} /></a>
                <span className="absolute right-2 top-2"><Remove small op="del-image" id={i.id} name="ảnh này" note={logo ? "Trang sẽ quay về logo gốc." : place ? `Ảnh sẽ biến mất khỏi ${place} và không khôi phục được.` : undefined} /></span>
                <div className="p-3 text-[14px]">
                  <p className="font-medium">{logo ? "Logo của trang" : place || "Chưa gắn vào sân"}</p>
                  {i.size > 0 && <p className="text-muted">{Math.round(i.size / 1024)} KB · {i.by === "admin" ? "Admin" : nameOf(i.by)}</p>}
                  {!place && !logo && <select aria-label="Gắn vào sân" value="" onChange={(e) => attach(i.url, e.target.value)} className={cx(field, "mt-2")}><option value="" disabled>Gắn vào sân…</option>{data.venues.map((v) => <option key={v.slug} value={v.slug}>{v.name}</option>)}</select>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={cx(btn.ghost, "mx-auto mt-5 flex")}>Xem thêm {Math.min(PAGE, list.length - shown)} ảnh</button>}
    </div>
  );
}

function UsersTab() {
  const { data } = useDesk();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const [skills, setSkills] = useState<string | null>(null);
  const list = data.users.filter((u) => plain(`${u.name} ${u.phone} ${u.mail ?? ""} ${u.area}`).includes(plain(q.replace(/(\d)\s+(?=\d)/g, "$1"))));
  const open = data.users.find((u) => u.id === edit);
  const prof = data.users.find((u) => u.id === skills);
  return (
    <div>
      <Head title="Người dùng" count={list.length} q={q} setQ={setQ} action={<button type="button" onClick={() => setEdit("new")} className={btn.primary}><Plus size={18} />Thêm người dùng</button>} />
      <Rows empty={q ? "Không tìm thấy ai." : "Chưa có ai đăng ký."}>{list.map((u) => (
        <Row key={u.id} title={u.name} pic={u.avatar ? <img src={u.avatar.replace("/api/img/c/", "/api/img/a/")} alt="" loading="lazy" className="size-11 shrink-0 rounded-full object-cover" /> : undefined} sub={<>{[u.phone && formatPhone(u.phone), u.mail, u.area].filter(Boolean).join(" · ")}<br />{Object.keys(u.skills).map((s) => sportById(s as SportId).name).join(", ") || "Chưa làm hồ sơ"} · ghé {timeAgo(u.seen)}</>}
          tags={<>{u.role === "owner" && <Pill tone="info">Chủ sân</Pill>}{u.verified && <Pill tone="ok">Đã xác thực</Pill>}{u.banned && <Pill tone="bad">Đã khóa</Pill>}{!u.open && <Pill tone="neutral">Không nhận lời mời</Pill>}</>}
          extra={<button type="button" onClick={() => setSkills(u.id)} aria-label={`Hồ sơ của ${u.name}`} className="grid size-11 place-items-center rounded-ctl hover:bg-raised"><IdCard size={18} /></button>}
          onEdit={() => setEdit(u.id)} remove={<Remove op="del-user" id={u.id} name={u.name} note="Hồ sơ, lời mời và kèo người này đang mở sẽ mất theo, không khôi phục được. Chỉ muốn chặn thì khóa tài khoản trong phần sửa." />} />
      ))}</Rows>
      {(edit === "new" || open) && <UserForm key={edit} u={open} onClose={() => setEdit(null)} />}
      {prof && <SkillsForm key={prof.id} u={prof} onClose={() => setSkills(null)} />}
    </div>
  );
}

function MatchesTab() {
  const { data, nameOf, venueOf } = useDesk();
  const [q, setQ] = useState("");
  const [old, setOld] = useState(false);
  const [edit, setEdit] = useState<string | null>(null);
  const where = (m: (typeof data.matches)[number]) => (m.venueSlug ? venueOf(m.venueSlug) : (m.place ?? ""));
  const list = data.matches.filter((m) => (old || m.date >= todayISO()) && plain(`${where(m)} ${nameOf(m.hostId)} ${sportById(m.sport).name}`).includes(plain(q))).sort((a, b) => (old ? -1 : 1) * (a.date.localeCompare(b.date) || a.start - b.start));
  const open = data.matches.find((m) => m.id === edit);
  return (
    <div>
      <Head title="Kèo" count={list.length} q={q} setQ={setQ} action={<button type="button" onClick={() => setEdit("new")} className={btn.primary}><Plus size={18} />Mở kèo</button>}>
        <label className="flex h-11 items-center gap-2"><input type="checkbox" checked={old} onChange={(e) => setOld(e.target.checked)} className="size-5 accent-[#0b7a45]" />Cả kèo đã qua</label>
      </Head>
      <Rows empty="Chưa có kèo nào.">{list.map((m) => (
        <Row key={m.id} title={`${sportById(m.sport).name}, ${minToHHMM(m.start)} ${formatDay(m.date)}`} sub={<>{where(m)} · chủ kèo {nameOf(m.hostId)}<br />{m.members.filter((x) => x.status === "going").map((x) => nameOf(x.userId)).join(", ")}</>}
          tags={<><Pill tone="neutral">{m.members.filter((x) => x.status === "going").length}/{m.max} người</Pill>{m.cancelled && <Pill tone="bad">Đã hủy</Pill>}{m.visibility === "private" && <Pill tone="info">Riêng tư</Pill>}</>}
          onEdit={() => setEdit(m.id)} remove={<Remove op="del-match" id={m.id} name="kèo này" note="Kèo và nhóm chat của kèo mất hẳn, người tham gia không được báo. Muốn báo cho họ thì hủy kèo trong phần sửa." />} />
      ))}</Rows>
      {(edit === "new" || open) && <MatchForm key={edit} m={open} onClose={() => setEdit(null)} />}
    </div>
  );
}

function GroupsTab() {
  const { data, nameOf } = useDesk();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const list = data.groups.filter((g) => plain(`${g.name} ${g.memberIds.map(nameOf).join(" ")}`).includes(plain(q)));
  const open = data.groups.find((g) => g.id === edit);
  return (
    <div>
      <Head title="Nhóm chat" count={list.length} q={q} setQ={setQ} />
      <Rows empty={q ? "Không tìm thấy nhóm nào." : "Chưa có nhóm nào. Nhóm của kèo nằm trong phần Kèo."}>{list.map((g) => (
        <Row key={g.id} title={g.name} sub={<>{g.memberIds.slice(0, 6).map(nameOf).join(", ") || "Không còn ai"}{g.memberIds.length > 6 && ` và ${g.memberIds.length - 6} người khác`}</>}
          tags={<Pill tone="neutral">{g.memberIds.length} người</Pill>}
          onEdit={() => setEdit(g.id)} remove={<Remove op="del-group" id={g.id} name={`nhóm ${g.name}`} note="Tin nhắn và bình chọn trong nhóm mất hẳn, không khôi phục được." />} />
      ))}</Rows>
      {open && <GroupForm key={edit} g={open} onClose={() => setEdit(null)} />}
    </div>
  );
}

function BookingsTab() {
  const { data, venueOf } = useDesk();
  const [q, setQ] = useState("");
  const [edit, setEdit] = useState<string | null>(null);
  const list = data.bookings.filter((b) => plain(`${venueOf(b.venueSlug)} ${b.guestName ?? ""} ${b.guestPhone ?? ""}`).includes(plain(q)));
  const open = data.bookings.find((b) => b.id === edit);
  return (
    <div>
      <Head title="Đặt sân" count={list.length} q={q} setQ={setQ} action={<button type="button" onClick={() => setEdit("new")} className={btn.primary}><Plus size={18} />Thêm lượt đặt</button>} />
      <Rows empty="Chưa có lượt đặt nào.">{list.map((b) => (
        <Row key={b.id} title={`${venueOf(b.venueSlug)}, ${minToHHMM(b.start)} đến ${minToHHMM(b.start + b.slots * 30)} ${formatDay(b.date)}`} sub={b.source === "block" ? "Sân tự chặn giờ" : [b.guestName, b.guestPhone].filter(Boolean).join(" · ") || "Không ghi tên khách"}
          tags={<Pill tone={b.status === "confirmed" || b.status === "completed" ? "ok" : b.status === "pending" || b.status === "held" ? "warn" : "neutral"}>{STATUS[b.status]}</Pill>}
          onEdit={() => setEdit(b.id)} remove={<Remove op="del-booking" id={b.id} name="lượt đặt này" note="Khách không được báo. Muốn báo thì chuyển trạng thái sang Đã hủy." />} />
      ))}</Rows>
      {(edit === "new" || open) && <BookingForm key={edit} b={open} onClose={() => setEdit(null)} />}
    </div>
  );
}

const KIND = { contact: ["Liên hệ", "info"], report: ["Báo cáo", "bad"], lead: ["Đăng sân", "ok"] } as const;
function InboxTab() {
  const { data, call } = useDesk();
  const toast = useToast((s) => s.show);
  const [kind, setKind] = useState("");
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const list = data.inbox.filter((i) => !kind || i.kind === kind);
  return (
    <div>
      <Head title="Tin nhắn" count={list.length}>
        <select aria-label="Loại" value={kind} onChange={(e) => setKind(e.target.value)} className={cx(field, "w-auto")}><option value="">Tất cả</option>{Object.entries(KIND).map(([k, [t]]) => <option key={k} value={k}>{t}</option>)}</select>
      </Head>
      <Rows empty="Chưa có lời nhắn nào.">{list.map((i) => {
        const tel = i.reach.replace(/[\s.-]/g, "");
        return (
          <Row
            key={i.id}
            title={i.name}
            sub={
              <>
                <p className="whitespace-pre-wrap text-ink">{i.text}</p>
                <p className="mt-1">{/^\+?\d{9,12}$/.test(tel) ? <><a href={`tel:${tel}`} className="font-medium text-accent hover:underline">{i.reach}</a> · <a href={`https://zalo.me/${tel.replace("+", "")}`} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">Zalo</a></> : i.reach} · {timeAgo(i.at)}</p>
                {i.reply && <p className="mt-2 rounded-inner bg-accent-pale px-3 py-2 text-[14px] text-ink"><b>Admin đã trả lời:</b> {i.reply}</p>}
                {i.kind === "contact" && (
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={async (e) => {
                      e.preventDefault();
                      const rep = (drafts[i.id] ?? "").trim();
                      if (!rep) return;
                      const r = await call("reply-inbox", i.id, { reply: rep });
                      if (r.ok) {
                        setDrafts({ ...drafts, [i.id]: "" });
                        toast("Đã gửi câu trả lời tới người dùng");
                      } else toast(r.error);
                    }}
                  >
                    <input
                      value={drafts[i.id] ?? ""}
                      onChange={(e) => setDrafts({ ...drafts, [i.id]: e.target.value })}
                      placeholder="Trả lời trực tiếp vào khung chat của người dùng…"
                      className={cx(field, "h-9 text-[14px]")}
                    />
                    <button className={cx(btn.primary, "h-9 px-3 text-[14px]")}>Gửi</button>
                  </form>
                )}
              </>
            }
            tags={<Pill tone={KIND[i.kind][1]}>{KIND[i.kind][0]}</Pill>}
            extra={<button type="button" onClick={() => call("put-inbox", i.id, { done: !i.done })} className={i.done ? btn.quiet : btn.ghost}>{i.done ? "Mở lại" : "Xong"}</button>}
            remove={<Remove op="del-inbox" id={i.id} name="lời nhắn này" />}
          />
        );
      })}</Rows>
    </div>
  );
}

function QaTab() {
  const { adminKey } = useDesk();
  return <QaDesk adminKey={adminKey} />;
}

function ContactTab() {
  const { data, call } = useDesk();
  const toast = useToast((s) => s.show);
  const [d, setD] = useState<ContactInfo>(data.contact);
  const [err, setErr] = useState("");
  const set = (k: keyof ContactInfo) => (v: string) => setD({ ...d, [k]: v });
  return (
    <form noValidate className="max-w-[720px]" onSubmit={async (e) => { e.preventDefault(); const r = await call("put-contact", undefined, d); setErr(r.ok ? "" : r.error); if (r.ok) toast("Đã lưu, trang Liên hệ đã đổi"); }}>
      <h1 className="font-display text-[28px] font-extrabold leading-tight">Thông tin liên hệ</h1>
      <p className="mt-1 text-muted">Hiện công khai ở trang Liên hệ admin. Ô nào để trống thì không hiện.</p>
      <div className={cx(card, "mt-4 grid gap-4 p-5 sm:grid-cols-2")}>
        <Text label="Zalo" type="tel" value={d.zalo ?? ""} onChange={set("zalo")} />
        <Text label="Số điện thoại" type="tel" value={d.phone ?? ""} onChange={set("phone")} />
        <Text label="Email" type="email" value={d.email ?? ""} onChange={set("email")} />
        <Text label="Giờ trả lời" value={d.hours ?? ""} onChange={set("hours")} placeholder="8:00 đến 22:00 mỗi ngày" />
        <Text label="Đường dẫn Facebook" type="url" value={d.facebook ?? ""} onChange={set("facebook")} placeholder="https://" wide />
      </div>
      {err && <p role="alert" className="mt-3 font-medium text-bad-ink">{err}</p>}
      <div className="mt-4 flex flex-wrap gap-2.5"><button className={btn.primary}>Lưu</button><Link href="/lien-he/" target="_blank" className={btn.ghost}>Xem trang Liên hệ</Link></div>
    </form>
  );
}
