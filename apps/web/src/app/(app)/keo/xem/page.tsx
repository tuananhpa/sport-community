"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { ArrowRightLeft, Link2, MessageCircle, MessagesSquare, Phone, QrCode, UserMinus, UserSearch } from "lucide-react";
import { venueBySlug } from "@/lib/data";
import { bestNeed, openNeeds, positionOf, rankForPosition } from "@/lib/skills";
import { InviteButton, PlayerRow, Verified } from "@/components/app/players";
import { formatDay, relativeDay } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { formatPhone } from "@/lib/phone";
import { minToHHMM } from "@/lib/pricing";
import { useMyId, useStore } from "@/lib/store";
import { venueHref } from "@/lib/venue";
import { LineupCourt, loginHref, placeOf } from "@/components/app/common";
import { profileFirst } from "@/components/app/Flow";
import { Avatar, BackLink, Empty, Pill, Qr, ScreenSkeleton, Sheet, SportChip, btn, card, cx, personOf, useHydrated, useNow, useToast } from "@/components/ui";

function askState(m: { invited?: { userId: string; status: string }[] }, id: string, inside: boolean) {
  if (inside) return "in";
  const asked = m.invited?.find((x) => x.userId === id);
  return !asked ? "free" : asked.status === "no" ? "no" : "sent";
}

function kickoffMsOf(date: string, start: number) {
  const [y, mo, d] = date.split("-").map(Number);
  return Date.UTC(y, mo - 1, d, 0, start) - 7 * 3_600_000;
}

function MatchView() {
  const id = useSearchParams().get("id");
  const ME = useMyId();
  const [asked, setAsked] = useState(false);
  const router = useRouter();
  const hydrated = useHydrated();
  const now = useNow(30_000);
  const m = useStore((s) => s.matches.find((x) => x.id === id));
  const me = useStore((s) => s.me);
  const custom = useStore((s) => s.venues);
  const people = useStore((s) => s.people);
  const invite = useStore((s) => s.invites.find((i) => i.matchId === id && i.status === "sent"));
  const { act, sync } = useStore.getState();
  const toast = useToast((s) => s.show);
  const [share, setShare] = useState(false);

  useEffect(() => { if (id) sync(id).then(() => setAsked(true)); }, [id, sync]);
  if (!hydrated || (!m && !asked)) return <ScreenSkeleton />;
  if (!m) return <Empty title="Kèo không còn" text="Kèo đã bị hủy hoặc đường dẫn không đúng." action={<Link href="/keo/" className={btn.primary}>Xem kèo khác</Link>} />;

  const mine = m.members.find((x) => x.userId === ME);
  const going = m.members.filter((x) => x.status === "going");
  const wait = m.members.filter((x) => x.status === "waitlist").sort((a, b) => a.joinedAt - b.joinedAt);
  const host = m.hostId === ME;
  const v = m.venueSlug ? venueBySlug(m.venueSlug, custom) : undefined;
  const url = typeof window !== "undefined" ? `${location.origin}/keo/xem/?id=${m.id}` : "";

  const gaps = openNeeds(m);
  const mySkills = me?.skills?.[m.sport];
  const full = going.length >= m.max;
  const fit = full ? null : bestNeed(m.sport, gaps, mySkills);
  const bioOf = (id: string) => (id === ME ? me?.bio : people.find((p) => p.id === id)?.bio);
  const isIn = (uid: string) => m.members.some((x) => x.userId === uid && x.status === "going");
  const withinOneHour = kickoffMsOf(m.date, m.start) - now < 60 * 60_000;
  const myLeaveRequested = !!m.leaveRequests?.some((r) => r.userId === ME);
  const joined = mine?.status === "going" || mine?.status === "waitlist";

  const answer = async (want: "going" | "declined", pos?: string) => {
    if (!me || (me.mustVerify && want === "going")) return router.push(loginHref(`/keo/xem/?id=${m.id}`));
    if (want === "going" && !(await profileFirst())) return;
    const r = await act("rsvp", { id: m.id, want, pos });
    if (r.ok) toast(r.status === "going" ? "Đã tham gia kèo" : r.status === "waitlist" ? "Kèo đã đủ, bạn đang ở hàng chờ" : "Đã hủy tham gia");
  };

  const askToLeave = async () => {
    if (!me) return router.push(loginHref(`/keo/xem/?id=${m.id}`));
    const r = await act("request-leave", { id: m.id });
    if (r.ok) toast("Đã báo chủ kèo xin rời kèo");
  };

  const Group = ({ title, list, allowTransfer }: { title: string; list: typeof going; allowTransfer?: boolean }) =>
    list.length ? (
      <div>
        <h3 className="text-[14px] text-muted mb-2">{title} <span className="num">{list.length}</span></h3>
        <ul className="space-y-2.5">
          {list.map((x, i) => {
            const pName = personOf(x.userId, me?.name).name;
            const wantsLeave = m.leaveRequests?.some((r) => r.userId === x.userId);
            return (
              <li key={x.userId} className="flex flex-wrap items-center gap-2.5 rounded-inner border border-line/70 bg-raised/50 px-3 py-2">
                <Avatar id={x.userId} size={34} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-medium truncate">{pName}</span>
                    {x.userId === m.hostId && <Pill tone="info">Chủ kèo</Pill>}
                    {wantsLeave && <Pill tone="warn">Xin rời kèo</Pill>}
                    {title === "Hàng chờ" && <span className="text-[13px] text-faint num">#{i + 1}</span>}
                  </div>
                  {x.pos && <p className="text-[13px] text-muted">{positionOf(m.sport, x.pos)?.name}</p>}
                  {bioOf(x.userId) && <p className="text-[14px] text-muted [overflow-wrap:anywhere]">{bioOf(x.userId)}</p>}
                </div>
                {host && x.userId !== ME && !m.cancelled && (
                  <div className="flex items-center gap-1.5">
                    {allowTransfer && (
                      <button
                        type="button"
                        onClick={async () => {
                          if (!confirm(`Chuyển quyền chủ kèo cho ${pName}?`)) return;
                          if ((await act("transfer-host", { id: m.id, userId: x.userId })).ok) toast(`Đã chuyển quyền chủ kèo cho ${pName}`);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-ctl border border-control bg-surface px-2.5 text-[13px] font-medium hover:bg-raised"
                      >
                        <ArrowRightLeft size={13} />
                        Chuyển chủ
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm(`Mời ${pName} ra khỏi kèo?`)) return;
                        if ((await act("kick", { id: m.id, userId: x.userId })).ok) toast(`Đã mời ${pName} ra khỏi kèo`);
                      }}
                      className="inline-flex h-8 items-center gap-1 rounded-ctl border border-control bg-surface px-2.5 text-[13px] font-medium text-bad-ink hover:bg-bad-bg"
                    >
                      <UserMinus size={13} />
                      Mời ra
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    ) : null;

  const hostDigits = (m.hostPhone ?? "").replace(/\D/g, "");

  return (
    <div className="max-w-[900px]">
      <BackLink href="/keo/">Tìm kèo</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-muted num">{relativeDay(m.date) === formatDay(m.date) ? formatDay(m.date) : `${relativeDay(m.date)}, ${formatDay(m.date)}`} · {minToHHMM(m.start)}–{minToHHMM(m.start + m.duration)}</p>
          <h1 className="mt-1 font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">{placeOf(m, custom)}</h1>
          {v && <Link href={venueHref(v)} className="text-accent text-[15px] hover:underline">{v.address}</Link>}
        </div>
        <SportChip id={m.sport} size="md" />
      </div>
      {invite && !m.cancelled && (
        <section className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-card bg-night p-4 text-white sm:p-5" aria-label="Lời mời">
          <p className="text-[17px]"><b className="font-semibold">{personOf(invite.fromId).name}</b> mời bạn{invite.pos ? ` chơi ${positionOf(m.sport, invite.pos)?.name.toLowerCase()}` : " vào kèo này"}.</p>
          <div className="flex gap-2">
            <button onClick={async () => { if (!(await profileFirst())) return; const r = await act("answer", { id: invite.id, yes: true }); if (r.ok) toast(r.status === "waitlist" ? "Kèo vừa đủ, bạn đang ở hàng chờ" : "Đã tham gia kèo"); }} className="h-11 rounded-ctl bg-bib px-5 font-semibold text-[#2a0d00] transition hover:bg-[#ff8450] active:scale-[.98]">Tham gia</button>
            <button onClick={async () => { if ((await act("answer", { id: invite.id, yes: false })).ok) toast("Đã từ chối lời mời"); }} className="h-11 rounded-ctl border border-white/40 px-4 font-medium transition hover:bg-white/10">Từ chối</button>
          </div>
        </section>
      )}
      {m.cancelled && <p className="mt-4 px-4 py-3 rounded-inner bg-bad-bg text-bad-ink">Kèo này đã hủy.</p>}

      <div className="mt-5 grid gap-4 md:grid-cols-[1fr_300px]">
        <div className="min-w-0 space-y-4 order-2 md:order-1">
          <LineupCourt m={m} big className="rounded-card" />
          {gaps.length > 0 && !full && !m.cancelled && (
            <section className="rounded-card bg-bib-pale p-5" aria-labelledby="thieu">
              <h2 id="thieu" className="font-display text-[21px] font-extrabold leading-tight text-[#5c1d02]">Đang thiếu {gaps.map((g) => `${g.count} ${positionOf(m.sport, g.pos)!.name.toLowerCase()}`).join(", ")}</h2>
              {!host && mine?.status !== "going" && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {gaps.map((g) => (
                    <button key={g.pos} onClick={() => answer("going", g.pos)} className={cx("inline-flex h-11 items-center gap-2 rounded-ctl px-4 font-medium transition active:scale-[.97]", fit?.pos === g.pos ? "bg-bib text-[#2a0d00] hover:bg-[#ff8450]" : "bg-surface hover:bg-raised")}>
                      Vào vị trí {positionOf(m.sport, g.pos)!.name.toLowerCase()}
                    </button>
                  ))}
                </div>
              )}
              {!host && !mySkills && <p className="mt-3 text-[15px] text-[#5c1d02]"><Link href={`/tu-danh-gia/?mon=${m.sport}&next=${encodeURIComponent(`/keo/xem/?id=${m.id}`)}`} className="font-medium underline underline-offset-4">Tạo hồ sơ của bạn</Link> để chọn vị trí phù hợp.</p>}
            </section>
          )}
          {host && !full && !m.cancelled && gaps.map((g) => {
            const list = rankForPosition(people.filter((p) => !isIn(p.id) || m.invited?.some((x) => x.userId === p.id)), m.sport, g.pos, true).slice(0, 5);
            return (
              <section key={g.pos} className={cx(card, "p-5")} aria-labelledby={`goi-y-${g.pos}`}>
                <h2 id={`goi-y-${g.pos}`} className="font-semibold">Mời {positionOf(m.sport, g.pos)!.name.toLowerCase()}</h2>
                {list.length ? (
                  <ul className="mt-1 divide-y divide-line">
                    {list.map((r, i) => <PlayerRow key={r.person.id} i={i} person={r.person} sport={m.sport} pos={g.pos} score={r.score} action={<InviteButton state={askState(m, r.person.id, isIn(r.person.id))} onClick={async () => { if ((await act("invite", { id: m.id, userId: r.person.id, pos: g.pos })).ok) toast(`Đã gửi lời mời cho ${r.person.name}`); }} />} />)}
                  </ul>
                ) : (
                  <p className="mt-2 text-[14px] text-muted">Chưa có người chơi ở môn này. Bạn chép đường dẫn gửi cho bạn bè nhé.</p>
                )}
                {list.length > 0 && <Link href={`/nguoi-choi/?mon=${m.sport}&vi-tri=${g.pos}&keo=${m.id}`} className={cx(btn.ghost, "mt-2 w-full")}><UserSearch size={17} />Xem thêm người chơi</Link>}
              </section>
            );
          })}
          <div className={cx(card, "p-5 space-y-5")}>
            <div className="grid grid-cols-3 gap-3 text-center">
              <div><p className="text-[13px] text-faint">Người</p><p className="font-semibold num text-lg">{going.length}/{m.max}</p></div>
              <div><p className="text-[13px] text-faint">Trình độ</p><p className="font-semibold">{m.level}</p></div>
              <div><p className="text-[13px] text-faint">Phí</p><p className="font-semibold num">{m.fee ? formatVND(m.fee) : "Chưa ghi"}</p></div>
            </div>
            {m.note && <p className="px-4 py-3 rounded-inner bg-raised">{m.note}</p>}
            <Group title="Tham gia" list={going} allowTransfer />
            <Group title="Hàng chờ" list={wait} />
            {going.length < m.min && <p className="text-[14px] text-warn-ink">Ít nhất {m.min} người thì chơi, còn thiếu {m.min - going.length}.</p>}
          </div>
        </div>

        <div className="space-y-3 order-1 md:order-2">
          {!m.cancelled && (
            <div className={cx(card, "p-4")}>
              <p className="font-medium mb-3">
                {host ? "Bạn là chủ kèo" : mine?.status === "going" ? "Bạn đang tham gia" : mine?.status === "waitlist" ? "Bạn đang ở hàng chờ" : "Tham gia kèo"}
              </p>
              {!joined ? (
                <button
                  type="button"
                  onClick={() => answer("going", fit?.pos)}
                  className="h-12 w-full rounded-ctl bg-accent font-semibold text-white transition hover:bg-[#175e44] active:scale-[.98]"
                >
                  {going.length >= m.max ? "Vào hàng chờ" : "Tham gia"}
                </button>
              ) : (
                <>
                  <Link href={`/nhom/xem/?id=${m.chatId}`} prefetch={false} className={cx(btn.primary, "h-12 w-full")}><MessagesSquare size={17} />Vào nhóm chat</Link>
                  {host ? (
                    <button type="button" onClick={() => { if (confirm("Hủy cả kèo này? Mọi người trong nhóm sẽ được báo.")) act("cancel-match", { id: m.id }); }} className={cx(btn.danger, "mt-3 w-full")}>Hủy cả kèo</button>
                  ) : mine?.status === "going" && withinOneHour ? (
                    <button type="button" onClick={askToLeave} disabled={myLeaveRequested} className={cx(btn.danger, "mt-3 w-full disabled:opacity-60")}>{myLeaveRequested ? "Đã báo chủ kèo" : "Báo chủ kèo xin rời"}</button>
                  ) : (
                    <button type="button" onClick={() => answer("declined")} className={cx(btn.danger, "mt-3 w-full")}>{mine?.status === "going" ? "Hủy tham gia" : "Rời hàng chờ"}</button>
                  )}
                </>
              )}
              {!host && mine?.status === "going" && (
                <p className="mt-2.5 text-[14px] text-muted">
                  {withinOneHour ? "Còn dưới 1 tiếng là tới giờ chơi, bạn cần báo chủ kèo để rời." : "Bạn tự hủy được tới trước giờ chơi 1 tiếng."}
                </p>
              )}
            </div>
          )}

          {/* The number arrives only once you are in the game */}
          <div className={cx(card, "p-4")}>
            <p className="text-[13px] text-muted">Chủ kèo</p>
            <div className="mt-2 flex items-center gap-2.5">
              <Avatar id={m.hostId} size={36} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold truncate">{personOf(m.hostId, me?.name).name}</p>
                {m.hostPhone && <p className="num text-[14px] font-medium text-ink">{formatPhone(m.hostPhone)}</p>}
              </div>
              {people.find((p) => p.id === m.hostId)?.verified && <Verified short on />}
            </div>
            {bioOf(m.hostId) && <p className="mt-2 text-[15px] [overflow-wrap:anywhere]">{bioOf(m.hostId)}</p>}
            {!hostDigits && !host && !m.cancelled && <p className="mt-3 text-[14px] text-muted">Vào kèo để thấy số điện thoại chủ kèo.</p>}
            {hostDigits && !host && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <a href={`tel:${hostDigits}`} className={cx(btn.ghost, "h-10 text-[14px]")}><Phone size={15} />Gọi chủ kèo</a>
                <a href={`https://zalo.me/${hostDigits}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-ctl bg-[#0a5fd6] px-3 text-[14px] font-medium text-white hover:bg-[#084fb4]"><MessageCircle size={15} />Zalo</a>
              </div>
            )}
          </div>

          <div className={cx(card, "p-4")}>
            <p className="font-medium mb-3">Mời thêm người</p>
            <div className="grid grid-cols-[auto_1fr] gap-2">
              <button className={cx(btn.ghost, "whitespace-nowrap !px-2.5 text-[14px]")} onClick={() => { navigator.clipboard?.writeText(url); toast("Đã chép, giờ dán vào tin nhắn"); }}><Link2 size={16} />Chép đường dẫn</button>
              <button className={cx(btn.ghost, "whitespace-nowrap !px-2.5 text-[14px]")} onClick={() => setShare(true)}><QrCode size={16} />Mã QR</button>
            </div>
          </div>
        </div>
      </div>

      <Sheet open={share} onClose={() => setShare(false)} title="Quét để vào kèo">
        <div className="text-center">
          <div className="mx-auto w-[240px]"><Qr value={url} size={240} label="Mã QR dẫn tới trang kèo" /></div>
          <p className="mt-3 text-muted text-[14px] break-all">{url}</p>
        </div>
      </Sheet>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={<ScreenSkeleton />}>
      <MatchView />
    </Suspense>
  );
}
