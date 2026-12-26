import type { PriceRule } from "./pricing";
import { STRENGTHS, ratingsFrom, positionOf, type SportProfile } from "./skills";
import crawledVenues from "./crawled-venues.json";

export const BRAND = "Sport Community";

export type SportId = "bong-da" | "pickleball" | "cau-long" | "tennis" | "bong-ro" | "bong-chuyen" | "bong-ban";
export type Sport = { id: SportId; name: string; tint: string; ink: string; fact: string };

// Pale tint + dark ink of the same hue (app style: category tiles).
export const SPORTS: Sport[] = [
  { id: "bong-da", name: "Bóng đá mini", tint: "#dff3e4", ink: "#0d4d2b", fact: "Sân 5 hoặc 7 người, cỏ nhân tạo" },
  { id: "pickleball", name: "Pickleball", tint: "#dcecff", ink: "#0a3a80", fact: "Sân 6,1 × 13,4 m, đánh đôi hoặc đơn" },
  { id: "cau-long", name: "Cầu lông", tint: "#dcf1e8", ink: "#0f5a40", fact: "Sân 6,1 × 13,4 m, thường trong nhà" },
  { id: "tennis", name: "Tennis", tint: "#fbe3d6", ink: "#8a3412", fact: "Sân 23,77 × 10,97 m, mặt cứng hoặc đất nện" },
  { id: "bong-ro", name: "Bóng rổ", tint: "#fbe9d4", ink: "#7a3e0a", fact: "Sân 28 × 15 m, chơi full hoặc half court" },
  { id: "bong-chuyen", name: "Bóng chuyền", tint: "#f6ecd2", ink: "#5e4508", fact: "Sân 18 × 9 m, trong nhà hoặc trên cát" },
  { id: "bong-ban", name: "Bóng bàn", tint: "#fde4e4", ink: "#8b1f1f", fact: "Bàn 2,74 × 1,525 m, chơi đơn hoặc đôi" },
];
export const sportById = (id: SportId) => SPORTS.find((s) => s.id === id)!;

export type Court = { id: string; name: string };
export type Venue = {
  slug: string;
  name: string;
  sport: SportId;
  district: string;
  address: string;
  lat: number;
  lng: number;
  /** The owner gave no coordinates: lat/lng is only the district, so maps must use the address. */
  byAddress?: boolean;
  photos: string[];
  description: string;
  amenities: string[];
  open: number; // minutes
  close: number;
  /** Nobody has told us the hours: open/close only keep the booking table working, and no page shows them. */
  noHours?: boolean;
  /** Open in two parts of the day, as people read it: "05:00–11:00 và 13:00–23:00". open/close span both. */
  sessions?: string;
  phone: string;
  /** Only when the Zalo number differs from `phone`. */
  zalo?: string;
  ownerId: string;
  holdMinutes: number;
  depositPercent: number;
  cancelPolicy: string;
  bank?: { bin: string; account: string; holder: string };
  /** Empty = nobody has told us how many there are. */
  courts: Court[];
  /** Empty = the owner has not published prices: the site shows the phone and Zalo instead, and nothing can be held online. */
  rules: PriceRule[];
  /** Photos of the price board. A venue with prices always comes with at least one. */
  priceBoards?: string[];
  status?: "published" | "pending_review" | "hidden";
  /** One of the stand-ins below, not a real place. Only the admin page is told. */
  sample?: boolean;
};

/** The file holds only what is known about each place. What is not known stays empty; nothing is filled in to look complete. */
type Known = Pick<Venue, "slug" | "name" | "district" | "address" | "lat" | "lng" | "photos" | "open" | "close" | "phone" | "noHours" | "sessions"> & { sport: SportId; city: string; batch?: number };
const CRAWLED: Venue[] = (crawledVenues as Known[]).map(({ batch: _, ...v }) => ({
  ...v,
  description: "", amenities: [], courts: [], rules: [], ownerId: "", holdMinutes: 10, depositPercent: 0,
  cancelPolicy: "Liên hệ trực tiếp chủ sân để xác nhận giờ trống và chính sách đổi giờ.",
}));

export const VENUES: Venue[] = CRAWLED;
/** Found in the second search. A running site takes in only these, so venues its admin deleted stay deleted. */
export const SECOND_BATCH: ReadonlySet<string> = new Set((crawledVenues as Known[]).filter((v) => v.batch === 2).map((v) => v.slug));

/** Shown on the home page, one per sport. Pick places whose own photos show the court. */
export const HOME_PICKS = ["tbg-arena-san-bong-da-co-nhan-tao-hcm-9205", "dk-pickleball-club-hcm-7361", "san-cau-long-an-khanh-hcm-2740", "san-tennis-nhat-nguyet-hcm-5120"];

export const venueBySlug = (slug: string, list: Venue[] = VENUES) => list.find((v) => v.slug === slug);
/** Lowest hourly price, or null while the venue has no published prices. */
export const minPrice = (v: Pick<Venue, "rules">) => (v.rules.length ? Math.min(...v.rules.map((r) => r.price)) : null);

export type Person = { id: string; name: string; hue: number; verified: boolean; area?: string; areas?: string[]; phone?: string; avatar?: string; bio?: string; skills: Partial<Record<SportId, SportProfile>> };

/** Made-up players for the intro pages only: strong at what their position needs, the same on every visit. */
function sample(seed: string, plays: Partial<Record<SportId, [pos: string, level: number]>>): Person["skills"] {
  const out: Person["skills"] = {};
  for (const [sport, [pos, level]] of Object.entries(plays) as [SportId, [string, number]][]) {
    const w = positionOf(sport, pos)!.weights;
    let x = 7;
    for (const ch of seed + sport) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
    const useful = STRENGTHS[sport].filter((s) => w[s.skill]);
    const strengths = Array.from(new Set([0, 1, 2].map((i) => useful[(x + i * 3) % useful.length].id)));
    out[sport] = { positions: [pos], level: level - 2, strengths, ratings: ratingsFrom(sport, level - 2, [pos], strengths) };
  }
  return out;
}
const person = (id: string, name: string, hue: number, plays: Parameters<typeof sample>[1], verified = true): Person => ({ id, name, hue, verified, skills: sample(id, plays) });

// Each gets a stable hue, spread around the wheel; tints stay pale.
export const PEOPLE: Person[] = [
  person("u-huy", "Quốc Huy", 150, { "bong-da": ["cm", 4], "cau-long": ["back", 3], tennis: ["net", 3] }),
  person("u-trang", "Thu Trang", 20, { pickleball: ["kitchen", 3], "bong-chuyen": ["setter", 3], "cau-long": ["front", 3] }),
  person("u-thinh", "Đức Thịnh", 210, { "bong-da": ["cb", 4], "cau-long": ["single", 4], "bong-ro": ["sf", 3] }),
  person("u-han", "Ngọc Hân", 340, { pickleball: ["base", 3], "cau-long": ["front", 4], "bong-chuyen": ["libero", 3] }),
  person("u-long", "Bảo Long", 90, { "bong-da": ["gk", 4], "bong-ro": ["c", 4], "cau-long": ["back", 4] }),
  person("u-linh", "Khánh Linh", 270, { "cau-long": ["single", 4], "bong-ban": ["attack", 4], "bong-chuyen": ["outside", 3] }),
  person("u-bao", "Gia Bảo", 45, { "bong-da": ["wg", 4], "bong-ro": ["pg", 4], "cau-long": ["back", 3] }),
  person("u-nam", "Hoàng Nam", 180, { "bong-da": ["cm", 3], tennis: ["baseline", 4], "bong-ro": ["sg", 3] }),
  person("u-vy", "Phương Vy", 0, { "bong-da": ["wg", 3], "bong-chuyen": ["outside", 4], "cau-long": ["front", 3] }),
  person("u-kiet", "Tuấn Kiệt", 120, { "bong-da": ["cb", 3], "bong-ro": ["sg", 4], "cau-long": ["back", 4] }),
  person("u-chi", "Mai Chi", 300, { pickleball: ["kitchen", 4], "bong-chuyen": ["middle", 3], "bong-ban": ["defend", 3] }),
  person("u-dat", "Tiến Đạt", 60, { "bong-da": ["cf", 4], "bong-ro": ["sf", 3], pickleball: ["base", 4] }),
  person("u-phuc", "Hồng Phúc", 230, { "bong-da": ["cf", 3], "bong-chuyen": ["middle", 4], tennis: ["net", 4] }),
  person("u-khoa", "Anh Khoa", 195, { "bong-da": ["cf", 5], "cau-long": ["single", 5] }, false),
  person("u-son", "Thanh Sơn", 105, { "bong-da": ["gk", 3], tennis: ["baseline", 3], "bong-ban": ["attack", 3] }),
  person("u-my", "Trà My", 325, { "bong-chuyen": ["setter", 4], pickleball: ["kitchen", 4], "cau-long": ["front", 4] }),
  person("u-quan", "Minh Quân", 255, { "bong-da": ["wg", 4], "bong-ro": ["pg", 3], "bong-ban": ["defend", 4] }),
];

export const BANKS = [
  { bin: "970436", name: "Vietcombank" },
  { bin: "970415", name: "VietinBank" },
  { bin: "970418", name: "BIDV" },
  { bin: "970405", name: "Agribank" },
  { bin: "970407", name: "Techcombank" },
  { bin: "970422", name: "MB Bank" },
  { bin: "970416", name: "ACB" },
  { bin: "970432", name: "VPBank" },
  { bin: "970423", name: "TPBank" },
  { bin: "970403", name: "Sacombank" },
];
export const bankName = (bin: string) => BANKS.find((b) => b.bin === bin)?.name ?? bin;

export const LEVELS = ["Chơi vui", "Bình thường", "Khá", "Chuyên nghiệp"] as const;
/** What each level means, so two people who pick the same one mean the same thing. */
export const LEVEL_NOTES = ["Mới chơi hoặc chơi cho khỏe, thắng thua không quan trọng", "Biết luật, chơi đều, theo được nhịp trận phong trào", "Chơi lâu năm, quen phối hợp và giữ vị trí", "Từng tập bài bản hoặc đi giải, muốn trận căng"] as const;

export const DEFAULT_LOCATION = { lat: 10.7835, lng: 106.6868, label: "TP. Hồ Chí Minh" };

export const DISTRICTS = [
  { label: "TP. Hồ Chí Minh", lat: 10.7835, lng: 106.6868 },
  { label: "Quận 1", lat: 10.7757, lng: 106.7004 },
  { label: "Quận 3", lat: 10.7835, lng: 106.6868 },
  { label: "Quận 4", lat: 10.7579, lng: 106.7013 },
  { label: "Quận 5", lat: 10.7540, lng: 106.6634 },
  { label: "Quận 6", lat: 10.7480, lng: 106.6352 },
  { label: "Quận 7", lat: 10.7340, lng: 106.7218 },
  { label: "Quận 8", lat: 10.7241, lng: 106.6286 },
  { label: "Quận 10", lat: 10.7746, lng: 106.6679 },
  { label: "Quận 11", lat: 10.7629, lng: 106.6501 },
  { label: "Quận 12", lat: 10.8672, lng: 106.6413 },
  { label: "Gò Vấp", lat: 10.8387, lng: 106.6653 },
  { label: "Phú Nhuận", lat: 10.7992, lng: 106.6801 },
  { label: "Bình Thạnh", lat: 10.8105, lng: 106.7091 },
  { label: "Tân Bình", lat: 10.8015, lng: 106.6526 },
  { label: "Tân Phú", lat: 10.7916, lng: 106.6273 },
  { label: "Bình Tân", lat: 10.7653, lng: 106.6039 },
  { label: "TP. Thủ Đức", lat: 10.8038, lng: 106.7398 },
  { label: "Bình Chánh", lat: 10.6874, lng: 106.5938 },
  { label: "Hóc Môn", lat: 10.8839, lng: 106.5870 },
  { label: "Nhà Bè", lat: 10.6952, lng: 106.7049 },
  { label: "Củ Chi", lat: 10.9733, lng: 106.4933 },
  { label: "Biên Hòa, Đồng Nai", lat: 10.9574, lng: 106.8427 },
  { label: "Long Thành, Đồng Nai", lat: 10.7897, lng: 106.9537 },
  { label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
  { label: "Cầu Giấy, Hà Nội", lat: 21.0362, lng: 105.7906 },
  { label: "Đống Đa, Hà Nội", lat: 21.0181, lng: 105.8292 },
  { label: "Thanh Xuân, Hà Nội", lat: 20.9938, lng: 105.8114 },
  { label: "Hoàn Kiếm, Hà Nội", lat: 21.0288, lng: 105.8525 },
  { label: "Ba Đình, Hà Nội", lat: 21.0337, lng: 105.8142 },
  { label: "Hai Bà Trưng, Hà Nội", lat: 21.0060, lng: 105.8570 },
  { label: "Hoàng Mai, Hà Nội", lat: 20.9746, lng: 105.8635 },
  { label: "Long Biên, Hà Nội", lat: 21.0549, lng: 105.8885 },
  { label: "Tây Hồ, Hà Nội", lat: 21.0707, lng: 105.8188 },
  { label: "Nam Từ Liêm, Hà Nội", lat: 21.0128, lng: 105.7609 },
  { label: "Bắc Từ Liêm, Hà Nội", lat: 21.0690, lng: 105.7573 },
  { label: "Hà Đông, Hà Nội", lat: 20.9556, lng: 105.7564 },
];

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
