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
  phone: string;
  /** Only when the Zalo number differs from `phone`. */
  zalo?: string;
  ownerId: string;
  holdMinutes: number;
  depositPercent: number;
  cancelPolicy: string;
  bank?: { bin: string; account: string; holder: string };
  courts: Court[];
  /** Empty = the owner has not published prices: the site shows the phone and Zalo instead, and nothing can be held online. */
  rules: PriceRule[];
  /** Photos of the price board. A venue with prices always comes with at least one. */
  priceBoards?: string[];
  status?: "published" | "pending_review" | "hidden";
  /** One of the stand-ins below, not a real place. Only the admin page is told. */
  sample?: boolean;
};

const h = (hh: number, mm = 0) => hh * 60 + mm;
const courts = (prefix: string, n: number): Court[] =>
  Array.from({ length: n }, (_, i) => ({ id: `${prefix}-${i + 1}`, name: `Sân ${i + 1}` }));
const img = (f: string) => `/assets/${f}`;

// First rows for an empty site (worker/site.ts copies them in once; from then on the admin page owns them).
// Names, addresses and photos are stand-ins, not real venues. They carry no phone number, so nobody can call a stranger by mistake.
const BASE_VENUES: Venue[] = [
  {
    slug: "san-bong-hoa-hung",
    name: "Sân bóng Hòa Hưng",
    sport: "bong-da",
    district: "Quận 10",
    address: "214 Tô Hiến Thành, Phường 15, Quận 10",
    lat: 10.778255,
    lng: 106.665465,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118264/sport-community/venues/base-kaukajarvi-artificial-turf-pitch.jpg", "https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118265/sport-community/venues/base-kaukajarvi-artificial-turf-pitch-view-from-a.jpg"],
    description: "Ba sân 5 người cỏ nhân tạo mới thay năm nay, đèn LED đủ sáng cho trận tối. Có khu ngồi chờ và căn tin.",
    amenities: ["Gửi xe máy", "Đèn LED", "Nước uống", "Phòng thay đồ", "Thuê áo bib"],
    open: h(6),
    close: h(23),
    phone: "02838680433",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 30,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("hh", 3),
    rules: [],
  },
  {
    slug: "pickleball-thao-dien",
    name: "Pickleball Thảo Điền",
    sport: "pickleball",
    district: "TP. Thủ Đức",
    address: "37 Quốc Hương, Thảo Điền, TP. Thủ Đức",
    lat: 10.801418,
    lng: 106.733107,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118265/sport-community/venues/base-milwaukee-november-2022-34-plankinton-arcade-pickleball.jpg", "https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118266/sport-community/venues/base-pickleball-hall-with-short-mat-bowls-rink.jpg"],
    description: "Bốn sân pickleball trong nhà, mặt sân chuẩn thi đấu, có máy lạnh. Cho thuê vợt và bóng tại quầy.",
    amenities: ["Máy lạnh", "Thuê vợt", "Gửi xe hơi", "Nước uống"],
    open: h(6),
    close: h(22),
    phone: "0919270982",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 50,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("pt", 4),
    rules: [],
  },
  {
    slug: "cau-long-phu-nhuan",
    name: "Cầu lông Phú Nhuận",
    sport: "cau-long",
    district: "Phú Nhuận",
    address: "88 Phan Đăng Lưu, Phường 5, Phú Nhuận",
    lat: 10.80282,
    lng: 106.690426,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118267/sport-community/venues/base-interior-overview-of-the-indoor-sports-hall.jpg", "https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118267/sport-community/venues/base-wo-che-estate-badminton-court.jpg"],
    description: "Sáu sân thảm PVC trong nhà, trần cao, không bị gió. Có câu lạc bộ đánh giao lưu tối thứ 3 và thứ 5.",
    amenities: ["Thảm PVC", "Trần cao", "Gửi xe máy", "Bán cầu"],
    open: h(5, 30),
    close: h(22),
    phone: "",
    ownerId: "",
    holdMinutes: 15,
    depositPercent: 0,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("cl", 6),
    rules: [],
  },
  {
    slug: "tennis-ky-hoa",
    name: "Tennis Kỳ Hòa",
    sport: "tennis",
    district: "Quận 10",
    address: "16 Lê Hồng Phong, Phường 12, Quận 10",
    lat: 10.769747,
    lng: 106.673816,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118268/sport-community/venues/base-tennis-court-in-bay-harbor-islands.jpg", "https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118269/sport-community/venues/base-tennis-courts-in-oslo-aerial.jpg"],
    description: "Hai sân cứng có mái che một nửa, nhặt bóng theo yêu cầu. Huấn luyện viên kèm 1-1 buổi sáng.",
    amenities: ["Nhặt bóng", "HLV kèm", "Gửi xe máy", "Phòng tắm"],
    open: h(5),
    close: h(22),
    phone: "0938114098",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 30,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("tk", 2),
    rules: [],
  },
  {
    slug: "bong-ro-tao-dan",
    name: "Bóng rổ Tao Đàn",
    sport: "bong-ro",
    district: "Quận 1",
    address: "55C Nguyễn Thị Minh Khai, Bến Thành, Quận 1",
    lat: 10.774522,
    lng: 106.692804,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118270/sport-community/venues/base-outdoor-basketball-court-hurst-park-molesey-surrey.jpg"],
    description: "Một sân ngoài trời có đèn, thuê nguyên sân hoặc nửa sân. Chiều tối cuối tuần thường kín, nên đặt trước.",
    amenities: ["Đèn tối", "Gửi xe máy", "Thuê bóng"],
    open: h(6),
    close: h(22),
    phone: "0326308511",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 30,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("bt", 1),
    rules: [],
  },
  {
    slug: "bong-chuyen-binh-quoi",
    name: "Bóng chuyền cát Bình Quới",
    sport: "bong-chuyen",
    district: "Bình Thạnh",
    address: "1147 Bình Quới, Phường 28, Bình Thạnh",
    lat: 10.827364,
    lng: 106.736713,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118271/sport-community/venues/base-scioto-audubon-volleyball-courts-1.jpg"],
    description: "Ba sân bóng chuyền cát ven sông, cát được sàng mỗi tuần. Có vòi tắm và tủ đồ.",
    amenities: ["Sân cát", "Vòi tắm", "Tủ đồ", "Gửi xe máy"],
    open: h(6),
    close: h(21),
    phone: "",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 30,
    cancelPolicy: "Mưa lớn được đổi giờ miễn phí.",
    courts: courts("bq", 3),
    rules: [],
  },
  {
    slug: "futsal-tan-binh",
    name: "Futsal Tân Bình",
    sport: "bong-da",
    district: "Tân Bình",
    address: "120 Cộng Hòa, Phường 4, Tân Bình",
    lat: 10.8011,
    lng: 106.6543,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118271/sport-community/venues/base-futsal-indoor.jpg"],
    description: "Hai sân futsal trong nhà mặt sàn PU, bóng số 4. Hợp đá 5 người không lo mưa.",
    amenities: ["Trong nhà", "Máy lạnh khán đài", "Gửi xe máy", "Nước uống"],
    open: h(7),
    close: h(23),
    phone: "0901377722",
    ownerId: "",
    holdMinutes: 10,
    depositPercent: 30,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: courts("ft", 2),
    rules: [],
  },
  {
    slug: "bong-ban-nguyen-tri-phuong",
    name: "CLB Bóng bàn Nguyễn Tri Phương",
    sport: "bong-ban",
    district: "Quận 10",
    address: "46 Nguyễn Tri Phương, Phường 7, Quận 10",
    lat: 10.761354,
    lng: 106.668717,
    photos: ["https://res.cloudinary.com/tnywhbyp/image/upload/f_auto,q_auto/v1798118273/sport-community/venues/base-table-tennis-in-the-1976-hall-kirkgate.jpg"],
    description: "Sáu bàn thi đấu trong nhà, sàn cao su chống trượt, đèn không chói. Có cho thuê vợt và bóng.",
    amenities: ["Trong nhà", "Máy lạnh", "Thuê vợt", "Gửi xe máy", "Nước uống"],
    open: h(6),
    close: h(22),
    phone: "0909954523",
    ownerId: "",
    holdMinutes: 15,
    depositPercent: 0,
    cancelPolicy: "Báo hủy trước 6 giờ để nhường sân cho người khác.",
    courts: Array.from({ length: 6 }, (_, i) => ({ id: `bb-${i + 1}`, name: `Bàn ${i + 1}` })),
    rules: [],
  },
];

const CRAWLED: Venue[] = (crawledVenues as Array<Omit<Venue, "sport"> & { sport: SportId }>).map((v) => ({
  ...v,
  courts: [
    { id: `${v.slug}-1`, name: "Sân 1" },
    { id: `${v.slug}-2`, name: "Sân 2" },
  ],
}));

export const VENUES: Venue[] = [...BASE_VENUES, ...CRAWLED];

export const venueBySlug = (slug: string, list: Venue[] = VENUES) => list.find((v) => v.slug === slug);
/** Lowest hourly price, or null while the venue has no published prices. */
export const minPrice = (v: Pick<Venue, "rules">) => (v.rules.length ? Math.min(...v.rules.map((r) => r.price)) : null);

export type Person = { id: string; name: string; hue: number; verified: boolean; area?: string; areas?: string[]; phone?: string; skills: Partial<Record<SportId, SportProfile>> };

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
  { label: "Quận 10", lat: 10.7746, lng: 106.6679 },
  { label: "Phú Nhuận", lat: 10.7992, lng: 106.6801 },
  { label: "Bình Thạnh", lat: 10.8105, lng: 106.7091 },
  { label: "Tân Bình", lat: 10.8015, lng: 106.6526 },
  { label: "TP. Thủ Đức", lat: 10.8038, lng: 106.7398 },
  { label: "Biên Hòa, Đồng Nai", lat: 10.9574, lng: 106.8427 },
  { label: "Long Thành, Đồng Nai", lat: 10.7897, lng: 106.9537 },
  { label: "Hà Nội", lat: 21.0285, lng: 105.8542 },
  { label: "Cầu Giấy, Hà Nội", lat: 21.0362, lng: 105.7906 },
  { label: "Đống Đa, Hà Nội", lat: 21.0181, lng: 105.8292 },
  { label: "Thanh Xuân, Hà Nội", lat: 20.9938, lng: 105.8114 },
];

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
