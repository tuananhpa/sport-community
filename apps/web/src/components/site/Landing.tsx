"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, MapPin, Users } from "lucide-react";
import { LEVELS, PEOPLE, SPORTS, type SportId } from "@/lib/data";
import { startFlowHref } from "@/lib/flow";
import { MAX_STRENGTHS, positionOf, rankForPosition, strengthNames, strengthsFor } from "@/lib/skills";
import { published, useStore } from "@/lib/store";
import { VenueCard } from "@/components/VenueCard";
import { PositionCourt, StrengthPicker } from "@/components/app/players";
import { Avatar, cx, useHydrated } from "@/components/ui";
import { siteBtn } from "./chrome";

const H2 = "text-[clamp(32px,8.5vw,44px)] leading-[1.04] md:text-[clamp(42px,4.4vw,68px)]";
const WRAP = "mx-auto max-w-[1440px] px-5 md:px-10";

/* ── Clean entry: pick Tìm kèo or Tìm sân, following the 3-step journey ── */
export function Doors() {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const hasProfile = !!mine && Object.keys(mine.skills).length > 0;

  const steps = [
    { num: "01", title: "Xem sân & kèo tự do", note: "Tìm sân gần bạn hoặc xem kèo đang mở ngay, không cần đăng nhập", done: true },
    { num: "02", title: "Đăng nhập khi tham gia", note: "Chỉ hỏi số điện thoại lúc vào kèo, mở kèo hoặc đặt sân", done: !!mine },
    { num: "03", title: "Tạo hồ sơ cá nhân", note: "Chọn môn, trình độ và vị trí để chủ kèo dễ mời đúng người", done: hasProfile },
  ];

  const primary = [
    {
      href: "/keo/",
      eyebrow: "Thiếu người hoặc muốn chơi ké",
      title: "Tìm kèo",
      desc: "Xem kèo đang thiếu đúng vị trí của bạn, hoặc mở kèo mới để rủ thêm người.",
      cta: "Xem kèo đang tuyển",
      Icon: Users,
      card: "bg-bib text-[#2a0d00]",
      badge: "bg-[#2a0d00]/10 text-[#2a0d00]",
      action: "bg-[#2a0d00] text-bib group-hover:bg-[#3f1604]",
    },
    {
      href: "/san/",
      eyebrow: "Sân thể thao quanh bạn",
      title: "Tìm sân",
      desc: "Ảnh sân, địa chỉ, giờ mở cửa, bảng giá hoặc số điện thoại liên hệ trực tiếp.",
      cta: "Xem danh sách sân",
      Icon: MapPin,
      card: "bg-night text-chalk",
      badge: "bg-white/10 text-chalk",
      action: "bg-chalk text-night group-hover:bg-white",
    },
  ] as const;

  return (
    <section id="bat-dau" aria-labelledby="bd-h" className="bg-chalk pb-14 pt-12 md:pb-20 md:pt-16">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <h2 id="bd-h" className={H2}>Tìm sân hay tìm kèo?</h2>
          <p className="max-w-[42ch] text-[16px] text-moss md:text-[18px]">
            Xem tự do toàn bộ sân và kèo đang mở — chỉ cần đăng nhập khi bạn muốn vào kèo, mở kèo hoặc đặt sân.
          </p>
        </div>

        {/* Compact 3-step flow strip — typography-first, zero icon clutter */}
        <ol
          aria-label="Các bước bắt đầu"
          className="mt-5 grid divide-y divide-night/10 rounded-[20px] bg-white px-4 py-1 sm:mt-6 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:p-5"
        >
          {steps.map((s) => (
            <li key={s.num} className="flex items-start gap-3 py-3 sm:px-5 sm:py-0 first:sm:pl-1 last:sm:pr-1">
              <span
                className={cx(
                  "num mt-0.5 grid size-8 shrink-0 place-items-center rounded-full text-[13px] font-bold",
                  s.done ? "bg-accent text-white" : "bg-chalk text-night",
                )}
              >
                {s.done ? <Check size={15} strokeWidth={3} aria-label="Đã xong" /> : s.num}
              </span>
              <span className="min-w-0">
                <b className="block text-[16px] font-semibold leading-snug text-night">{s.title}</b>
                <span className="mt-0.5 block text-[14px] leading-snug text-moss">{s.note}</span>
              </span>
            </li>
          ))}
        </ol>

        {/* Two focused primary entry cards */}
        <div data-ui className="mt-4 grid gap-4 md:grid-cols-2">
          {primary.map(({ href, eyebrow, title, desc, cta, Icon, card, badge, action }) => (
            <Link
              key={title}
              href={href}
              className={cx(
                "group flex flex-col justify-between gap-6 rounded-[22px] p-6 transition hover:-translate-y-0.5 active:scale-[.99] md:p-8",
                card,
              )}
            >
              <div>
                <span className={cx("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[13px] font-medium", badge)}>
                  <Icon size={15} strokeWidth={2} />
                  {eyebrow}
                </span>
                <b className="mt-4 block font-display text-[30px] font-extrabold leading-tight md:text-[40px]">{title}</b>
                <p className="mt-2 max-w-[42ch] text-[15px] leading-relaxed opacity-90 md:text-[17px]">{desc}</p>
              </div>
              <span className="flex items-center justify-between gap-3 pt-1">
                <span className={cx("inline-flex h-11 items-center gap-2 rounded-[10px] px-4 text-[15px] font-semibold transition", action)}>
                  {cta}
                  <ArrowRight size={17} className="transition group-hover:translate-x-1" />
                </span>
              </span>
            </Link>
          ))}
        </div>

        {/* Compact sport quick-links — horizontal scroll on mobile */}
        <div className="no-scrollbar -mx-5 mt-5 flex items-center gap-2 overflow-x-auto px-5 sm:mx-0 sm:mt-6 sm:flex-wrap sm:px-0">
          <span className="mr-1 shrink-0 text-[14px] font-medium text-moss">Chọn nhanh môn:</span>
          {SPORTS.map((s) => (
            <Link
              key={s.id}
              href={startFlowHref(`/keo/?mon=${s.id}`, mine)}
              className="inline-flex h-10 shrink-0 items-center whitespace-nowrap rounded-full bg-white px-4 text-[14px] font-medium text-night transition hover:bg-night hover:text-chalk"
            >
              {s.name}
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Pick a position and strengths, preview how your profile appears in the player list ── */
const START: Record<SportId, string> = { "bong-da": "cf", pickleball: "kitchen", "cau-long": "back", tennis: "net", "bong-ro": "c", "bong-chuyen": "outside", "bong-ban": "attack" };

export function SkillDemo() {
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const [sport, setSport] = useState<SportId>("bong-da");
  const [pos, setPos] = useState(START["bong-da"]);
  const [level, setLevel] = useState(1);
  const [good, setGood] = useState<string[]>([strengthsFor("bong-da", "cf")[0].id]);

  const myStrengths = strengthNames(sport, good);
  const myDetail = [LEVELS[level], ...myStrengths].join(" · ");
  const samplePlayers = rankForPosition(PEOPLE, sport, pos)
    .slice(0, 4)
    .map((r) => {
      const lv = r.person.skills[sport]?.level;
      const lvText = lv !== undefined ? LEVELS[lv] : undefined;
      const tags = r.why.length ? r.why : strengthNames(sport, r.person.skills[sport]?.strengths).slice(0, 2);
      return {
        id: r.person.id,
        name: r.person.name,
        detail: [lvText, ...tags].filter(Boolean).join(" · "),
      };
    });

  const list = [
    { id: "you", name: "Bạn", detail: myDetail, isYou: true },
    ...samplePlayers.map((p) => ({ ...p, isYou: false })),
  ];

  const pick = (id: SportId) => {
    setSport(id);
    setPos(START[id]);
    setGood([strengthsFor(id, START[id])[0].id]);
  };

  return (
    <section id="tim-nguoi" aria-labelledby="tn-h" className="bg-chalk-2 py-14 md:py-20">
      <div className={WRAP}>
        <div className="grid gap-4 md:grid-cols-12 md:items-end">
          <h2 id="tn-h" className={cx(H2, "md:col-span-7")}>Bạn chơi vị trí nào, mạnh ở đâu?</h2>
          <p className="max-w-[46ch] text-[16px] md:col-span-5 md:text-[18px]">
            Chọn thử vị trí, trình độ và điểm mạnh. Hồ sơ của bạn sẽ hiện trong danh sách người chơi cùng vị trí để chủ kèo dễ tìm và mời.
          </p>
        </div>
        <div role="radiogroup" aria-label="Môn" className="no-scrollbar -mx-5 mt-6 flex gap-2 overflow-x-auto px-5 md:mx-0 md:mt-7 md:flex-wrap md:px-0">
          {SPORTS.map((s) => (
            <button key={s.id} role="radio" aria-checked={sport === s.id} onClick={() => pick(s.id)} className={cx("h-11 whitespace-nowrap rounded-full px-5 text-[15px] font-medium transition", sport === s.id ? "bg-night text-white" : "bg-white/75 hover:bg-white")}>
              {s.name}
            </button>
          ))}
        </div>
        <div data-ui className="mt-5 grid gap-5 lg:grid-cols-[1.1fr_1.1fr_.85fr] [&>*]:min-w-0">
          <div className="flex flex-col gap-4">
            <PositionCourt sport={sport} label="Chọn vị trí của bạn" active={(id) => id === pos} onPick={(id) => setPos(id)} />
            <div className="rounded-[20px] bg-white p-4">
              <p className="font-semibold">Trình độ muốn chơi</p>
              <div role="radiogroup" aria-label="Trình độ" className="mt-2 grid grid-cols-2 gap-2">
                {LEVELS.map((l, i) => (
                  <button key={l} type="button" role="radio" aria-checked={level === i} onClick={() => setLevel(i)} className={cx("h-11 rounded-[10px] text-[15px] font-medium transition", level === i ? "bg-night text-white" : "bg-raised hover:bg-line")}>
                    {l}
                  </button>
                ))}
              </div>
            </div>
          </div>
          <div className="rounded-[20px] bg-white p-5">
            <p className="flex items-baseline justify-between gap-3 font-display text-[20px] font-extrabold">
              Điểm mạnh
              <span className="num font-sans text-[15px] font-medium text-bib-ink">{good.length}/{MAX_STRENGTHS}</span>
            </p>
            <div className="mt-3"><StrengthPicker sport={sport} pos={pos} value={good} onChange={setGood} /></div>
          </div>
          <div className="flex flex-col rounded-[20px] bg-night p-5 text-white">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-[20px] font-extrabold" aria-live="polite">
                Ví dụ danh sách {positionOf(sport, pos)!.name.toLowerCase()}
              </p>
              <span className="shrink-0 rounded-full bg-white/12 px-2.5 py-0.5 text-[12px] font-medium text-white/85">Ví dụ</span>
            </div>
            <ul className="mt-3 flex-1 space-y-1.5">
              {list.map((r) => (
                <li
                  key={r.id}
                  className={cx(
                    "flex items-center gap-3 rounded-[12px] px-3 py-2.5",
                    r.isYou ? "bg-bib text-[#2a0d00]" : "bg-white/[0.06]",
                  )}
                >
                  <Avatar id={r.id} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className="truncate font-semibold">{r.name}</span>
                      {r.isYou && <span className="rounded-full bg-[#2a0d00]/15 px-2 py-0.5 text-[11px] font-semibold">Hồ sơ thử</span>}
                    </span>
                    <span className="block truncate text-[13px] opacity-85">{r.detail}</span>
                  </span>
                </li>
              ))}
            </ul>
            <Link href={startFlowHref(`/tu-danh-gia/?mon=${sport}`, mine)} className={`${siteBtn} mt-4 bg-bib text-[#2a0d00] hover:bg-[#ff8450]`}>
              Làm hồ sơ của tôi
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── The courts themselves: photo, address, hours, and how to ask for the price ── */
export function VenueLoop() {
  const venues = published(useStore((s) => s.venues));
  if (!venues.length) return null;
  // Pick 4 diverse real venues across popular sports (football, pickleball, badminton, tennis)
  const featured = (["bong-da", "pickleball", "cau-long", "tennis"] as SportId[])
    .map((sp) => venues.find((v) => v.sport === sp && v.phone && v.photos.length >= 2) ?? venues.find((v) => v.sport === sp))
    .filter((v): v is NonNullable<typeof v> => !!v);
  const show = featured.length === 4 ? featured : venues.slice(0, 4);
  return (
    <section id="san" aria-labelledby="san-h" className="overflow-hidden bg-night py-14 text-chalk md:py-20">
      <div className={WRAP}>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <h2 id="san-h" className={cx(H2, "max-w-[16ch]")}>Xem sân trước khi đi</h2>
            <p className="mt-3 max-w-[52ch] text-[16px] text-chalk/85 md:text-[18px]">
              Ảnh sân, địa chỉ, giờ mở cửa và số liên hệ của từng sân. Sân có giá thì xem luôn bảng giá, chưa có thì gọi thẳng chủ sân.
            </p>
          </div>
          <Link href="/san/?xem=ban-do" className={`${siteBtn} max-sm:w-full bg-chalk text-night hover:bg-white`}>
            Xem trên bản đồ
          </Link>
        </div>
        <ul data-ui className="no-scrollbar -mx-5 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-5 px-5 sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">
          {show.map((v) => (
            <li key={v.slug} className="flex w-[84vw] max-w-[330px] shrink-0 snap-start sm:w-auto sm:max-w-none">
              <VenueCard v={v} className="w-full" />
            </li>
          ))}
        </ul>
        <Link href="/san/" className={`${siteBtn} mt-6 max-sm:w-full gap-2 bg-bib text-[#2a0d00] hover:bg-[#ff8450] sm:mt-7`}>
          Xem tất cả {venues.length} sân
          <ArrowRight size={18} />
        </Link>
      </div>
    </section>
  );
}
