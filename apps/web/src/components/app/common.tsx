"use client";
import Link from "next/link";
import { Plus } from "lucide-react";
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
    // From the edge they line up across the court; from the middle they go to either side.
    const step = p.y < 0.35 ? k : p.y > 0.65 ? -k : (k % 2 ? -1 : 1) * Math.ceil(k / 2);
    const y = back ? Math.min(0.92, Math.max(0.08, p.y + step * 0.4)) : p.y + (p.y < 0.5 ? 0.05 : -0.05) * k;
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
          <Plus size={big ? 20 : 14} strokeWidth={3} className="relative" aria-hidden="true" />
          {big && <span className="absolute top-full mt-1 whitespace-nowrap rounded-[6px] bg-night/80 px-1.5 py-0.5 text-[11px] font-medium leading-tight text-white">{positionOf(m.sport, g)!.name}</span>}
        </span>
      ))}
    </div>
  );
}

/** Reads like a line on a fixture list: when, where, who is missing. */
export function MatchCard({ m }: { m: Match }) {
  const going = m.members.filter((x) => x.status === "going");
  const wait = m.members.filter((x) => x.status === "waitlist").length;
  const full = going.length >= m.max;
  const left = m.max - going.length;
  const myId = useStore((s) => s.me?.id);
  const mine = useStore((s) => s.me?.skills?.[m.sport]);
  const gaps = openNeeds(m);
  const fit = !full && !m.cancelled && !m.members.some((x) => x.userId === myId && x.status === "going") ? bestNeed(m.sport, gaps, mine) : null;
  return (
    <Link href={matchHref(m)} className="group flex flex-col">
      <LineupCourt m={m} />
      <div className="mt-3 flex items-baseline justify-between gap-3">
        <p className="num font-display text-[24px] font-extrabold leading-none">{minToHHMM(m.start)}</p>
        <SportChip id={m.sport} />
      </div>
      <p className="num mt-1.5 text-[15px] text-muted">{relativeDay(m.date)}, chơi tới {minToHHMM(m.start + m.duration)}</p>
      <h3 className="mt-1 text-[18px] font-semibold leading-snug underline-offset-4 group-hover:underline">{placeOf(m)}</h3>
      <p className="num mt-1.5 text-[15px]">
        {m.cancelled ? <span className="font-semibold text-bad-ink">Đã hủy</span> : full ? <span className="text-muted">Đủ {m.max} người{wait ? `, ${wait} người chờ` : ""}</span> : (
          <span className="font-semibold text-bib-ink">
            Thiếu {left} người{gaps.length > 0 && `, cần ${gaps.map((g) => `${g.count > 1 ? `${g.count} ` : ""}${positionOf(m.sport, g.pos)!.name.toLowerCase()}`).join(", ")}`}
            {fit && fit.score >= 50 && <span className="block font-normal text-accent">Hợp với bạn ở {positionOf(m.sport, fit.pos)!.name.toLowerCase()}</span>}
          </span>
        )}
      </p>
      <p className="mt-1 text-[15px] text-muted">{m.level} · {m.fee ? `${formatVND(m.fee)}/người` : "Chưa ghi phí"}</p>
    </Link>
  );
}
