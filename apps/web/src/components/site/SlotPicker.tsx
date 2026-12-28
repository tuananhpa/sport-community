"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { VENUES } from "@/lib/data";
import { addDays, formatDay, fromISO, todayISO, weekdayShort } from "@/lib/date";
import { dayTypeOf, minToHHMM, rangePrice } from "@/lib/pricing";
import { formatVND } from "@/lib/money";
import { Slide, cx, useHydrated } from "@/components/ui";

// The first venue with prices. Without one there is nothing to demonstrate.
const VENUE = VENUES.find((v) => v.rules.length) ?? VENUES[0];
const START = 17 * 60;
const CELLS = 10; // 17:00 → 22:00 in 30-minute cells
const LENGTHS = [
  { slots: 2, label: "1 giờ" },
  { slots: 3, label: "1,5 giờ" },
  { slots: 4, label: "2 giờ" },
];

// Hidden for now with its section: when it comes back, ask the server which hours are taken.
const isSeedBusy = (_court: string, _date: string, _start: number) => false;

function firstFree(date: string, slots: number) {
  for (let c = 4; c <= CELLS - slots; c++)
    for (const court of VENUE.courts)
      if (Array.from({ length: slots }, (_, i) => isSeedBusy(court.id, date, START + (c + i) * 30)).every((b) => !b)) return { court: court.id, cell: c };
  return null;
}

/** The live thing: a real piece of the booking screen, working on this venue's prices. */
export function SlotPicker() {
  const hydrated = useHydrated();
  const today = hydrated ? todayISO() : "2026-12-12";
  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(today, i)), [today]);
  const [dayIdx, setDayIdx] = useState(0);
  const [slots, setSlots] = useState(3);
  const date = days[dayIdx];
  const [pick, setPick] = useState<{ court: string; cell: number } | null | undefined>(undefined);
  const sel = pick === undefined ? firstFree(date, slots) : pick;

  const busy = (court: string, cell: number) => isSeedBusy(court, date, START + cell * 30);
  const fits = sel && sel.cell + slots <= CELLS && Array.from({ length: slots }, (_, i) => !busy(sel.court, sel.cell + i)).every(Boolean);
  const total = sel && fits ? rangePrice(VENUE.rules, dayTypeOf(fromISO(date)), START + sel.cell * 30, slots) : null;
  const courtName = VENUE.courts.find((c) => c.id === sel?.court)?.name;

  return (
    <div data-ui className="w-[min(620px,calc(100vw-32px))] rounded-card bg-white p-4 text-ink md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <div>
          <p className="text-[17px] font-semibold">{VENUE.name}</p>
          <p className="text-[14px] text-muted">{VENUE.district} · {VENUE.courts.length} sân · giữ chỗ {VENUE.holdMinutes} phút</p>
        </div>
        <p className="num text-[14px] text-muted">{VENUE.rules.length > 0 && `từ ${formatVND(Math.min(...VENUE.rules.map((r) => r.price)))}/giờ`}</p>
      </div>

      <div role="radiogroup" aria-label="Chọn ngày" className="no-scrollbar -mx-4 mt-4 flex gap-1.5 overflow-x-auto px-4 md:mx-0 md:px-0">
        {days.map((d, i) => (
          <button
            key={d}
            role="radio"
            aria-checked={i === dayIdx}
            onClick={() => { setDayIdx(i); setPick(undefined); }}
            className={cx("flex h-14 w-[72px] shrink-0 flex-col items-center justify-center rounded-ctl text-[13px] transition", i === dayIdx ? "bg-ink text-white" : "bg-raised text-muted hover:bg-line")}
          >
            <span className="font-medium">{i === 0 ? "Hôm nay" : weekdayShort(d)}</span>
            <span className="num text-[15px] font-semibold">{fromISO(d).getDate()}/{fromISO(d).getMonth() + 1}</span>
          </button>
        ))}
      </div>

      <div className="mt-4" role="grid" aria-label="Giờ trống buổi tối">
        <div className="grid grid-cols-[56px_repeat(10,1fr)] gap-1 text-[13px] text-muted">
          <span />
          {Array.from({ length: CELLS }, (_, c) => (
            <span key={c} className="num">{c % 2 === 0 ? minToHHMM(START + c * 30) : ""}</span>
          ))}
        </div>
        {VENUE.courts.map((court) => (
          <div key={court.id} role="row" className="mt-1 grid grid-cols-[56px_repeat(10,1fr)] gap-1">
            <span className="self-center text-[13px] font-medium">{court.name}</span>
            {Array.from({ length: CELLS }, (_, c) => {
              const taken = busy(court.id, c);
              const on = !!sel && sel.court === court.id && c >= sel.cell && c < sel.cell + slots;
              return (
                <button
                  key={c}
                  role="gridcell"
                  disabled={taken}
                  aria-selected={on}
                  aria-label={`${court.name} ${minToHHMM(START + c * 30)}${taken ? ", đã có người đặt" : ""}`}
                  onClick={() => setPick({ court: court.id, cell: Math.min(c, CELLS - slots) })}
                  className={cx(
                    "h-10 rounded-[6px] transition-colors duration-150",
                    taken ? "cursor-not-allowed bg-[repeating-linear-gradient(135deg,#e2e8dd_0_4px,#f7f9f5_4px_8px)]" : on ? (fits ? "bg-accent" : "bg-bad-ink") : "bg-accent-pale hover:bg-[#c7e8d3]",
                  )}
                />
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div role="radiogroup" aria-label="Thời lượng" className="relative isolate flex rounded-ctl bg-raised p-1">
          <Slide on={String(slots)} className="-z-10 rounded-ctl bg-white shadow-[0_1px_2px_rgba(16,35,26,.12)]" />
          {LENGTHS.map((l) => (
            <button key={l.slots} role="radio" aria-checked={slots === l.slots} onClick={() => setSlots(l.slots)} className={cx("h-9 rounded-ctl px-3 text-[14px] font-medium transition", slots === l.slots ? "bg-white text-ink shadow-[0_1px_2px_rgba(16,35,26,.12)]" : "text-muted hover:text-ink")}>
              {l.label}
            </button>
          ))}
        </div>
        <p className="text-[13px] text-muted">Ô gạch: đã có người đặt</p>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-card bg-raised p-4 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div aria-live="polite">
          {sel && fits && total ? (
            <>
              <p className="text-[14px] text-muted">{formatDay(date)} · {courtName} · {minToHHMM(START + sel.cell * 30)}–{minToHHMM(START + (sel.cell + slots) * 30)}</p>
              <p className="num text-[22px] font-semibold">{formatVND(total)} <span className="text-[14px] font-normal text-muted">· cọc {VENUE.depositPercent}% {formatVND((total * VENUE.depositPercent) / 100)}</span></p>
            </>
          ) : (
            <p className="text-[15px] font-medium text-bad-ink">Khung này vướng giờ đã đặt, chọn ô khác.</p>
          )}
        </div>
        <Link href={`/san/${VENUE.slug}/`} className="inline-flex h-12 shrink-0 items-center justify-center rounded-ctl bg-ink px-5 font-medium text-white transition hover:bg-night-2">
          Giữ sân
        </Link>
      </div>
    </div>
  );
}
