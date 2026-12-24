"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { ArrowRight, IdCard, Plus, UserSearch } from "lucide-react";
import { LEVELS, SPORTS, sportById, type SportId } from "@/lib/data";
import { nowMinutes, relativeDay, todayISO } from "@/lib/date";
import { minToHHMM } from "@/lib/pricing";
import { bestNeed, openNeeds, positionOf } from "@/lib/skills";
import { useStore, type Invite, type Match } from "@/lib/store";
import { MatchCard, loginHref, matchHref, placeOf } from "@/components/app/common";
import { Avatar, Empty, ScreenSkeleton, SportChip, Title, btn, card, cx, personOf, useHydrated, useToast } from "@/components/ui";

type Tab = "mo" | "moi" | "toi";
const upcoming = (m: Match) => !m.cancelled && (m.date > todayISO() || (m.date === todayISO() && m.start + m.duration > nowMinutes()));

function Games() {
  const router = useRouter();
  const params = useSearchParams();
  const hydrated = useHydrated();
  const matches = useStore((s) => s.matches);
  const invites = useStore((s) => s.invites);
  const me = useStore((s) => s.me);
  const wish = params.get("mon") as SportId | null;
  const [tab, setTab] = useState<Tab>(params.get("tab") === "moi" ? "moi" : params.get("tab") === "toi" ? "toi" : "mo");
  const [sport, setSport] = useState<SportId | "all">(SPORTS.some((s) => s.id === wish) ? wish! : "all");
  const [level, setLevel] = useState<string>("all");
  const [open, setOpen] = useState(false);
  const skills = me?.skills;
  const rated = !!skills && Object.keys(skills).length > 0;
  const [sort, setSort] = useState<"fit" | "time">("fit");
  const byTime = (a: Match, b: Match) => (a.date + String(a.start).padStart(4, "0")).localeCompare(b.date + String(b.start).padStart(4, "0"));

  const rows = useMemo(
    () =>
      matches
        .filter((m) => m.visibility === "public" && upcoming(m) && (sport === "all" || m.sport === sport) && (level === "all" || m.level === level))
        .map((m) => ({ m, left: m.max - m.members.filter((x) => x.status === "going").length }))
        .filter((r) => !open || r.left > 0)
        .map((r) => ({ ...r, fit: r.left > 0 ? (bestNeed(r.m.sport, openNeeds(r.m), skills?.[r.m.sport])?.score ?? -1) : -2 }))
        .sort((a, b) => (sort === "fit" && rated ? b.fit - a.fit : 0) || byTime(a.m, b.m)),
    [matches, sport, level, open, skills, rated, sort],
  );
  const mine = useMemo(() => matches.filter((m) => upcoming(m) && m.members.some((x) => x.userId === me?.id && x.status !== "declined")).sort(byTime), [matches, me?.id]);
  const waiting = useMemo(() => invites.filter((i) => i.status === "sent" && matches.some((m) => m.id === i.matchId && upcoming(m))), [invites, matches]);
  if (!hydrated) return <ScreenSkeleton />;

  const tabs: { id: Tab; label: string; n: number }[] = [
    { id: "mo", label: "Đang tuyển", n: rows.length },
    { id: "moi", label: "Lời mời", n: waiting.length },
    { id: "toi", label: "Kèo của tôi", n: mine.length },
  ];
  return (
    <div>
      <Title sub="Vào kèo đang thiếu người, hoặc mở kèo rồi mời người hợp vị trí.">Tuyển kèo</Title>
      <div className="no-scrollbar -mx-4 flex gap-2.5 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-3 sm:gap-3 sm:overflow-visible sm:px-0">
        {([
          ["/keo/tao/", Plus, "Mở kèo", "Chọn sân, giờ và vị trí còn thiếu", true],
          ["/nguoi-choi/", UserSearch, "Tìm người chơi", "Xem ai hợp vị trí rồi gửi lời mời", false],
          ["/tu-danh-gia/", IdCard, rated ? "Hồ sơ cá nhân" : "Tạo hồ sơ cá nhân", rated ? "Sửa vị trí, khu vực, điểm mạnh" : "Chọn vị trí và điểm mạnh của bạn", !rated],
        ] as const).map(([href, Icon, title, text]) => (
          <Link key={href} href={href} className={cx("group flex w-[76vw] max-w-[290px] shrink-0 items-center gap-3 rounded-[16px] p-3.5 transition sm:w-auto sm:max-w-none sm:gap-3.5 sm:p-4", href === "/keo/tao/" ? "bg-bib text-[#2a0d00] hover:bg-[#ff8450]" : "border border-line bg-surface hover:border-control")}>
            <span className={cx("grid size-12 shrink-0 place-items-center rounded-[12px]", href === "/keo/tao/" ? "bg-[#2a0d00] text-bib" : "bg-night text-white")}><Icon size={23} /></span>
            <span className="min-w-0 flex-1"><b className="block text-[17px] font-semibold">{title}</b><span className={cx("block text-[14px]", href === "/keo/tao/" ? "" : "text-muted")}>{text}</span></span>
            <ArrowRight size={18} className="shrink-0 transition group-hover:translate-x-0.5" />
          </Link>
        ))}
      </div>

      <div role="tablist" aria-label="Kèo" className="no-scrollbar -mx-4 mt-5 flex gap-5 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:mt-7 sm:gap-6 sm:px-0">
        {tabs.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={cx("-mb-px flex h-12 shrink-0 items-center gap-2 whitespace-nowrap border-b-[3px] text-[15px] sm:text-[16px] font-medium transition-colors", tab === t.id ? "border-bib" : "border-transparent text-muted hover:text-ink")}>
            {t.label}<span className={cx("num grid h-6 min-w-6 place-items-center rounded-full px-1.5 text-[13px]", t.id === "moi" && t.n ? "bg-bib font-bold text-[#2a0d00]" : "bg-line/70")}>{t.n}</span>
          </button>
        ))}
      </div>

      {tab === "mo" && (
        <>
          <div className="no-scrollbar -mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="radiogroup" aria-label="Môn">
            {[{ id: "all" as const, name: "Tất cả" }, ...SPORTS].map((s) => (
              <button key={s.id} role="radio" aria-checked={sport === s.id} onClick={() => setSport(s.id)} className={cx("h-10 whitespace-nowrap rounded-full px-4 text-[15px] font-medium transition", sport === s.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>{s.name}</button>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <label className="flex h-11 items-center gap-2 rounded-[12px] border border-line bg-surface px-3 text-[15px]">
              <span className="text-muted">Trình độ</span>
              <select value={level} onChange={(e) => setLevel(e.target.value)} className="bg-transparent font-medium outline-none">
                <option value="all">Mọi trình độ</option>
                {LEVELS.map((l) => <option key={l}>{l}</option>)}
              </select>
            </label>
            <label className="flex h-11 cursor-pointer items-center gap-2 rounded-[12px] border border-line bg-surface px-3 text-[15px]">
              <input type="checkbox" checked={open} onChange={(e) => setOpen(e.target.checked)} className="size-4 accent-[#1e7a4a]" />Còn chỗ
            </label>
            {rated && (
              <label className="flex h-11 items-center gap-2 rounded-[12px] border border-line bg-surface px-3 text-[15px]">
                <span className="text-muted">Xếp theo</span>
                <select value={sort} onChange={(e) => setSort(e.target.value as "fit" | "time")} className="bg-transparent font-medium outline-none">
                  <option value="fit">Hợp với tôi</option>
                  <option value="time">Sắp diễn ra</option>
                </select>
              </label>
            )}
          </div>
          <div className="mt-5">
            {rows.length === 0 ? (
              <Empty title={sport === "all" ? "Chưa có kèo nào đang tuyển" : `Chưa có kèo ${sportById(sport).name.toLowerCase()} nào đang tuyển`} text="Bạn mở kèo đầu tiên đi: chọn giờ, chọn vị trí còn thiếu, rồi mời người chơi hoặc gửi link cho bạn bè." action={<Link href={`/keo/tao/${sport === "all" ? "" : `?mon=${sport}`}`} className={btn.primary}><Plus size={18} />Mở kèo</Link>} />
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{rows.map(({ m }, i) => <MatchCard key={m.id} m={m} i={i} />)}</div>
            )}
          </div>
        </>
      )}
      {tab === "moi" && (
        <div className="mt-5">
          {!me ? <Empty title="Đăng nhập để xem lời mời" action={<button className={btn.primary} onClick={() => router.push(loginHref("/keo/?tab=moi"))}>Đăng nhập</button>} />
            : waiting.length ? <ul className="grid gap-4 lg:grid-cols-2">{waiting.map((i) => <InviteCard key={i.id} i={i} />)}</ul>
              : <Empty title="Chưa có lời mời" text={rated ? "Hồ sơ của bạn đang hiện cho chủ kèo. Trong lúc chờ, bạn tự vào một kèo đang tuyển cũng được." : "Làm hồ sơ chơi để chủ kèo tìm thấy và mời bạn."} action={rated ? <button className={btn.primary} onClick={() => setTab("mo")}>Xem kèo đang tuyển</button> : <Link href="/tu-danh-gia/" className={btn.primary}>Làm hồ sơ chơi</Link>} />}
        </div>
      )}
      {tab === "toi" && (
        <div className="mt-5">
          {mine.length ? <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{mine.map((m, i) => <MatchCard key={m.id} m={m} i={i} />)}</div>
            : <Empty title="Bạn chưa có kèo sắp tới" text="Mở kèo mới hoặc vào một kèo đang thiếu người." action={<div className="flex flex-wrap justify-center gap-2"><Link href="/keo/tao/" className={btn.primary}><Plus size={18} />Mở kèo</Link><button className={btn.ghost} onClick={() => setTab("mo")}>Xem kèo đang tuyển</button></div>} />}
        </div>
      )}
    </div>
  );
}

function InviteCard({ i }: { i: Invite }) {
  const m = useStore((s) => s.matches.find((x) => x.id === i.matchId))!;
  const act = useStore((s) => s.act);
  const router = useRouter();
  const toast = useToast((s) => s.show);
  const [busy, setBusy] = useState(false);
  const answer = async (yes: boolean) => {
    setBusy(true);
    const r = await act("answer", { id: i.id, yes });
    setBusy(false);
    if (!r.ok) return;
    toast(!yes ? "Đã báo chủ kèo là bạn bận" : r.status === "waitlist" ? "Kèo vừa đủ người, bạn đang ở hàng chờ" : "Bạn đã vào kèo");
    if (yes) router.push(matchHref(m));
  };
  return (
    <li className={cx(card, "p-5")}>
      <div className="flex items-start gap-3">
        <Avatar id={i.fromId} size={44} />
        <div className="min-w-0 flex-1">
          <p><b className="font-semibold">{personOf(i.fromId).name}</b> mời bạn{i.pos ? <> chơi <b className="font-semibold">{positionOf(m.sport, i.pos)?.name.toLowerCase()}</b></> : " vào kèo"}</p>
          <Link href={matchHref(m)} className="mt-1 block font-display text-[20px] font-extrabold leading-tight hover:underline">{placeOf(m)}</Link>
          <p className="num mt-1 text-muted">{relativeDay(m.date)}, {minToHHMM(m.start)} đến {minToHHMM(m.start + m.duration)} · {m.level}</p>
        </div>
        <SportChip id={m.sport} />
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2">
        <button className={cx(btn.primary, "h-12")} disabled={busy} onClick={() => answer(true)}>Nhận lời</button>
        <button className={cx(btn.ghost, "h-12")} disabled={busy} onClick={() => answer(false)}>Tôi bận</button>
      </div>
    </li>
  );
}

export default function Page() {
  return <Suspense fallback={<ScreenSkeleton />}><Games /></Suspense>;
}
