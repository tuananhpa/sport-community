import { sportById, type Venue } from "./data";
import { FEATURES } from "./features";
import { formatVND } from "./money";
import { minToHHMM } from "./pricing";

/** Venues come and go in the admin page, so one page serves them all. */
export const venueHref = (v: { slug: string }) => `/san/xem/?slug=${v.slug}`;

/** Map listings carry a location code up front and stray bits such as "P" or "Phường" with no name after them. */
export function cleanAddress(address: string, name = ""): string {
  const coded = /^[0-9A-Z]{4}\+[0-9A-Z]{2,3}\s+/;
  const parts = address.replace(coded, "").split(",").map((p) => p.trim()).filter((p) => p && !/^(P|St|Phường|Quận|Unnamed Road)$/.test(p));
  if (parts.length > 2 && parts[0] === name) parts.shift();
  return parts.join(", ");
}
export const cleanDescription = (text: string) => text.replace(/ tại (?:P|St|Phường|Quận), /, " tại ");

/** False for the line made up from name, sport and district, which the page already shows. */
export const ownWords = (v: Pick<Venue, "name" | "description">) => !!v.description && !v.description.startsWith(`${v.name} — sân `);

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
/** Both are empty when nobody has told us. */
export const courtsLabel = (v: Venue) => (v.courts.length ? `${v.courts.length} ${v.sport === "bong-ban" ? "bàn" : "sân"}` : "");
export const hoursLabel = (v: Venue) => (v.noHours ? "" : v.sessions ? v.sessions : v.open === 0 && v.close === 1440 ? "Cả ngày" : `${minToHHMM(v.open)}–${minToHHMM(v.close)}`);
export const factsLabel = (v: Venue) => [hoursLabel(v) ? `Mở ${hoursLabel(v).replace("Cả", "cả")}` : "Chưa rõ giờ mở cửa", courtsLabel(v)].filter(Boolean).join(", ");
/** A booking needs a court to sit on, also at a venue whose courts were never listed. */
export const bookableCourts = (v: Pick<Venue, "slug" | "courts">) => (v.courts.length ? v.courts : [{ id: `${v.slug}-1`, name: "Sân 1" }]);

const plain = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
const wordsOf = (s: string) => plain(s).split(/[^a-z0-9]+/).filter(Boolean);
/** Venues whose name or address holds every word typed, with or without Vietnamese marks; the words side by side come first. */
export function findVenues<T extends Pick<Venue, "name" | "address">>(venues: T[], q: string): T[] {
  const want = wordsOf(q);
  const rows = venues.map((v) => ({ v, has: wordsOf(`${v.name} ${v.address}`) }))
    // A number has to match whole, so "quận 1" does not bring up Quận 10.
    .filter(({ has }) => want.every((w) => has.some((x) => (/^\d+$/.test(w) ? x === w : x.startsWith(w)))));
  const apart = (has: string[]) => Number(!` ${has.join(" ")}`.includes(` ${want.join(" ")}`));
  return rows.sort((a, b) => apart(a.has) - apart(b.has)).map((r) => r.v);
}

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
    v.noHours ? "Giờ mở cửa: chưa rõ, hỏi thẳng sân." : `Giờ mở cửa: ${hoursLabel(v)}.`,
    v.courts.length ? `Quy mô: ${courtsLabel(v)}.` : "",
    v.amenities.length ? `Tiện ích: ${v.amenities.join(", ")}.` : "",
    v.description,
    hasContact(v) ? `Điện thoại: ${v.phone || v.zalo}. Zalo: ${v.zalo || v.phone}.` : "Sân chưa để lại số liên hệ, hỏi admin ở trang Liên hệ.",
    price,
  ].filter(Boolean).join(" ");
}
