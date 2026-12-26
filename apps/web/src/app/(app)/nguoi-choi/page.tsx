"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { Plus } from "lucide-react";
import { LEVELS, SPORTS, sportById, type Person, type SportId } from "@/lib/data";
import { relativeDay, todayISO } from "@/lib/date";
import { minToHHMM } from "@/lib/pricing";
import { SKILLS, openNeeds, positionOf, rankForPosition } from "@/lib/skills";
import { useStore } from "@/lib/store";
import { placeOf } from "@/components/app/common";
import { InviteButton, PlayerRow, PositionCourt } from "@/components/app/players";
import { Empty, ScreenSkeleton, SportPicker, Title, btn, card, cx, field, useHydrated, useToast } from "@/components/ui";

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
  const [pick, setPick] = useState(positionOf(sport, params.get("vi-tri") ?? "")?.id ?? "");
  const [area, setArea] = useState("all");
  const [level, setLevel] = useState("all");
  const [mId, setMId] = useState(params.get("keo") ?? "");
  if (!hydrated) return <ScreenSkeleton />;
  const mine = matches.filter((m) => me && m.hostId === me.id && m.sport === sport && !m.cancelled && m.date >= todayISO());
  const m = mine.find((x) => x.id === mId) ?? mine[0];
  // The position their own game is short of comes first.
  const pos = positionOf(sport, pick)?.id ?? (m && openNeeds(m)[0]?.pos) ?? SKILLS[sport].positions.at(-1)!.id;
  const setPos = (id: string) => setPick(id);
  const areasOf = (p: Person) => (p.areas?.length ? p.areas : p.area ? [p.area] : []);
  const areas = [...new Set(people.flatMap(areasOf))].sort((a, b) => a.localeCompare(b, "vi"));
  const rows = rankForPosition(people.filter((p) => (level === "all" || LEVELS[p.skills[sport]?.level ?? -1] === level) && (area === "all" || areasOf(p).includes(area))), sport, pos, true);
  const name = positionOf(sport, pos)!.name.toLowerCase();
  const state = (id: string) => {
    if (m?.members.some((x) => x.userId === id && x.status === "going")) return "in";
    const i = m?.invited?.find((x) => x.userId === id);
    return i ? (i.status === "no" ? "no" : "sent") : "free";
  };

  return (
    <div>
      <Title sub="Chọn vị trí đang thiếu để tìm và mời người chơi phù hợp.">Tìm người chơi</Title>
      <SportPicker value={sport} onChange={(id) => { setSport(id); setPick(""); }} />

      <div className="mt-5 grid gap-5 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="lg:sticky lg:top-6 lg:self-start">
          <p className="mb-3 text-[15px] text-muted">Đang thiếu vị trí nào? Chạm vào sân.</p>
          <PositionCourt sport={sport} label="Vị trí đang thiếu" active={(id) => id === pos} onPick={setPos} />
        </div>
        <section className={cx(card, "p-5")} aria-labelledby="ds">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="ds" className="font-display text-[21px] font-extrabold">Người hợp {name}</h2>
            <div className="flex flex-wrap gap-2">
              {areas.length > 1 && <select value={area} onChange={(e) => setArea(e.target.value)} aria-label="Khu vực" className={cx(field, "w-auto")}><option value="all">Mọi khu vực</option>{areas.map((x) => <option key={x}>{x}</option>)}</select>}
              <select value={level} onChange={(e) => setLevel(e.target.value)} aria-label="Trình độ" className={cx(field, "w-auto")}><option value="all">Mọi trình độ</option>{LEVELS.map((l) => <option key={l}>{l}</option>)}</select>
            </div>
          </div>
          {mine.length > 0 ? (
            <label className="mt-3 block text-[14px] text-muted">Mời vào kèo
              <select value={m?.id} onChange={(e) => setMId(e.target.value)} className={cx(field, "mt-1 text-ink")}>{mine.map((x) => <option key={x.id} value={x.id}>{relativeDay(x.date)} {minToHHMM(x.start)} · {placeOf(x)}</option>)}</select>
            </label>
          ) : (
            <div className="mt-3 rounded-card bg-bib-pale p-4 text-[15px]">
              <p>Bạn cần mở một kèo {sportById(sport).name.toLowerCase()} trước, rồi mới mời người vào được.</p>
              <Link href={`/keo/tao/?mon=${sport}&vi-tri=${pos}`} className={cx(btn.primary, "mt-3")}><Plus size={17} />Mở kèo cần {name}</Link>
            </div>
          )}
          {rows.length ? (
            <>
              {!rows.some((r) => r.plays) && <p className="mt-4 text-[15px]">Chưa có ai chơi {name}. Bạn thử rủ người ở vị trí khác nhé.</p>}
              {[rows.filter((r) => r.plays), rows.filter((r) => !r.plays)].map((group, k) => group.length > 0 && (
                <div key={k}>
                  {k === 1 && <h3 className="mt-5 text-[15px] font-semibold">Chơi vị trí khác</h3>}
                  <ul className="mt-2 divide-y divide-line">
                    {group.slice(0, 40).map((r, i) => (
                      <PlayerRow key={r.person.id} i={i} person={r.person} sport={sport} pos={pos} score={r.score} action={m ? <InviteButton state={state(r.person.id)} onClick={async () => { if ((await act("invite", { id: m.id, userId: r.person.id, pos })).ok) toast(`Đã gửi lời mời cho ${r.person.name}`); }} /> : undefined} />
                    ))}
                  </ul>
                </div>
              ))}
            </>
          ) : (
            <div className="mt-4"><Empty title="Chưa có ai ở môn này" text="Bạn mở kèo rồi rủ bạn bè vào nhé." /></div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function Page() {
  return <Suspense fallback={<ScreenSkeleton />}><Players /></Suspense>;
}
