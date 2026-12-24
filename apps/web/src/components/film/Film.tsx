"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowDown, CalendarPlus, Check, MapPin, Move, UserRound, Users } from "lucide-react";
import { useStore } from "@/lib/store";
import { PEOPLE, SPORTS, sportById, type SportId } from "@/lib/data";
import { startFlowHref } from "@/lib/flow";
import { rankForPosition } from "@/lib/skills";
import { CourtArt } from "@/components/CourtArt";
import { cx, useHydrated } from "@/components/ui";
import { siteBtn } from "@/components/site/chrome";
import { CHAPTERS, clamp, smooth } from "./timeline";
import { SHOWS } from "./shows";
import type { Film as FilmScene } from "./scene";

/** The still each chapter rests on: what reduced motion shows. */
const REST = [0, 1.5, 2.6, 3.5, 4.5, 5.72, 6.75, 7.75];
/** Seconds each chapter runs when the film plays by itself. */
const SECONDS = [3.5, 5, 5, 5.5, 5.5, 7, 5.5, 4.5];
/** The city view: the film waits here for a court to be picked. */
const CITY = 1.5;
/** Same moment as LANDING in scene.ts, which is only loaded in the browser. */
const LANDING = 2.3;
const DIVE = 1.3;

type Pin = { go?: SportId; lift?: number; pin: string; at: string; body: React.ReactNode; tone?: "chalk" | "orange" | "green" | "plain" };
const IN = "2.36,2.86";
function pinsFor(sport: SportId): Pin[] {
  const show = SHOWS[sport];
  const [one, two] = rankForPosition(PEOPLE, sport, show.need);
  const good = (r?: typeof one) => (r ? r.why[0]?.toLowerCase() : "");
  return [
    ...SPORTS.map((s): Pin => ({ pin: s.id, go: s.id, at: "0.0,1.84", body: s.name })),
    ...show.a.flatMap((p, i): Pin[] => (p.name ? [{ pin: String(i + 3), at: IN, body: p.name, tone: "plain" }] : [])),
    { pin: "slot", at: IN, body: `Thiếu ${show.who}`, tone: "orange" },
    ...(one ? [{ pin: "0", at: "3.16,4.02", lift: 36, body: <><b>{one.person.name}</b> · {good(one)}</>, tone: "chalk" as const }] : []),
    ...(two ? [{ pin: "1", at: "3.16,4.02", body: <><b>{two.person.name}</b> · {good(two)}</>, tone: "chalk" as const }] : []),
    { pin: "gate", at: "4.32,4.7", body: "Đã nhận lời", tone: "green" },
    { pin: "0", at: "6.42,7.05", body: "Đủ người", tone: "green" },
  ];
}

const clampT = (el: HTMLElement) => {
  const r = el.getBoundingClientRect();
  return clamp(-r.top / Math.max(1, r.height - window.innerHeight)) * CHAPTERS;
};

/** The opening film: one unbroken shot, driven by the page's own scroll or by the play button. */
export function Film() {
  const track = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLDivElement>(null);
  const words = useRef<(HTMLDivElement | null)[]>([]);
  const [sport, setSport] = useState<SportId>("bong-da");
  const show = SHOWS[sport];
  const hydrated = useHydrated();
  const me = useStore((s) => s.me);
  const mine = hydrated ? me : null;
  const [ready, setReady] = useState(false);
  const hold = useRef<HTMLDivElement>(null);
  const scene = useRef<FilmScene | null>(null);
  /** A dive under way, and whether to keep playing once the new court is there. */
  const dive = useRef<{ to: SportId; k: number; back?: boolean } | null>(null);
  const goOn = useRef(false);
  const chosen = useRef(false);
  const play = useRef(false);
  const head = useRef(0);
  const panTarget = useRef({ x: 0, z: 0 });
  const panNow = useRef({ x: 0, z: 0 });
  const focusSport = useRef<SportId | null>(null);
  const drag = useRef<{ id: number; x: number; y: number; px: number; pz: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [dragging, setDragging] = useState(false);
  const [panned, setPanned] = useState(false);
  const pannedRef = useRef(false);

  const stop = useCallback(() => {
    play.current = false;
  }, []);

  const scrollToT = useCallback((T: number) => {
    const el = track.current!;
    const top = el.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: top + (T / CHAPTERS) * (el.offsetHeight - window.innerHeight), behavior: "instant" });
  }, []);

  const run = useCallback((from: number) => {
    head.current = from;
    play.current = true;
  }, []);
  /** From the city view down to one court, then on with the film in that sport. */
  const pick = (id: SportId) => {
    if (dive.current) return;
    chosen.current = true;
    panTarget.current = { x: 0, z: 0 };
    focusSport.current = null;
    if (pannedRef.current) { pannedRef.current = false; setPanned(false); }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !scene.current) {
      stop();
      if (id !== sport) { setReady(false); setSport(id); }
      scrollToT(LANDING);
    } else if (id === sport) run(Math.max(clampT(track.current!), 1.7));
    else { stop(); dive.current = { to: id, k: 0 }; }
  };
  const resetPan = () => {
    panTarget.current = { x: 0, z: 0 };
    focusSport.current = null;
    if (pannedRef.current) { pannedRef.current = false; setPanned(false); }
  };
  const over = (e: React.MouseEvent | React.PointerEvent) => {
    const T = clampT(track.current!);
    if (T > 1.86 || dive.current || (e.target as Element).closest("a,button")) return null;
    const r = stage.current!.getBoundingClientRect();
    return scene.current?.courtAt(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2) ?? null;
  };
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    const T = clampT(track.current!);
    if (T > 1.86 || dive.current || (e.target as Element).closest("a,button")) return;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, px: panTarget.current.x, pz: panTarget.current.z, moved: false };
    if (e.pointerType === "mouse") e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (d && d.id === e.pointerId) {
      const dx = e.clientX - d.x;
      const dy = e.clientY - d.y;
      if (!d.moved && Math.hypot(dx, dy) > 6) {
        d.moved = true;
        setDragging(true);
      }
      if (d.moved) {
        const scale = window.innerWidth < 768 ? 0.2 : 0.16;
        panTarget.current = {
          x: clamp(d.px - dx * scale, -52, 52),
          z: clamp(d.pz - dy * scale, -40, 40),
        };
        const movedFar = Math.hypot(panTarget.current.x, panTarget.current.z) > 4;
        if (movedFar !== pannedRef.current) { pannedRef.current = movedFar; setPanned(movedFar); }
      }
      return;
    }
    if (e.pointerType === "mouse") {
      const T = clampT(track.current!);
      if (T <= 1.86 && !dive.current && !(e.target as Element).closest("a,button")) {
        e.currentTarget.style.cursor = over(e) ? "pointer" : "grab";
      } else {
        e.currentTarget.style.cursor = "";
      }
    }
  };
  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    if (d.moved) {
      suppressClick.current = true;
      setTimeout(() => { suppressClick.current = false; }, 60);
    }
    drag.current = null;
    setDragging(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
  };
  const skip = () => {
    stop();
    const el = track.current!;
    window.scrollTo({ top: el.getBoundingClientRect().bottom + window.scrollY, behavior: "instant" });
  };

  useEffect(() => {
    const el = track.current!;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let film: FilmScene | null = null;
    let dead = false;
    let raf = 0;
    let T = clampT(el);
    let time = 0;
    let lamps = 0;
    let prev = performance.now();
    let drawn = -1;

    const draw = (t: number) => {
      raf = requestAnimationFrame(draw);
      const dt = Math.min(0.1, (t - prev) / 1000);
      prev = t;
      const box = el.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight || document.hidden) {
        if (play.current) stop();
        dive.current = null;
        return;
      }
      if (play.current) {
        head.current += dt / SECONDS[Math.min(CHAPTERS - 1, Math.floor(head.current))];
        if (!chosen.current && head.current >= CITY && head.current < CITY + 0.2) { head.current = CITY; stop(); }
        if (head.current >= CHAPTERS - 0.05) stop();
        scrollToT(Math.min(head.current, CHAPTERS - 0.02));
      }
      const target = clampT(el);
      const reduced = still.matches;
      if (reduced) T = REST[Math.min(CHAPTERS - 1, Math.floor(target))];
      // Follow the scroll closely, soaking up wheel steps. Long jumps cut instead of flying through the film.
      else T = Math.abs(target - T) > 2.2 ? target : T + (target - T) * (1 - Math.exp(-dt * (play.current ? 14 : 8)));
      if (!reduced) time += dt;
      lamps = reduced ? 1 : Math.min(1, lamps + dt / 1.5);

      const c = Math.min(CHAPTERS - 1, Math.floor(T + 0.02));
      words.current.forEach((w, i) => {
        if (!w) return;
        const a = (dive.current ? 1 - smooth(0, 0.35, dive.current.k) : 1) * (reduced ? (i === c ? 1 : 0) : (i === 0 ? 1 : smooth(i + 0.12, i + 0.26, T)) * (i === CHAPTERS - 1 ? 1 : 1 - smooth(i + (i ? 0.86 : 0.42), i + (i ? 0.98 : 0.62), T)));
        w.style.opacity = String(a);
        w.style.visibility = a < 0.01 ? "hidden" : "visible";
        w.style.transform = reduced ? "" : `translate3d(0, ${((1 - a) * (T > i + 0.5 ? -26 : 26)).toFixed(1)}px, 0)`;
      });
      if (film && !(reduced && drawn === T)) {
        film.warm(lamps * lamps * (3 - 2 * lamps));
        const d = dive.current;
        if (d) d.k = Math.min(1, d.k + (dt / DIVE) * (d.back ? -3 : 1));
        if (d && d.k <= 0) dive.current = null;
        if (T > 1.95 && (panTarget.current.x !== 0 || panTarget.current.z !== 0)) {
          panTarget.current = { x: 0, z: 0 };
          if (pannedRef.current) { pannedRef.current = false; setPanned(false); }
        }
        const panEase = 1 - Math.exp(-dt * 11);
        panNow.current.x += (panTarget.current.x - panNow.current.x) * panEase;
        panNow.current.z += (panTarget.current.z - panNow.current.z) * panEase;
        film.render({ T, time, dive: d ?? undefined, pan: panNow.current, focus: focusSport.current });
        drawn = T;
        if (d && d.k === 1) {
          // The last frame stays up while the chosen court is being built, then the two fade into each other.
          hold.current!.style.backgroundImage = `url(${canvas.toDataURL("image/jpeg", 0.85)})`;
          hold.current!.dataset.on = "1";
          dive.current = null;
          goOn.current = true;
          setReady(false);
          setSport(d.to);
          scrollToT(LANDING);
        }
      }
    };
    raf = requestAnimationFrame(draw);

    // A fresh canvas per mount: a WebGL context cannot be used again once it is disposed.
    const canvas = document.createElement("canvas");
    canvas.className = "h-full w-full";
    stage.current!.append(canvas);
    canvas.addEventListener("webglcontextlost", () => { if (!dead) { film = null; setReady(false); } });
    const load = async () => {
      try {
        const { createFilm } = await import("./scene");
        if (dead) return;
        const f = await createFilm(canvas, Array.from(layer.current!.querySelectorAll<HTMLElement>("[data-pin]")), sport);
        if (dead) return f.dispose();
        film = scene.current = f;
        lamps = goOn.current ? 1 : 0;
        setReady(true);
        if (goOn.current) setTimeout(() => { if (dead) return; delete hold.current!.dataset.on; if (goOn.current) run(LANDING); goOn.current = false; }, 500);
      } catch (e) {
        // No WebGL: the photo behind the canvas stays, and every word still works.
        console.warn("Film falls back to the photo:", e);
        goOn.current = false;
      }
    };
    load();

    const ro = new ResizeObserver(() => { film?.resize(); drawn = -1; });
    ro.observe(canvas);
    // Scrolling always wins: a dive under way climbs back instead of pulling the page along.
    const take = () => { goOn.current = false; if (dive.current) dive.current.back = true; if (play.current) stop(); };
    const keys = (e: KeyboardEvent) => ["ArrowDown", "ArrowUp", "PageDown", "PageUp", "Home", "End", "Escape"].includes(e.key) && take();
    window.addEventListener("wheel", take, { passive: true });
    window.addEventListener("touchmove", take, { passive: true });
    window.addEventListener("keydown", keys);
    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("wheel", take);
      window.removeEventListener("touchmove", take);
      window.removeEventListener("keydown", keys);
      film?.dispose();
      scene.current = null;
      canvas.remove();
    };
  }, [scrollToT, stop, run, sport]);

  const h = "font-display text-[clamp(32px,8.6vw,46px)] font-extrabold leading-[1.02] md:text-[clamp(44px,4.6vw,76px)]";
  const p = "mt-4 max-w-[40ch] text-[16px] leading-relaxed text-white/85 md:text-[19px]";
  const chapter = (i: number, body: React.ReactNode) => (
    <div
      key={i}
      ref={(n) => { words.current[i] = n; }}
      style={{ opacity: i ? 0 : 1, visibility: i ? "hidden" : "visible" }}
      className={cx("film-words absolute inset-x-4 bottom-20 sm:inset-x-5 md:inset-x-auto md:bottom-auto md:left-10 md:top-1/2", i ? "md:w-[min(42vw,620px)]" : "md:w-[min(54vw,860px)]", " md:[translate:0_-50%] xl:left-[max(40px,calc((100vw-1440px)/2+40px))]")}
    >
      {body}
    </div>
  );

  return (
    <section ref={track} id="phim" aria-label="Phim giới thiệu" className="film relative bg-night text-white" style={{ height: `calc(100svh + ${CHAPTERS * 66}svh)` }}>
      <div
        className={cx("sticky top-0 h-svh min-h-[560px] select-none overflow-hidden touch-pan-y", dragging && "cursor-grabbing")}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClick={(e) => { if (suppressClick.current) return; const id = over(e); if (id) pick(id); }}
      >
        <div aria-hidden="true" className={cx("absolute inset-0 bg-night bg-cover bg-center", sport === "bong-da" && "bg-[url(/assets/film-poster.webp)]")} />
        <div ref={stage} aria-hidden="true" className={cx("absolute inset-0 h-full w-full transition-opacity duration-700", ready ? "opacity-100" : "opacity-0")} />
        <div ref={hold} aria-hidden="true" className="film-hold pointer-events-none absolute inset-0 bg-cover bg-center" />
        {/* Keeps the words readable: the left edge on wide screens, the foot on phones. */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[linear-gradient(180deg,rgba(6,20,15,.55)_0%,transparent_18%,transparent_42%,rgba(6,20,15,.82)_68%,rgba(6,20,15,.96)_100%)] md:bg-[linear-gradient(180deg,rgba(6,20,15,.6)_0%,transparent_16%,transparent_82%,rgba(6,20,15,.8)_100%),linear-gradient(90deg,rgba(6,20,15,.88)_0%,rgba(6,20,15,.6)_30%,transparent_56%)]" />

        <div ref={layer} className="pointer-events-none absolute inset-0 text-[12px] font-medium md:text-[14px]">
          {pinsFor(sport).map((x, i) => x.go ? (
            <button
              key={sport + i}
              type="button"
              data-pin={x.pin}
              data-at={x.at}
              onClick={() => pick(x.go!)}
              aria-label={`Xem phim môn ${sportById(x.go).name}`}
              style={{ visibility: "hidden", opacity: 0 }}
              className="film-pin pointer-events-auto absolute left-0 top-0 flex h-8 items-center whitespace-nowrap rounded-full bg-chalk px-3 text-[12px] font-semibold text-night shadow-md hover:bg-bib hover:text-[#2a0d00] md:h-10 md:px-4 md:text-[15px]"
            >
              {x.body}
            </button>
          ) : (
            <span
              aria-hidden="true"
              key={sport + i}
              data-pin={x.pin}
              data-at={x.at}
              data-lift={x.lift}
              style={{ visibility: "hidden", opacity: 0 }}
              className={cx(
                "absolute left-0 top-0 whitespace-nowrap rounded-[8px] px-2 py-1 md:px-2.5",
                x.tone === "orange" ? "bg-bib text-[#2a0d00]" : x.tone === "green" ? "bg-[#35c46f] text-[#04210f]" : x.tone === "plain" ? "bg-night/75 text-white" : "bg-chalk text-night",
              )}
            >
              {x.body}
            </span>
          ))}
        </div>

        {chapter(0, <>
          <h1 className="font-display text-[clamp(34px,10.5vw,56px)] font-black leading-[0.96] md:text-[clamp(52px,6.2vw,104px)]">Tìm sân, gọi kèo quanh bạn</h1>
          <p className={cx(p, "max-md:mt-3")}>Thiếu người thì tìm đúng vị trí mà mời. Muốn chơi thì vào kèo đang tuyển.</p>
          <div className="mt-4 grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap md:mt-6 md:gap-3">
            <Link href={startFlowHref(`/keo/?mon=${sport}`, mine)} className={`${siteBtn} gap-2 bg-bib text-[#2a0d00] hover:bg-[#ff8450] max-md:px-4`}><Users size={18} />Tìm kèo</Link>
            <Link href={startFlowHref(`/san/?mon=${sport}`, mine)} className={`${siteBtn} gap-2 bg-white text-night hover:bg-chalk max-md:px-4`}><MapPin size={18} />Tìm sân</Link>
          </div>
        </>)}
        {chapter(1, <>
          <h2 className={h}>7 môn thể thao quanh bạn</h2>
          <p className={p}>Kéo bản đồ để xem quanh khu vực, hoặc chọn môn để vào đội hình và cách ghép kèo.</p>
          <SportPicker sport={sport} onPick={pick} onFocus={(id) => { focusSport.current = id; }} />
        </>)}
        {chapter(2, <>
          <h2 className={h}>Kèo thiếu một {show.who}</h2>
          <p className={p}>Chủ kèo chạm vào sân để đánh dấu vị trí còn thiếu. Ai mở kèo cũng thấy ngay đang cần gì.</p>
        </>)}
        {chapter(3, <>
          <h2 className={h}>Danh sách người chơi theo vị trí</h2>
          <p className={p}>Mỗi người chọn trình độ, vị trí muốn chơi và vài điểm mạnh. Chủ kèo mở danh sách là thấy ngay ai hợp vị trí đang thiếu.</p>
        </>)}
        {chapter(4, <>
          <h2 className={h}>Mời một chạm, nhận lời là vào kèo</h2>
          <p className={p}>Người được mời nhận thông báo có sân, giờ và vị trí. Họ bấm nhận lời là có chỗ trong đội hình.</p>
        </>)}
        {chapter(5, <>
          <h2 className={h}>Đủ người là chơi</h2>
          <p className={p}>Vị trí cuối có người nhận thì kèo tự chốt. Ai tới sau vào hàng chờ, có người bận là được lên.</p>
        </>)}
        {chapter(6, <>
          <h2 className={h}>Cả đội trong một nhóm chat</h2>
          <p className={p}>Kèo nào cũng có nhóm riêng để hẹn giờ, chỉ đường và bình chọn. Ai bận thì báo một câu.</p>
        </>)}
        {chapter(7, <>
          <h2 className={h}>Tối nay chơi không?</h2>
          <div className="mt-5 grid grid-cols-2 gap-2.5 md:mt-7 md:gap-3">
            {[
              { href: startFlowHref(`/keo/?mon=${sport}`, mine), Icon: Users, t: "Tìm kèo", d: "Đang thiếu người", hot: true },
              { href: startFlowHref(`/san/?mon=${sport}`, mine), Icon: MapPin, t: "Tìm sân", d: `${sportById(sport).name} gần bạn` },
              mine ? { href: "/tu-danh-gia/", Icon: UserRound, t: "Hồ sơ cá nhân", d: mine.name } : { href: "/dang-nhap/", Icon: UserRound, t: "Đăng nhập", d: "Tạo hồ sơ cá nhân" },
              { href: startFlowHref(`/keo/tao/?mon=${sport}`, mine), Icon: CalendarPlus, t: "Mở kèo", d: "Rồi mời người" },
            ].map(({ href, Icon, t, d, hot }) => (
              <Link key={t} href={href} className={cx("flex items-center gap-3 rounded-[16px] p-3 transition active:scale-[.98] md:p-4", hot ? "bg-bib text-[#2a0d00] hover:bg-[#ff8450]" : "bg-white text-night hover:bg-chalk")}>
                <span className={cx("grid size-11 shrink-0 place-items-center rounded-[12px] md:size-13", hot ? "bg-[#2a0d00] text-bib" : "bg-night text-white")}><Icon size={24} /></span>
                <span className="min-w-0"><b className="block text-[16px] font-semibold md:text-[19px]">{t}</b><span className="block truncate text-[13px] md:text-[15px]">{d}</span></span>
              </Link>
            ))}
          </div>
        </>)}

        <div className="absolute bottom-4 left-4 flex items-center gap-2 sm:bottom-5 sm:left-5 md:left-10 xl:left-[max(40px,calc((100vw-1440px)/2+40px))]">
          <button type="button" onClick={skip} className="inline-flex h-10 items-center gap-1.5 rounded-full bg-night/75 px-3.5 text-[14px] font-medium text-white backdrop-blur transition hover:bg-night sm:h-11 sm:px-4 sm:text-[15px]"><ArrowDown size={16} />Bỏ qua phim</button>
          {panned && (
            <button type="button" onClick={resetPan} className="inline-flex h-10 items-center gap-1.5 rounded-full border border-white/15 bg-night/80 px-3.5 text-[13px] font-medium text-white backdrop-blur transition hover:bg-night sm:h-11 sm:px-4 sm:text-[14px]"><Move size={15} />Về giữa</button>
          )}
        </div>
      </div>
    </section>
  );
}

/** Interactive 7-sport picker shown on both mobile and desktop so every sport is 1 tap away regardless of map pan. */
function SportPicker({ sport, onPick, onFocus }: { sport: SportId; onPick: (id: SportId) => void; onFocus: (id: SportId | null) => void }) {
  return (
    <div role="radiogroup" aria-label="Chọn môn thể thao" className="mt-4 flex flex-wrap gap-2" onMouseLeave={() => onFocus(null)}>
      {SPORTS.map((s) => {
        const on = s.id === sport;
        return (
          <button
            key={s.id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onPick(s.id)}
            onMouseEnter={() => onFocus(s.id)}
            onFocus={() => onFocus(s.id)}
            onBlur={() => onFocus(null)}
            className={cx(
              "inline-flex h-9 items-center gap-2 whitespace-nowrap rounded-full border pl-1.5 pr-3 text-[13px] font-semibold transition active:scale-[.97] sm:h-10 sm:pr-3.5 sm:text-[14px]",
              on ? "border-white bg-white text-night shadow-sm" : "border-white/15 bg-night/75 text-white backdrop-blur hover:border-white/40 hover:bg-night",
            )}
          >
            <CourtArt sport={s.id} className="h-6 w-8 rounded-full" />
            {s.name}
            {on && <Check size={14} strokeWidth={2.6} aria-hidden="true" />}
          </button>
        );
      })}
    </div>
  );
}
