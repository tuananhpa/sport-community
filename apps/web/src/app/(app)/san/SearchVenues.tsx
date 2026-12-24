"use client";
import { useSearchParams } from "next/navigation";
import { GooglePlaces } from "@/components/app/GooglePlaces";
import { VenueMap } from "@/components/app/VenueMap";
import { VenueCard } from "@/components/VenueCard";
import { useMemo, useState } from "react";
import { LocateFixed, MapPin } from "lucide-react";
import { DEFAULT_LOCATION, DISTRICTS, SPORTS, distanceKm, minPrice, type SportId } from "@/lib/data";
import { hasPrice } from "@/lib/venue";
import { published, useStore } from "@/lib/store";
import { Empty, ScreenSkeleton, Segmented, cx, useHydrated } from "@/components/ui";

const RADII = [3, 5, 10, 20, 35];
const CITIES = [
  { label: "TP. Hồ Chí Minh", lat: 10.7835, lng: 106.6868 },
  { label: "Biên Hòa, Đồng Nai", lat: 10.9574, lng: 106.8427 },
  { label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
];

export default function SearchVenues() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const custom = useStore((s) => s.venues);
  const [sport, setSport] = useState<SportId | "all">((params.get("mon") as SportId) || "all");
  const [radius, setRadius] = useState(20);
  const [sort, setSort] = useState<"near" | "cheap">("near");
  const [view, setView] = useState<"list" | "map">(params.get("xem") === "ban-do" ? "map" : "list");
  const [loc, setLoc] = useState(DEFAULT_LOCATION);
  const [userGps, setUserGps] = useState<{ lat: number; lng: number } | null>(null);
  const [locState, setLocState] = useState<"idle" | "asking" | "denied">("idle");

  const allPublished = useMemo(() => published(custom), [custom]);
  const anyPriced = useMemo(() => allPublished.some(hasPrice), [allPublished]);

  const rows = useMemo(() => {
    return allPublished
      .filter((v) => sport === "all" || v.sport === sport)
      .map((v) => ({ v, km: distanceKm(loc, v) }))
      .filter((r) => r.km <= radius)
      .sort((a, b) => (sort === "cheap" && anyPriced ? (minPrice(a.v) ?? 1e12) - (minPrice(b.v) ?? 1e12) : 0) || a.km - b.km);
  }, [allPublished, sport, loc, radius, sort, anyPriced]);

  const locate = () => {
    if (!navigator.geolocation) return setLocState("denied");
    setLocState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        setUserGps(here);
        setLoc({ ...here, label: "Vị trí GPS của bạn" });
        setLocState("idle");
      },
      () => setLocState("denied"),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  if (!hydrated) return <ScreenSkeleton />;

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
        <div>
          <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Tìm sân</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1.5 text-muted">
            <MapPin size={16} strokeWidth={1.6} />
            <label className="sr-only" htmlFor="district">Khu vực</label>
            <select
              id="district"
              value={loc.label}
              onChange={(e) => {
                const d = DISTRICTS.find((x) => x.label === e.target.value);
                if (d) setLoc(d);
              }}
              className="bg-transparent text-ink font-medium outline-none cursor-pointer"
            >
              {loc.label === "Vị trí GPS của bạn" && <option>Vị trí GPS của bạn</option>}
              {DISTRICTS.map((d) => <option key={d.label}>{d.label}</option>)}
            </select>
            <button onClick={locate} className="inline-flex items-center gap-1 text-[15px] text-accent font-medium hover:underline">
              <LocateFixed size={15} /> {locState === "asking" ? "Đang lấy GPS…" : "Gần tôi"}
            </button>
          </div>
          {locState === "denied" && <p className="text-[13px] text-warn-ink mt-1">Chưa bật quyền GPS, đang hiển thị theo khu vực đã chọn.</p>}
        </div>
        <Segmented label="Kiểu xem" value={view} onChange={setView} options={[{ value: "list", label: "Danh sách" }, { value: "map", label: "Bản đồ GPS" }]} />
      </div>

      {/* Quick jump between TP.HCM, Đồng Nai, Hà Nội — horizontal scroll on mobile */}
      <div className="no-scrollbar -mx-4 mb-3 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:flex-wrap sm:px-0">
        {CITIES.map((c) => {
          const on = loc.label === c.label;
          return (
            <button
              key={c.label}
              type="button"
              onClick={() => setLoc(c)}
              className={cx("h-9 shrink-0 whitespace-nowrap rounded-full border px-3.5 text-[14px] font-medium transition", on ? "border-ink bg-ink text-white" : "border-line bg-surface text-muted hover:border-control hover:text-ink")}
            >
              {c.label}
            </button>
          );
        })}
      </div>

      <div className="flex gap-2 overflow-x-auto no-scrollbar -mx-4 px-4 sm:mx-0 sm:px-0 pb-1" role="radiogroup" aria-label="Môn">
        {[{ id: "all" as const, name: "Tất cả", tint: "#ffffff", ink: "#10231a" }, ...SPORTS].map((s) => {
          const on = sport === s.id;
          return (
            <button
              key={s.id}
              role="radio"
              aria-checked={on}
              onClick={() => setSport(s.id)}
              className={cx("h-10 px-4 rounded-full text-[15px] font-medium whitespace-nowrap border transition", on ? "border-ink" : "border-line hover:border-control")}
              style={{ background: on ? s.tint : "#fff", color: on ? s.ink : "#55655b" }}
            >
              {s.name}
            </button>
          );
        })}
      </div>

      <div className={cx("mt-3 gap-2 sm:flex sm:flex-wrap sm:items-center", anyPriced ? "grid grid-cols-2" : "flex flex-wrap items-center")}>
        <label className="flex items-center justify-between gap-2 h-11 px-3 rounded-[12px] bg-surface border border-line text-[14px] sm:text-[15px]">
          <span className="text-muted shrink-0">Bán kính</span>
          <select value={radius} onChange={(e) => setRadius(+e.target.value)} className="bg-transparent font-medium outline-none">
            {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
        </label>
        {anyPriced && (
          <label className="flex items-center justify-between gap-2 h-11 px-3 rounded-[12px] bg-surface border border-line text-[14px] sm:text-[15px]">
            <span className="text-muted shrink-0">Sắp xếp</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="bg-transparent font-medium outline-none">
              <option value="near">Gần nhất</option>
              <option value="cheap">Rẻ nhất</option>
            </select>
          </label>
        )}
      </div>

      <p className="mt-5 mb-3 text-muted text-[15px]">
        {rows.length} sân trong {radius} km quanh <b className="font-semibold text-ink">{loc.label}</b>.
      </p>

      {rows.length === 0 ? (
        <Empty title="Chưa có sân phù hợp" text="Thử tăng bán kính hoặc chọn khu vực khác." action={<button className="text-accent font-medium" onClick={() => { setRadius(35); setSport("all"); }}>Mở rộng bán kính</button>} />
      ) : view === "map" ? (
        <VenueMap rows={rows} center={loc} radiusKm={radius} userGps={userGps} onLocate={locate} />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {rows.map(({ v, km }, i) => (
            <li key={v.slug} className="rise flex" style={{ animationDelay: `${i * 50}ms` }}>
              <VenueCard v={v} km={km} className="w-full" />
            </li>
          ))}
        </ul>
      )}
      {view === "list" && <GooglePlaces sport={sport} loc={loc} />}
    </div>
  );
}
