"use client";
import { Search } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { DEFAULT_LOCATION, DISTRICTS, LEVELS, SPORTS, distanceKm, venueBySlug, type SportId, type Venue } from "@/lib/data";
import { addDays, formatDay, todayISO } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { SKILLS, positionOf } from "@/lib/skills";
import { findVenues } from "@/lib/venue";
import { published, useMyId, useStore } from "@/lib/store";
import { RequireLogin, matchHref } from "@/components/app/common";
import { PositionCourt, RequireVerified } from "@/components/app/players";
import { phoneFirst, profileFirst } from "@/components/app/Flow";
import { BackLink, Segmented, btn, card, cx, field, useToast } from "@/components/ui";

/** Type a name or a district, then tap a venue. Nothing is chosen until the person chooses. */
function VenuePicker({ venues, value, onChange }: { venues: Venue[]; value: string; onChange: (slug: string) => void }) {
  const [q, setQ] = useState("");
  const picked = venues.find((v) => v.slug === value);
  const home = useStore((s) => s.me?.areas?.[0] ?? s.me?.area);
  // Near where the person plays first; places that teach rather than rent come last.
  const near = useMemo(() => {
    const at = DISTRICTS.find((x) => x.label === home) ?? DEFAULT_LOCATION;
    const teaches = (v: Venue) => Number(/dạy|học viện|academy/i.test(v.name));
    return [...venues].sort((a, b) => teaches(a) - teaches(b) || distanceKm(at, a) - distanceKm(at, b));
  }, [venues, home]);
  const found = findVenues(near, q);
  if (picked) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-card border-[1.5px] border-ink p-3">
        <p className="min-w-0"><b className="block font-semibold">{picked.name}</b><span className="block text-[14px] text-muted">{picked.address}</span></p>
        <button type="button" onClick={() => onChange("")} className={cx(btn.ghost, "shrink-0")}>Đổi sân</button>
      </div>
    );
  }
  return (
    <div>
      <label className={cx(field, "flex items-center gap-2 focus-within:border-ink")}>
        <Search size={18} className="shrink-0 text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} aria-label="Tìm sân" placeholder="Gõ tên sân hoặc quận" className="min-w-0 flex-1 bg-transparent outline-none!" />
      </label>
      <ul className="mt-2 divide-y divide-line overflow-hidden rounded-card border border-line">
        {found.slice(0, 5).map((v) => (
          <li key={v.slug}><button type="button" onClick={() => onChange(v.slug)} className="block w-full px-3 py-2.5 text-left hover:bg-raised"><b className="block font-medium">{v.name}</b><span className="block text-[14px] text-muted">{v.address}</span></button></li>
        ))}
        {!found.length && <li className="px-3 py-3 text-[15px] text-muted">Không thấy sân này. Bạn thử tên khác hoặc chọn Nơi khác ở trên.</li>}
      </ul>
      {found.length > 5 && <p className="mt-1.5 text-[14px] text-muted">Còn {found.length - 5} sân nữa, gõ thêm để tìm.</p>}
    </div>
  );
}

function CreateMatch() {
  const router = useRouter();
  const params = useSearchParams();
  const ME = useMyId();
  const bookingId = params.get("booking");
  const askSport = SPORTS.find((s) => s.id === params.get("mon"))?.id ?? null;
  const askVenue = params.get("san");
  const askPos = params.get("vi-tri");
  const booking = useStore((s) => s.bookings.find((b) => b.id === bookingId));
  const bookings = useStore((s) => s.bookings);
  // Filtered here, not in the selector: a new array on every read makes the store re-render forever.
  const myBookings = useMemo(() => bookings.filter((b) => b.userId === ME && b.status === "confirmed" && b.date >= todayISO()), [bookings, ME]);
  const custom = useStore((s) => s.venues);
  const act = useStore((s) => s.act);
  const mySkills = useStore((s) => s.me?.skills);
  const [busy, setBusy] = useState(false);
  const toast = useToast((s) => s.show);
  const bv = booking ? venueBySlug(booking.venueSlug, custom) : undefined;

  const asked = askVenue ? published(custom).find((v) => v.slug === askVenue) : undefined;
  const [where, setWhere] = useState<"booking" | "venue" | "free">(booking ? "booking" : published(custom).length ? "venue" : "free");
  const [bId, setBId] = useState(booking?.id ?? myBookings[0]?.id ?? "");
  const [sport, setSport] = useState<SportId>(bv?.sport ?? asked?.sport ?? askSport ?? "bong-da");
  const [venueSlug, setVenueSlug] = useState(bv?.slug ?? asked?.slug ?? "");
  const [place, setPlace] = useState("");
  const [date, setDate] = useState(booking?.date ?? todayISO());
  const [start, setStart] = useState(booking?.start ?? 19 * 60);
  const [duration, setDuration] = useState(booking ? booking.slots * 30 : 90);
  const [min, setMin] = useState(6);
  const [max, setMax] = useState(10);
  const [level, setLevel] = useState<string>(LEVELS[mySkills?.[bv?.sport ?? asked?.sport ?? askSport ?? "bong-da"]?.level ?? 1]);
  const sel = myBookings.find((b) => b.id === bId) ?? booking;
  const suggested = where === "booking" && sel ? Math.ceil(sel.total / max / 1000) * 1000 : 0;
  const [fee, setFee] = useState<number | "">("");
  const [visibility, setVisibility] = useState<"public" | "private">("public");
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  useEffect(() => { profileFirst(); }, []);
  const chosen: SportId = (where === "booking" ? venueBySlug(sel?.venueSlug ?? "", custom)?.sport : where === "venue" ? venueBySlug(venueSlug, custom)?.sport : sport) ?? sport;
  // Kept per sport, so changing the court does not carry a striker into badminton.
  const [need, setNeed] = useState<Partial<Record<SportId, Record<string, number>>>>(askSport && askPos && positionOf(askSport, askPos) ? { [askSport]: { [askPos]: 1 } } : {});
  const needs = Object.entries(need[chosen] ?? {}).filter(([, n]) => n > 0).map(([pos, count]) => ({ pos, count }));
  const needTotal = needs.reduce((a, b) => a + b.count, 0);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (min > max) return setErr("Số người ít nhất đang lớn hơn số người nhiều nhất.");
    if (needTotal > max - 1) return setErr(`Đang cần ${needTotal} vị trí nhưng ngoài bạn chỉ còn ${max - 1} chỗ.`);
    if (where === "venue" && !venueSlug) return setErr("Bạn chưa chọn sân.");
    if (where === "free" && place.trim().length < 3) return setErr("Bạn chưa ghi địa điểm.");
    if (where === "booking" && !sel) return setErr("Chọn một sân đã đặt.");
    const sv = where === "booking" && sel ? venueBySlug(sel.venueSlug, custom) : undefined;
    setErr("");
    if (!(await phoneFirst())) return;
    setBusy(true);
    const r = await act("create-match", {
      sport: sv?.sport ?? (where === "venue" ? venueBySlug(venueSlug, custom)?.sport : sport),
      venueSlug: where === "booking" ? sel!.venueSlug : where === "venue" ? venueSlug : undefined,
      place: where === "free" ? place.trim() : undefined,
      date: where === "booking" ? sel!.date : date,
      start: where === "booking" ? sel!.start : start,
      duration: where === "booking" ? sel!.slots * 30 : duration,
      min,
      max,
      level,
      fee: fee === "" ? suggested : fee,
      visibility,
      note: note.trim(),
      needs,
    }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast(needs.length ? "Đã mở kèo, giờ mời người vào" : "Đã mở kèo và nhóm chat");
    router.push(matchHref({ id: r.id! }));
  };

  const times = Array.from({ length: 36 }, (_, i) => 5 * 60 + i * 30);
  const Label = ({ htmlFor, children }: { htmlFor: string; children: React.ReactNode }) => <label htmlFor={htmlFor} className="block text-[15px] font-medium mb-1.5">{children}</label>;

  return (
    <div className="max-w-[640px]">
      <BackLink href="/keo/">Tìm kèo</BackLink>
      <h1 className="mb-5 font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Mở kèo</h1>
      <form onSubmit={submit} className={cx(card, "p-5 space-y-5")}>
        <div>
          <p className="text-[15px] font-medium mb-1.5">Địa điểm</p>
          <Segmented label="Địa điểm" value={where} onChange={setWhere} options={[...(myBookings.length || booking ? [{ value: "booking" as const, label: "Sân đã đặt" }] : []), { value: "venue" as const, label: "Chọn sân có sẵn" }, { value: "free" as const, label: "Nơi khác" }]} />
        </div>
        {where === "booking" && (
          myBookings.length || booking ? (
            <div>
              <Label htmlFor="bk">Sân đã đặt</Label>
              <select id="bk" value={bId} onChange={(e) => setBId(e.target.value)} className={field}>
                {[...(booking && !myBookings.includes(booking) ? [booking] : []), ...myBookings].map((b) => (
                  <option key={b.id} value={b.id}>{venueBySlug(b.venueSlug, custom)?.name} · {formatDay(b.date)} {minToHHMM(b.start)} · {formatVND(b.total)}</option>
                ))}
              </select>
            </div>
          ) : <p className="text-muted">Bạn chưa có sân đã xác nhận.</p>
        )}
        {where !== "booking" && (
          <div><Label htmlFor="sp">Môn</Label><select id="sp" value={chosen} onChange={(e) => { setSport(e.target.value as SportId); setVenueSlug(""); }} className={field}>{SPORTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        )}
        {where === "venue" && (
          <div>
            <p className="mb-1.5 text-[15px] font-medium">Sân</p>
            <VenuePicker venues={published(custom).filter((v) => v.sport === chosen)} value={venueSlug} onChange={setVenueSlug} />
          </div>
        )}
        {where === "free" && (
          <div><Label htmlFor="pl">Địa điểm</Label><input id="pl" value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Ví dụ: Công viên Gia Định, sân bóng rổ" className={field} /></div>
        )}
        {where !== "booking" && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="max-sm:col-span-2"><Label htmlFor="dt">Ngày</Label><select id="dt" value={date} onChange={(e) => setDate(e.target.value)} className={field}>{Array.from({ length: 14 }, (_, i) => addDays(todayISO(), i)).map((d) => <option key={d} value={d}>{formatDay(d)}</option>)}</select></div>
            <div><Label htmlFor="st">Giờ</Label><select id="st" value={start} onChange={(e) => setStart(+e.target.value)} className={field}>{times.map((t) => <option key={t} value={t}>{minToHHMM(t)}</option>)}</select></div>
            <div><Label htmlFor="du">Chơi bao lâu</Label><select id="du" value={duration} onChange={(e) => setDuration(+e.target.value)} className={field}>{[60, 90, 120, 150, 180].map((d) => <option key={d} value={d}>{String(d / 60).replace(".", ",")} giờ</option>)}</select></div>
          </div>
        )}
        <div>
          <p className="text-[15px] font-medium">Đang thiếu vị trí nào?</p>
          <p className="mb-2.5 text-[14px] text-muted">Chạm vào sân để thêm, chạm tiếp để cần 2 hoặc 3 người.</p>
          <PositionCourt sport={chosen} label="Vị trí còn thiếu" active={(id) => !!need[chosen]?.[id]} count={(id) => need[chosen]?.[id] ?? 0} onPick={(id) => setNeed({ ...need, [chosen]: { ...need[chosen], [id]: ((need[chosen]?.[id] ?? 0) + 1) % 4 } })} />
          <p className="mt-2 text-[14px] text-muted" aria-live="polite">{needs.length ? `Cần ${needs.map((n) => `${n.count} ${SKILLS[chosen].positions.find((p) => p.id === n.pos)!.name.toLowerCase()}`).join(", ")}` : "Chưa chọn: ai vào cũng được."}</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="mn">Ít nhất (người)</Label><input id="mn" type="number" min={2} max={30} value={min} onChange={(e) => setMin(+e.target.value)} className={cx(field, "num")} /></div>
          <div><Label htmlFor="mx">Nhiều nhất (người)</Label><input id="mx" type="number" min={2} max={30} value={max} onChange={(e) => setMax(+e.target.value)} className={cx(field, "num")} /></div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div><Label htmlFor="lv">Trình độ</Label><select id="lv" value={level} onChange={(e) => setLevel(e.target.value)} className={field}>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select></div>
          <div>
            <Label htmlFor="fe">Phí mỗi người</Label>
            <input id="fe" type="number" min={0} step={1000} value={fee} placeholder={suggested ? String(suggested) : "0"} onChange={(e) => setFee(e.target.value === "" ? "" : +e.target.value)} className={cx(field, "num")} aria-describedby="feeh" />
            <p id="feeh" className="text-[13px] text-faint mt-1">{suggested ? `Gợi ý ${formatVND(suggested)} = tiền sân chia ${max} người` : "Để trống nếu chưa biết"}</p>
          </div>
        </div>
        <div>
          <p className="text-[15px] font-medium mb-1.5">Ai thấy kèo</p>
          <Segmented label="Ai thấy kèo" value={visibility} onChange={setVisibility} options={[{ value: "public", label: "Mọi người" }, { value: "private", label: "Ai có đường dẫn" }]} />
        </div>
        <div><Label htmlFor="nt">Ghi chú</Label><textarea id="nt" value={note} onChange={(e) => setNote(e.target.value)} rows={3} placeholder="Áo màu gì, mang gì, luật chơi…" className={cx(field, "h-auto py-2.5")} /></div>
        <p className="text-[15px]">Người vào kèo sẽ thấy số điện thoại của bạn để liên hệ.</p>
        {err && <p role="alert" className="text-bad-ink">{err}</p>}
        <button className={cx(btn.primary, "h-12 w-full")} disabled={busy}>{busy ? "Đang mở kèo…" : "Mở kèo"}</button>
      </form>
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="mở kèo"><RequireVerified what="mở kèo"><Suspense><CreateMatch /></Suspense></RequireVerified></RequireLogin>;
}
