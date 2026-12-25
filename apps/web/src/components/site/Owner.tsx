"use client";

import Link from "next/link";
import { useState } from "react";
import { useSearchParams } from "next/navigation";
import { DISTRICTS, SPORTS, sportById, type SportId } from "@/lib/data";
import { useStore } from "@/lib/store";
import { siteBtn } from "./chrome";

const GAINS = [
  { t: "Khách tìm thấy sân", d: "Sân hiện trên bản đồ và danh sách cho người chơi quanh khu vực, kèm ảnh, giờ mở cửa và số Zalo." },
  { t: "Một lịch cho mọi kênh", d: "Khách đặt trên trang, khách gọi điện, giờ bạn chặn để bảo trì: tất cả nằm trên một lưới theo sân con." },
  { t: "Có kèo ngay tại sân", d: "Người chơi mở kèo ở sân của bạn rồi rủ thêm người. Trang sân hiện sẵn các kèo sắp tới." },
  { t: "Đỡ trả lời lặp lại", d: "Ảnh bảng giá, địa chỉ và chính sách hủy hiện sẵn trên trang sân. Khách xem trước rồi mới nhắn." },
];

const STEPS = [
  { n: "1", t: "Gửi thông tin", d: "Tên sân, khu vực, số điện thoại. Mất một phút." },
  { n: "2", t: "Đăng ảnh và giờ mở cửa", d: "Ảnh thật của sân và ảnh bảng giá. Chưa có giá thì để số Zalo cho khách hỏi." },
  { n: "3", t: "Nhận khách", d: "Admin duyệt xong thì sân hiện cho người chơi. Bạn xem lịch và trả lời yêu cầu ở trang Quản lý." },
];

const clean = (p: string) => p.replace(/[\s.-]/g, "");
const PHONE_OK = /^(0|\+84)\d{9}$/;

function LeadForm() {
  const params = useSearchParams();
  const [f, setF] = useState({ name: params.get("ten") ?? "", district: DISTRICTS[0]?.label ?? "", phone: "", sport: SPORTS[0].id as string, courts: "2" });
  const [err, setErr] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const act = useStore((s) => s.act);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (f.name.trim().length < 3) return setErr("Nhập tên sân, ít nhất 3 ký tự.");
    if (!PHONE_OK.test(clean(f.phone))) return setErr("Số điện thoại chưa đúng, ví dụ 0903 214 615.");
    setBusy(true);
    const r = await act("lead", { name: f.name.trim(), reach: clean(f.phone), text: `Đăng sân ${sportById(f.sport as SportId).name}, ${f.district}, ${f.courts} sân con.` }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    setErr(null);
    setSent(true);
  };

  const input = "mt-1.5 h-12 w-full rounded-ctl border border-control bg-white px-3 text-[16px] text-ink outline-none focus:border-ink";

  if (sent)
    return (
      <div role="status" className="rounded-card bg-white p-7 text-ink md:w-[480px]">
        <p className="text-[22px] font-semibold">Đã nhận thông tin {f.name}.</p>
        <p className="mt-2 text-[16px] text-muted">Admin sẽ gọi lại số {f.phone}. Trong lúc chờ, bạn có thể đăng nhập và tự đăng sân luôn.</p>
        <Link href="/quan-ly/san/moi/" className={`${siteBtn} mt-6 bg-ink text-white hover:bg-night-2`}>Bắt đầu đăng sân</Link>
      </div>
    );

  return (
    <form onSubmit={submit} noValidate className="rounded-card bg-white p-6 text-ink md:w-[480px] md:p-7">
      <p className="text-[20px] font-semibold">Đăng ký đưa sân lên</p>
      <label className="mt-5 block text-[14px] font-medium" htmlFor="l-name">Tên sân</label>
      <input id="l-name" value={f.name} onChange={set("name")} placeholder="Sân cầu lông Ánh Sáng" className={input} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        <div>
          <label className="block text-[14px] font-medium" htmlFor="l-district">Khu vực</label>
          <select id="l-district" value={f.district} onChange={set("district")} className={input}>
            {DISTRICTS.map((d) => <option key={d.label}>{d.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-[14px] font-medium" htmlFor="l-sport">Môn chính</label>
          <select id="l-sport" value={f.sport} onChange={set("sport")} className={input}>
            {SPORTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-[1fr_120px] gap-3">
        <div>
          <label className="block text-[14px] font-medium" htmlFor="l-phone">Số điện thoại</label>
          <input id="l-phone" type="tel" inputMode="tel" autoComplete="tel" value={f.phone} onChange={set("phone")} placeholder="0903 214 615" className={input} />
        </div>
        <div>
          <label className="block text-[14px] font-medium" htmlFor="l-courts">Số sân con</label>
          <input id="l-courts" type="number" min={1} max={40} value={f.courts} onChange={set("courts")} className={input} />
        </div>
      </div>
      {err && <p role="alert" className="mt-4 text-[15px] font-medium text-bad-ink">{err}</p>}
      <button disabled={busy} className={`${siteBtn} mt-6 h-[52px] w-full bg-ink text-white hover:bg-night-2 disabled:opacity-50`}>{busy ? "Đang gửi…" : "Gửi thông tin"}</button>
      <p className="mt-3 text-[14px] text-muted">Chỉ admin đọc được thông tin này.</p>
    </form>
  );
}

export function OwnerPage() {
  return (
    <>
      <section className="mx-auto grid max-w-[1360px] gap-10 px-5 pb-16 pt-12 md:grid-cols-12 md:px-10 xl:px-0 md:pb-24 md:pt-20">
        <div className="md:col-span-6">
          <h1 className="text-[clamp(40px,11vw,56px)] leading-[1.02] md:text-[clamp(52px,5.4vw,84px)]">
            Lấp giờ trống,
            <br />
            khỏi trực máy
          </h1>
          <p className="mt-8 max-w-[42ch] text-[18px]">
            Đăng sân với ảnh thật, giờ mở cửa và số Zalo. Người chơi tự tìm thấy, tự hỏi và tự rủ thêm người. Đăng sân miễn phí.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-4">
            <a href="#dang-ky" className={`${siteBtn} bg-night text-chalk hover:bg-night-2`}>Đăng ký đưa sân lên</a>
            <Link href="/quan-ly/san/moi/" className="text-[16px] font-medium underline decoration-2 underline-offset-[6px]">Tôi đã có tài khoản</Link>
          </div>
        </div>
        <img src="/assets/evening-of-trung-kinh-ha-football-ground.jpg" alt="Sân bóng Trung Kính Hạ, Hà Nội, lúc chiều tối" width={1600} height={1200} className="aspect-[4/3] w-full rounded-card bg-line object-cover md:col-span-6" />
      </section>

      <section aria-labelledby="loi-ich" className="mx-auto max-w-[1360px] px-5 pb-16 md:grid md:grid-cols-12 md:gap-8 md:px-10 md:pb-24 xl:px-0">
        <h2 id="loi-ich" className="text-[clamp(28px,7.6vw,36px)] leading-[1.08] md:col-span-4 md:text-[42px]">Chủ sân được gì</h2>
        <dl className="mt-6 md:col-span-8 md:mt-0">
          {GAINS.map((g) => (
            <div key={g.t} className="border-b border-night/20 py-4 first:border-t md:grid md:grid-cols-[220px_1fr] md:gap-6 md:py-5">
              <dt className="text-[19px] font-semibold">{g.t}</dt>
              <dd className="mt-1 max-w-[52ch] text-[17px] text-moss md:mt-0">{g.d}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="ba-buoc" className="mx-auto max-w-[1360px] px-5 pb-16 md:px-10 md:pb-24 xl:px-0">
        <h2 id="ba-buoc" className="text-[clamp(28px,7.6vw,36px)] leading-[1.08] md:text-[42px]">Ba bước lên sân</h2>
        <ol className="mt-6 grid gap-6 md:mt-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((s) => (
            <li key={s.n} className="flex gap-4 md:block">
              <span className="num font-display text-[44px] font-extrabold leading-none text-bib-ink">{s.n}</span>
              <div className="md:mt-3">
                <p className="text-[20px] font-semibold">{s.t}</p>
                <p className="mt-1 max-w-[36ch] text-[17px] text-moss">{s.d}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section id="dang-ky" aria-label="Đăng ký" className="bg-night-2 text-chalk">
        <div className="mx-auto grid max-w-[1360px] gap-10 px-5 py-14 md:grid-cols-12 md:items-center md:px-10 md:py-24 xl:px-0">
          <div className="md:col-span-5">
            <h2 className="text-[clamp(36px,10vw,48px)] leading-[1.04] md:text-[clamp(44px,4.6vw,68px)]">
              Để lại số,
              <br />
              admin gọi
            </h2>
            <p className="mt-6 max-w-[38ch] text-[17px]">Admin hỏi thêm về sân và giúp bạn đưa ảnh, bảng giá lên trang nếu cần.</p>
          </div>
          <div className="md:col-span-6 md:col-start-7">
            <LeadForm />
          </div>
        </div>
      </section>
    </>
  );
}
