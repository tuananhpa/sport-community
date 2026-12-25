export type DayType = "weekday" | "weekend";
export type PriceRule = { dayType: DayType; from: number; to: number; price: number }; // from/to in minutes since 00:00, price VND per hour

export const SLOT_MIN = 30;
export const dayTypeOf = (date: Date): DayType => (date.getDay() === 0 || date.getDay() === 6 ? "weekend" : "weekday");

export function slotPrice(rules: PriceRule[], dayType: DayType, startMin: number): number | null {
  const r = rules.find((r) => r.dayType === dayType && startMin >= r.from && startMin < r.to);
  return r ? (r.price * SLOT_MIN) / 60 : null;
}

/** Total for consecutive 30-min slots starting at startMin; null if any slot has no price (closed). */
export function rangePrice(rules: PriceRule[], dayType: DayType, startMin: number, slots: number): number | null {
  let total = 0;
  for (let i = 0; i < slots; i++) {
    const p = slotPrice(rules, dayType, startMin + i * SLOT_MIN);
    if (p === null) return null;
    total += p;
  }
  return total;
}

/** What is wrong with a price list, in words for the owner; "" when it can be saved. No rows at all is fine: the venue then has no price. */
export function priceListError(rules: PriceRule[], open: number, close: number, boards: number): string {
  if (open >= close) return "Giờ mở cửa phải trước giờ đóng cửa.";
  for (const r of rules) {
    const at = `${r.dayType === "weekday" ? "Thứ 2 đến thứ 6" : "Thứ 7, chủ nhật"}, ${minToHHMM(r.from)}–${minToHHMM(r.to)}`;
    if (r.from >= r.to) return `${at}: giờ bắt đầu phải trước giờ kết thúc.`;
    if (r.from < open || r.to > close) return `${at}: nằm ngoài giờ mở cửa ${minToHHMM(open)}–${minToHHMM(close)}.`;
    if (!(r.price >= 10_000 && r.price <= 50_000_000)) return `${at}: nhập giá mỗi giờ, từ 10.000đ.`;
    if (rules.some((o) => o !== r && o.dayType === r.dayType && o.from < r.to && r.from < o.to)) return `${at}: bị trùng với khung giờ khác.`;
  }
  return rules.length && !boards ? "Thêm ít nhất một ảnh bảng giá để khách đối chiếu." : "";
}

export const minToHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
