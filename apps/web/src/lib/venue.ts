import { sportById, type Venue } from "./data";
import { FEATURES } from "./features";
import { formatVND } from "./money";
import { minToHHMM } from "./pricing";

/** Venues come and go in the admin page, so one page serves them all. */
export const venueHref = (v: { slug: string }) => `/san/xem/?slug=${v.slug}`;

export const hasPrice = (v: Pick<Venue, "rules">) => v.rules.length > 0;
/** A venue without a number: people ask the admin instead. */
export const hasContact = (v: Pick<Venue, "phone" | "zalo">) => !!(v.phone || v.zalo);
export const hasZalo = (v: Pick<Venue, "phone" | "zalo">) => /^0[35789]\d{8}$/.test((v.zalo || v.phone || "").replace(/\D/g, ""));
export const telHref = (v: Venue) => `tel:${(v.phone || v.zalo || "").replace(/\D/g, "")}`;
export const zaloHref = (v: Venue) => `https://zalo.me/${(v.zalo || v.phone).replace(/\D/g, "")}`;
/** The small copy of a bundled photo; Cloudinary URLs get automatic responsive WebP/AVIF resizing. */
export const thumb = (src: string) => {
  if (/^https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\//i.test(src)) {
    if (src.includes("/image/upload/f_auto,q_auto/")) {
      return src.replace("/image/upload/f_auto,q_auto/", "/image/upload/f_auto,q_auto,w_640,c_fill/");
    }
    if (!src.includes("/image/upload/f_auto")) {
      return src.replace("/image/upload/", "/image/upload/f_auto,q_auto,w_640,c_fill/");
    }
  }
  return src.startsWith("/assets/") && !src.startsWith("/assets/venues/") ? src.replace("/assets/", "/assets/sm/") : src;
};
export const courtsLabel = (v: Venue) => `${v.courts.length} ${v.sport === "bong-ban" ? "bàn" : "sân"}`;
export const hoursLabel = (v: Venue) => `${minToHHMM(v.open)}–${minToHHMM(v.close)}`;

/** Everything the site knows about a venue, as plain sentences: what the assistant may quote, and nothing else. */
export function venueText(v: Venue): string {
  const price = hasPrice(v)
    ? `Giá mỗi giờ: ${v.rules.map((r) => `${r.dayType === "weekday" ? "thứ 2 đến thứ 6" : "thứ 7 và chủ nhật"} ${minToHHMM(r.from)} đến ${minToHHMM(r.to)} là ${formatVND(r.price)}`).join("; ")}. ${FEATURES.deposit ? `Giữ sân ${v.holdMinutes} phút. ${v.depositPercent ? `Cọc ${v.depositPercent}% tổng tiền.` : "Không cần cọc."} ` : ""}${v.cancelPolicy ? `Chính sách hủy: ${v.cancelPolicy}` : ""}`
    : `Giá: chưa có trên trang. ${hasContact(v) ? "Hỏi giá và giờ trống trực tiếp với chủ sân qua Zalo hoặc điện thoại." : ""}`;
  return [
    `${v.name}.`,
    `Môn: ${sportById(v.sport).name}.`,
    `Địa chỉ: ${v.address}.`,
    `Khu vực: ${v.district}.`,
    `Giờ mở cửa: ${minToHHMM(v.open)} đến ${minToHHMM(v.close)}.`,
    `Quy mô: ${courtsLabel(v)}.`,
    `Tiện ích: ${v.amenities.join(", ")}.`,
    v.description,
    hasContact(v) ? `Điện thoại: ${v.phone || v.zalo}. Zalo: ${v.zalo || v.phone}.` : "Sân chưa để lại số liên hệ, hỏi admin ở trang Liên hệ.",
    price,
  ].join(" ");
}
