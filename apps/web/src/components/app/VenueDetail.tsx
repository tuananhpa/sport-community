"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { CalendarPlus, Clock, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { DEFAULT_LOCATION, distanceKm, sportById, venueBySlug } from "@/lib/data";
import { COURTS } from "@/lib/courts";
import { CourtArt } from "@/components/CourtArt";
import { addDays, formatDay, fromISO, nowMinutes, relativeDay, todayISO, weekdayShort } from "@/lib/date";
import { FEATURES } from "@/lib/features";
import { formatVND } from "@/lib/money";
import { dayTypeOf, minToHHMM, rangePrice, slotPrice } from "@/lib/pricing";
import { slotTaken, useStore } from "@/lib/store";
import { GoogleMap, directionsHref } from "./GoogleMap";
import { formatPhone } from "@/lib/phone";
import { courtsLabel, hasContact, hasPrice, hasZalo, hoursLabel, telHref, thumb, zaloHref } from "@/lib/venue";
import { zaloBtn } from "@/components/VenueCard";
import { BackLink, Empty, ScreenSkeleton, Sheet, SportChip, btn, card, cx, useHydrated, useToast } from "@/components/ui";

type Sel = { courtId: string; start: number; slots: number } | null;

export function VenueDetail({ slug }: { slug: string }) {
  const hydrated = useHydrated();
  const router = useRouter();
  const custom = useStore((s) => s.venues);
  const bookings = useStore((s) => s.bookings);
  const me = useStore((s) => s.me);
  const act = useStore((s) => s.act);
  const [busy, setBusy] = useState(false);
  const toast = useToast((s) => s.show);
  const v = venueBySlug(slug, custom);
  const [photo, setPhoto] = useState(0);
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null);
  const [date, setDate] = useState(todayISO());
  const [sel, setSel] = useState<Sel>(null);
  const [error, setError] = useState("");

  const times = useMemo(() => {
    if (!v) return [];
    const out: number[] = [];
    for (let t = v.open; t < v.close; t += 30) out.push(t);
    return out;
  }, [v]);

  if (!hydrated) return <ScreenSkeleton />;
  if (!v) return <Empty title="Không tìm thấy sân" text="Sân có thể đã đóng hoặc đổi thông tin." action={<Link className={btn.primary} href="/san/">Tìm sân khác</Link>} />;

  const dayType = dayTypeOf(fromISO(date));
  const past = date === todayISO() ? nowMinutes() : -1;
  const cellState = (courtId: string, t: number) => {
    if (t <= past) return "past";
    const taken = slotTaken(bookings, courtId, date, t);
    if (taken) return me && taken.userId === me.id ? "mine" : "taken";
    return "free";
  };

  const choose = (courtId: string, t: number) => {
    setError("");
    if (cellState(courtId, t) !== "free") return;
    if (!sel || sel.courtId !== courtId) return setSel({ courtId, start: t, slots: canExtend(courtId, t, 2) ? 2 : 1 });
    const end = sel.start + sel.slots * 30;
    if (t === end && canExtend(courtId, sel.start, sel.slots + 1)) return setSel({ ...sel, slots: sel.slots + 1 });
    if (t === sel.start - 30) return setSel({ ...sel, start: t, slots: sel.slots + 1 });
    if (t === end - 30 && sel.slots > 1) return setSel({ ...sel, slots: sel.slots - 1 });
    if (t === sel.start && sel.slots > 1) return setSel({ ...sel, start: t + 30, slots: sel.slots - 1 });
    setSel({ courtId, start: t, slots: canExtend(courtId, t, 2) ? 2 : 1 });
  };
  function canExtend(courtId: string, start: number, slots: number) {
    for (let i = 0; i < slots; i++) {
      const t = start + i * 30;
      if (t >= v!.close || cellState(courtId, t) !== "free") return false;
    }
    return true;
  }

  const total = sel ? rangePrice(v.rules, dayType, sel.start, sel.slots) : null;
  const deposit = FEATURES.deposit && total ? Math.round((total * v.depositPercent) / 100 / 1000) * 1000 : 0;
  const court = sel && v.courts.find((c) => c.id === sel.courtId);
  const tooShort = sel && sel.slots < 2;

  const submit = async () => {
    if (!sel || busy) return;
    if (!me) return router.push(`/dang-nhap/?next=${encodeURIComponent(location.pathname + location.search)}`);
    setBusy(true);
    const r = await act("book", { venueSlug: v.slug, courtId: sel.courtId, date, start: sel.start, slots: sel.slots }, true);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    toast(deposit ? `Đã giữ sân ${v.holdMinutes} phút` : "Đã gửi yêu cầu cho sân");
    router.push(`/dat-san/?id=${r.id}`);
  };

  const km = distanceKm(DEFAULT_LOCATION, v);
  const priced = hasPrice(v);
  const boards = v.priceBoards ?? [];
  const bands = (dt: "weekday" | "weekend") => v.rules.filter((r) => r.dayType === dt);

  return (
    <div className="pb-20 lg:pb-0 lg:grid lg:grid-cols-[1fr_360px] lg:gap-8">
      <div className="min-w-0">
        <BackLink href="/san/">Tìm sân</BackLink>
        {v.status === "pending_review" && <p className="mb-3 px-4 py-2.5 rounded-inner bg-warn-bg text-warn-ink text-[15px]">Sân đang chờ admin duyệt, chỉ bạn nhìn thấy trang này.</p>}

        <div className="grid gap-2 sm:grid-cols-[1fr_120px]">
          <button onClick={() => setZoom({ src: v.photos[photo], alt: `Ảnh ${photo + 1} của ${v.name}` })} className="relative overflow-hidden rounded-card bg-line aspect-[4/3] sm:aspect-auto sm:h-[440px]" aria-label="Xem ảnh lớn">
            <img src={v.photos[photo]} alt={`Ảnh ${photo + 1} của ${v.name}`} width={1600} height={1000} className="size-full object-cover" />
            <span className="absolute bottom-3 right-3 px-2.5 h-7 grid place-items-center rounded-full bg-ink/80 text-white text-[13px] num">{photo + 1}/{v.photos.length}</span>
          </button>
          {v.photos.length > 1 && (
            <div className="no-scrollbar flex sm:flex-col gap-2 overflow-x-auto sm:overflow-y-auto sm:max-h-[440px]">
              {v.photos.map((p, i) => (
                <button key={p} onClick={() => setPhoto(i)} aria-label={`Ảnh ${i + 1}`} aria-pressed={photo === i} className={cx("shrink-0 overflow-hidden rounded-inner h-[72px] w-[96px] sm:w-full sm:h-[104px] border-2 transition", photo === i ? "border-ink" : "border-transparent opacity-80 hover:opacity-100")}>
                  <img src={thumb(p)} alt="" width={240} height={160} loading="lazy" className="size-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-5 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.02em]">{v.name}</h1>
            <p className="text-muted mt-1 flex items-center gap-1.5"><MapPin size={16} strokeWidth={1.6} />{v.address} · {km.toFixed(1).replace(".", ",")} km</p>
          </div>
          <SportChip id={v.sport} size="md" />
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
          <a href={directionsHref(v)} target="_blank" rel="noreferrer" className={btn.ghost}><Navigation size={16} />Chỉ đường</a>
          {hasContact(v) ? <>
            <a href={telHref(v)} className={cx(btn.ghost, "num")}><Phone size={16} />{formatPhone(v.phone || v.zalo || "")}</a>
            {hasZalo(v) && <a href={zaloHref(v)} target="_blank" rel="noreferrer" className={zaloBtn}><MessageCircle size={17} />Nhắn Zalo</a>}
          </> : <Link href={`/lien-he/?san=${v.slug}`} className={btn.ghost}><MessageCircle size={17} />Hỏi admin</Link>}
          <Link href={`/keo/tao/?san=${v.slug}`} className={cx(btn.accent, "col-span-2 sm:col-span-1")}><CalendarPlus size={17} />Mở kèo ở sân này</Link>
        </div>
        <p className="mt-4 max-w-[62ch]">{v.description}</p>
        <div className="relative mt-5 h-36 overflow-hidden rounded-card sm:h-44">
          <CourtArt sport={v.sport} className="absolute inset-0" />
          <div className="absolute bottom-3 left-3 rounded-inner bg-white/95 px-3 py-2">
            <p className="text-[15px] font-semibold" style={{ color: sportById(v.sport).ink }}>{sportById(v.sport).name}</p>
            <p className="text-[13px] text-muted">{COURTS[v.sport].dims} · {courtsLabel(v)}</p>
          </div>
        </div>
        <section className={cx(card, "mt-5 p-5")} aria-labelledby="tt">
          <h2 id="tt" className="text-lg font-semibold">Thông tin sân</h2>
          <dl className="mt-3 grid gap-x-8 gap-y-3 text-[15px] sm:grid-cols-[130px_1fr]">
            <dt className="text-muted">Địa chỉ</dt><dd className="max-sm:-mt-3 font-medium">{v.address}</dd>
            <dt className="text-muted">Giờ mở cửa</dt><dd className="num max-sm:-mt-3">{hoursLabel(v)}, mỗi ngày</dd>
            <dt className="text-muted">Quy mô</dt><dd className="max-sm:-mt-3">{courtsLabel(v)}. {COURTS[v.sport].dims}</dd>
            {hasContact(v) ? (
              <>
                <dt className="text-muted">Điện thoại</dt><dd className="num max-sm:-mt-3 font-medium">{formatPhone(v.phone || v.zalo || "")}</dd>
                {hasZalo(v) && <><dt className="text-muted">Zalo</dt><dd className="num max-sm:-mt-3 font-medium">{formatPhone(v.zalo || v.phone || "")}</dd></>}
              </>
            ) : (
              <>
                <dt className="text-muted">Giá & liên hệ</dt>
                <dd className="max-sm:-mt-3 font-bold text-ink">Chưa có giá và số liên hệ</dd>
              </>
            )}
            <dt className="text-muted">Tiện ích</dt>
            <dd className="max-sm:-mt-1.5"><ul className="flex flex-wrap gap-2">{v.amenities.map((a) => <li key={a} className="grid h-8 place-items-center rounded-full border border-line bg-raised px-3 text-[14px]">{a}</li>)}</ul></dd>
          </dl>
        </section>

        <section className="mt-6" aria-labelledby="vt">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 id="vt" className="text-xl font-semibold">Vị trí sân & Bản đồ</h2>
              <p className="text-[14px] text-muted">{v.address}</p>
            </div>
            <a href={directionsHref(v)} target="_blank" rel="noreferrer" className={btn.ghost}><Navigation size={16} />Mở Google Maps</a>
          </div>
          <GoogleMap spot={v} className="h-[340px] sm:h-[400px]" />
        </section>

        {!priced && (
          <section className={cx(card, "mt-4 p-5 lg:hidden")} aria-labelledby="gia-m"><AskPrice id="gia-m" /></section>
        )}

        {priced && <>
        <section className="mt-4 grid gap-4 sm:grid-cols-2" aria-label="Giá và chính sách">
          <div className={cx(card, "p-5")}>
            <h2 className="font-semibold text-lg mb-3">Bảng giá</h2>
            {(["weekday", "weekend"] as const).map((dt) => (
              <div key={dt} className="mb-3 last:mb-0">
                <p className="text-[13px] text-faint mb-1">{dt === "weekday" ? "Thứ 2 – Thứ 6" : "Thứ 7, Chủ nhật"}</p>
                {bands(dt).map((r) => (
                  <p key={r.from} className="flex justify-between py-1 num"><span>{minToHHMM(r.from)}–{minToHHMM(r.to)}</span><span className="font-medium">{formatVND(r.price)}<span className="text-faint text-[13px]">/giờ</span></span></p>
                ))}
              </div>
            ))}
            {boards.length > 0 && (
              <ul className={cx("mt-4 grid gap-2 border-t border-line pt-4", boards.length > 1 && "grid-cols-2")}>
                {boards.map((b, i) => (
                  <li key={i}><button onClick={() => setZoom({ src: b, alt: `Ảnh bảng giá ${i + 1} của ${v.name}` })} className="block w-full overflow-hidden rounded-inner border border-line transition hover:border-control"><img src={b} alt={`Ảnh bảng giá ${i + 1}, bấm để xem lớn`} className="aspect-[4/3] w-full object-cover" /></button></li>
                ))}
              </ul>
            )}
          </div>
          <div className={cx(card, "p-5")}>
            <h2 className="font-semibold text-lg mb-3">{FEATURES.deposit ? "Giữ sân và cọc" : "Đặt sân"}</h2>
            <dl className="space-y-2 text-[15px]">
              {!FEATURES.deposit && <div><dt className="text-muted">Trả tiền</dt><dd className="mt-0.5">Trả tại sân, không cần trả trước trên trang.</dd></div>}
              {FEATURES.deposit && <><div className="flex justify-between gap-4"><dt className="text-muted">Thời gian giữ</dt><dd className="font-medium">{v.holdMinutes} phút</dd></div>
              <div className="flex justify-between gap-4"><dt className="text-muted">Tiền cọc</dt><dd className="font-medium">{v.depositPercent ? `${v.depositPercent}% tổng tiền` : "Không cần cọc"}</dd></div></>}
              {v.cancelPolicy && <div><dt className="text-muted">Hủy sân</dt><dd className="mt-0.5">{v.cancelPolicy}</dd></div>}
            </dl>
          </div>
        </section>

        <section className="mt-8" aria-labelledby="lich">
          <div className="flex items-end justify-between gap-3 mb-3">
            <h2 id="lich" className="text-xl font-semibold">Lịch trống</h2>
            <p className="text-muted text-[14px] flex items-center gap-1"><Clock size={14} />{minToHHMM(v.open)}–{minToHHMM(v.close)}</p>
          </div>
          <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" role="radiogroup" aria-label="Chọn ngày">
            {Array.from({ length: 7 }, (_, i) => addDays(todayISO(), i)).map((d) => (
              <button key={d} role="radio" aria-checked={d === date} onClick={() => { setDate(d); setSel(null); setError(""); }} className={cx("shrink-0 w-[66px] h-[58px] rounded-[12px] border text-center transition", d === date ? "bg-ink text-white border-ink" : "bg-surface border-line hover:border-control")}>
                <span className="block text-[13px] opacity-80">{d === todayISO() ? "Hôm nay" : weekdayShort(d)}</span>
                <span className="block font-semibold num">{fromISO(d).getDate()}/{fromISO(d).getMonth() + 1}</span>
              </button>
            ))}
          </div>

          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted" aria-hidden="true">
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-[3px] bg-surface border border-control" />Trống</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-[3px] bg-accent" />Bạn chọn</span>
            <span className="flex items-center gap-1.5"><i className="size-3 rounded-[3px] bg-[repeating-linear-gradient(135deg,#dfe5da_0_3px,#eef2ea_3px_6px)]" />Đã có người</span>
          </div>

          <div className={cx(card, "mt-3 overflow-hidden")}>
            <div className="max-h-[440px] overflow-auto">
              <table className="w-full border-separate border-spacing-0 text-[14px]">
                <thead className="sticky top-0 z-10 bg-surface">
                  <tr>
                    <th className="w-16 px-3 py-2.5 text-left font-normal text-faint border-b border-line">Giờ</th>
                    {v.courts.map((c) => <th key={c.id} className="px-1 py-2.5 font-medium border-b border-line min-w-[58px]"><CourtArt sport={v.sport} className="mx-auto mb-1 h-5 w-8 rounded-[3px]" />{c.name}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {times.map((t) => (
                    <tr key={t}>
                      <th scope="row" className={cx("px-3 text-left font-normal num text-muted", t % 60 === 0 ? "pt-1.5" : "")}>{t % 60 === 0 ? minToHHMM(t) : ""}</th>
                      {v.courts.map((c) => {
                        const st = cellState(c.id, t);
                        const on = sel && sel.courtId === c.id && t >= sel.start && t < sel.start + sel.slots * 30;
                        const price = slotPrice(v.rules, dayType, t);
                        return (
                          <td key={c.id} className="p-[3px]">
                            <button
                              disabled={st !== "free"}
                              onClick={() => choose(c.id, t)}
                              aria-pressed={!!on}
                              aria-label={`${c.name}, ${minToHHMM(t)}${st === "free" ? `, ${formatVND((price ?? 0) * 2)} một giờ` : st === "past" ? ", đã qua" : ", đã có người"}`}
                              className={cx(
                                "w-full h-9 rounded-[6px] text-[12px] num transition",
                                on ? "bg-accent text-white font-medium" : st === "free" ? "bg-surface border border-control hover:border-ink hover:bg-accent-pale" : st === "mine" ? "bg-[#cfe9d9] text-[#0b4a2a]" : st === "past" ? "bg-raised text-faint/60" : "bg-[repeating-linear-gradient(135deg,#dfe5da_0_3px,#eef2ea_3px_6px)] cursor-not-allowed",
                              )}
                            >
                              {on ? minToHHMM(t) : st === "mine" ? "Của bạn" : ""}
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="text-[13px] text-faint mt-2">Chạm một ô để chọn 1 giờ, chạm ô kế tiếp để kéo dài thêm 30 phút.</p>
        </section>
        </>}
      </div>

      <aside className="hidden lg:block">
        <div className="sticky top-8">
          {priced ? <Summary /> : <div className={cx(card, "p-5")}><AskPrice id="gia-d" /></div>}
        </div>
      </aside>
      <div className="lg:hidden fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 px-3 pb-2">
        <div className="rounded-card bg-surface border border-line shadow-[0_8px_30px_rgba(16,35,26,.14)] p-3">
          {!priced ? (
            hasContact(v) ? <div className="flex gap-2">
              <a href={zaloHref(v)} target="_blank" rel="noreferrer" className={cx(zaloBtn, "flex-1")}><MessageCircle size={17} />Hỏi giá qua Zalo</a>
              <a href={telHref(v)} className={btn.ghost} aria-label={`Gọi ${v.phone || v.zalo}`}><Phone size={16} />Gọi</a>
            </div> : <Link href={`/lien-he/?san=${v.slug}`} className={cx(btn.primary, "w-full")}><MessageCircle size={17} />Hỏi admin về sân này</Link>
          ) : sel && total !== null ? (
            <div className="flex items-center gap-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold num">{formatVND(total)}</p>
                <p className="text-[13px] text-muted truncate num">{court?.name} · {minToHHMM(sel.start)}–{minToHHMM(sel.start + sel.slots * 30)} · {relativeDay(date)}</p>
              </div>
              <button onClick={submit} disabled={!!tooShort || busy} className={btn.primary}>{me ? "Đặt sân" : "Đăng nhập"}</button>
            </div>
          ) : (
            <p className="text-muted text-[15px] text-center py-1.5">Chọn giờ trống trong lịch để đặt sân</p>
          )}
          {(error || tooShort) && <p role="alert" className="text-[13px] text-bad-ink mt-2">{error || "Tối thiểu 1 giờ, chọn thêm ô kế tiếp."}</p>}
        </div>
      </div>

      <Sheet open={!!zoom} onClose={() => setZoom(null)} title={v.name} wide>
        {zoom && <img src={zoom.src} alt={zoom.alt} className="w-full rounded-inner" />}
      </Sheet>
    </div>
  );

  function AskPrice({ id }: { id: string }) {
    return (
      <>
        <h2 id={id} className="text-lg font-bold text-ink">
          {hasContact(v!) ? "Chưa có giá" : "Chưa có giá và số liên hệ"}
        </h2>
        {hasContact(v!) ? <>
          <p className="mt-2 font-semibold text-ink">Liên hệ trực tiếp chủ sân để hỏi giá và giờ trống.</p>
          <p className="num mt-4 text-[24px] font-bold">{v!.zalo || v!.phone}</p>
          <div className="mt-3 grid gap-2">
            <a href={zaloHref(v!)} target="_blank" rel="noreferrer" className={zaloBtn}><MessageCircle size={17} />Nhắn Zalo</a>
            <a href={telHref(v!)} className={btn.ghost}><Phone size={16} />Gọi {v!.phone || v!.zalo}</a>
            <a href={directionsHref(v!)} target="_blank" rel="noreferrer" className={btn.ghost}><Navigation size={16} />Xem vị trí trên Maps</a>
          </div>
        </> : <>
          <p className="mt-2 font-bold text-ink">Sân hiện chưa có bảng giá và số điện thoại liên hệ.</p>
          <div className="mt-4 grid gap-2">
            <Link href={`/lien-he/?san=${v!.slug}`} className={cx(btn.primary, "w-full")}><MessageCircle size={17} />Nhắn admin hỏi sân</Link>
            <a href={directionsHref(v!)} target="_blank" rel="noreferrer" className={cx(btn.ghost, "w-full")}><Navigation size={16} />Xem vị trí trên Maps</a>
          </div>
        </>}
      </>
    );
  }

  function Summary() {
    return (
      <div className={cx(card, "p-5")}>
        <h2 className="font-semibold text-lg">Đặt sân</h2>
        {sel && total !== null ? (
          <>
            <dl className="mt-3 space-y-2 text-[15px]">
              <div className="flex justify-between"><dt className="text-muted">Ngày</dt><dd className="font-medium">{formatDay(date)}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Sân</dt><dd className="font-medium">{court?.name}</dd></div>
              <div className="flex justify-between"><dt className="text-muted">Giờ</dt><dd className="font-medium num">{minToHHMM(sel.start)}–{minToHHMM(sel.start + sel.slots * 30)}</dd></div>
              <div className="flex justify-between pt-2 border-t border-line"><dt className="text-muted">Tổng tiền</dt><dd className="font-semibold num text-[19px]">{formatVND(total)}</dd></div>
              {FEATURES.deposit && <div className="flex justify-between"><dt className="text-muted">Cọc trước</dt><dd className="font-medium num">{deposit ? formatVND(deposit) : "Không cần"}</dd></div>}
            </dl>
            <button onClick={submit} disabled={!!tooShort || busy} className={cx(btn.primary, "w-full mt-4")}>{!me ? "Đăng nhập để đặt sân" : busy ? "Đang gửi…" : deposit ? `Giữ sân ${v!.holdMinutes} phút` : "Gửi yêu cầu đặt sân"}</button>
            {(error || tooShort) && <p role="alert" className="text-[14px] text-bad-ink mt-2">{error || "Tối thiểu 1 giờ, chọn thêm ô kế tiếp."}</p>}
            <p className="text-[13px] text-faint mt-3">{deposit ? "Giữ xong thì chuyển cọc bằng mã QR của chủ sân." : "Trả tiền tại sân. Sân xác nhận xong bạn sẽ nhận thông báo."}</p>
          </>
        ) : (
          <p className="text-muted mt-2">Chọn giờ trống trong lịch. Giá tính theo từng khung giờ, ngày thường và cuối tuần.</p>
        )}
      </div>
    );
  }
}
