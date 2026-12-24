import Link from "next/link";
import { Clock, MapPin, MessageCircle, Navigation, Phone } from "lucide-react";
import { minPrice, sportById, type Venue } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { courtsLabel, hasContact, hasPrice, hasZalo, hoursLabel, telHref, thumb, venueHref, zaloHref } from "@/lib/venue";
import { directionsHref } from "@/components/app/GoogleMap";
import { SportChip, cx } from "@/components/ui";

export const zaloBtn = "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-4 rounded-ctl bg-[#0a5fd6] text-white font-medium transition hover:bg-[#084fb4] active:scale-[.98]";

export function VenueCard({ v, km, className }: { v: Venue; km?: number; className?: string }) {
  const price = minPrice(v);
  return (
    <article className={cx("group relative flex flex-col overflow-hidden rounded-card border border-line bg-surface text-ink transition hover:border-control", className)}>
      <div className="relative aspect-[4/3] overflow-hidden bg-line">
        <img src={thumb(v.photos[0])} alt={`Ảnh ${v.name}`} width={640} height={480} loading="lazy" className="size-full object-cover transition duration-500 group-hover:scale-[1.03]" />
        <span className="absolute left-3 top-3"><SportChip id={v.sport} /></span>
        {v.photos.length > 1 && <span className="num absolute bottom-3 right-3 rounded-full bg-ink/80 px-2.5 py-1 text-[13px] text-white">{v.photos.length} ảnh</span>}
      </div>
      <div className="flex flex-1 flex-col p-4">
        <h3 className="text-[18px] font-semibold leading-snug">
          <Link href={venueHref(v)} className="after:absolute after:inset-0">{v.name}</Link>
        </h3>
        <ul className="mt-2 space-y-1.5 text-[15px] text-muted">
          <li className="flex gap-2">
            <MapPin size={16} strokeWidth={1.6} className="mt-[3px] shrink-0" />
            <span>{v.address}{km !== undefined && <span className="num whitespace-nowrap"> · {km.toFixed(1).replace(".", ",")} km</span>}</span>
          </li>
          <li className="num flex gap-2"><Clock size={16} strokeWidth={1.6} className="mt-[3px] shrink-0" />{hoursLabel(v)} · {courtsLabel(v)}</li>
        </ul>
        <div className="mt-auto pt-4">
          {hasPrice(v) ? (
            <div className="relative z-10 flex items-center justify-between gap-2 border-t border-line pt-3">
              <p className="num text-[15px]"><span className="text-muted">Từ </span><span className="text-[19px] font-semibold">{formatVND(price!)}</span><span className="text-muted">/giờ</span></p>
              <a href={directionsHref(v)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-1 rounded-ctl border border-control px-2.5 text-[13px] font-medium hover:bg-raised">
                <Navigation size={14} />Maps
              </a>
            </div>
          ) : (
            <div className="relative z-10 border-t border-line pt-3">
              <p className="text-[14px] font-bold text-ink">
                {hasContact(v) ? "Chưa có giá — liên hệ chủ sân" : "Chưa có giá và số liên hệ"}
              </p>
              <div className="mt-2 flex flex-wrap gap-2">
                {!hasContact(v) ? (
                  <Link href={`/lien-he/?san=${v.slug}`} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-ctl border border-control px-3 text-[14px] font-medium transition hover:bg-raised">
                    <MessageCircle size={16} />Hỏi admin
                  </Link>
                ) : (
                  <>
                    {hasZalo(v) && <a href={zaloHref(v)} target="_blank" rel="noreferrer" className={cx(zaloBtn, "h-10 flex-1 text-[14px]")} aria-label={`Nhắn Zalo cho ${v.name}`}><MessageCircle size={16} />Zalo</a>}
                    <a href={telHref(v)} className="num inline-flex h-10 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-ctl border border-control px-3 text-[14px] font-medium transition hover:bg-raised"><Phone size={15} />{formatPhone(v.phone || v.zalo || "")}</a>
                  </>
                )}
                <a href={directionsHref(v)} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-ctl border border-control px-3 text-[14px] font-medium transition hover:bg-raised" aria-label={`Mở bản đồ ${v.name}`}>
                  <Navigation size={15} />Maps
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export const venueSummary = (v: Venue) => `${sportById(v.sport).name} tại ${v.address}. Mở cửa ${hoursLabel(v)}, ${courtsLabel(v)}. ${hasPrice(v) ? `Giá từ ${formatVND(minPrice(v)!)}/giờ.` : ""}`;
