"use client";
import Link from "next/link";
import { CourtArt } from "@/components/CourtArt";
import { COURTS, courtAspect } from "@/lib/courts";
import { bestNeed, openNeeds, positionOf } from "@/lib/skills";
import { usePathname } from "next/navigation";
import { venueBySlug, sportById } from "@/lib/data";
import { relativeDay } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { useStore, type Match } from "@/lib/store";
import { Avatar, Empty, Pill, ScreenSkeleton, SportChip, btn, card, cx, useHydrated } from "@/components/ui";

export const loginHref = (next: string) => `/dang-nhap/?next=${encodeURIComponent(next)}`;

/** Wraps screens that need an account; shows the login prompt instead of an empty screen. */
export function RequireLogin({ children, what }: { children: React.ReactNode; what: string }) {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const path = usePathname();
  if (!hydrated) return <ScreenSkeleton />;
  if (!me) return <Empty title={`Đăng nhập để ${what}`} text="Chỉ cần số điện thoại, mất chừng một phút." action={<Link className={btn.primary} href={loginHref(path + location.search)}>Đăng nhập hoặc tạo tài khoản</Link>} />;
  return <>{children}</>;
}

export const matchHref = (m: { id: string }) => `/keo/xem/?id=${m.id}`;
export const placeOf = (m: Match, venues = useStore.getState().venues) => (m.venueSlug ? venueBySlug(m.venueSlug, venues)?.name : m.place) ?? "Chưa chọn sân";

/** The line-up on the sport's own court: people who are in, and orange gaps where someone is needed. */
export function LineupCourt({ m, className, big }: { m: Match; className?: string; big?: boolean }) {
  const c = COURTS[m.sport];
  const going = m.members.filter((x) => x.status === "going" && x.pos);
  const seen: Record<string, number> = {};
  const at = (pos: string) => {
    const p = positionOf(m.sport, pos)!;
    const k = (seen[pos] = (seen[pos] ?? 0) + 1) - 1;
    // A second person in the same position stands beside it at the back, or a step behind it further up.
    const back = p.x < 0.3;
    const x = back ? p.x : Math.max(0.05, p.x - k * 0.16);
    const y = back ? Math.min(0.92, Math.max(0.08, p.y + (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 0.32)) : p.y + (p.y < 0.5 ? 0.05 : -0.05) * k;
    return { left: `${((c.margin + x * c.len) / (c.len + 2 * c.margin)) * 100}%`, top: `${((c.margin + y * c.wid) / (c.wid + 2 * c.margin)) * 100}%` };
  };
  const gaps = openNeeds(m).flatMap((n) => Array.from({ length: n.count }, () => n.pos));
  return (
    <div className={cx("relative overflow-hidden", className)} style={{ aspectRatio: courtAspect(m.sport) }} role="img" aria-label={gaps.length ? `Còn thiếu: ${gaps.map((g) => positionOf(m.sport, g)!.name).join(", ")}` : "Sơ đồ người chơi"}>
      <CourtArt sport={m.sport} className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" />
      {going.filter((x) => positionOf(m.sport, x.pos!)).map((x) => (
        <span key={x.userId} className="absolute -translate-x-1/2 -translate-y-1/2" style={at(x.pos!)}><Avatar id={x.userId} size={big ? 38 : 26} ring /></span>
      ))}
      {gaps.map((g, i) => (
        <span key={g + i} style={at(g)} className={cx("absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-bib font-bold text-[#2a0d00] ring-2 ring-white", big ? "size-11 text-[13px]" : "size-7 text-[10px]")}>
          {!m.cancelled && <span aria-hidden="true" className="absolute inset-0 rounded-full bg-bib [animation:need_2.2s_ease-out_infinite]" style={{ animationDelay: `${i * 350}ms` }} />}
          <span className="relative">{positionOf(m.sport, g)!.short}</span>
        </span>
      ))}
    </div>
  );
}

export function MatchCard({ m, i = 0 }: { m: Match; i?: number }) {
  const going = m.members.filter((x) => x.status === "going");
  const wait = m.members.filter((x) => x.status === "waitlist").length;
  const full = going.length >= m.max;
  const left = m.max - going.length;
  const mine = useStore((s) => s.me?.skills?.[m.sport]);
  const gaps = openNeeds(m);
  const fit = !full && !m.cancelled ? bestNeed(m.sport, gaps, mine) : null;
  return (
    <Link href={matchHref(m)} className={cx(card, "rise flex flex-col overflow-hidden p-4 transition hover:border-control hover:shadow-[0_14px_30px_-18px_rgba(16,35,26,.45)]")} style={{ animationDelay: `${i * 50}ms` }}>
      <LineupCourt m={m} className="-mx-4 -mt-4 mb-4" />
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[14px] text-muted num">{relativeDay(m.date)} · {minToHHMM(m.start)}–{minToHHMM(m.start + m.duration)}</p>
          <h3 className="font-semibold text-[17px] leading-snug mt-0.5 truncate">{placeOf(m)}</h3>
        </div>
        <SportChip id={m.sport} />
      </div>
      <div className="mt-3 flex items-center gap-1" aria-label={`${going.length} trên ${m.max} người`}>
        {Array.from({ length: m.max }, (_, k) => (
          <span key={k} className={cx("h-2 flex-1 rounded-full", k < going.length ? "" : "bg-line")} style={k < going.length ? { background: sportById(m.sport).ink } : undefined} />
        ))}
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex -space-x-2">
          {going.slice(0, 5).map((g) => <Avatar key={g.userId} id={g.userId} size={28} ring />)}
        </div>
        <p className="text-[14px] num text-right">
          {m.cancelled ? <Pill tone="bad">Đã hủy</Pill> : full ? <span className="text-muted">Đủ người{wait ? ` · ${wait} chờ` : ""}</span> : <span className="font-medium text-accent">Thiếu {left} người</span>}
        </p>
      </div>
      {gaps.length > 0 && !full && !m.cancelled && (
        <p className="mt-3 rounded-[10px] bg-bib-pale px-3 py-2 text-[14px] font-medium text-bib-ink">
          Cần {gaps.map((g) => `${g.count > 1 ? `${g.count} ` : ""}${positionOf(m.sport, g.pos)!.name.toLowerCase()}`).join(", ")}
          {fit && fit.score >= 50 && <span className="block font-normal">Hợp với bạn ở {positionOf(m.sport, fit.pos)!.name.toLowerCase()}</span>}
        </p>
      )}
      <p className="mt-auto pt-3 text-[14px] text-muted">{m.level} · {m.fee ? `${formatVND(m.fee)}/người` : "Chưa ghi phí"}</p>
    </Link>
  );
}
