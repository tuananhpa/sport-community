import type { Me } from "./types";

/**
 * Public browse routes (/san, /keo, /nguoi-choi) open directly with zero login wall.
 * Account-required actions (/keo/tao, /tu-danh-gia, /lich-cua-toi, /nhom, /dat-san) ask for login first.
 */
const NEEDS_LOGIN = /^\/(keo\/tao|tu-danh-gia|lich-cua-toi|nhom|dat-san|tai-khoan|quan-ly)(\/|\?|$)/;

export function startFlowHref(target: string, me: Me | null | undefined): string {
  if (!NEEDS_LOGIN.test(target)) return target;
  if (!me) return `/dang-nhap/?next=${encodeURIComponent(target)}`;
  return target;
}

/** The profile page, remembering the sport and where to go back to. */
export function profileHref(next = ""): string {
  const qs = new URLSearchParams();
  const mon = extractSportParam(next);
  if (mon) qs.set("mon", mon);
  if (next) qs.set("next", next);
  const q = qs.toString();
  return q ? `/tu-danh-gia/?${q}` : "/tu-danh-gia/";
}

/** Pulls `?mon=...` from a relative target path so the profile wizard pre-selects the same sport. */
export function extractSportParam(path: string): string | null {
  const q = path.indexOf("?");
  if (q === -1) return null;
  return new URLSearchParams(path.slice(q + 1)).get("mon");
}
