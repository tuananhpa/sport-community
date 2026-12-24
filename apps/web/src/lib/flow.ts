import type { Me } from "./types";

/**
 * Guides visitors along the main flow:
 * Muốn tìm sân / tìm kèo -> Đăng nhập -> Hồ sơ cá nhân -> Tìm sân / Tìm kèo.
 */
export function startFlowHref(target: string, me: Me | null | undefined): string {
  if (!me) return `/dang-nhap/?next=${encodeURIComponent(target)}`;
  if (!Object.keys(me.skills).length) {
    const mon = extractSportParam(target);
    const qs = new URLSearchParams();
    if (mon) qs.set("mon", mon);
    qs.set("next", target);
    return `/tu-danh-gia/?${qs.toString()}`;
  }
  return target;
}

/** Pulls `?mon=...` from a relative target path so the profile wizard pre-selects the same sport. */
export function extractSportParam(path: string): string | null {
  const q = path.indexOf("?");
  if (q === -1) return null;
  return new URLSearchParams(path.slice(q + 1)).get("mon");
}
