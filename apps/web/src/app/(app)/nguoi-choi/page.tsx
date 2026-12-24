"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Plus } from "lucide-react";
import { LEVELS, SPORTS, sportById, type SportId } from "@/lib/data";
import { relativeDay, todayISO } from "@/lib/date";
import { minToHHMM } from "@/lib/pricing";
import { SKILLS, positionOf, rankForPosition } from "@/lib/skills";
import { useStore } from "@/lib/store";
import { placeOf } from "@/components/app/common";
import { InviteButton, PlayerRow, PositionCourt } from "@/components/app/players";
import { Empty, ScreenSkeleton, Title, btn, card, cx, field, useHydrated, useToast } from "@/components/ui";

function Players() {
  const hydrated = useHydrated();
  const params = useSearchParams();
  const me = useStore((s) => s.me);
  const people = useStore((s) => s.people);
  const matches = useStore((s) => s.matches);
  const act = useStore((s) => s.act);
  const toast = useToast((s) => s.show);
  const ask = params.get("mon") as SportId | null;
  const [sport, setSport] = useState<SportId>(ask && SKILLS[ask] ? ask : "bong-da");
  const [pos, setPos] = useState(positionOf(sport, params.get("vi-tri") ?? "")?.id ?? SKILLS[sport].positions.at(-1)!.id);
  const [level, setLevel] = useState("all");
  const [mId, setMId] = useState(params.get("keo") ?? "");
  if (!hydrated) return <ScreenSkeleton />;
  const mine = matches.filter((m) => me && m.hostId === me.id && m.sport === sport && !m.cancelled && m.date >= todayISO());
  const m = mine.find((x) => x.id === mId) ?? mine[0];
  const rows = rankForPosition(people.filter((p) => level === "all" || LEVELS[p.skills[sport]?.level ?? -1] === level), sport, pos, true);
  const name = positionOf(sport, pos)!.name.toLowerCase();
  const state = (id: string) => {
    if (m?.members.some((x) => x.userId === id && x.status === "going")) return "in";
    const i = m?.invited?.find((x) => x.userId === id);
    return i ? (i.status === "no" ? "no" : "sent") : "free";
  };

  return (
    <div>
      <Title sub="Chọn vị trí đang thiếu để tìm và mời người chơi phù hợp.">Tìm người chơi</Title>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0" role="radiogroup" aria-label="Môn">
        {SPORTS.map((s) => (
          <button key={s.id} role="radio" aria-checked={sport === s.id} onClick={() => { setSport(s.id); setPos(SKILLS[s.id].positions[0].id); }} className={cx("h-10 whitespace-nowrap rounded-full px-4 text-[15px] font-medium transition", sport === s.id ? "bg-ink text-white" : "bg-surface text-muted hover:text-ink")}>{s.name}</button>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 text-[15px] text-muted">Đang thiếu vị trí nào? Chạm vào sân.</p>
          <PositionCourt sport={sport} label="Vị trí đang thiếu" active={(id) => id === pos} onPick={setPos} />
        </div>
        <section className={cx(card, "p-5")} aria-labelledby="ds">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="ds" className="font-display text-[21px] font-extrabold">Người hợp {name}</h2>
            <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Trình độ" className={cx(field, "w-auto")}><option value="all">Mọi trình độ</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
          </div>
          {mine.length > 0 ? (
            <label className="mt-3 block text-[14px] text-muted">Mời vào kèo
              <select value={m?.id} onChange={(e) => setMId(e.target.value)} className={cx(field, "mt-1 text-ink")}>{mine.map((x) => <option key={x.id} value={x.id}>{relativeDay(x.date)} {minToHHMM(x.start)} · {placeOf(x)}</option>)}</select>
            </label>
          ) : (
            <div className="mt-3 rounded-[12px] bg-bib-pale p-4 text-[15px]">
              <p>Bạn cần mở một kèo {sportById(sport).name.toLowerCase()} trước, rồi mới mời người vào được.</p>
              <Link href={`/keo/tao/?mon=${sport}&vi-tri=${pos}`} className={cx(btn.primary, "mt-3")}><Plus size={17} />Mở kèo cần {name}</Link>
            </div>
          )}
          {rows.length ? (
            <ul className="mt-2 divide-y divide-line">
              {rows.slice(0, 40).map((r, i) => (
                <PlayerRow key={r.person.id} i={i} person={r.person} sport={sport} pos={pos} score={r.score} action={m ? <InviteButton state={state(r.person.id)} onClick={async () => { if ((await act("invite", { id: m.id, userId: r.person.id, pos })).ok) toast(`Đã gửi lời mời cho ${r.person.name}`); }} /> : undefined} />
              ))}
            </ul>
          ) : (
            <div className="mt-4"><Empty title="Chưa có ai ở môn này" text="Mở kèo rồi gửi link cho bạn bè, họ đăng nhập là vào được." /></div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<ScreenSkeleton />}><Players /></Suspense>;
}
