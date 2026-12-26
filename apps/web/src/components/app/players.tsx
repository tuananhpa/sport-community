"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import { BadgeCheck, Check, Phone, Plus, ShieldAlert } from "lucide-react";
import { CourtArt } from "@/components/CourtArt";
import { Avatar, btn, card, cx } from "@/components/ui";
import { COURTS, courtAspect } from "@/lib/courts";
import { LEVELS, type Person, type SportId } from "@/lib/data";
import { formatPhone } from "@/lib/phone";
import { MAX_STRENGTHS, SKILLS, positionOf, strengthNames, strengthsFor, type SportProfile } from "@/lib/skills";
import { useStore } from "@/lib/store";

const spot = (sport: SportId, x: number, y: number) => {
  const c = COURTS[sport];
  return { left: `${((c.margin + x * c.len) / (c.len + 2 * c.margin)) * 100}%`, top: `${((c.margin + y * c.wid) / (c.wid + 2 * c.margin)) * 100}%` };
};

/**
 * The court as the control: every position is a button standing where that player stands.
 * `count` shows how many are missing there; orange always means "someone is needed".
 */
export function PositionCourt({ sport, active, onPick, count, label, className }: { sport: SportId; active: (id: string) => boolean; onPick?: (id: string) => void; count?: (id: string) => number; label: string; className?: string }) {
  return (
    <div role="group" aria-label={label} className={cx("relative w-full overflow-hidden rounded-card", className)} style={{ aspectRatio: courtAspect(sport) }}>
      <CourtArt sport={sport} className="absolute inset-0 [&>svg]:h-full [&>svg]:w-full" />
      {SKILLS[sport].positions.map((p) => {
        const on = active(p.id);
        const n = count?.(p.id) ?? 0;
        const C = onPick ? "button" : "span";
        return (
          <C
            key={p.id}
            {...(onPick ? { type: "button" as const, onClick: () => onPick(p.id), "aria-pressed": on, "aria-label": count ? `${p.name}${n ? `, thiếu ${n}` : ""}` : p.name } : {})}
            style={spot(sport, p.x, p.y)}
            className="group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1 p-1 outline-none"
          >
            <span className={cx("grid size-10 place-items-center rounded-full text-[13px] font-bold ring-2 transition duration-200 group-active:scale-90 group-focus-visible:ring-4 sm:size-12", on ? "bg-bib text-[#2a0d00] ring-white" : "bg-night/70 text-white ring-white/70 group-hover:bg-night")}>
              {n > 0 ? n : on ? <Check size={18} strokeWidth={3} /> : <Plus size={18} strokeWidth={2.4} />}
            </span>
            <span className="whitespace-nowrap rounded-[6px] bg-night/80 px-1.5 py-0.5 text-[11px] font-medium leading-tight text-white sm:text-[12px]">{p.name}</span>
          </C>
        );
      })}
    </div>
  );
}

/** Strengths to pick from, the ones this position needs first. Past the limit the rest wait until one is dropped. */
export function StrengthPicker({ sport, pos, value, onChange, dark }: { sport: SportId; pos?: string; value: string[]; onChange: (v: string[]) => void; dark?: boolean }) {
  const w = positionOf(sport, pos ?? "")?.weights ?? {};
  const all = strengthsFor(sport, pos);
  const full = value.length >= MAX_STRENGTHS;
  const Chip = ({ id, name }: { id: string; name: string }) => {
    const on = value.includes(id);
    return (
      <button type="button" aria-pressed={on} disabled={!on && full} onClick={() => onChange(on ? value.filter((x) => x !== id) : [...value, id])}
        className={cx("inline-flex min-h-11 items-center gap-1.5 rounded-full border-[1.5px] px-4 text-[15px] font-medium transition active:scale-[.97] disabled:opacity-40", on ? "border-bib bg-bib text-[#2a0d00]" : dark ? "border-white/35 text-white hover:border-white" : "border-control bg-surface hover:border-ink")}>
        {on && <Check size={16} strokeWidth={2.6} />}{name}
      </button>
    );
  };
  const useful = pos ? all.filter((s) => w[s.skill]) : all;
  const rest = pos ? all.filter((s) => !w[s.skill]) : [];
  return (
    <div role="group" aria-label="Điểm mạnh">
      {pos && <p className={cx("mb-2 text-[14px]", dark ? "text-white/80" : "text-muted")}>{positionOf(sport, pos)!.name} hay cần</p>}
      <div className="flex flex-wrap gap-2">{useful.map((s) => <Chip key={s.id} {...s} />)}</div>
      {rest.length > 0 && <><p className={cx("mb-2 mt-4 text-[14px]", dark ? "text-white/80" : "text-muted")}>Kỹ năng khác</p><div className="flex flex-wrap gap-2">{rest.map((s) => <Chip key={s.id} {...s} />)}</div></>}
    </div>
  );
}

/** The shape of a player. The outline moves as ratings change. */
export function Radar({ sport, ratings, size = 220, labels = true, color = "#ff6a2b" }: { sport: SportId; ratings: Record<string, number>; size?: number; labels?: boolean; color?: string }) {
  const sk = SKILLS[sport].skills;
  const at = (i: number, r: number) => {
    const a = (i / sk.length) * Math.PI * 2 - Math.PI / 2;
    return [Math.cos(a) * r, Math.sin(a) * r] as const;
  };
  const path = (r: (i: number) => number) => `M${sk.map((_, i) => at(i, r(i)).map((v) => v.toFixed(1)).join(" ")).join("L")}Z`;
  const pad = labels ? 66 : 4;
  return (
    <svg viewBox={`${-100 - pad} ${-100 - (labels ? 18 : 4)} ${200 + pad * 2} ${200 + (labels ? 36 : 8)}`} style={{ width: size, maxWidth: "100%" }} role="img" aria-label={`Mạnh nhất: ${[...sk].sort((a, b) => (ratings[b.id] ?? 1) - (ratings[a.id] ?? 1)).slice(0, 2).map((s) => s.name.toLowerCase()).join(", ")}`}>
      {[20, 40, 60, 80, 100].map((r) => <path key={r} d={path(() => r)} fill="none" stroke="currentColor" strokeOpacity={r === 100 ? 0.35 : 0.14} />)}
      <motion.path initial={false} animate={{ d: path((i) => (ratings[sk[i].id] ?? 1) * 20) }} transition={{ type: "spring", stiffness: 260, damping: 26 }} fill={color} fillOpacity={0.32} stroke={color} strokeWidth={3} strokeLinejoin="round" />
      {labels && sk.map((s, i) => {
        const [x, y] = at(i, 112);
        return <text key={s.id} x={x} y={y + 4} textAnchor={Math.abs(x) < 12 ? "middle" : x > 0 ? "start" : "end"} fontSize={12} fill="currentColor">{s.name}</text>;
      })}
    </svg>
  );
}

export function Verified({ on, short }: { on: boolean; short?: boolean }) {
  return on ? (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-accent"><BadgeCheck size={15} />{short ? "Đã xác thực" : "Số điện thoại đã xác thực"}</span>
  ) : (
    <span className="inline-flex items-center gap-1 whitespace-nowrap text-[13px] font-medium text-bib-ink"><ShieldAlert size={15} />Chưa xác thực số</span>
  );
}

/** Someone who could fill a position: who, how well they fit it and why. */
export function PlayerRow({ person, sport, pos, score, action, i = 0 }: { person: Person; sport: SportId; pos: string; score: number; action?: React.ReactNode; i?: number }) {
  const prof = person.skills[sport] as SportProfile;
  const good = strengthNames(sport, prof.strengths);
  const areaText = person.areas?.length ? person.areas.join(", ") : person.area;
  return (
    <motion.li layout="position" transition={{ type: "spring", stiffness: 420, damping: 38 }} className="flex items-start gap-3 py-3.5">
      <Avatar id={person.id} size={44} />
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-semibold"><span className="truncate">{person.name}</span>{person.verified && <BadgeCheck size={16} className="shrink-0 text-accent" aria-label="Đã xác thực" />}</p>
        <p className="text-[14px] text-muted">{[prof.level !== undefined && LEVELS[prof.level], prof.positions.map((x) => positionOf(sport, x)?.name).filter(Boolean).join(", "), areaText].filter(Boolean).join(" · ")}</p>
        {person.bio && <p className="mt-1 text-[15px] [overflow-wrap:anywhere]">{person.bio}</p>}
        {person.phone && (
          <a href={`tel:${person.phone}`} className="num mt-1 inline-flex items-center gap-1 text-[13px] font-medium text-accent hover:underline">
            <Phone size={13} />{formatPhone(person.phone)}
          </a>
        )}
        {good.length > 0 && <ul className="mt-1.5 flex flex-wrap gap-1">{good.map((g) => <li key={g} className="rounded-full bg-raised px-2.5 py-0.5 text-[13px]">{g}</li>)}</ul>}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {action}
      </div>
    </motion.li>
  );
}

/** Once the site can send codes, joining or hosting needs a number that answered one. */
export function RequireVerified({ children, what }: { children: React.ReactNode; what: string }) {
  const me = useStore((s) => s.me);
  const path = usePathname();
  if (!me?.mustVerify) return <>{children}</>;
  return (
    <div className={cx(card, "max-w-[560px] p-6")}>
      <h1 className="font-display text-[24px] font-extrabold leading-tight">Xác thực số trước khi {what}</h1>
      <p className="mt-2 text-muted">Ai trong kèo cũng dùng số điện thoại thật. Mất chừng một phút, và số của bạn không hiện cho người khác.</p>
      <Link href={`/dang-nhap/?next=${encodeURIComponent(path)}`} className={cx(btn.primary, "mt-4")}>Xác thực số của tôi</Link>
    </div>
  );
}

export const InviteButton = ({ state, onClick }: { state: "free" | "sent" | "in" | "no"; onClick: () => void }) => (
  <button type="button" disabled={state !== "free"} onClick={onClick} className={cx("inline-flex h-10 shrink-0 items-center gap-1 rounded-ctl px-3 text-[14px] font-medium transition active:scale-95", state === "free" ? "bg-ink text-white hover:bg-night-2" : "bg-raised text-muted")}>
    {state === "free" ? <><Plus size={15} />Mời</> : { sent: "Đã mời", in: "Đã vào", no: "Bận" }[state]}
  </button>
);
