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

export const minToHHMM = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
