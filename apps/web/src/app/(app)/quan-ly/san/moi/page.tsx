"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ImagePlus, X } from "lucide-react";
import { DISTRICTS, SPORTS, distanceKm, type SportId, type Venue } from "@/lib/data";
import { FEATURES } from "@/lib/features";
import { formatVND } from "@/lib/money";
import { uploadImage } from "@/lib/upload";
import { minToHHMM } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { GoogleMap, type Spot } from "@/components/app/GoogleMap";
import { RequireOwner } from "@/components/app/owner";
import { formatPhone, normalizeContact, normalizePhone } from "@/lib/phone";
import { thumb } from "@/lib/venue";
import { BackLink, Segmented, btn, card, cx, field, useToast } from "@/components/ui";

const STEPS = ["Thông tin", "Địa chỉ", "Ảnh thật", "Sân con", "Bảng giá", "Hủy sân"];
const AMENITIES = ["Gửi xe máy", "Gửi xe hơi", "Đèn LED", "Máy lạnh", "Nước uống", "Phòng thay đồ", "Thuê dụng cụ", "Căn tin"];

/** "10.7791, 106.6669", as Google Maps copies it. Null when it is not a point near the chosen area. */
const parsePin = (s: string, area: string) => {
  const m = s.match(/(\d{1,2}\.\d+)\s*,\s*(\d{2,3}\.\d+)/);
  const p = m && { lat: +m[1], lng: +m[2] };
  const near = DISTRICTS.find((x) => x.label === area)!;
  return p && distanceKm(p, near) < 60 ? p : null;
};

function Wizard() {
  const router = useRouter();
  const me = useStore((s) => s.me)!;
  const act = useStore((s) => s.act);
  const [busy, setBusy] = useState(false);
  const toast = useToast((s) => s.show);
  const [step, setStep] = useState(0);
  const [err, setErr] = useState("");
  const [spot, setSpot] = useState<Spot | null>(null);
  const [d, setD] = useState({
    name: "",
    sport: "cau-long" as SportId,
    description: "",
    phone: me.phone,
    zalo: "",
    priced: false,
    boards: [] as string[],
    amenities: ["Gửi xe máy"] as string[],
    district: DISTRICTS[1].label,
    address: "",
    pin: "",
    photos: [] as string[],
    courts: 4,
    open: 360,
    close: 1320,
    peakFrom: 1020,
    wdDay: 80000,
    wdPeak: 120000,
    we: 120000,
    holdMinutes: 10,
    depositPercent: 0,
    cancelPolicy: "Bận thì báo sân trước 6 giờ.",
  });
  const up = (p: Partial<typeof d>) => { setErr(""); setD((x) => ({ ...x, ...p })); };
  const add = async (key: "photos" | "boards", max: number, files: FileList | null) => {
    setErr("");
    setBusy(true);
    // One at a time: a phone on mobile data keeps the photos that made it.
    for (const f of Array.from(files ?? []).slice(0, max - d[key].length)) {
      const r = f.size > 15 * 1024 * 1024 ? { ok: false as const, error: `${f.name} nặng hơn 15 MB.` } : await uploadImage(f);
      if (!r.ok) { setErr(r.error); break; }
      setD((x) => ({ ...x, [key]: [...x[key], r.url] }));
    }
    setBusy(false);
  };

  const check = (): string => {
    if (step === 0 && d.name.trim().length < 4) return "Nhập tên sân, ít nhất 4 ký tự.";
    if (step === 0 && !normalizeContact(d.phone)) return "Số điện thoại chưa đúng, ví dụ 0903 214 615 hoặc 028 3811 2233.";
    if (step === 0 && d.zalo.trim() && !normalizePhone(d.zalo)) return "Số Zalo chưa đúng. Để trống nếu trùng số điện thoại.";
    if (step === 1 && d.address.trim().length < 6) return "Nhập địa chỉ đầy đủ (số nhà, đường, phường).";
    if (step === 1 && d.pin.trim() && !parsePin(d.pin, d.district)) return `Tọa độ chưa đúng hoặc không nằm ở ${d.district}. Chép lại từ Google Maps, hoặc để trống.`;
    if (step === 2 && d.photos.length < 3) return `Cần tối thiểu 3 ảnh thật, bạn mới có ${d.photos.length}.`;
    if (step === 3 && (d.courts < 1 || d.courts > 20)) return "Số sân con từ 1 đến 20.";
    if (step === 4 && d.open >= d.close) return "Giờ mở cửa phải trước giờ đóng cửa.";
    if (step === 4 && d.priced && (d.peakFrom <= d.open || d.peakFrom >= d.close)) return "Giờ cao điểm phải nằm giữa giờ mở và giờ đóng cửa.";
    if (step === 4 && d.priced && [d.wdDay, d.wdPeak, d.we].some((p) => p < 10000)) return "Giá mỗi giờ tối thiểu 10.000đ.";
    if (step === 4 && d.priced && !d.boards.length) return "Thêm ít nhất một ảnh bảng giá để khách đối chiếu.";
    return "";
  };
  const place = () => {
    const dist = DISTRICTS.find((x) => x.label === d.district)!;
    const pin = parsePin(d.pin, d.district);
    return { address: `${d.address.trim()}, ${d.district}`, ...(pin ?? { lat: dist.lat, lng: dist.lng }), byAddress: pin ? undefined : true };
  };
  const next = async () => {
    const e = check();
    setErr(e);
    if (e) return;
    if (step < STEPS.length - 1) return setStep(step + 1);
    const slug = `moi-${Date.now().toString(36)}`;
    const v: Partial<Venue> = {
      slug,
      name: d.name.trim(),
      sport: d.sport,
      district: d.district,
      ...place(),
      photos: d.photos,
      description: d.description.trim(),
      amenities: d.amenities,
      open: d.open,
      close: d.close,
      phone: formatPhone(normalizeContact(d.phone)!),
      zalo: d.zalo.trim() ? formatPhone(normalizePhone(d.zalo)!) : undefined,
      holdMinutes: d.holdMinutes,
      depositPercent: d.depositPercent,
      cancelPolicy: d.cancelPolicy,
      courts: Array.from({ length: d.courts }, (_, i) => ({ id: `${slug}-${i + 1}`, name: `Sân ${i + 1}` })),
      priceBoards: d.priced ? d.boards : undefined,
      rules: !d.priced ? [] : [
        { dayType: "weekday", from: d.open, to: d.peakFrom, price: d.wdDay },
        { dayType: "weekday", from: d.peakFrom, to: d.close, price: d.wdPeak },
        { dayType: "weekend", from: d.open, to: d.close, price: d.we },
      ],
    };
    setBusy(true);
    const r = await act("add-venue", { venue: v }, true);
    setBusy(false);
    if (!r.ok) return setErr(r.error);
    toast("Đã gửi, admin duyệt xong là sân hiển thị");
    router.push("/quan-ly/san/");
  };

  const hours = Array.from({ length: 41 }, (_, i) => 240 + i * 30);
  const L = ({ id, children }: { id: string; children: React.ReactNode }) => <label htmlFor={id} className="block text-[15px] font-medium mb-1.5">{children}</label>;

  return (
    <div className="max-w-[720px]">
      <BackLink href="/quan-ly/san/">Sân của tôi</BackLink>
      <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">Đăng sân mới</h1>
      <ol className="mt-4 grid grid-cols-6 gap-1.5" aria-label="Các bước">
        {STEPS.map((s, i) => (
          <li key={s} aria-current={i === step ? "step" : undefined}>
            <button type="button" disabled={i > step} onClick={() => setStep(i)} className="w-full text-left disabled:cursor-default">
              <span className={cx("block h-1.5 rounded-full", i <= step ? "bg-accent" : "bg-line")} />
              <span className={cx("hidden sm:block text-[13px] mt-1.5", i === step ? "text-ink font-medium" : "text-faint")}>{s}</span>
            </button>
          </li>
        ))}
      </ol>
      <p className="sm:hidden text-[14px] mt-2 text-muted">Bước {step + 1}/6 · {STEPS[step]}</p>

      <form onSubmit={(e) => { e.preventDefault(); next(); }} className={cx(card, "p-5 mt-4 space-y-5")}>
        {step === 0 && (
          <>
            <div><L id="n">Tên sân</L><input id="n" value={d.name} onChange={(e) => up({ name: e.target.value })} placeholder="Ví dụ: Cầu lông Phú Mỹ" className={field} autoFocus /></div>
            <div><L id="s">Môn chính</L><select id="s" value={d.sport} onChange={(e) => up({ sport: e.target.value as SportId })} className={field}>{SPORTS.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
            <div><L id="ds">Mô tả</L><textarea id="ds" rows={3} value={d.description} onChange={(e) => up({ description: e.target.value })} placeholder="Mặt sân, đèn, có mái che không, chỗ gửi xe…" className={cx(field, "h-auto py-2.5")} /></div>
            <div><L id="ph">Số điện thoại</L><input id="ph" inputMode="tel" value={d.phone} onChange={(e) => up({ phone: e.target.value })} className={field} /></div>
            <div><L id="za">Số Zalo</L><input id="za" inputMode="tel" value={d.zalo} onChange={(e) => up({ zalo: e.target.value })} placeholder="Để trống nếu trùng số điện thoại" className={field} /></div>
            <fieldset><legend className="text-[15px] font-medium mb-1.5">Tiện ích</legend>
              <div className="flex flex-wrap gap-2">{AMENITIES.map((a) => { const on = d.amenities.includes(a); return <button type="button" key={a} aria-pressed={on} onClick={() => up({ amenities: on ? d.amenities.filter((x) => x !== a) : [...d.amenities, a] })} className={cx("h-9 px-3 rounded-full border text-[14px] transition", on ? "bg-ink text-white border-ink" : "bg-surface border-control")}>{a}</button>; })}</div>
            </fieldset>
          </>
        )}
        {step === 1 && (
          <>
            <div><L id="di">Quận / huyện</L><select id="di" value={d.district} onChange={(e) => up({ district: e.target.value })} className={field}>{DISTRICTS.map((x) => <option key={x.label}>{x.label}</option>)}</select></div>
            <div><L id="ad">Địa chỉ</L><input id="ad" value={d.address} onChange={(e) => up({ address: e.target.value })} placeholder="Số nhà, đường, phường" className={field} autoFocus /></div>
            <div>
              <L id="pin">Tọa độ trên Google Maps</L>
              <input id="pin" value={d.pin} onChange={(e) => up({ pin: e.target.value })} aria-describedby="pinh" placeholder="10.7791, 106.6669" className={cx(field, "num")} />
              <p id="pinh" className="mt-1.5 text-[14px] text-muted">Không bắt buộc, nhưng có thì ghim luôn đúng. Trên điện thoại, nhấn giữ đúng chỗ sân trong Google Maps rồi chép dãy số hiện ra. Trên máy tính, bấm chuột phải vào sân.</p>
            </div>
            <button type="button" className={btn.ghost} onClick={() => { const e = check(); setErr(e); setSpot(e ? null : { name: d.name.trim(), ...place() }); }}>Xem ghim trên bản đồ</button>
            {spot && <><GoogleMap spot={spot} className="h-[340px]" />{spot.byAddress && <p className="text-[14px] text-muted">Không thấy ghim đỏ thì Google chưa nhận ra địa chỉ này. Bạn dán tọa độ vào ô trên.</p>}</>}
          </>
        )}
        {step === 2 && (
          <>
            <p className="text-muted">Người chơi chọn sân qua ảnh. Chụp toàn cảnh, mặt sân và khu tiện ích. Ảnh đầu tiên là ảnh bìa.</p>
            <ul className="grid grid-cols-3 sm:grid-cols-4 gap-2">
              {d.photos.map((p, i) => (
                <li key={i} className="relative aspect-square rounded-inner overflow-hidden bg-line">
                  <img src={thumb(p)} alt={`Ảnh ${i + 1}`} className="size-full object-cover" />
                  {i === 0 && <span className="absolute left-1.5 top-1.5 px-2 h-6 grid place-items-center rounded-full bg-ink/85 text-white text-[12px]">Ảnh bìa</span>}
                  <button type="button" onClick={() => up({ photos: d.photos.filter((_, k) => k !== i) })} className="absolute right-1.5 top-1.5 grid place-items-center size-7 rounded-full bg-ink/80 text-white" aria-label={`Bỏ ảnh ${i + 1}`}><X size={14} /></button>
                </li>
              ))}
              {d.photos.length < 15 && (
                <li>
                  <label className="aspect-square rounded-inner border-2 border-dashed border-control grid place-items-center text-muted cursor-pointer hover:border-ink hover:text-ink text-center text-[13px] p-2">
                    <span><ImagePlus className="mx-auto mb-1" size={22} />{busy ? "Đang tải…" : "Tải ảnh lên"}</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-describedby="phh" disabled={busy} onChange={(e) => add("photos", 15, e.target.files)} />
                  </label>
                </li>
              )}
            </ul>
            <p id="phh" className="text-[13px] text-faint">Tối thiểu 3, tối đa 15 ảnh. JPG, PNG hoặc WEBP, mỗi ảnh tối đa 15 MB.</p>
          </>
        )}
        {step === 3 && (
          <>
            <div><L id="c">Số sân con</L><input id="c" type="number" min={1} max={20} value={d.courts} onChange={(e) => up({ courts: +e.target.value })} className={cx(field, "num w-32")} /></div>
            <p className="text-muted text-[15px]">Các sân sẽ có tên {Array.from({ length: Math.min(d.courts, 4) }, (_, i) => `Sân ${i + 1}`).join(", ")}{d.courts > 4 ? "…" : ""}. Cần đổi tên thì nhắn admin.</p>
          </>
        )}
        {step === 4 && (
          <>
            <Segmented label="Bảng giá" value={d.priced ? "co" : "chua"} onChange={(x) => up({ priced: x === "co" })} options={[{ value: "chua", label: "Chưa có giá" }, { value: "co", label: "Đã có giá" }]} />
            {!d.priced && <p className="text-muted">Trang sân sẽ hiện số điện thoại và nút Zalo để khách hỏi giá trực tiếp.</p>}
            <div className={cx("grid gap-3", d.priced ? "grid-cols-3" : "grid-cols-2")}>
              <div><L id="op">Mở cửa</L><select id="op" value={d.open} onChange={(e) => up({ open: +e.target.value })} className={field}>{hours.map((h) => <option key={h} value={h}>{minToHHMM(h)}</option>)}</select></div>
              {d.priced && <div><L id="pk">Cao điểm từ</L><select id="pk" value={d.peakFrom} onChange={(e) => up({ peakFrom: +e.target.value })} className={field}>{hours.map((h) => <option key={h} value={h}>{minToHHMM(h)}</option>)}</select></div>}
              <div><L id="cl">Đóng cửa</L><select id="cl" value={d.close} onChange={(e) => up({ close: +e.target.value })} className={field}>{hours.map((h) => <option key={h} value={h}>{minToHHMM(h)}</option>)}</select></div>
            </div>
            {d.priced && <>
            <div className="grid sm:grid-cols-3 gap-3">
              <div><L id="p1">Ngày thường, giờ thường</L><input id="p1" type="number" step={10000} value={d.wdDay} onChange={(e) => up({ wdDay: +e.target.value })} className={cx(field, "num")} /></div>
              <div><L id="p2">Ngày thường, cao điểm</L><input id="p2" type="number" step={10000} value={d.wdPeak} onChange={(e) => up({ wdPeak: +e.target.value })} className={cx(field, "num")} /></div>
              <div><L id="p3">Cuối tuần, cả ngày</L><input id="p3" type="number" step={10000} value={d.we} onChange={(e) => up({ we: +e.target.value })} className={cx(field, "num")} /></div>
            </div>
            <p className="text-[14px] text-muted num">Giá mỗi giờ, áp dụng cho mọi sân con: {minToHHMM(d.open)}–{minToHHMM(d.peakFrom)} {formatVND(d.wdDay)}, {minToHHMM(d.peakFrom)}–{minToHHMM(d.close)} {formatVND(d.wdPeak)}, cuối tuần {formatVND(d.we)}.</p>
            <div>
              <p className="mb-1.5 text-[15px] font-medium">Ảnh bảng giá</p>
              <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {d.boards.map((p, i) => (
                  <li key={i} className="relative aspect-square overflow-hidden rounded-inner bg-line">
                    <img src={p} alt={`Ảnh bảng giá ${i + 1}`} className="size-full object-cover" />
                    <button type="button" onClick={() => up({ boards: d.boards.filter((_, k) => k !== i) })} className="absolute right-1.5 top-1.5 grid size-7 place-items-center rounded-full bg-ink/80 text-white" aria-label={`Bỏ ảnh bảng giá ${i + 1}`}><X size={14} /></button>
                  </li>
                ))}
                {d.boards.length < 3 && (
                  <li>
                    <label className="grid aspect-square cursor-pointer place-items-center rounded-inner border-2 border-dashed border-control p-2 text-center text-[13px] text-muted hover:border-ink hover:text-ink">
                      <span><ImagePlus className="mx-auto mb-1" size={22} />{busy ? "Đang tải…" : "Chụp bảng giá"}</span>
                      <input type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" disabled={busy} onChange={(e) => add("boards", 3, e.target.files)} />
                    </label>
                  </li>
                )}
              </ul>
            </div>
            </>}
          </>
        )}
        {step === 5 && (
          <>
            {!d.priced && <p className="text-muted">Sân chưa có giá nên khách chưa đặt giờ trên trang được. Khách đặt với bạn qua Zalo hoặc điện thoại.</p>}
            {d.priced && FEATURES.deposit && <div className="grid grid-cols-2 gap-3">
              <div><L id="hm">Thời gian giữ sân</L><select id="hm" value={d.holdMinutes} onChange={(e) => up({ holdMinutes: +e.target.value })} className={field}>{[5, 10, 15, 20, 30].map((m) => <option key={m} value={m}>{m} phút</option>)}</select></div>
              <div><L id="dp">Tiền cọc</L><select id="dp" value={d.depositPercent} onChange={(e) => up({ depositPercent: +e.target.value })} className={field}>{[0, 20, 30, 50, 100].map((p) => <option key={p} value={p}>{p ? `${p}%` : "Không cọc"}</option>)}</select></div>
            </div>}
            <div><L id="cp">Khách hủy thì sao</L><textarea id="cp" rows={3} value={d.cancelPolicy} onChange={(e) => up({ cancelPolicy: e.target.value })} className={cx(field, "h-auto py-2.5")} /></div>
            {d.priced && <p className="text-[14px] text-muted">Khách trả tiền tại sân. Sport Community không giữ tiền.</p>}
          </>
        )}
        {err && <p role="alert" className="text-bad-ink">{err}</p>}
        <div className="flex justify-between gap-2 pt-2">
          <button type="button" className={btn.ghost} disabled={step === 0} onClick={() => { setErr(""); setStep(step - 1); }}>Quay lại</button>
          <button className={btn.primary} disabled={busy}>{step === STEPS.length - 1 ? "Gửi duyệt" : "Tiếp tục"}</button>
        </div>
      </form>
    </div>
  );
}

export default function Page() {
  return <RequireOwner><Wizard /></RequireOwner>;
}
