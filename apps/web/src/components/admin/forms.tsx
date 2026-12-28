"use client";
import { useState } from "react";
import { Plus, X } from "lucide-react";
import { DISTRICTS, LEVELS, SPORTS, type SportId, type Venue } from "@/lib/data";
import { todayISO } from "@/lib/date";
import type { PriceRule } from "@/lib/pricing";
import { bookableCourts } from "@/lib/venue";
import { MAX_STRENGTHS, SKILLS, positionOf, type Need } from "@/lib/skills";
import type { AdminGroup, AdminUser, Booking, Match } from "@/lib/types";
import { uploadAvatar } from "@/lib/upload";
import { formatPhone } from "@/lib/phone";
import { PositionCourt, StrengthPicker } from "@/components/app/players";
import { btn, cx, field, useToast } from "@/components/ui";
import { PriceRows } from "@/components/PriceRows";
import { Area, Editor, Photos, Pick, Text, Tick, Time, useDesk } from "./kit";

const sports = SPORTS.map((s) => [s.id, s.name] as const);
const areas = DISTRICTS.map((d) => [d.label, d.label] as const);
const whoIs = (u: AdminUser) => [u.name, u.phone ? formatPhone(u.phone) : u.mail].filter(Boolean).join(" · ");
const withOld = (list: (readonly [string, string])[], old: string) => (old && !list.some(([v]) => v === old) ? [[old, old] as const, ...list] : list);

export function VenueForm({ v, onClose }: { v?: Venue; onClose: () => void }) {
  const { data, call } = useDesk();
  const [d, setD] = useState({
    name: v?.name ?? "", sport: v?.sport ?? ("bong-da" as SportId), status: v?.status ?? "published", real: !v?.sample, district: v?.district ?? DISTRICTS[0].label, address: v?.address ?? "",
    pin: v && !v.byAddress ? `${v.lat}, ${v.lng}` : "", open: v?.open ?? 360, close: v?.close ?? 1320, phone: v?.phone ?? "", zalo: v?.zalo ?? "", ownerId: v?.ownerId ?? "", amenities: v?.amenities.join(", ") ?? "",
    description: v?.description ?? "", cancelPolicy: v?.cancelPolicy ?? "", courts: v?.courts.map((c) => c.name).join("\n") ?? "Sân 1", noHours: !!v?.noHours, sessions: v?.sessions ?? "", photos: v?.photos ?? [], boards: v?.priceBoards ?? [], rules: v?.rules ?? ([] as PriceRule[]),
  });
  const up = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const save = async () => {
    const m = d.pin.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
    if (d.pin.trim() && !m) return { ok: false as const, error: "Tọa độ chưa đúng, ví dụ 10.7791, 106.6669. Để trống nếu chưa có." };
    const near = DISTRICTS.find((x) => x.label === d.district) ?? DISTRICTS[0];
    return call("put-venue", v?.slug, {
      name: d.name, sport: d.sport, status: d.status, sample: !d.real, district: d.district, address: d.address, lat: m ? +m[1] : near.lat, lng: m ? +m[2] : near.lng, byAddress: !m, open: d.open, close: d.close, noHours: d.noHours, sessions: d.sessions, phone: d.phone, zalo: d.zalo, ownerId: d.ownerId,
      amenities: d.amenities.split(",").map((x) => x.trim()).filter(Boolean), description: d.description, cancelPolicy: d.cancelPolicy, photos: d.photos, priceBoards: d.boards, rules: d.rules,
      // A renamed court keeps its id, so its bookings stay with it.
      courts: d.courts.split("\n").map((x) => x.trim()).filter(Boolean).map((name, i) => ({ id: v?.courts.find((c) => c.name === name)?.id ?? (v && v.courts.length === d.courts.split("\n").filter((x) => x.trim()).length ? v.courts[i].id : `c-${crypto.randomUUID().slice(0, 8)}`), name })),
    });
  };
  return (
    <Editor title={v ? `Sửa ${v.name}` : "Thêm sân"} onClose={onClose} onSave={save}>
      <Text label="Tên sân" value={d.name} onChange={(name) => up({ name })} wide />
      <Pick label="Môn" value={d.sport} onChange={(x) => up({ sport: x as SportId })} options={sports} />
      <Pick label="Hiển thị" value={d.status} onChange={(x) => up({ status: x as typeof d.status })} options={[["published", "Đang hiện trên trang"], ["pending_review", "Chờ duyệt"], ["hidden", "Ẩn"]]} />
      <Photos label="Ảnh sân" value={d.photos} max={15} cover onChange={(f) => setD((x) => ({ ...x, photos: f(x.photos) }))} />
      <Pick label="Khu vực" value={d.district} onChange={(district) => up({ district })} options={withOld(areas, d.district)} />
      <Text label="Tọa độ Google Maps" value={d.pin} onChange={(pin) => up({ pin })} placeholder="10.7791, 106.6669" hint="Để trống thì bản đồ tìm theo địa chỉ." />
      <Text label="Địa chỉ" value={d.address} onChange={(address) => up({ address })} wide />
      <Text label="Số điện thoại" value={d.phone} onChange={(phone) => up({ phone })} type="tel" />
      <Text label="Zalo, nếu khác số trên" value={d.zalo} onChange={(zalo) => up({ zalo })} type="tel" />
      <Time label="Mở cửa" value={d.open} onChange={(open) => up({ open, noHours: false, sessions: "" })} to={1410} />
      <Time label="Đóng cửa" value={d.close} onChange={(close) => up({ close, noHours: false, sessions: "" })} />
      <Text label="Giờ theo ca, nếu nghỉ giữa ngày" value={d.sessions} onChange={(sessions) => up({ sessions, ...(sessions ? { noHours: false } : {}) })} placeholder="05:00–11:00, 15:00–22:00" wide />
      <Tick label="Chưa rõ giờ mở cửa" on={d.noHours} onChange={(noHours) => up({ noHours, ...(noHours ? { sessions: "" } : {}) })} />
      <Area label="Giới thiệu" value={d.description} onChange={(description) => up({ description })} />
      <Text label="Tiện ích, cách nhau bằng dấu phẩy" value={d.amenities} onChange={(amenities) => up({ amenities })} placeholder="Gửi xe máy, Đèn LED" wide />
      <Area label="Sân con, mỗi dòng một tên" value={d.courts} onChange={(courts) => up({ courts })} />
      <div className="sm:col-span-2">
        <p className="mb-1.5 text-[15px] font-medium">Giá theo khung giờ</p>
        {!d.rules.length && <p className="text-[15px] text-muted">Chưa có giá: trang sân hiện số điện thoại và Zalo.</p>}
        <PriceRows rules={d.rules} open={d.open} close={d.close} onChange={(rules) => up({ rules })} />
      </div>
      <Photos label="Ảnh bảng giá" value={d.boards} max={6} onChange={(f) => setD((x) => ({ ...x, boards: f(x.boards) }))} />
      <Area label="Chính sách hủy" rows={2} value={d.cancelPolicy} onChange={(cancelPolicy) => up({ cancelPolicy })} />
      <Pick label="Chủ sân" value={d.ownerId} onChange={(ownerId) => up({ ownerId })} options={[["", "Admin quản lý"], ...data.users.map((u) => [u.id, whoIs(u)] as const)]} />
      <Tick label="Đã gọi xác nhận, thông tin đúng" on={d.real} onChange={(real) => up({ real })} />
    </Editor>
  );
}

export function UserForm({ u, onClose }: { u?: AdminUser; onClose: () => void }) {
  const { call, adminKey } = useDesk();
  const [d, setD] = useState({ name: u?.name ?? "", phone: u?.phone ?? "", mail: u?.mail ?? "", areas: u ? (u.areas?.length ? u.areas : [u.area].filter(Boolean)) : [DISTRICTS[0].label], bio: u?.bio ?? "", role: u?.role ?? "player", verified: u?.verified ?? "", open: u?.open ?? true, showPhone: !!u?.showPhone, banned: u?.banned ?? false, avatar: u?.avatar ?? "", pass: "" });
  const [note, setNote] = useState("");
  const up = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const area = (i: number, v: string) => up({ areas: [0, 1, 2].map((k) => (k === i ? v : (d.areas[k] ?? ""))) });
  const face = async (f?: File) => { if (!f) return; setNote("Đang tải ảnh…"); const r = await uploadAvatar(f, adminKey); setNote(r.ok ? "" : r.error); if (r.ok) up({ avatar: r.url }); };
  return (
    <Editor title={u ? `Sửa ${u.name}` : "Thêm người dùng"} onClose={onClose} onSave={() => call("put-user", u?.id, { ...d, avatar: d.avatar === (u?.avatar ?? "") ? undefined : d.avatar, areas: d.areas.filter(Boolean), pass: d.pass || undefined, verified: d.verified || undefined })}>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
        {d.avatar ? <img src={d.avatar.replace("/api/img/c/", "/api/img/a/")} alt="" width={64} height={64} className="size-16 rounded-full object-cover" /> : <span className="grid size-16 place-items-center rounded-full bg-raised text-[22px] font-semibold text-muted">{d.name.trim()[0]?.toUpperCase() ?? "?"}</span>}
        <label className={cx(btn.ghost, "tap cursor-pointer")}>{d.avatar ? "Đổi ảnh" : "Thêm ảnh"}<input type="file" accept="image/*" className="sr-only" onChange={(e) => { face(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {d.avatar && <button type="button" className={btn.quiet} onClick={() => up({ avatar: "" })}>Bỏ ảnh</button>}
        {note && <p role="status" className="text-muted">{note}</p>}
      </div>
      <Text label="Tên hiển thị" value={d.name} onChange={(name) => up({ name })} />
      <Pick label="Vai trò" value={d.role} onChange={(x) => up({ role: x as typeof d.role })} options={[["player", "Người chơi"], ["owner", "Chủ sân"]]} />
      <Text label="Số điện thoại" type="tel" value={d.phone} onChange={(phone) => up({ phone })} />
      <Text label="Email" type="email" value={d.mail} onChange={(mail) => up({ mail })} hint={u ? "Người này đăng nhập được bằng mã gửi tới email này." : undefined} />
      <Pick label="Khu vực chính" value={d.areas[0] ?? ""} onChange={(v) => area(0, v)} options={[["", "Chưa chọn"], ...withOld(areas, d.areas[0] ?? "")]} />
      {[1, 2].map((i) => <Pick key={i} label={`Khu vực ${i + 1}`} value={d.areas[i] ?? ""} onChange={(v) => area(i, v)} options={[["", "Không chọn"], ...withOld(areas, d.areas[i] ?? "")]} />)}
      <Pick label="Xác thực số" value={d.verified} onChange={(x) => up({ verified: x as typeof d.verified })} options={[["", "Chưa xác thực"], ["admin", "Admin đã kiểm tra"], ...(u?.verified === "sms" ? [["sms", "Đã nhập mã"] as const] : [])]} />
      <Area label="Giới thiệu" rows={2} value={d.bio} onChange={(bio) => up({ bio })} />
      <Text label={u ? "Đặt mật khẩu mới" : "Mật khẩu"} type="password" value={d.pass} onChange={(pass) => up({ pass })} hint={u ? "Để trống thì giữ mật khẩu cũ. Đổi xong người này phải đăng nhập lại." : "Từ 8 ký tự."} wide />
      <Tick label="Hiện trong danh sách tìm người chơi" on={d.open} onChange={(open) => up({ open })} />
      <Tick label="Cho người khác thấy số điện thoại" on={d.showPhone} onChange={(showPhone) => up({ showPhone })} />
      <Tick label="Khóa tài khoản" on={d.banned} onChange={(banned) => up({ banned })} />
    </Editor>
  );
}

export function GroupForm({ g, onClose }: { g: AdminGroup; onClose: () => void }) {
  const { call, nameOf } = useDesk();
  const [d, setD] = useState({ name: g.name, hostId: g.hostId, memberIds: g.memberIds });
  return (
    <Editor title={`Sửa nhóm ${g.name}`} onClose={onClose} onSave={() => call("put-group", g.id, d)}>
      <Text label="Tên nhóm" value={d.name} onChange={(name) => setD({ ...d, name })} />
      <Pick label="Trưởng nhóm" value={d.hostId} onChange={(hostId) => setD({ ...d, hostId })} options={d.memberIds.map((x) => [x, nameOf(x)] as const)} />
      <div className="sm:col-span-2">
        <p className="mb-1.5 text-[15px] font-medium">Thành viên <span className="num font-normal text-muted">{d.memberIds.length}</span></p>
        <People ids={d.memberIds} host={d.hostId} drop={(x) => setD({ ...d, memberIds: d.memberIds.filter((y) => y !== x) })} />
      </div>
    </Editor>
  );
}
function People({ ids, host, drop }: { ids: string[]; host: string; drop: (id: string) => void }) {
  const { nameOf } = useDesk();
  return <ul className="divide-y divide-line rounded-ctl border border-line">{ids.map((x) => (
    <li key={x} className="flex min-h-12 items-center justify-between gap-3 py-1 pl-3 pr-1"><span className="min-w-0 truncate">{nameOf(x)}{x === host && <span className="text-muted"> · trưởng nhóm</span>}</span>{x !== host && <button type="button" aria-label={`Bỏ ${nameOf(x)}`} onClick={() => drop(x)} className="grid size-10 shrink-0 place-items-center rounded-ctl text-bad-ink hover:bg-bad-bg"><X size={17} /></button>}</li>
  ))}</ul>;
}
/** Changes to who plays happen at once, so the person hears about it and the waiting list moves up. */
function Players({ m }: { m: Match }) {
  const { data, call, nameOf } = useDesk();
  const [err, setErr] = useState("");
  const now = data.matches.find((x) => x.id === m.id) ?? m;
  const inside = now.members.filter((x) => x.status !== "declined");
  const go = async (op: string, userId: string) => { const r = await call(op, m.id, { userId }); setErr(r.ok ? "" : r.error); };
  return (
    <div className="sm:col-span-2">
      <p className="mb-1.5 text-[15px] font-medium">Người chơi <span className="num font-normal text-muted">{inside.filter((x) => x.status === "going").length}/{now.max}</span></p>
      <ul className="divide-y divide-line rounded-ctl border border-line">{inside.map((x) => (
        <li key={x.userId} className="flex min-h-12 items-center justify-between gap-3 py-1 pl-3 pr-1"><span className="min-w-0 truncate">{nameOf(x.userId)}<span className="text-muted">{x.userId === now.hostId ? " · chủ kèo" : x.status === "waitlist" ? " · hàng chờ" : ""}</span></span>{x.userId !== now.hostId && !now.cancelled && <button type="button" aria-label={`Bỏ ${nameOf(x.userId)}`} onClick={() => go("match-drop", x.userId)} className="grid size-10 shrink-0 place-items-center rounded-ctl text-bad-ink hover:bg-bad-bg"><X size={17} /></button>}</li>
      ))}</ul>
      {!now.cancelled && <select aria-label="Thêm người chơi" value="" onChange={(e) => go("match-add", e.target.value)} className={cx(field, "mt-2")}><option value="" disabled>Thêm người chơi…</option>{data.users.filter((u) => !u.banned && !inside.some((x) => x.userId === u.id)).map((u) => <option key={u.id} value={u.id}>{whoIs(u)}</option>)}</select>}
      {err && <p role="alert" className="mt-2 text-bad-ink">{err}</p>}
    </div>
  );
}

export function SkillsForm({ u, onClose }: { u: AdminUser; onClose: () => void }) {
  const { call } = useDesk();
  const toast = useToast((s) => s.show);
  const read = (id: SportId) => { const p = u.skills[id]; return { level: p?.level ?? 1, positions: p?.positions ?? [], strengths: p?.strengths ?? [] }; };
  const [sport, setSport] = useState<SportId>((Object.keys(u.skills)[0] as SportId) ?? "bong-da");
  const [d, setD] = useState(read(sport));
  return (
    <Editor title={`Hồ sơ của ${u.name}`} onClose={onClose} onSave={() => call("put-skills", u.id, { sport, ...d })}>
      <Pick label="Môn" value={sport} onChange={(x) => { setSport(x as SportId); setD(read(x as SportId)); }} options={SPORTS.map((s) => [s.id, u.skills[s.id] ? `${s.name} (đã có hồ sơ)` : s.name] as const)} />
      <Pick label="Trình độ" value={d.level} onChange={(x) => setD({ ...d, level: +x })} options={LEVELS.map((l, i) => [i, l] as const)} />
      <div className="sm:col-span-2"><p className="mb-1.5 text-[15px] font-medium">Vị trí, nhiều nhất 3</p><PositionCourt sport={sport} label="Vị trí" active={(id) => d.positions.includes(id)} onPick={(id) => setD({ ...d, positions: d.positions.includes(id) ? d.positions.filter((x) => x !== id) : [...d.positions, id].slice(0, 3) })} /></div>
      <div className="sm:col-span-2"><p className="mb-1.5 text-[15px] font-medium">Điểm mạnh, nhiều nhất {MAX_STRENGTHS}</p><StrengthPicker sport={sport} pos={d.positions[0]} value={d.strengths} onChange={(strengths) => setD({ ...d, strengths })} /></div>
      {u.skills[sport] && <button type="button" onClick={async () => { const r = await call("put-skills", u.id, { sport, remove: true }); if (r.ok) { toast("Đã xóa hồ sơ môn này"); onClose(); } }} className={cx(btn.danger, "justify-self-start")}>Xóa hồ sơ môn này</button>}
    </Editor>
  );
}

export function MatchForm({ m, onClose }: { m?: Match; onClose: () => void }) {
  const { data, call } = useDesk();
  const [d, setD] = useState({ hostId: m?.hostId ?? data.users[0]?.id ?? "", sport: m?.sport ?? ("bong-da" as SportId), venueSlug: m?.venueSlug ?? "", place: m?.place ?? "", date: m?.date ?? todayISO(), start: m?.start ?? 1140, duration: m?.duration ?? 90, min: m?.min ?? 8, max: m?.max ?? 10, level: m?.level ?? (LEVELS[1] as string), fee: m?.fee ?? 0, visibility: m?.visibility ?? "public", note: m?.note ?? "", needs: m?.needs ?? ([] as Need[]), cancelled: m?.cancelled ?? false });
  const up = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const need = (pos: string, by: number) => { const n = Math.max(0, (d.needs.find((x) => x.pos === pos)?.count ?? 0) + by); up({ needs: [...d.needs.filter((x) => x.pos !== pos), ...(n ? [{ pos, count: n }] : [])] }); };
  return (
    <Editor title={m ? "Sửa kèo" : "Mở kèo"} onClose={onClose} onSave={() => call("put-match", m?.id, { ...d, venueSlug: d.venueSlug || undefined })}>
      <Pick label="Chủ kèo" value={d.hostId} onChange={(hostId) => up({ hostId })} options={withOld(data.users.map((u) => [u.id, whoIs(u)] as const), data.users.some((u) => u.id === d.hostId) ? "" : d.hostId)} hint={data.users.length ? undefined : "Chưa có người dùng nào. Thêm người dùng trước."} wide />
      <Pick label="Sân trên trang" value={d.venueSlug} onChange={(venueSlug) => { const sport = data.venues.find((v) => v.slug === venueSlug)?.sport; up({ venueSlug, ...(sport && sport !== d.sport ? { sport, needs: [] } : {}) }); }} options={[["", "Chỗ khác, tự ghi"], ...data.venues.map((v) => [v.slug, v.name] as const)]} />
      {d.venueSlug ? <Text label="Môn" value={SPORTS.find((s) => s.id === d.sport)!.name} onChange={() => undefined} hint="Theo môn của sân." /> : <Pick label="Môn" value={d.sport} onChange={(x) => up({ sport: x as SportId, needs: [] })} options={sports} />}
      {!d.venueSlug && <Text label="Địa điểm" value={d.place} onChange={(place) => up({ place })} wide />}
      <Text label="Ngày" type="date" value={d.date} onChange={(date) => up({ date })} />
      <Time label="Bắt đầu" value={d.start} onChange={(start) => up({ start })} to={1410} />
      <Pick label="Thời lượng" value={d.duration} onChange={(x) => up({ duration: +x })} options={[60, 90, 120, 150, 180].concat([60, 90, 120, 150, 180].includes(d.duration) ? [] : [d.duration]).map((x) => [x, `${x} phút`] as const)} />
      <Pick label="Trình độ" value={d.level} onChange={(level) => up({ level })} options={LEVELS.map((l) => [l, l] as const)} />
      <Text label="Ít nhất bao nhiêu người" type="number" value={d.min} onChange={(x) => up({ min: +x })} />
      <Text label="Nhiều nhất bao nhiêu người" type="number" value={d.max} onChange={(x) => up({ max: +x })} />
      <div className="sm:col-span-2"><p className="mb-1.5 text-[15px] font-medium">Vị trí còn thiếu</p><ul className="flex flex-wrap gap-2">{SKILLS[d.sport].positions.map((p) => { const n = d.needs.find((x) => x.pos === p.id)?.count ?? 0; return <li key={p.id} className="flex items-center rounded-full bg-raised"><button type="button" aria-label={`Bớt ${p.name}`} disabled={!n} onClick={() => need(p.id, -1)} className="grid size-11 place-items-center disabled:opacity-30">−</button><span className="px-1 text-[15px]">{positionOf(d.sport, p.id)!.name} <b className="num">{n}</b></span><button type="button" aria-label={`Thêm ${p.name}`} onClick={() => need(p.id, 1)} className="grid size-11 place-items-center">+</button></li>; })}</ul></div>
      <Text label="Phí mỗi người, đồng" type="number" value={d.fee} onChange={(x) => up({ fee: +x })} />
      <Pick label="Ai thấy kèo" value={d.visibility} onChange={(x) => up({ visibility: x as typeof d.visibility })} options={[["public", "Mọi người"], ["private", "Ai có đường dẫn"]]} />
      <Area label="Ghi chú" value={d.note} onChange={(note) => up({ note })} />
      {m && <Players m={m} />}
      {m && <Tick label={m.cancelled ? "Kèo đã hủy" : "Hủy kèo và báo cho người tham gia"} on={d.cancelled} onChange={(x) => up({ cancelled: m.cancelled || x })} />}
    </Editor>
  );
}

export function BookingForm({ b, onClose }: { b?: Booking; onClose: () => void }) {
  const { data, call } = useDesk();
  const first = data.venues.find((v) => v.slug === b?.venueSlug) ?? data.venues[0];
  const [d, setD] = useState({ venueSlug: first?.slug ?? "", courtId: b?.courtId ?? (first ? bookableCourts(first)[0].id : ""), date: b?.date ?? todayISO(), start: b?.start ?? 1140, slots: b?.slots ?? 3, status: b?.status ?? "confirmed", guestName: b?.guestName ?? "", guestPhone: b?.guestPhone ?? "", reason: "" });
  const up = (p: Partial<typeof d>) => setD((x) => ({ ...x, ...p }));
  const v = data.venues.find((x) => x.slug === d.venueSlug);
  return (
    <Editor title={b ? "Sửa lượt đặt" : "Thêm lượt đặt"} onClose={onClose} onSave={() => call(b ? "put-booking" : "add-booking", b?.id, d)}>
      {b ? <p className="self-end pb-2.5 font-medium">{v?.name ?? "Sân đã xóa"}</p> : <Pick label="Sân" value={d.venueSlug} onChange={(venueSlug) => { const x = data.venues.find((y) => y.slug === venueSlug); up({ venueSlug, courtId: x ? bookableCourts(x)[0].id : "" }); }} options={data.venues.map((x) => [x.slug, x.name] as const)} />}
      <Pick label="Sân con" value={d.courtId} onChange={(courtId) => up({ courtId })} options={(v ? bookableCourts(v) : []).map((c) => [c.id, c.name] as const)} />
      <Text label="Ngày" type="date" value={d.date} onChange={(date) => up({ date })} />
      <Time label="Bắt đầu" value={d.start} onChange={(start) => up({ start })} to={1410} />
      <Pick label="Chơi bao lâu" value={d.slots} onChange={(x) => up({ slots: +x })} options={Array.from({ length: Math.max(12, d.slots) }, (_, i) => [i + 1, `${((i + 1) / 2).toLocaleString("vi-VN")} giờ`] as const)} />
      {b && <Pick label="Trạng thái" value={d.status} onChange={(x) => up({ status: x as Booking["status"] })} options={[...(["held", "pending", "expired"].includes(b.status) ? [[b.status, STATUS[b.status]] as const] : []), ["confirmed", STATUS.confirmed], ["completed", STATUS.completed], ["cancelled", STATUS.cancelled]]} />}
      <Text label="Tên khách" value={d.guestName} onChange={(guestName) => up({ guestName })} />
      <Text label="Số điện thoại khách" type="tel" value={d.guestPhone} onChange={(guestPhone) => up({ guestPhone })} />
      {b && d.status === "cancelled" && b.status !== "cancelled" && <Text label="Lý do hủy" value={d.reason} onChange={(reason) => up({ reason })} wide />}
    </Editor>
  );
}
export const STATUS: Record<Booking["status"], string> = { held: "Đang giữ chỗ", pending: "Chờ xác nhận", confirmed: "Đã xác nhận", cancelled: "Đã hủy", expired: "Hết hạn", completed: "Đã chơi" };
