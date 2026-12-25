import Link from "next/link";
import { Phone } from "lucide-react";
import { minPrice, sportById, type Venue } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { factsLabel, hasContact, hasPrice, hasZalo, telHref, thumb, venueHref, zaloHref } from "@/lib/venue";
import { SportChip, cx } from "@/components/ui";

export const zaloBtn = "inline-flex items-center justify-center gap-2 whitespace-nowrap h-11 px-4 rounded-ctl bg-[#0a5fd6] text-white font-medium transition hover:bg-[#084fb4] active:scale-[.98]";

const quiet = "inline-flex h-11 items-center gap-2 whitespace-nowrap rounded-ctl border border-control px-3.5 text-[15px] font-medium transition hover:bg-raised";

/** A photo with its facts underneath. Touching anything but the two buttons opens the venue. */
export function VenueCard({ v, km, className }: { v: Venue; km?: number; className?: string }) {
  const price = minPrice(v);
  return (
    <article className={cx("group relative flex flex-col text-ink", className)}>
      <img src={thumb(v.photos[0])} alt={`Ảnh ${v.name}`} width={640} height={427} loading="lazy" className="aspect-[3/2] w-full rounded-card bg-line object-cover" />
      <div className="mt-3 flex items-center justify-between gap-3 text-[14px]">
        <SportChip id={v.sport} />
        {km !== undefined && <span className="num text-muted">cách {km.toFixed(1).replace(".", ",")} km</span>}
      </div>
      <h3 className="mt-1.5 text-[19px] font-semibold leading-snug underline-offset-4 group-hover:underline">
        <Link href={venueHref(v)} className="after:absolute after:inset-0">{v.name}</Link>
      </h3>
      <p className="mt-1 text-[15px] text-muted">{v.address}</p>
      <p className="num mt-1 text-[15px] text-muted">{factsLabel(v)}</p>
      <p className="num mb-3 mt-1 text-[15px] font-bold">{hasPrice(v) ? `Từ ${formatVND(price!)}/giờ` : hasContact(v) ? "Chưa có giá, hỏi thẳng sân" : "Chưa có giá và số điện thoại"}</p>
      <div className="relative z-10 mt-auto flex flex-wrap gap-2 self-start">
        {hasContact(v) ? (
          <>
            <a href={telHref(v)} className={cx(quiet, "num")}><Phone size={16} />{formatPhone(v.phone || v.zalo || "")}</a>
            {hasZalo(v) && <a href={zaloHref(v)} target="_blank" rel="noreferrer" className={cx(quiet, "text-[#0a5fd6]")} aria-label={`Nhắn Zalo cho ${v.name}`}>Nhắn Zalo</a>}
          </>
        ) : <Link href={`/lien-he/?san=${v.slug}`} className={quiet}>Hỏi admin</Link>}
      </div>
    </article>
  );
}

export const venueSummary = (v: Venue) => `${sportById(v.sport).name} tại ${v.address}. ${factsLabel(v)}. ${hasPrice(v) ? `Giá từ ${formatVND(minPrice(v)!)}/giờ.` : ""}`;
