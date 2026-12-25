"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Copy, KeyRound, MessageCircle, Radio } from "lucide-react";
import { DISTRICTS, LEVELS, SPORTS, sportById, type SportId } from "@/lib/data";
import { formatPhone, normalizePhone } from "@/lib/phone";
import { positionOf, type SportProfile } from "@/lib/skills";
import { SAFETY_ALERT } from "@/lib/safety";
import { useStore } from "@/lib/store";
import { RequireLogin } from "@/components/app/common";
import { Radar, Verified } from "@/components/app/players";
import { Avatar, Segmented, Sheet, Title, btn, card, cx, field, useToast } from "@/components/ui";

function Account() {
  const router = useRouter();
  const me = useStore((s) => s.me)!;
  const sms = useStore((s) => s.sms);
  const trusted = useStore((s) => s.trusted);
  const safetyWatch = useStore((s) => s.safetyWatch);
  const { act, setTrusted, setSafetyWatch } = useStore.getState();
  const toast = useToast((s) => s.show);
  const [name, setName] = useState(me.name);
  const [areas, setAreas] = useState<string[]>(me.areas?.length ? me.areas : me.area ? [me.area] : []);
  const [friend, setFriend] = useState(trusted ?? { name: "", phone: "" });
  const [curPass, setCurPass] = useState("");
  const [newPass, setNewPass] = useState("");
  const [recovery, setRecovery] = useState<string | null>(null);
  const [del, setDel] = useState(false);
  const [err, setErr] = useState("");
  const rated = SPORTS.flatMap((s) => (me.skills[s.id] ? [[s.id, me.skills[s.id]!] as [SportId, SportProfile]] : []));

  const toggleArea = (label: string) => {
    if (areas.includes(label)) {
      if (areas.length <= 1) return toast("Cần chọn ít nhất 1 khu vực");
      setAreas(areas.filter((x) => x !== label));
    } else {
      if (areas.length >= 3) return toast("Chọn tối đa 3 khu vực ưu tiên");
      setAreas([...areas, label]);
    }
  };

  return (
    <div className="max-w-[860px] space-y-4">
      <Title>Tài khoản</Title>

      <section className={cx(card, "p-5")} aria-labelledby="hs">
        <div className="flex items-center gap-4">
          <Avatar id={me.id} size={56} />
          <div className="min-w-0 flex-1">
            <h2 id="hs" className="truncate text-lg font-semibold">{me.name}</h2>
            <p className="num text-muted">{formatPhone(me.phone)}{areas.length > 0 && ` · ${areas.join(", ")}`}</p>
            {me.verified && <p className="mt-0.5"><Verified on /></p>}
          </div>
        </div>
        <form
          className="mt-4 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            if (name.trim().length < 2) return toast("Tên cần ít nhất 2 ký tự");
            if ((await act("save-me", { name: name.trim(), areas, open: true })).ok) toast("Đã lưu");
          }}
        >
          <label className="block text-[14px] text-muted">
            Tên hiển thị
            <input value={name} maxLength={40} onChange={(e) => setName(e.target.value)} className={cx(field, "mt-1")} />
          </label>

          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[14px] text-muted">Khu vực ưu tiên</span>
              <span className="num text-[13px] font-medium text-muted">{areas.length}/3</span>
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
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
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={!!me.showPhone}
                onChange={async (e) => {
                  const showPhone = e.target.checked;
                  if ((await act("save-me", { showPhone })).ok) toast(showPhone ? "Đã hiện số điện thoại trên hồ sơ" : "Đã ẩn số điện thoại trên hồ sơ");
                }}
                className="size-5 accent-[#1e7a4a]"
              />
              <span className="text-[15px] font-medium">Hiển thị số điện thoại trên hồ sơ</span>
            </label>
            <button className={btn.primary}>Lưu thay đổi</button>
          </div>
        </form>
        {me.mustVerify && <Link href="/dang-nhap/?next=/tai-khoan/" className={cx(btn.primary, "mt-3 w-full")}>Xác thực số điện thoại</Link>}
      </section>

      <section className="rounded-card bg-night p-5 text-white" aria-labelledby="sc">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 id="sc" className="font-display text-[21px] font-extrabold">Hồ sơ của tôi</h2>
          <Link href="/tu-danh-gia/" className="inline-flex h-10 items-center rounded-ctl bg-bib px-4 font-semibold text-[#2a0d00] transition hover:bg-[#ff8450]">{rated.length ? "Sửa hoặc thêm môn" : "Tạo hồ sơ"}</Link>
        </div>
        {rated.length ? (
          <ul className="mt-4 flex flex-wrap gap-x-8 gap-y-4">
            {rated.map(([id, p]) => (
              <li key={id}>
                <Link href={`/tu-danh-gia/?mon=${id}`} className="flex items-center gap-3">
                  <Radar sport={id} ratings={p.ratings} size={92} labels={false} />
                  <span><b className="block font-medium">{sportById(id).name}</b><span className="text-[14px] text-white/75">{positionOf(id, p.best ?? p.positions[0])?.name}{p.level !== undefined && ` · ${LEVELS[p.level]}`}</span></span>
                </Link>
              </li>
            ))}
          </ul>
        ) : <p className="mt-2 text-white/80">Chọn trình độ, vị trí và điểm mạnh để tham gia kèo phù hợp.</p>}
      </section>

      {SAFETY_ALERT && (
      <section id="nguoi-than" className={cx(card, "p-5 scroll-mt-20")} aria-labelledby="nt">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="nt" className="font-semibold flex items-center gap-2"><Radio size={17} className="text-accent" />Người thân nhận cảnh báo GPS</h2>
          {trusted && (
            <label className="flex items-center gap-2 text-[14px] font-medium cursor-pointer">
              <input type="checkbox" checked={safetyWatch} onChange={(e) => { setSafetyWatch(e.target.checked); toast(e.target.checked ? "Đã bật theo dõi GPS ngầm" : "Đã tắt theo dõi GPS ngầm"); }} className="size-4 accent-[#1e7a4a]" />
              Chạy ngầm khi đi kèo
            </label>
          )}
        </div>
        <p className="mt-1 text-[15px] leading-relaxed text-muted">Khi bạn đi kèo, hệ thống tự động theo dõi định vị GPS chạy ngầm trong khung giờ chơi. Nếu phát hiện vị trí bất thường (đi xa khu vực sân đột ngột hoặc mất tín hiệu kéo dài), hệ thống tự động gửi tin nhắn kèm tọa độ GPS tới số người thân này. Số này được giữ kín, không hiển thị cho người chơi khác.</p>
        <form
          className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            const p = normalizePhone(friend.phone);
            if (!friend.name.trim() || !p) return toast("Nhập tên và số di động hợp lệ");
            setTrusted({ name: friend.name.trim(), phone: p });
            setSafetyWatch(true);
            toast(`Đã lưu ${friend.name.trim()} và bật GPS ngầm`);
          }}
        >
          <label className="text-[14px] text-muted">Tên người thân<input value={friend.name} onChange={(e) => setFriend({ ...friend, name: e.target.value })} className={cx(field, "mt-1")} /></label>
          <label className="text-[14px] text-muted">Số di động<input inputMode="tel" value={friend.phone} onChange={(e) => setFriend({ ...friend, phone: e.target.value })} className={cx(field, "num mt-1")} /></label>
          <button className={cx(btn.primary, "self-end")}>Lưu</button>
        </form>
      </section>
      )}

      {!sms && (
        <section className={cx(card, "p-5")} aria-labelledby="mk">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="mk" className="font-semibold flex items-center gap-2"><KeyRound size={17} className="text-accent" />Mật khẩu & mã khôi phục</h2>
            <button
              type="button"
              onClick={async () => {
                const r = await act("new-recovery", {});
                if (r.ok && r.recoveryCode) { setRecovery(r.recoveryCode); toast("Đã tạo mã khôi phục mới"); }
              }}
              className={cx(btn.ghost, "h-9 px-3 text-[13px]")}
            >
              Tạo mã khôi phục
            </button>
          </div>
          <p className="mt-1 text-[14px] text-muted">Dùng mã khôi phục 8 ký tự để tự đặt lại mật khẩu ngay trên trang Đăng nhập nếu quên.</p>
          {recovery && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-inner border border-accent/30 bg-accent-pale/50 px-3.5 py-2.5">
              <code className="num text-[18px] font-extrabold tracking-[0.12em] text-ink">{recovery}</code>
              <button type="button" onClick={() => { navigator.clipboard?.writeText(recovery); toast("Đã chép mã khôi phục"); }} className="inline-flex h-8 items-center gap-1 rounded-ctl border border-control bg-surface px-2.5 text-[13px] font-medium hover:bg-raised">
                <Copy size={13} />Chép mã
              </button>
            </div>
          )}
          <form
            className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]"
            onSubmit={async (e) => {
              e.preventDefault();
              if (newPass.length < 8) return toast("Mật khẩu mới cần từ 8 ký tự");
              const r = await act("change-password", { currentPass: curPass, newPass });
              if (r.ok) {
                setCurPass("");
                setNewPass("");
                if (r.recoveryCode) setRecovery(r.recoveryCode);
                toast("Đã đổi mật khẩu");
              }
            }}
          >
            <label className="text-[14px] text-muted">Mật khẩu hiện tại<input type="password" value={curPass} onChange={(e) => setCurPass(e.target.value)} className={cx(field, "mt-1")} /></label>
            <label className="text-[14px] text-muted">Mật khẩu mới (từ 8 ký tự)<input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} className={cx(field, "mt-1")} /></label>
            <button className={cx(btn.primary, "self-end")}>Đổi mật khẩu</button>
          </form>
        </section>
      )}

      <section className={cx(card, "flex flex-wrap items-center justify-between gap-3 p-5")} aria-labelledby="vt">
        <div><h2 id="vt" className="font-semibold">Vai trò sử dụng</h2><p className="text-[15px] text-muted">Chủ sân đăng sân, xem lịch và xác nhận giờ đặt.</p></div>
        <Segmented label="Vai trò" value={me.role} onChange={async (role) => { if ((await act("save-me", { role })).ok && role === "owner") router.push("/quan-ly/"); }} options={[{ value: "player", label: "Người chơi" }, { value: "owner", label: "Chủ sân" }]} />
      </section>

      <div className="flex flex-wrap gap-2">
        <Link href="/lien-he/" className={btn.ghost}><MessageCircle size={17} />Liên hệ admin</Link>
        <button className={btn.ghost} onClick={async () => { if ((await act("logout")).ok) router.push("/"); }}>Đăng xuất</button>
        <button className={btn.danger} onClick={() => { setErr(""); setDel(true); }}>Xóa tài khoản</button>
      </div>

      <Sheet open={del} onClose={() => setDel(false)} title="Xóa tài khoản">
        <p>Tên, số điện thoại và hồ sơ của bạn sẽ bị xóa vĩnh viễn.</p>
        {err && <p role="alert" className="mt-3 text-bad-ink">{err}</p>}
        <button className={cx(btn.danger, "mt-4 w-full")} onClick={async () => { const r = await act("delete-me", {}, true); if (!r.ok) return setErr(r.error); router.push("/"); }}>Xóa vĩnh viễn</button>
      </Sheet>
    </div>
  );
}

export default function Page() {
  return <RequireLogin what="xem tài khoản"><Account /></RequireLogin>;
}
