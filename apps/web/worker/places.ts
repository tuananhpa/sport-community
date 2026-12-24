/**
 * Real venues from Google, read live through the Places API (New).
 * Google's terms forbid scraping Maps and keeping names, addresses or photos, so nothing here is stored or cached,
 * and the results must not be drawn on or beside a map that is not Google's.
 */
import { DISTRICTS, SPORTS, type SportId } from "../src/lib/data";
import { normalizePhone } from "../src/lib/phone";

export type GooglePlace = {
  id: string; name: string; address: string; phone?: string; mobile?: string; hours: string[]; mapsUri: string;
  photos: { name: string; by: { name: string; uri: string }[] }[];
};
type Raw = {
  id: string; displayName?: { text: string }; formattedAddress?: string; nationalPhoneNumber?: string; businessStatus?: string; googleMapsUri?: string;
  regularOpeningHours?: { weekdayDescriptions?: string[] };
  photos?: { name: string; authorAttributions?: { displayName?: string; uri?: string }[] }[];
};

const QUERY: Record<SportId, string> = { "bong-da": "sân bóng đá mini cỏ nhân tạo", pickleball: "sân pickleball", "cau-long": "sân cầu lông", tennis: "sân tennis", "bong-ro": "sân bóng rổ", "bong-chuyen": "sân bóng chuyền", "bong-ban": "câu lạc bộ bóng bàn" };
const FIELDS = ["id", "displayName", "formattedAddress", "nationalPhoneNumber", "businessStatus", "googleMapsUri", "regularOpeningHours.weekdayDescriptions", "photos"].map((f) => `places.${f}`).join(",");
export const PHOTO = /^places\/[\w-]+\/photos\/[\w-]+$/;

/** Only our own sports and districts can be searched, so nobody can run other searches on the site's key. */
export function parseSearch(p: URLSearchParams) {
  const sport = SPORTS.find((s) => s.id === p.get("mon"));
  const district = DISTRICTS.find((d) => d.label === p.get("khu"));
  return sport && district ? { sport: sport.id, district } : null;
}

export async function searchPlaces(key: string, { sport, district }: NonNullable<ReturnType<typeof parseSearch>>): Promise<GooglePlace[] | null> {
  const res = await fetch("https://places.googleapis.com/v1/places:searchText", {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key, "x-goog-fieldmask": FIELDS },
    body: JSON.stringify({ textQuery: `${QUERY[sport]} ${district.label} TP. Hồ Chí Minh`, languageCode: "vi", regionCode: "VN", pageSize: 12 }),
  });
  if (!res.ok) {
    console.error("Google Places refused the search", res.status);
    return null;
  }
  const { places = [] } = (await res.json()) as { places?: Raw[] };
  return places
    .filter((p) => !p.businessStatus || p.businessStatus === "OPERATIONAL")
    .map((p) => ({
      id: p.id,
      name: p.displayName?.text ?? "Sân chưa rõ tên",
      address: p.formattedAddress ?? "",
      phone: p.nationalPhoneNumber,
      // Zalo runs on mobile numbers only; a landline gets the call button alone.
      mobile: normalizePhone(p.nationalPhoneNumber ?? "") ?? undefined,
      hours: p.regularOpeningHours?.weekdayDescriptions ?? [],
      mapsUri: p.googleMapsUri ?? `https://www.google.com/maps/place/?q=place_id:${p.id}`,
      photos: (p.photos ?? []).slice(0, 4).map((x) => ({ name: x.name, by: (x.authorAttributions ?? []).map((a) => ({ name: a.displayName ?? "Google Maps", uri: a.uri ?? "" })) })),
    }));
}

/** Google's short-lived address for one photo. The key stays on the server. */
export async function photoUri(key: string, name: string): Promise<string | null> {
  const res = await fetch(`https://places.googleapis.com/v1/${name}/media?maxWidthPx=800&skipHttpRedirect=true`, { headers: { "x-goog-api-key": key } });
  const uri = res.ok ? ((await res.json()) as { photoUri?: string }).photoUri : undefined;
  return uri?.startsWith("https://") ? uri : null;
}
