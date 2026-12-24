// All dates are local (Asia/Ho_Chi_Minh for real users) as YYYY-MM-DD strings.
export const toISO = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromISO = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (iso: string, n: number) => {
  const d = fromISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
};
export const todayISO = () => toISO(new Date());

const WD = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"];
export const weekdayShort = (iso: string) => WD[fromISO(iso).getDay()];
export const formatDay = (iso: string) => {
  const d = fromISO(iso);
  return `${WD[d.getDay()]}, ${d.getDate()}/${d.getMonth() + 1}`;
};
export const relativeDay = (iso: string) => {
  const t = todayISO();
  if (iso === t) return "Hôm nay";
  if (iso === addDays(t, 1)) return "Ngày mai";
  return formatDay(iso);
};
export const nowMinutes = () => {
  const d = new Date();
  return d.getHours() * 60 + d.getMinutes();
};
export const timeAgo = (at: number) => {
  const s = Math.round((Date.now() - at) / 1000);
  if (s < 60) return "vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  return `${Math.floor(s / 86400)} ngày trước`;
};
export const clock = (at: number) => {
  const d = new Date(at);
  return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
