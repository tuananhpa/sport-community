"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Check, MapPin, Pencil, Plus, Radio, Sparkles, Users } from "lucide-react";
import { DISTRICTS, LEVELS, LEVEL_NOTES, SPORTS, sportById, type SportId } from "@/lib/data";
import { normalizePhone } from "@/lib/phone";
import { MAX_STRENGTHS, SKILLS, positionOf, strengthNames, type SportProfile } from "@/lib/skills";
import { useStore } from "@/lib/store";
import { CourtArt } from "@/components/CourtArt";
import { RequireLogin } from "@/components/app/common";
import { PositionCourt, Radar, StrengthPicker } from "@/components/app/players";
import { Title, btn, card, cx, field, useToast } from "@/components/ui";

type Draft = { level?: number; positions: string[]; strengths: string[] };
const STEPS = ["Trình độ", "Vị trí", "Điểm mạnh"];
const blank = (p?: SportProfile): Draft => ({ level: p?.level, positions: p?.positions ?? [], strengths: p?.strengths ?? [] });

function Profile() {
  const me = useStore((s) => s.me)!;
  const trusted = useStore((s) => s.trusted);
  const { act, setTrusted, setSafetyWatch } = useStore.getState();
  const toast = useToast((s) => s.show);
  const params = useSearchParams();
  const asked = params.get("mon") as SportId | null;
  const back = params.get("next") ?? "";
  const next = /^\/(?![/\\]|tu-danh-gia)/.test(back) ? back : "";
  const [sport, setSport] = useState<SportId>(asked && SKILLS[asked] ? asked : ((Object.keys(me.skills)[0] as SportId) ?? "bong-da"));
  const [drafts, setDrafts] = useState<Partial<Record<SportId, Draft>>>({});
  const [step, setStep] = useState(me.skills[sport] ? 3 : 0);
  const [busy, setBusy] = useState(false);
  const [friendName, setFriendName] = useState(trusted?.name ?? "");
  const [friendPhone, setFriendPhone] = useState(trusted?.phone ?? "");
  const top = useRef<HTMLDivElement>(null);
  const saved = me.skills[sport];
  const d = drafts[sport] ?? blank(saved);
  const up = (p: Partial<Draft>) => setDrafts({ ...drafts, [sport]: { ...d, ...p } });
  const done = [d.level !== undefined, d.positions.length > 0, d.strengths.length > 0];

  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    top.current?.scrollIntoView({ block: "start", behavior: "smooth" });
  }, [step]);

  const pickSport = (id: SportId) => { setSport(id); setStep(me.skills[id] && !drafts[id] ? 3 : 0); };
  const go = async () => {
    if (step < 2) return setStep(step + 1);
    if (friendName.trim() || friendPhone.trim()) {
      const p = normalizePhone(friendPhone);
      if (!friendName.trim() || !p) {
        toast("Nhập đủ tên và số di động hợp lệ của người thân (hoặc để trống nếu chưa cài)");
        return;
      }
      setTrusted({ name: friendName.trim(), phone: p });
      setSafetyWatch(true);
    }
    setBusy(true);
    const r = await act("save-skills", { sport, ...d, open: true });
    setBusy(false);
    if (!r.ok) return;
    setDrafts({ ...drafts, [sport]: undefined });
    setStep(3);
  };

  return (
    <div>
      <Title>Hồ sơ cá nhân</Title>
      <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="radiogroup" aria-label="Môn">
        {SPORTS.map((s) => (
          <button key={s.id} role="radio" aria-checked={sport === s.id} onClick={() => pickSport(s.id)} className={cx("flex h-12 shrink-0 items-center gap-2.5 whitespace-nowrap rounded-full border pl-2 pr-4 text-[15px] font-medium transition", sport === s.id ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-control")}>
            <CourtArt sport={s.id} className="h-8 w-11 overflow-hidden rounded-[8px] [&>svg]:h-full [&>svg]:w-full" />{s.name}{me.skills[s.id] && <Check size={16} strokeWidth={2.6} aria-label="Đã có hồ sơ" />}
          </button>
        ))}
      </div>

      <div ref={top} className="scroll-mt-20" />
      {step === 3 && saved ? <Result sport={sport} p={saved} next={next} edit={() => { setDrafts({ ...drafts, [sport]: blank(saved) }); setStep(0); }} /> : (
        <section className={cx(card, "mt-5 p-5 sm:p-7")} aria-labelledby="buoc">
          <ol className="mb-6 grid grid-cols-3 gap-2" aria-label="Các bước">
            {STEPS.map((s, i) => (
              <li key={s}>
                <button type="button" disabled={i > 0 && !done.slice(0, i).every(Boolean)} onClick={() => setStep(i)} aria-current={i === step ? "step" : undefined} className="w-full text-left">
                  <span className={cx("block h-1.5 rounded-full transition-colors", i <= step ? "bg-bib" : "bg-line")} />
                  <span className={cx("mt-1.5 block text-[14px]", i === step ? "font-semibold" : "text-muted")}>{s}</span>
                </button>
              </li>
            ))}
          </ol>

          {step === 0 && (
            <>
              <h2 id="buoc" className="font-display text-[24px] font-extrabold leading-tight">Trình độ của bạn</h2>
              <div role="radiogroup" aria-labelledby="buoc" className="mt-4 grid gap-3 sm:grid-cols-2">
                {LEVELS.map((l, i) => {
                  const on = d.level === i;
                  return (
                    <button key={l} type="button" role="radio" aria-checked={on} onClick={() => up({ level: i })} className={cx("flex items-start gap-4 rounded-[16px] border-[1.5px] p-4 text-left transition active:scale-[.99]", on ? "border-bib bg-bib-pale" : "border-line hover:border-control")}>
                      <span aria-hidden="true" className="flex h-11 items-end gap-1">{LEVELS.map((_, k) => <i key={k} className={cx("w-2 rounded-full", k <= i ? "bg-bib" : "bg-line")} style={{ height: 14 + k * 10 }} />)}</span>
                      <span><b className="block text-[18px] font-semibold">{l}</b><span className="text-[15px] text-muted">{LEVEL_NOTES[i]}</span></span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <h2 id="buoc" className="font-display text-[24px] font-extrabold leading-tight">Vị trí chơi</h2>
              <p className="mb-4 mt-1 text-muted">Chọn tối đa 3 vị trí trên sân.</p>
              <div className="mx-auto max-w-[760px]"><PositionCourt sport={sport} label="Chọn vị trí" active={(id) => d.positions.includes(id)} onPick={(id) => (d.positions.includes(id) ? up({ positions: d.positions.filter((x) => x !== id) }) : d.positions.length >= 3 ? toast("Bỏ bớt một vị trí trước khi thêm") : up({ positions: [...d.positions, id] }))} /></div>
              <p className="mt-3 min-h-6 text-[15px]" aria-live="polite">{d.positions.map((p, i) => <span key={p}>{i > 0 && ", "}<b className="font-semibold">{positionOf(sport, p)!.name}</b></span>)}</p>
            </>
          )}
          {step === 2 && (
            <>
              <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                <h2 id="buoc" className="font-display text-[24px] font-extrabold leading-tight">Điểm mạnh</h2>
                <p className="num font-medium text-bib-ink" aria-live="polite">{d.strengths.length}/{MAX_STRENGTHS}</p>
              </div>
              <div className="mt-4"><StrengthPicker sport={sport} pos={d.positions[0]} value={d.strengths} onChange={(strengths) => up({ strengths })} /></div>

              <div className="mt-6 rounded-[16px] border border-line bg-raised/70 p-4 sm:p-5">
                <h3 className="flex items-center gap-2 text-[16px] font-semibold">
                  <Radio size={17} className="text-accent shrink-0" />
                  Người thân nhận cảnh báo an toàn (tùy chọn)
                </h3>
                <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
                  Khi bạn tham gia kèo, hệ thống sẽ tự động theo dõi định vị GPS chạy ngầm trong khung giờ chơi. Nếu phát hiện vị trí bất thường (rời xa khu vực sân đột ngột hoặc mất tín hiệu GPS kéo dài), hệ thống sẽ tự động gửi tin nhắn kèm tọa độ của bạn đến số người thân này. Số này được giữ kín, không hiển thị cho người chơi khác.
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <label className="text-[14px] text-muted">
                    Tên người thân
                    <input value={friendName} onChange={(e) => setFriendName(e.target.value)} placeholder="Ví dụ: Mẹ, Anh trai..." className={cx(field, "mt-1 bg-surface")} />
                  </label>
                  <label className="text-[14px] text-muted">
                    Số điện thoại người thân
                    <input inputMode="tel" value={friendPhone} onChange={(e) => setFriendPhone(e.target.value)} placeholder="09xx xxx xxx" className={cx(field, "num mt-1 bg-surface")} />
                  </label>
                </div>
              </div>
            </>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
            {step > 0 ? <button type="button" className={btn.ghost} onClick={() => setStep(step - 1)}><ArrowLeft size={17} />Quay lại</button> : <span />}
            <button type="button" disabled={!done[step] || busy} onClick={go} className={cx(btn.primary, "h-12 px-6")}>{busy ? "Đang lưu…" : step < 2 ? <>Tiếp tục<ArrowRight size={17} /></> : <><Sparkles size={17} />Lưu hồ sơ</>}</button>
          </div>
        </section>
      )}
    </div>
  );
}

function Result({ sport, p, next, edit }: { sport: SportId; p: SportProfile; next: string; edit: () => void }) {
  const me = useStore((s) => s.me)!;
  const trusted = useStore((s) => s.trusted);
  const safetyWatch = useStore((s) => s.safetyWatch);
  const { act, setTrusted, setSafetyWatch } = useStore.getState();
  const toast = useToast((s) => s.show);
  const best = positionOf(sport, p.best ?? p.positions[0])!;
  const areas = me.areas?.length ? me.areas : me.area ? [me.area] : [];
  const [friend, setFriend] = useState(trusted ?? { name: "", phone: "" });

  const toggleArea = async (label: string) => {
    const has = areas.includes(label);
    if (has && areas.length <= 1) return toast("Cần chọn ít nhất 1 khu vực");
    if (!has && areas.length >= 3) return toast("Chọn tối đa 3 khu vực ưu tiên");
    const updated = has ? areas.filter((x) => x !== label) : [...areas, label];
    if ((await act("save-me", { areas: updated, open: true })).ok) toast("Đã lưu khu vực");
  };

  return (
    <div className="mt-5 grid gap-5 lg:grid-cols-[1.2fr_1fr] [&>*]:min-w-0">
      <section className="overflow-hidden rounded-[20px] bg-night p-6 text-white sm:p-7" aria-labelledby="kq">
        <p className="text-[15px] text-white/80">{sportById(sport).name} · {p.level !== undefined ? LEVELS[p.level] : ""}</p>
        <h2 id="kq" className="mt-1 font-display text-[32px] font-extrabold leading-[1.1] sm:text-[40px]">{best.name}</h2>
        {p.summary && <p className="mt-3 max-w-[54ch] text-[17px] text-white/90">{p.summary}</p>}
        <div className="mt-5 grid items-center gap-5 sm:grid-cols-[1fr_220px]">
          <div>
            <ul className="flex flex-wrap gap-2">{strengthNames(sport, p.strengths).map((s) => <li key={s} className="rounded-full bg-white/12 px-3.5 py-1.5 text-[15px] font-medium">{s}</li>)}</ul>
            {!!p.tips?.length && <div className="mt-5"><p className="font-semibold">Nên tập thêm</p>{p.tips.map((t) => <p key={t} className="mt-1 text-white/80">{t}</p>)}</div>}
          </div>
          <Radar sport={sport} ratings={p.ratings} size={230} />
        </div>
      </section>

      <div className="space-y-4">
        <section className={cx(card, "p-5")} aria-labelledby="tiep">
          <h2 id="tiep" className="font-display text-[22px] font-extrabold">Tìm sân hoặc kèo ngay</h2>
          <div className="mt-4 grid gap-2.5">
            {next && next.startsWith("/san") ? (
              <>
                <Link href={next} className={cx(btn.primary, "h-13 justify-between text-[16px]")}><span className="inline-flex items-center gap-2"><MapPin size={18} />Tìm sân ngay</span><ArrowRight size={18} /></Link>
                <Link href={`/keo/?mon=${sport}`} className={cx(btn.ghost, "h-13 justify-between text-[16px]")}><span className="inline-flex items-center gap-2"><Users size={18} />Tìm kèo đang tuyển</span><ArrowRight size={18} /></Link>
              </>
            ) : (
              <>
                {next && !next.startsWith("/keo") && <Link href={next} className={cx(btn.primary, "h-13 justify-between text-[16px]")}>Tiếp tục<ArrowRight size={18} /></Link>}
                <Link href={next && next.startsWith("/keo") ? next : `/keo/?mon=${sport}`} className={cx(next && !next.startsWith("/keo") ? btn.ghost : btn.primary, "h-13 justify-between text-[16px]")}><span className="inline-flex items-center gap-2"><Users size={18} />Tìm kèo đang tuyển</span><ArrowRight size={18} /></Link>
                <Link href={`/san/?mon=${sport}`} className={cx(btn.ghost, "h-13 justify-between text-[16px]")}><span className="inline-flex items-center gap-2"><MapPin size={18} />Tìm sân gần bạn</span><ArrowRight size={18} /></Link>
              </>
            )}
            <Link href={`/keo/tao/?mon=${sport}`} className={cx(btn.ghost, "h-13 justify-between text-[16px]")}><span className="inline-flex items-center gap-2"><Plus size={18} />Mở kèo mới</span><ArrowRight size={18} /></Link>
          </div>
        </section>

        <section className={cx(card, "p-5")} aria-labelledby="hien">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="hien" className="font-semibold">Khu vực ưu tiên</h2>
            <span className="num text-[13px] font-medium text-muted">{areas.length}/3</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {DISTRICTS.map((x) => {
              const on = areas.includes(x.label);
              return (
                <button
                  key={x.label}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleArea(x.label)}
                  className={cx("h-9 rounded-full border px-3.5 text-[14px] font-medium transition", on ? "border-ink bg-ink text-white" : "border-line bg-surface hover:border-control")}
                >
                  {x.label}
                </button>
              );
            })}
          </div>
          <label className="mt-4 flex items-center gap-3 border-t border-line pt-4 cursor-pointer">
            <input
              type="checkbox"
              checked={!!me.showPhone}
              onChange={async (e) => {
                const showPhone = e.target.checked;
                if ((await act("save-me", { showPhone })).ok) toast(showPhone ? "Đã hiển thị số điện thoại trên hồ sơ" : "Đã ẩn số điện thoại trên hồ sơ");
              }}
              className="size-5 accent-[#1e7a4a]"
            />
            <span className="text-[15px] font-medium">Hiển thị số điện thoại trên hồ sơ</span>
          </label>
        </section>

        <section className={cx(card, "p-5")} aria-labelledby="an-toan-hs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="an-toan-hs" className="flex items-center gap-2 font-semibold">
              <Radio size={17} className="text-accent" />
              Người thân nhận cảnh báo GPS ngầm
            </h2>
            {trusted && (
              <label className="flex items-center gap-2 text-[13px] font-medium cursor-pointer">
                <input
                  type="checkbox"
                  checked={safetyWatch}
                  onChange={(e) => { setSafetyWatch(e.target.checked); toast(e.target.checked ? "Đã bật theo dõi GPS ngầm" : "Đã tắt theo dõi GPS ngầm"); }}
                  className="size-4 accent-[#1e7a4a]"
                />
                Tự chạy ngầm
              </label>
            )}
          </div>
          <p className="mt-1.5 text-[14px] leading-relaxed text-muted">
            Hệ thống theo dõi GPS chạy ngầm trong khung giờ bạn đi kèo và tự động gửi tin nhắn kèm tọa độ đến số này nếu phát hiện bất thường. Thông tin được bảo mật, không hiển thị trên hồ sơ công khai.
          </p>
          <form
            className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={(e) => {
              e.preventDefault();
              const phone = normalizePhone(friend.phone);
              if (!friend.name.trim() || !phone) return toast("Nhập tên và số di động hợp lệ");
              setTrusted({ name: friend.name.trim(), phone });
              setSafetyWatch(true);
              toast(`Đã lưu ${friend.name.trim()} và bật GPS ngầm`);
            }}
          >
            <label className="text-[13px] text-muted">
              Tên người thân
              <input value={friend.name} onChange={(e) => setFriend({ ...friend, name: e.target.value })} placeholder="Mẹ, Anh trai..." className={cx(field, "mt-1")} />
            </label>
            <label className="text-[13px] text-muted">
              Số di động
              <input inputMode="tel" value={friend.phone} onChange={(e) => setFriend({ ...friend, phone: e.target.value })} placeholder="09xx xxx xxx" className={cx(field, "num mt-1")} />
            </label>
            <button className={cx(btn.primary, "self-end")}>Lưu</button>
          </form>
        </section>

        <button type="button" onClick={edit} className={cx(btn.ghost, "w-full")}><Pencil size={16} />Sửa hồ sơ {sportById(sport).name.toLowerCase()}</button>
      </div>
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="tạo hồ sơ cá nhân"><Suspense><Profile /></Suspense></RequireLogin>;
}
