"use client";
import { useEffect, useState } from "react";
import { MapPin, MessageCircle, Phone, Search } from "lucide-react";
import { DISTRICTS, distanceKm, sportById, type SportId } from "@/lib/data";
import type { GooglePlace } from "../../../worker/places";
import { BrandName } from "@/components/brand";
import { zaloBtn } from "@/components/VenueCard";
import { btn, card, cx } from "@/components/ui";

let ready: Promise<boolean> | null = null;
const placesReady = () =>
  (ready ??= fetch("/api/places/status")
    .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : {}))
    .then((j: { ready?: boolean }) => !!j.ready)
    .catch(() => false));

/** Real venues, read live from Google when asked. */
export function GooglePlaces({ sport, loc }: { sport: SportId | "all"; loc: { lat: number; lng: number } }) {
  const [on, setOn] = useState(false);
  const [state, setState] = useState<{ key: string; list?: GooglePlace[]; error?: string } | null>(null);
  useEffect(() => { placesReady().then(setOn); }, []);
  if (!on) return null;

  const mon = sport === "all" ? "bong-da" : sport;
  const khu = [...DISTRICTS].sort((a, b) => distanceKm(loc, a) - distanceKm(loc, b))[0].label;
  const key = `${mon}|${khu}`;
  const now = state?.key === key ? state : null;
  const run = async () => {
    setState({ key });
    const r = await fetch(`/api/places?mon=${mon}&khu=${encodeURIComponent(khu)}`).catch(() => null);
    const j = r?.ok ? ((await r.json()) as { places: GooglePlace[] }) : null;
    setState((s) => (s?.key !== key ? s : j ? { key, list: j.places } : { key, error: r?.status === 429 ? "Tìm hơi nhiều lần rồi, bạn thử lại sau ít phút." : "Chưa lấy được dữ liệu từ Google, bạn thử lại nhé." }));
  };

  return (
    <section className="mt-10 border-t border-line pt-8" aria-labelledby="gg">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="gg" className="text-xl font-semibold">Thêm sân từ <span translate="no">Google Maps</span></h2>
          <p className="text-muted">{sportById(mon).name} ở {khu}. Các sân này chưa đăng trên <BrandName />.</p>
        </div>
        {!now?.list && <button className={btn.primary} onClick={run} disabled={!!now && !now.error}><Search size={17} />{now && !now.error ? "Đang tìm…" : "Tìm trên Google"}</button>}
      </div>
      {now?.error && <p role="alert" className="mt-3 text-bad-ink">{now.error}</p>}
      {now?.list?.length === 0 && <p className="mt-3 text-muted">Google không có kết quả cho khu vực này.</p>}
      <ul className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {now?.list?.map((p) => (
          <li key={p.id} className={cx(card, "flex flex-col overflow-hidden")}>
            {p.photos.length > 0 && (
              <div className="flex snap-x snap-mandatory overflow-x-auto bg-line" tabIndex={0} role="group" aria-label={`Ảnh ${p.name}`}>
                {p.photos.map((x, i) => (
                  <figure key={x.name} className="relative aspect-[4/3] w-full shrink-0 snap-start">
                    <img src={`/api/places/photo?name=${encodeURIComponent(x.name)}`} alt={`${p.name}, ảnh ${i + 1}`} loading="lazy" className="size-full object-cover" />
                    {x.by.length > 0 && <figcaption className="absolute inset-x-0 bottom-0 bg-ink/75 px-3 py-1 text-[12px] text-white">Ảnh: {x.by.map((a, k) => <span key={k}>{k > 0 && ", "}{a.uri ? <a href={a.uri} target="_blank" rel="noreferrer" className="underline">{a.name}</a> : a.name}</span>)}</figcaption>}
                  </figure>
                ))}
              </div>
            )}
            <div className="flex flex-1 flex-col p-4">
              <h3 className="text-[17px] font-semibold leading-snug">{p.name}</h3>
              <p className="mt-1.5 flex gap-2 text-[15px] text-muted"><MapPin size={16} strokeWidth={1.6} className="mt-[3px] shrink-0" />{p.address}</p>
              {p.hours.length > 0 && <details className="mt-1.5 text-[15px] text-muted"><summary className="cursor-pointer font-medium text-ink">Giờ mở cửa</summary><ul className="num mt-1">{p.hours.map((h) => <li key={h}>{h}</li>)}</ul></details>}
              <div className="mt-auto flex flex-wrap gap-2 pt-4">
                {p.mobile && <a href={`https://zalo.me/${p.mobile}`} target="_blank" rel="noreferrer" className={zaloBtn}><MessageCircle size={17} />Zalo</a>}
                {p.phone && <a href={`tel:${p.phone.replace(/\D/g, "")}`} className={cx(btn.ghost, "num")}><Phone size={16} />{p.phone}</a>}
                <a href={p.mapsUri} target="_blank" rel="noreferrer" className={btn.quiet}>Xem trên Google Maps</a>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
