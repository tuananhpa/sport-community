export const formatVND = (n: number) => `${Math.round(n).toLocaleString("vi-VN")}đ`;

/** Even split by whole đồng; the payer absorbs the remainder so shares always sum to total. */
export function splitEven(total: number, memberIds: string[], payerId: string): Record<string, number> {
  if (!memberIds.length) return {};
  const base = Math.floor(total / memberIds.length);
  const rest = total - base * memberIds.length;
  const out: Record<string, number> = {};
  for (const id of memberIds) out[id] = base;
  const absorber = memberIds.includes(payerId) ? payerId : memberIds[0];
  out[absorber] += rest;
  return out;
}

export const sumValues = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
