"use client";
import Link from "next/link";
import { useState } from "react";
import { Navigation } from "lucide-react";
import { minPrice, sportById, type Venue } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { thumb, venueHref } from "@/lib/venue";
import { OsmVenuesMap, directionsHref } from "./OsmMap";
import { cx } from "@/components/ui";

/** All filtered venues plotted simultaneously on OpenStreetMap with GPS & radius ring. */
export function VenueMap({
  rows,
  center,
  radiusKm,
  userGps,
  onLocate,
}: {
  rows: { v: Venue; km: number }[];
  center?: { lat: number; lng: number };
  radiusKm?: number;
  userGps?: { lat: number; lng: number } | null;
  onLocate?: () => void;
}) {
  const [slug, setSlug] = useState("");
  const now = (rows.find((r) => r.v.slug === slug) ?? rows[0])?.v;
  const mapCenter = center ?? (now ? { lat: now.lat, lng: now.lng } : { lat: 10.7835, lng: 106.6868 });

  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[360px_1fr]">
      <OsmVenuesMap
        rows={rows}
        activeSlug={slug || undefined}
        onPick={setSlug}
        center={mapCenter}
        radiusKm={radiusKm}
        userGps={userGps}
        onLocate={onLocate}
        className="h-[50dvh] lg:order-2 lg:h-[640px]"
      />
      <ul className="space-y-2 lg:max-h-[640px] lg:overflow-y-auto lg:pr-1" aria-label="Chọn sân để xem trên bản đồ">
        {rows.map(({ v, km }) => {
          const on = now?.slug === v.slug;
          const price = minPrice(v);
          return (
            <li key={v.slug} className={cx("flex items-center gap-2.5 rounded-inner border bg-surface p-2.5 transition", on ? "border-ink" : "border-line hover:border-control")}>
              <button type="button" aria-pressed={on} onClick={() => setSlug(v.slug)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                <img src={thumb(v.photos[0])} alt="" width={64} height={64} loading="lazy" className="size-16 shrink-0 rounded-[10px] bg-line object-cover" />
                <span className="min-w-0">
                  <span className="block truncate font-semibold leading-snug">{v.name}</span>
                  <span className="block text-[13px] text-muted">{sportById(v.sport).name} · {km.toFixed(1).replace(".", ",")} km</span>
                  <span className={cx("num block text-[13px]", price ? "" : "font-bold text-ink")}>
                    {price ? `Từ ${formatVND(price)}/giờ` : v.phone || v.zalo ? "Chưa có giá" : "Chưa có giá & SĐT"}
                  </span>
                </span>
              </button>
              <div className="flex shrink-0 flex-col items-end gap-1">
                <Link href={venueHref(v)} className="rounded-ctl px-2 py-1 text-[14px] font-semibold text-accent hover:underline">Xem sân</Link>
                <a href={directionsHref(v)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 px-2 py-1 text-[12px] font-medium text-muted hover:text-ink"><Navigation size={12} />Chỉ đường</a>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
