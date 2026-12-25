"use client";

import Link from "next/link";
import { HOME_PICKS, SPORTS, sportById, type SportId, type Venue } from "@/lib/data";
import { COURTS } from "@/lib/courts";
import { published, useStore } from "@/lib/store";
import { factsLabel, thumb, venueHref } from "@/lib/venue";
import { CourtArt } from "@/components/CourtArt";
import { SportChip, cx } from "@/components/ui";
import { siteBtn } from "./chrome";

const H2 = "text-[clamp(28px,7.6vw,36px)] leading-[1.08] md:text-[42px]";
const WRAP = "mx-auto max-w-[1360px] px-5 md:px-10 xl:px-0";

/* ── One pitch, two halves: the two things to do here ── */
export function HalfWay() {
  const n = published(useStore((s) => s.venues)).length;
  const half = "group relative flex flex-col px-9 md:min-h-[400px] md:justify-center lg:min-h-[460px]";
  const title = "font-display whitespace-nowrap text-[clamp(40px,12vw,54px)] font-extrabold leading-[1] md:text-[clamp(42px,5vw,80px)]";
  const go = "mt-3 inline-block self-start border-b-2 border-current pb-0.5 text-[17px] font-semibold md:mt-5 md:text-[19px]";
  return (
    <section id="bat-dau" aria-label="Tìm sân hoặc tìm kèo" className="relative isolate grid overflow-hidden md:grid-cols-2">
      <Link href="/san/" className={cx(half, "min-h-[290px] bg-[repeating-linear-gradient(90deg,#1c7446_0_72px,#1a6d41_72px_144px)] pt-10 text-white md:pl-14 md:pr-[104px] md:pt-0 lg:pl-20 lg:pr-[150px]")}>
        <b className={title}>Tìm sân</b>
        <span className="mt-3 max-w-[30ch] text-[17px] leading-snug lg:text-[20px]">{n > 0 ? `${n} sân` : "Sân"} có ảnh, địa chỉ và giờ mở cửa. Ưng sân nào thì gọi thẳng cho sân.</span>
        <span className={go}>Xem các sân</span>
      </Link>
      <Link href="/keo/" className={cx(half, "min-h-[310px] justify-end bg-bib pb-10 text-[#2a0d00] md:pb-0 md:pl-[116px] md:pr-14 lg:pl-[170px]")}>
        <b className={title}>Tìm kèo</b>
        <span className="mt-3 max-w-[30ch] text-[17px] leading-snug lg:text-[20px]">Kèo là trận đang rủ thêm người. Thấy trận hợp thì vào chơi cùng.</span>
        <span className={go}>Xem kèo thiếu người</span>
      </Link>
      {/* The chalk: touch lines, half-way line, centre circle and spot. */}
      <span aria-hidden="true" className="pointer-events-none absolute inset-4 border-[3px] border-white/90 md:inset-7" />
      <span aria-hidden="true" className="pointer-events-none absolute inset-x-4 top-[290px] h-[3px] -translate-y-1/2 bg-white/90 md:inset-x-auto md:inset-y-7 md:left-1/2 md:top-7 md:h-auto md:w-[3px] md:-translate-x-1/2 md:translate-y-0" />
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[290px] size-[104px] -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white/90 md:top-1/2 md:size-[170px] lg:size-[240px]" />
      <span aria-hidden="true" className="pointer-events-none absolute left-1/2 top-[290px] size-3 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white md:top-1/2 md:size-4" />
    </section>
  );
}

/* ── Seven courts drawn to one scale ── */
export function CourtsToScale() {
  const venues = published(useStore((s) => s.venues));
  const count = (id: SportId) => venues.filter((v) => v.sport === id).length;
  const bySize = [...SPORTS].sort((a, b) => COURTS[b.id].len - COURTS[a.id].len);
  return (
    <section aria-labelledby="mon-h" className={cx(WRAP, "pb-4 pt-14 md:pt-24")}>
      <h2 id="mon-h" className={H2}>Bạn chơi môn gì?</h2>
      <p className="mt-3 max-w-[52ch] text-[17px] text-moss">Bảy sân vẽ cùng một tỉ lệ: một sân bóng đá mini dài bằng gần 15 bàn bóng bàn xếp nối nhau.</p>
      <ul className="mt-6 [--m:clamp(3.8px,1.15vw,6px)] max-lg:divide-y max-lg:divide-night/15 max-lg:border-y max-lg:border-night/15 lg:mt-10 lg:flex lg:items-end lg:justify-between lg:gap-4 lg:[--m:clamp(4.8px,0.48vw,7.2px)]">
        {bySize.map((s) => {
          const c = COURTS[s.id];
          return (
            <li key={s.id}>
              <Link href={`/san/?mon=${s.id}`} className="group flex min-h-14 items-center justify-between gap-4 py-2.5 lg:flex-col-reverse lg:items-start lg:justify-start lg:gap-3 lg:py-0">
                <span>
                  <b className="block whitespace-nowrap text-[18px] font-semibold leading-tight underline-offset-4 group-hover:underline lg:text-[17px]">{s.name}</b>
                  <span className="num text-[15px] text-moss">{count(s.id)} sân</span>
                </span>
                <span className="block" style={{ width: `calc(${c.len + 2 * c.margin} * var(--m))`, aspectRatio: `${c.len + 2 * c.margin} / ${c.wid + 2 * c.margin}` }}>
                  <CourtArt sport={s.id} className="size-full" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/* ── Real venues: one large, three beside it ── */

export function VenueLoop() {
  const venues = published(useStore((s) => s.venues));
  if (!venues.length) return null;
  // A pick that was hidden or removed is replaced by the next venue on the list.
  const picks = HOME_PICKS.map((slug) => venues.find((v) => v.slug === slug)).filter((v): v is NonNullable<typeof v> => !!v);
  const [first, ...rest] = [...picks, ...venues.filter((v) => !picks.includes(v))].slice(0, 4);
  return (
    <section id="san" aria-labelledby="san-h" className={cx(WRAP, "pt-14 md:pt-24")}>
      <h2 id="san-h" className={H2}>Xem sân trước khi đi</h2>
      <div className="mt-6 grid gap-8 md:mt-10 lg:grid-cols-12">
        <Link href={venueHref(first)} className="group block lg:col-span-7">
          <img src={first.photos[0]} alt={`Ảnh ${first.name}`} width={1200} height={800} loading="lazy" className="aspect-[3/2] w-full rounded-card bg-line object-cover" />
          <span className="mt-3 block"><SportChip id={first.sport} size="md" /></span>
          <b className="mt-1 block text-[24px] font-semibold leading-tight underline-offset-4 group-hover:underline md:text-[28px]">{first.name}</b>
          <span className="num mt-1 block text-[17px] text-moss">{first.address}<span className="block">{factsLabel(first)}</span></span>
        </Link>
        <ul className="flex flex-col divide-y divide-night/15 border-y border-night/15 lg:col-span-5 lg:border-t-0">
          {rest.map((v) => (
            <li key={v.slug} className="flex-1">
              <Link href={venueHref(v)} className="group flex gap-4 py-4 lg:py-5">
                <img src={thumb(v.photos[0])} alt={`Ảnh ${v.name}`} width={320} height={240} loading="lazy" className="h-[92px] w-[122px] shrink-0 rounded-card bg-line object-cover md:h-[126px] md:w-[168px]" />
                <span className="min-w-0">
                  <span className="text-[14px] font-medium text-moss">{sportById(v.sport).name}</span>
                  <b className="block text-[18px] font-semibold leading-snug underline-offset-4 group-hover:underline md:text-[20px]">{v.name}</b>
                  <span className="num mt-0.5 block text-[15px] text-moss">{v.address}<span className="block">{factsLabel(v)}</span></span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link href="/san/" className={`${siteBtn} bg-night text-white hover:bg-night-2`}>Xem cả {venues.length} sân</Link>
        <Link href="/san/?xem=ban-do" className="text-[17px] font-semibold underline underline-offset-4">Xem trên bản đồ</Link>
      </div>
    </section>
  );
}
