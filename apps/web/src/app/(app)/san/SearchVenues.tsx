"use client";
import { useSearchParams } from "next/navigation";
import { GooglePlaces } from "@/components/app/GooglePlaces";
import { VenueMap } from "@/components/app/VenueMap";
import { VenueCard } from "@/components/VenueCard";
import { useMemo, useState } from "react";
import { LocateFixed, MapPin, Search } from "lucide-react";
import { DEFAULT_LOCATION, DISTRICTS, distanceKm, minPrice, type SportId } from "@/lib/data";
import { findVenues, hasPrice } from "@/lib/venue";
import { published, useStore } from "@/lib/store";
import { Empty, ScreenSkeleton, Segmented, SportPicker, btn, cx, useHydrated } from "@/components/ui";

const HERE = "Chỗ tôi đang đứng";
const RADII = [3, 5, 10, 20, 35];
/** How many venues one page of the list shows. */
const PAGE = 12;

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

  const [shown, setShown] = useState(PAGE);
  const [q, setQ] = useState("");
  const typed = q.trim();
  const allPublished = useMemo(() => published(custom), [custom]);
  const anyPriced = useMemo(() => allPublished.some(hasPrice), [allPublished]);

  const rows = useMemo(() => {
    const some = allPublished.filter((v) => sport === "all" || v.sport === sport);
    // A name or a street is looked up everywhere, not only around the chosen area.
    if (typed) return findVenues(some, typed).map((v) => ({ v, km: distanceKm(loc, v) }));
    return some
      .map((v) => ({ v, km: distanceKm(loc, v) }))
      .filter((r) => r.km <= radius)
      .sort((a, b) => (sort === "cheap" && anyPriced ? (minPrice(a.v) ?? 1e12) - (minPrice(b.v) ?? 1e12) : 0) || a.km - b.km);
  }, [allPublished, sport, loc, radius, sort, anyPriced, typed]);

  const locate = () => {
    if (!navigator.geolocation) return setLocState("denied");
    setLocState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const here = { lat: p.coords.latitude, lng: p.coords.longitude };
        setUserGps(here);
        setLoc({ ...here, label: HERE });
        setLocState("idle");
      },
      () => setLocState("denied"),
      { enableHighAccuracy: true, timeout: 8000 },
    );
  };

  if (!hydrated) return <ScreenSkeleton />;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Tìm sân</h1>
        <Segmented label="Kiểu xem" value={view} onChange={setView} options={[{ value: "list", label: "Danh sách" }, { value: "map", label: "Bản đồ" }]} />
      </div>
      <label className="mb-2 flex h-12 items-center gap-2 rounded-card border border-control bg-surface px-3 focus-within:border-ink sm:max-w-[520px]">
        <Search size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
        <span className="sr-only">Tìm theo tên sân hoặc quận</span>
        <input type="search" value={q} onChange={(e) => { setQ(e.target.value); setShown(PAGE); }} placeholder="Tên sân, quận hoặc tên đường" className="min-w-0 flex-1 bg-transparent text-[16px] !outline-none placeholder:text-faint" />
      </label>
      <div className="mb-5 flex gap-2 sm:max-w-[520px]">
        <label className="flex h-12 min-w-0 flex-1 items-center gap-2 rounded-card border border-control bg-surface px-3">
          <MapPin size={18} strokeWidth={1.6} className="shrink-0 text-muted" />
          <span className="sr-only">Khu vực</span>
          <select
            value={loc.label}
            onChange={(e) => {
              const d = DISTRICTS.find((x) => x.label === e.target.value);
              if (d) { setLoc(d); setShown(PAGE); }
            }}
            className="min-w-0 flex-1 cursor-pointer bg-transparent text-[16px] font-medium text-ink outline-none"
          >
            {loc.label === HERE && <option>{HERE}</option>}
            {DISTRICTS.map((d) => <option key={d.label}>{d.label}</option>)}
          </select>
        </label>
        <button type="button" onClick={locate} className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-card border border-control bg-surface px-3.5 text-[15px] font-medium hover:bg-raised">
          <LocateFixed size={17} /> {locState === "asking" ? "Đang tìm…" : "Gần tôi"}
        </button>
      </div>
      {locState === "denied" && <p className="mb-3 text-[14px] text-warn-ink">Máy chưa cho phép xem vị trí. Bạn chọn khu vực ở trên nhé.</p>}

      <SportPicker all value={sport} onChange={(id) => { setSport(id); setShown(PAGE); }} />

      <p className="mb-3 mt-4 text-[15px] text-muted">
        <b className="font-semibold text-ink">{rows.length} sân</b>{typed ? ` có “${typed}”` : <> trong{" "}
        <select aria-label="Khoảng cách" value={radius} onChange={(e) => setRadius(+e.target.value)} className="h-9 rounded-ctl border border-line bg-surface px-1.5 font-medium text-ink outline-none">
          {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
        </select>
        {" "}quanh {loc.label === HERE ? "bạn" : loc.label}</>}
        {anyPriced && !typed && (
          <>
            {", "}
            <select aria-label="Sắp xếp" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-9 rounded-ctl border border-line bg-surface px-1.5 font-medium text-ink outline-none">
              <option value="near">gần nhất trước</option>
              <option value="cheap">rẻ nhất trước</option>
            </select>
          </>
        )}
      </p>

      {rows.length === 0 ? (
        typed
          ? <Empty title="Chưa có sân này" text="Thử gõ ít chữ hơn, hoặc gõ tên quận." action={<button className="text-accent font-medium" onClick={() => { setQ(""); setSport("all"); }}>Xem mọi sân gần đây</button>} />
          : <Empty title="Chưa có sân phù hợp" text="Thử tìm xa hơn hoặc chọn khu vực khác." action={<button className="text-accent font-medium" onClick={() => { setRadius(35); setSport("all"); }}>Tìm xa hơn, đủ mọi môn</button>} />
      ) : view === "map" ? (
        <VenueMap rows={rows} center={typed ? rows[0].v : loc} radiusKm={typed ? undefined : radius} userGps={userGps} />
      ) : (
        <>
          <ul className="grid gap-x-6 gap-y-9 sm:grid-cols-2 xl:grid-cols-3">
            {rows.slice(0, shown).map(({ v, km }) => (
              <li key={v.slug} className="flex">
                <VenueCard v={v} km={km} className="w-full" />
              </li>
            ))}
          </ul>
          {rows.length > shown && <button type="button" onClick={() => setShown(shown + PAGE)} className={cx(btn.ghost, "mt-5 h-12 w-full")}>Xem thêm sân (còn {rows.length - shown})</button>}
        </>
      )}
      {view === "list" && !typed && <GooglePlaces sport={sport} loc={loc} />}
    </div>
  );
}
