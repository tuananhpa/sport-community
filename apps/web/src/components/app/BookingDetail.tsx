"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Check, Download } from "lucide-react";
import { bankName, venueBySlug } from "@/lib/data";
import { FEATURES } from "@/lib/features";
import { formatDay } from "@/lib/date";
import { formatVND } from "@/lib/money";
import { minToHHMM } from "@/lib/pricing";
import { useStore, type BookingStatus } from "@/lib/store";
import { vietQrPayload } from "@/lib/vietqr";
import { bookableCourts, venueHref } from "@/lib/venue";
import { BackLink, Empty, Pill, Qr, ScreenSkeleton, btn, card, cx, useHydrated, useNow, useToast } from "@/components/ui";

export const STATUS: Record<BookingStatus, { label: string; tone: "ok" | "warn" | "bad" | "info" | "neutral" }> = {
  held: { label: "Đang giữ chỗ", tone: "warn" },
  pending: { label: "Chờ sân xác nhận", tone: "info" },
  confirmed: { label: "Đã xác nhận", tone: "ok" },
  completed: { label: "Đã chơi", tone: "neutral" },
  cancelled: { label: "Đã hủy", tone: "bad" },
  expired: { label: "Hết giờ giữ", tone: "neutral" },
};

export function BookingDetail() {
  const id = useSearchParams().get("id");
  const hydrated = useHydrated();
  const now = useNow();
  const b = useStore((s) => s.bookings.find((x) => x.id === id));
  const custom = useStore((s) => s.venues);
  const me = useStore((s) => s.me?.id);
  const act = useStore((s) => s.act);
  const cancel = () => confirm("Hủy giờ đặt này?") && act("cancel-booking", { id: b!.id, reason: "Người đặt hủy" });
  const toast = useToast((s) => s.show);
  if (!hydrated) return <ScreenSkeleton />;
  if (!b || !me || (b.userId !== me && venueBySlug(b.venueSlug, custom)?.ownerId !== me)) return <Empty title="Không tìm thấy lượt đặt" action={<Link className={btn.primary} href="/lich-cua-toi/">Xem lịch của tôi</Link>} />;
  const v = venueBySlug(b.venueSlug, custom);
  if (!v) return <Empty title="Sân này không còn trên trang" action={<Link className={btn.primary} href="/san/">Tìm sân khác</Link>} />;
  const court = bookableCourts(v).find((c) => c.id === b.courtId);
  const left = Math.max(0, b.expiresAt - now);
  const status: BookingStatus = b.status === "held" && left === 0 ? "expired" : b.status;
  const mm = String(Math.floor(left / 60000)).padStart(2, "0");
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, "0");
  const qr = v.bank && b.deposit > 0 ? vietQrPayload({ bin: v.bank.bin, account: v.bank.account, amount: b.deposit, note: `${b.payCode} coc san` }) : "";
  const steps = FEATURES.deposit
    ? [{ key: "held", label: "Giữ sân" }, { key: "pending", label: "Đã chuyển cọc" }, { key: "confirmed", label: "Sân xác nhận" }]
    : [{ key: "held", label: "Chọn giờ" }, { key: "pending", label: "Đã gửi cho sân" }, { key: "confirmed", label: "Sân xác nhận" }];
  const reached = { held: 0, pending: 1, confirmed: 2, completed: 2, cancelled: -1, expired: -1 }[status];

  const downloadQr = async () => {
    const QRCode = (await import("qrcode")).default;
    const a = document.createElement("a");
    a.href = await QRCode.toDataURL(qr, { width: 720, margin: 2 });
    a.download = `qr-coc-${b.payCode}.png`;
    a.click();
  };

  return (
    <div className="max-w-[880px]">
      <BackLink href="/lich-cua-toi/">Lịch của tôi</BackLink>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-[28px] font-extrabold leading-[1.1] sm:text-[34px]">{v.name}</h1>
          <p className="text-muted num">{court?.name} · {minToHHMM(b.start)}–{minToHHMM(b.start + b.slots * 30)} · {formatDay(b.date)}</p>
        </div>
        <Pill tone={STATUS[status].tone}>{STATUS[status].label}</Pill>
      </div>

      {reached >= 0 && (
        <ol className="mt-5 grid grid-cols-3 gap-2" aria-label="Tiến trình">
          {steps.map((s, i) => (
            <li key={s.key} className="text-[13px] sm:text-[14px]">
              <span className={cx("block h-1.5 rounded-full mb-2", i <= reached ? "bg-accent" : "bg-line")} />
              <span className={i <= reached ? "text-ink font-medium" : "text-faint"}>{s.label}</span>
            </li>
          ))}
        </ol>
      )}

      <div className="mt-6 grid gap-4 md:grid-cols-[1fr_300px]">
        <div className={cx(card, "p-5")}>
          {status === "held" && (
            <>
              <p className="text-muted">Chuyển cọc trong</p>
              <p className={cx("text-[40px] leading-none font-semibold num mt-1", left < 120000 && "text-bad-ink")} role="timer" aria-live="off">{mm}:{ss}</p>
              <p className="mt-3 max-w-[48ch]">Quét mã bằng app ngân hàng bất kỳ: số tiền và nội dung đã điền sẵn. Chuyển xong thì bấm nút bên dưới để báo chủ sân.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={btn.primary} onClick={async () => { if ((await act("paid", { id: b.id })).ok) toast("Đã báo chủ sân"); }}><Check size={18} />Tôi đã chuyển khoản</button>
                <button className={btn.ghost} onClick={cancel}>Hủy giữ sân</button>
              </div>
            </>
          )}
          {status === "pending" && (
            <>
              <p className="text-lg font-medium">Đã gửi yêu cầu cho sân</p>
              <p className="text-muted mt-1 max-w-[52ch]">{b.deposit ? "Sân kiểm tra tiền cọc rồi xác nhận." : "Bạn chưa phải trả gì, tiền sân trả tại chỗ."} Sân trả lời thì bạn nhận thông báo. Cần gấp thì gọi thẳng cho sân.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button className={btn.ghost} onClick={cancel}>Hủy đặt sân</button>
                <Link href={`/keo/tao/?booking=${b.id}`} className={btn.primary}>Mở kèo ở sân này</Link>
              </div>
            </>
          )}
          {status === "confirmed" && (
            <>
              <p className="text-lg font-medium">Sân đã được xác nhận</p>
              <p className="text-muted mt-1">Đến sân trước giờ chơi 10 phút. Trả {formatVND(b.total - b.deposit)} tại sân.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href={`/keo/tao/?booking=${b.id}`} className={btn.primary}>Mở kèo ở sân này</Link>
                <button className={btn.ghost} onClick={cancel}>Hủy đặt sân</button>
              </div>
              <p className="text-[13px] text-faint mt-3">Hủy theo chính sách: {v.cancelPolicy}</p>
            </>
          )}
          {(status === "expired" || status === "cancelled") && (
            <>
              <p className="text-lg font-medium">{status === "expired" ? "Đã hết giờ giữ sân" : "Lượt đặt đã hủy"}</p>
              <p className="text-muted mt-1">{status === "expired" ? "Ô giờ đã được mở lại cho người khác." : b.cancelReason}</p>
              <Link href={venueHref(v)} className={cx(btn.primary, "mt-4")}>Chọn giờ khác</Link>
            </>
          )}
          <dl className="mt-6 pt-4 border-t border-line grid grid-cols-2 gap-y-2 text-[15px]">
            <dt className="text-muted">Tổng tiền sân</dt><dd className="text-right font-medium num">{formatVND(b.total)}</dd>
            {FEATURES.deposit && <><dt className="text-muted">Tiền cọc</dt><dd className="text-right font-medium num">{b.deposit ? formatVND(b.deposit) : "Không cần"}</dd></>}
            <dt className="text-muted">Mã đặt sân</dt><dd className="text-right font-medium num">{b.payCode}</dd>
          </dl>
        </div>

        {v.bank && b.deposit > 0 && (status === "held" || status === "pending") && (
          <div className={cx(card, "p-5 text-center")}>
            <p className="font-medium">Mã QR chuyển cọc</p>
            <div className="mx-auto mt-3 w-[220px]"><Qr value={qr} label={`Mã VietQR chuyển ${formatVND(b.deposit)} cho ${v.bank.holder}`} /></div>
            <p className="mt-3 font-semibold num text-lg">{formatVND(b.deposit)}</p>
            <p className="text-[14px] text-muted">{bankName(v.bank.bin)} · {v.bank.account}</p>
            <p className="text-[14px] text-muted">{v.bank.holder}</p>
            <p className="text-[14px] mt-1">Nội dung: <span className="font-medium num">{b.payCode} coc san</span></p>
            <button onClick={downloadQr} className={cx(btn.ghost, "mt-4 w-full")}><Download size={16} />Lưu ảnh QR</button>
          </div>
        )}
      </div>
    </div>
  );
}
