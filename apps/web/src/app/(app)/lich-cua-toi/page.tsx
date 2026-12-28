"use client";
import { useShallow } from "zustand/react/shallow";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Clock, MapPin, MessagesSquare, Navigation, Phone, UserCheck } from "lucide-react";
import { SPORTS, sportById, venueBySlug } from "@/lib/data";
import { formatDay, toISO, todayISO } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { minToHHMM } from "@/lib/pricing";
import { positionOf } from "@/lib/skills";
import { useMyId, useStore, type Booking, type Match } from "@/lib/store";
import { STATUS } from "@/components/app/BookingDetail";
import { RequireLogin, matchHref, placeOf } from "@/components/app/common";
import { directionsHref } from "@/components/app/GoogleMap";
import { Pill, Slide, SportChip, Title, btn, card, cx, useNow } from "@/components/ui";

const WEEKDAYS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];
const START_HOUR = 5; // 05:00
const END_HOUR = 23; // 23:00
const HOUR_PX = 56;
const HOURS = Array.from({ length: END_HOUR - START_HOUR }, (_, i) => START_HOUR + i);

type CalEvent =
  | { kind: "match"; id: string; date: string; start: number; end: number; match: Match; myPos?: string; myStatus: string; isHost: boolean }
  | { kind: "booking"; id: string; date: string; start: number; end: number; booking: Booking };

function parseISO(iso: string) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

function mondayOf(iso: string) {
  const d = parseISO(iso);
  const off = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - off);
}

function weekDays(monday: Date) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    return { iso: toISO(d), day: d.getDate(), month: d.getMonth() + 1, label: WEEKDAYS[i] };
  });
}

function monthGrid(year: number, month: number) {
  const first = new Date(year, month, 1);
  const startOffset = (first.getDay() + 6) % 7;
  const gridStart = new Date(year, month, 1 - startOffset);
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i);
    return { iso: toISO(d), day: d.getDate(), inMonth: d.getMonth() === month };
  });
}

/** Assign horizontal columns for overlapping events on the same day so none hide another. */
function layoutDayEvents(list: CalEvent[]) {
  const sorted = [...list].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: { ev: CalEvent; col: number; cols: number }[] = [];
  let cluster: { ev: CalEvent; col: number }[] = [];
  let clusterEnd = -1;
  let colEnds: number[] = [];

  const flush = () => {
    const cols = Math.max(1, colEnds.length);
    for (const item of cluster) placed.push({ ...item, cols });
    cluster = [];
    colEnds = [];
  };

  for (const ev of sorted) {
    if (cluster.length && ev.start >= clusterEnd) flush();
    let col = colEnds.findIndex((end) => end <= ev.start);
    if (col === -1) {
      col = colEnds.length;
      colEnds.push(ev.end);
    } else {
      colEnds[col] = ev.end;
    }
    clusterEnd = Math.max(clusterEnd, ev.end);
    cluster.push({ ev, col });
  }
  if (cluster.length) flush();
  return placed;
}

function eventPalette(ev: CalEvent) {
  if (ev.kind === "booking") {
    return { bg: "#0f2f23", border: "#ff6a2b", text: "#ffffff", sub: "rgba(255,255,255,0.8)", tag: "Đặt sân" };
  }
  if (ev.myStatus === "waitlist") {
    return { bg: "#fff2d6", border: "#9a5b00", text: "#5c3600", sub: "#7a4b00", tag: "Hàng chờ" };
  }
  const sp = sportById(ev.match.sport);
  return { bg: sp.tint, border: sp.ink, text: sp.ink, sub: sp.ink, tag: ev.isHost ? "Chủ kèo" : sp.name };
}

function Calendar() {
  const ME = useMyId();
  const bookings = useStore(useShallow((s) => s.bookings.filter((b) => b.userId === ME && b.status !== "cancelled")));
  const matches = useStore(useShallow((s) => s.matches.filter((m) => !m.cancelled && m.members.some((x) => x.userId === ME && x.status !== "declined"))));
  const custom = useStore((s) => s.venues);
  const nowMs = useNow(60_000);

  const today = todayISO();
  const [view, setView] = useState<"week" | "month">("week");
  const [weekMonday, setWeekMonday] = useState<Date>(() => mondayOf(today));
  const [cursor, setCursor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<string>(today);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const detailRef = useRef<HTMLElement>(null);

  const events = useMemo<CalEvent[]>(() => {
    const out: CalEvent[] = [];
    for (const m of matches) {
      const meRow = m.members.find((x) => x.userId === ME);
      out.push({
        kind: "match",
        id: `m:${m.id}`,
        date: m.date,
        start: m.start,
        end: m.start + m.duration,
        match: m,
        myPos: meRow?.pos ? positionOf(m.sport, meRow.pos)?.name : undefined,
        myStatus: meRow?.status ?? "going",
        isHost: m.hostId === ME,
      });
    }
    for (const b of bookings) {
      out.push({
        kind: "booking",
        id: `b:${b.id}`,
        date: b.date,
        start: b.start,
        end: b.start + b.slots * 30,
        booking: b,
      });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date) || a.start - b.start);
  }, [matches, bookings, ME]);

  const byDate = useMemo(() => {
    const map = new Map<string, CalEvent[]>();
    for (const ev of events) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [events]);

  const days = useMemo(() => weekDays(weekMonday), [weekMonday]);
  const cells = useMemo(() => monthGrid(cursor.y, cursor.m), [cursor]);
  const dayEvents = byDate.get(selectedDay) ?? [];
  const activeEvent = dayEvents.find((e) => e.id === selectedEventId) ?? dayEvents[0] ?? null;

  // Opens at the first event of the week, or 07:00, and on a phone with today as the first column.
  useEffect(() => {
    if (view !== "week" || !gridRef.current) return;
    const weekEvs = days.flatMap((d) => byDate.get(d.iso) ?? []);
    const earliest = weekEvs.length ? Math.min(...weekEvs.map((e) => e.start)) : 7 * 60;
    const focusMin = Math.max(START_HOUR * 60, Math.min(earliest - 60, 16 * 60));
    gridRef.current.scrollTop = Math.max(0, ((focusMin - START_HOUR * 60) / 60) * HOUR_PX);
    const at = Math.max(0, days.findIndex((d) => d.iso === today));
    gridRef.current.scrollLeft = (at * (gridRef.current.scrollWidth - 58)) / 7;
  }, [view, days, byDate, today]);

  const shift = (delta: number) => {
    if (view === "week") {
      const next = new Date(weekMonday.getFullYear(), weekMonday.getMonth(), weekMonday.getDate() + delta * 7);
      setWeekMonday(next);
      setCursor({ y: next.getFullYear(), m: next.getMonth() });
    } else {
      const d = new Date(cursor.y, cursor.m + delta, 1);
      setCursor({ y: d.getFullYear(), m: d.getMonth() });
      setWeekMonday(mondayOf(toISO(d)));
    }
  };

  const jumpToday = () => {
    const d = new Date();
    setWeekMonday(mondayOf(today));
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setSelectedDay(today);
    setSelectedEventId((byDate.get(today) ?? [])[0]?.id ?? null);
  };

  const selectEvent = (iso: string, evId: string | null) => {
    setSelectedDay(iso);
    setSelectedEventId(evId);
    if (typeof window !== "undefined" && window.innerWidth < 1280) {
      detailRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  };

  // Current time indicator line (Vietnam UTC+7)
  const vnNow = new Date(nowMs + 7 * 3_600_000);
  const nowMinutes = vnNow.getUTCHours() * 60 + vnNow.getUTCMinutes();
  const showNowLine = nowMinutes >= START_HOUR * 60 && nowMinutes <= END_HOUR * 60;
  const nowTop = ((nowMinutes - START_HOUR * 60) / 60) * HOUR_PX;

  const weekTitle = `${days[0].day}/${days[0].month} – ${days[6].day}/${days[6].month}/${weekMonday.getFullYear()}`;

  return (
    <div>
      <Title
        action={
          <div className="flex items-center gap-2">
            <Link href="/keo/" className={cx(btn.primary, "h-10 px-3.5 text-[14px] sm:h-11 sm:px-5 sm:text-[15px]")}>Tìm kèo</Link>
            <Link href="/san/" className={cx(btn.ghost, "h-10 px-3.5 text-[14px] sm:h-11 sm:px-4 sm:text-[15px]")}>Đặt sân</Link>
          </div>
        }
      >
        Lịch của tôi
      </Title>

      {/* Color legend — horizontal scroll on mobile */}
      <div className="no-scrollbar -mx-4 mb-4 flex items-center gap-1.5 overflow-x-auto px-4 text-[13px] sm:mx-0 sm:flex-wrap sm:gap-2 sm:px-0">
        {SPORTS.map((s) => (
          <span key={s.id} className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 font-medium" style={{ background: s.tint, color: s.ink }}>
            <i className="size-2 rounded-full" style={{ background: s.ink }} />
            {s.name}
          </span>
        ))}
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-night px-2.5 py-1 font-medium text-white">
          <i className="size-2 rounded-full bg-bib" />
          Đặt sân
        </span>
        <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full bg-warn-bg px-2.5 py-1 font-medium text-warn-ink">
          <i className="size-2 rounded-full bg-warn-ink" />
          Hàng chờ
        </span>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1fr_330px] items-start">
        {/* Main expanded calendar sheet */}
        <section className={cx(card, "overflow-hidden")} aria-label={view === "week" ? "Lịch tuần theo giờ" : "Lịch tháng"}>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3 sm:px-5">
            <div className="flex items-center gap-2.5">
              <CalendarDays size={20} className="text-accent shrink-0" />
              <h2 className="font-display text-[18px] sm:text-[20px] font-extrabold">
                {view === "week" ? weekTitle : `Tháng ${cursor.m + 1} / ${cursor.y}`}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <div className="relative isolate inline-flex rounded-ctl border border-control bg-raised p-0.5 text-[13px] font-medium" role="tablist" aria-label="Chế độ xem lịch">
                <Slide on={view} className="-z-10 rounded-ctl bg-surface shadow-sm" />
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "week"}
                  onClick={() => setView("week")}
                  className={cx("h-8 rounded-ctl px-3 transition", view === "week" ? "bg-surface text-ink shadow-sm font-semibold" : "text-muted hover:text-ink")}
                >
                  Tuần
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={view === "month"}
                  onClick={() => setView("month")}
                  className={cx("h-8 rounded-ctl px-3 transition", view === "month" ? "bg-surface text-ink shadow-sm font-semibold" : "text-muted hover:text-ink")}
                >
                  Tháng
                </button>
              </div>
              <button type="button" onClick={jumpToday} className="h-9 rounded-ctl border border-control px-3 text-[13px] sm:text-[14px] font-medium hover:bg-raised">
                Hôm nay
              </button>
              <button type="button" onClick={() => shift(-1)} aria-label={view === "week" ? "Tuần trước" : "Tháng trước"} className="grid size-9 place-items-center rounded-ctl border border-control hover:bg-raised">
                <ChevronLeft size={18} />
              </button>
              <button type="button" onClick={() => shift(1)} aria-label={view === "week" ? "Tuần sau" : "Tháng sau"} className="grid size-9 place-items-center rounded-ctl border border-control hover:bg-raised">
                <ChevronRight size={18} />
              </button>
            </div>
          </div>

          {view === "week" ? (
            <div ref={gridRef} className="max-h-[680px] overflow-auto">
              <div className="min-w-[680px]">
                {/* Sticky 7-day header */}
                <div className="sticky top-0 z-20 grid grid-cols-[58px_repeat(7,minmax(0,1fr))] border-b border-line bg-surface">
                  <div className="sticky left-0 z-10 border-r border-line bg-surface py-2.5 text-center text-[11px] font-medium text-faint">Giờ</div>
                  {days.map((d) => {
                    const isToday = d.iso === today;
                    const isSel = d.iso === selectedDay;
                    const count = (byDate.get(d.iso) ?? []).length;
                    return (
                      <button
                        key={d.iso}
                        type="button"
                        onClick={() => selectEvent(d.iso, (byDate.get(d.iso) ?? [])[0]?.id ?? null)}
                        className={cx(
                          "flex flex-col items-center justify-center gap-0.5 border-r border-line last:border-r-0 py-2 transition hover:bg-raised/70",
                          isSel && "bg-accent-pale/45",
                        )}
                      >
                        <span className={cx("text-[12px] font-semibold", isToday ? "text-accent" : "text-muted")}>{d.label}</span>
                        <span className={cx("num inline-grid size-7 place-items-center rounded-full text-[14px] font-bold", isToday ? "bg-bib text-[#2a0d00]" : "text-ink")}>
                          {d.day}
                        </span>
                        {count > 0 && <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>

                {/* Vertical hourly body */}
                <div className="relative grid grid-cols-[58px_repeat(7,minmax(0,1fr))]" style={{ height: HOURS.length * HOUR_PX }}>
                  {/* Left vertical hours axis */}
                  <div className="sticky left-0 z-10 border-r border-line bg-surface">
                    {HOURS.map((hr) => (
                      <div key={hr} style={{ height: HOUR_PX }} className="relative border-b border-line/60 pr-2 text-right">
                        <span className="num relative -top-2 text-[11px] font-medium text-muted">
                          {String(hr).padStart(2, "0")}:00
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* 7 day columns */}
                  {days.map((d) => {
                    const isToday = d.iso === today;
                    const isSel = d.iso === selectedDay;
                    const laid = layoutDayEvents(byDate.get(d.iso) ?? []);
                    return (
                      <div
                        key={d.iso}
                        onClick={() => selectEvent(d.iso, (byDate.get(d.iso) ?? [])[0]?.id ?? null)}
                        className={cx(
                          "relative border-r border-line last:border-r-0 cursor-pointer",
                          isToday && "bg-accent-pale/20",
                          isSel && !isToday && "bg-raised/45",
                        )}
                      >
                        {/* Horizontal hour & half-hour gridlines */}
                        {HOURS.map((hr) => (
                          <div key={hr} style={{ height: HOUR_PX }} className="border-b border-line/60">
                            <div className="h-1/2 border-b border-dashed border-line/35" />
                          </div>
                        ))}

                        {/* Live current time line on today */}
                        {isToday && showNowLine && (
                          <div style={{ top: nowTop }} className="pointer-events-none absolute inset-x-0 z-10 flex items-center">
                            <span className="-ml-1 size-2 rounded-full bg-bib" />
                            <span className="h-[2px] flex-1 bg-bib" />
                          </div>
                        )}

                        {/* Positioned color-coded event blocks */}
                        {laid.map(({ ev, col, cols }) => {
                          const startClamped = Math.max(START_HOUR * 60, Math.min(END_HOUR * 60 - 30, ev.start));
                          const endClamped = Math.max(startClamped + 30, Math.min(END_HOUR * 60, ev.end));
                          const top = ((startClamped - START_HOUR * 60) / 60) * HOUR_PX;
                          const height = Math.max(38, ((endClamped - startClamped) / 60) * HOUR_PX - 2);
                          const pal = eventPalette(ev);
                          const title = ev.kind === "match" ? placeOf(ev.match, custom) : (venueBySlug(ev.booking.venueSlug, custom)?.name ?? "Đặt sân");
                          const sub = ev.kind === "match" ? sportById(ev.match.sport).name : "Đặt sân";
                          const isActive = activeEvent?.id === ev.id;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => { e.stopPropagation(); selectEvent(d.iso, ev.id); }}
                              style={{
                                top: top + 1,
                                height,
                                left: `calc(${(col / cols) * 100}% + 3px)`,
                                width: `calc(${(1 / cols) * 100}% - 6px)`,
                                background: pal.bg,
                                color: pal.text,
                                borderLeft: `4px solid ${pal.border}`,
                              }}
                              className={cx(
                                "absolute z-[5] flex flex-col overflow-hidden rounded-ctl px-2 py-1 text-left shadow-sm transition hover:brightness-95",
                                isActive && "ring-2 ring-ink shadow-md z-[8]",
                              )}
                            >
                              <span className="num text-[11px] font-bold leading-tight">
                                {minToHHMM(ev.start)}–{minToHHMM(ev.end)}
                              </span>
                              <span className="mt-0.5 truncate text-[12px] font-semibold leading-tight">{sub}</span>
                              {height >= 58 && (
                                <span className="truncate text-[11px] opacity-85 leading-tight">{title}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-7 border-b border-line bg-raised text-center text-[13px] font-semibold text-muted">
                {WEEKDAYS.map((w) => (
                  <div key={w} className="py-2">{w}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 divide-x divide-y divide-line">
                {cells.map((c) => {
                  const list = byDate.get(c.iso) ?? [];
                  const isToday = c.iso === today;
                  const isSelected = c.iso === selectedDay;
                  return (
                    <div
                      key={c.iso}
                      role="button"
                      tabIndex={0}
                      onClick={() => selectEvent(c.iso, list[0]?.id ?? null)}
                      onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); selectEvent(c.iso, list[0]?.id ?? null); } }}
                      className={cx(
                        "min-h-[60px] sm:min-h-[96px] p-1 sm:p-1.5 text-left transition cursor-pointer outline-none",
                        !c.inMonth && "bg-raised/60 text-faint",
                        isSelected && "bg-accent-pale/45 ring-2 ring-inset ring-accent",
                      )}
                    >
                      <div className="flex items-center justify-center sm:justify-between">
                        <span className={cx("num inline-grid size-7 place-items-center rounded-full text-[13px] font-semibold", isToday && "bg-bib text-[#2a0d00]")}>
                          {c.day}
                        </span>
                      </div>
                      {list.length > 0 && (
                        <div className="mt-1 flex items-center justify-center gap-1 sm:hidden" aria-hidden="true">
                          {list.slice(0, 3).map((ev) => {
                            const pal = eventPalette(ev);
                            return <i key={ev.id} className="size-2 rounded-full" style={{ background: pal.border }} />;
                          })}
                        </div>
                      )}
                      <div className="mt-1 hidden space-y-1 sm:block">
                        {list.slice(0, 3).map((ev) => {
                          const pal = eventPalette(ev);
                          const label = ev.kind === "booking" ? "Sân" : sportById(ev.match.sport).name;
                          return (
                            <button
                              key={ev.id}
                              type="button"
                              onClick={(e) => { e.stopPropagation(); selectEvent(c.iso, ev.id); }}
                              style={{ background: pal.bg, color: pal.text, borderLeft: `3px solid ${pal.border}` }}
                              className="block w-full truncate rounded-[6px] px-1.5 py-0.5 text-left text-[11px] font-semibold"
                            >
                              <span className="num">{minToHHMM(ev.start)}</span> · {label}
                            </button>
                          );
                        })}
                        {list.length > 3 && <p className="text-[11px] text-muted px-1">+{list.length - 3} nữa</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </section>

        {/* Selected day / match detail panel */}
        <aside ref={detailRef} className="space-y-3" aria-label="Chi tiết lịch đã chọn">
          <div className={cx(card, "p-5")}>
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-[20px] font-extrabold">{formatDay(selectedDay)}</h2>
              <span className="text-[13px] text-muted num">{dayEvents.length} lịch</span>
            </div>

            {dayEvents.length === 0 ? (
              <div className="mt-4 rounded-inner bg-raised p-4 text-center">
                <p className="text-[15px] text-muted">Ngày này chưa có kèo hay lịch đặt sân.</p>
                <div className="mt-3 flex justify-center gap-2">
                  <Link href="/keo/" className={cx(btn.primary, "h-10 px-4 text-[14px]")}>Tìm kèo</Link>
                  <Link href="/san/" className={cx(btn.ghost, "h-10 px-4 text-[14px]")}>Tìm sân</Link>
                </div>
              </div>
            ) : (
              <div className="mt-3 space-y-3">
                {dayEvents.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {dayEvents.map((ev) => (
                      <button
                        key={ev.id}
                        type="button"
                        onClick={() => setSelectedEventId(ev.id)}
                        className={cx("rounded-full border px-3 py-1 text-[13px] font-medium transition", activeEvent?.id === ev.id ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-control")}
                      >
                        <span className="num">{minToHHMM(ev.start)}</span> · {ev.kind === "match" ? sportById(ev.match.sport).name : "Đặt sân"}
                      </button>
                    ))}
                  </div>
                )}

                {activeEvent?.kind === "match" && (() => {
                  const m = activeEvent.match;
                  const v = m.venueSlug ? venueBySlug(m.venueSlug, custom) : undefined;
                  return (
                    <div className="rounded-card border border-line bg-raised/60 p-4 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <SportChip id={m.sport} size="md" />
                        <Pill tone={activeEvent.myStatus === "waitlist" ? "warn" : "ok"}>
                          {activeEvent.myStatus === "waitlist" ? "Hàng chờ" : activeEvent.isHost ? "Chủ kèo" : "Đã tham gia"}
                        </Pill>
                      </div>
                      <div>
                        <h3 className="text-[19px] font-bold leading-snug">{placeOf(m, custom)}</h3>
                        {v && <p className="mt-1 flex items-start gap-1.5 text-[14px] text-muted"><MapPin size={15} className="mt-0.5 shrink-0" />{v.address}</p>}
                      </div>
                      <div className="space-y-1.5 text-[14px]">
                        <p className="num flex items-center gap-2"><Clock size={15} className="text-muted" /><b>{minToHHMM(m.start)}–{minToHHMM(m.start + m.duration)}</b> · {m.level}</p>
                        <p className="flex items-center gap-2">
                          <UserCheck size={15} className="text-accent" />
                          <span>Vị trí của bạn: <b className="font-semibold text-ink">{activeEvent.myPos ?? (activeEvent.isHost ? "Chủ kèo" : "Chưa chọn vị trí")}</b></span>
                        </p>
                        {!activeEvent.isHost && m.hostPhone && (
                          <p className="flex items-center gap-2">
                            <Phone size={15} className="text-muted" />
                            <span>Chủ kèo: <a href={`tel:${m.hostPhone.replace(/\D/g, "")}`} className="num font-semibold text-accent">{formatPhone(m.hostPhone)}</a></span>
                          </p>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2 pt-1">
                        <Link href={matchHref(m)} className={cx(btn.primary, "flex-1 h-10 text-[14px]")}>Xem kèo</Link>
                        <Link href={`/nhom/xem/?id=${m.chatId}`} prefetch={false} className={cx(btn.ghost, "h-10 px-3 text-[14px]")}><MessagesSquare size={15} />Nhóm chat</Link>
                        {v && <a href={directionsHref(v)} target="_blank" rel="noreferrer" className={cx(btn.ghost, "h-10 px-3 text-[14px]")}><Navigation size={15} />Chỉ đường</a>}
                      </div>
                    </div>
                  );
                })()}

                {activeEvent?.kind === "booking" && (() => {
                  const b = activeEvent.booking;
                  const v = venueBySlug(b.venueSlug, custom);
                  const st = b.status === "held" && b.expiresAt < Date.now() ? "expired" : b.status;
                  return (
                    <div className="rounded-card border border-line bg-raised/60 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded-full bg-night px-3 py-1 text-[13px] font-medium text-white">Đặt sân</span>
                        <Pill tone={STATUS[st].tone}>{STATUS[st].label}</Pill>
                      </div>
                      <div>
                        <h3 className="text-[19px] font-bold leading-snug">{v?.name ?? "Sân thể thao"}</h3>
                        {v && <p className="mt-1 flex items-start gap-1.5 text-[14px] text-muted"><MapPin size={15} className="mt-0.5 shrink-0" />{v.address}</p>}
                      </div>
                      <p className="num text-[14px]"><b>{minToHHMM(b.start)}–{minToHHMM(b.start + b.slots * 30)}</b> · {formatVND(b.total)}</p>
                      <div className="flex gap-2">
                        <Link href={`/dat-san/?id=${b.id}`} className={cx(btn.primary, "flex-1 h-10 text-[14px]")}>Chi tiết đặt sân</Link>
                        {v && <a href={directionsHref(v)} target="_blank" rel="noreferrer" className={cx(btn.ghost, "h-10 px-3 text-[14px]")}><Navigation size={15} />Chỉ đường</a>}
                      </div>
                    </div>
                  );
                })()}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="xem lịch của bạn"><Calendar /></RequireLogin>;
}
