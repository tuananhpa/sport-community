import { COURTS } from "@/lib/courts";
import type { SportId } from "@/lib/data";

/**
 * What each sport changes in the film: who stands where, what they hold, and the rally that ends it.
 * Metres, with the middle of the court at 0,0. Actor 0 is the person the game is short of, 1 and 2 stay in the queue,
 * then come the rest of their team (`a`) and the other side (`b`).
 */
type Spot = [x: number, z: number];
export type Hit = { who: number; T: number; how: "swing" | "low" | "hands"; jump?: number; /** Height of the arc the ball flies in afterwards. */ up: number };
export type Show = {
  sport: SportId;
  /** The missing position, as the skills table names it, and how a sentence calls it. */
  need: string;
  who: string;
  /** Courts side by side; the middle one is played on. */
  tiles: number;
  start: Spot;
  slot: Spot;
  run?: Spot;
  a: { at: Spot; run?: Spot; name?: string }[];
  b: { at: Spot; run?: Spot }[];
  /** The way the missing player's team faces. */
  face: 1 | -1;
  solo: "feet" | "racket" | "dribble" | "hands";
  tool?: "racket" | "tennis" | "paddle" | "bat";
  net?: number;
  hits: Hit[];
  /** Where the ball goes after the last hit: T, x, y, z. */
  end: [T: number, x: number, y: number, z: number][];
  /** The ball touches down here on its way to the other side. */
  bounce?: number;
  /** Where everyone gathers, and how wide the circle is. */
  meet: Spot;
  ring: number;
  /** Size of the marks on the floor. */
  mark: number;
  /** The view of the line-up: what it looks at and how close it is. */
  aim: Spot;
  zoom: number;
};

const FOOTBALL: Show = {
  sport: "bong-da", need: "cf", who: "tiền đạo", tiles: 1, start: [0, 0], slot: [11, 0], run: [13.7, -0.4], face: 1, solo: "feet",
  a: [{ at: [-18.3, 0], name: "Thủ môn" }, { at: [-9, 1.4], run: [-5, 1], name: "Hậu vệ" }, { at: [-1.5, 4.6], run: [4, 4], name: "Tiền vệ" }, { at: [0.6, -6.8], run: [10.6, -6.6], name: "Cánh" }],
  b: [{ at: [18.9, 0], run: [18.8, -0.9] }, { at: [13.4, 4.2], run: [11.6, 2.9] }, { at: [12.8, -4.4], run: [12.2, -4.2] }, { at: [2.8, -1.4], run: [6.4, -1] }, { at: [-5.8, -4.8], run: [-1, -3.4] }],
  hits: [], end: [], meet: [0, 0], ring: 4, mark: 1, aim: [3.5, -0.5], zoom: 1,
};

export const SHOWS: Record<SportId, Show> = {
  "bong-da": FOOTBALL,
  pickleball: {
    sport: "pickleball", need: "kitchen", who: "người đánh lưới", tiles: 3, start: [4.4, 0.6], slot: [2.7, -1.2], face: -1, solo: "racket", tool: "paddle", net: 0.9,
    a: [{ at: [6.2, 1.3], name: "Cuối sân" }], b: [{ at: [-2.7, 1.2] }, { at: [-6.1, -1.2] }],
    hits: [{ who: 5, T: 5.07, how: "low", up: 0.7 }, { who: 3, T: 5.2, how: "low", up: 0.8 }, { who: 4, T: 5.33, how: "low", up: 0.9 }, { who: 0, T: 5.47, how: "swing", up: 0 }],
    end: [[5.55, -4.4, 0.05, 0.4], [5.66, -9, 0.6, 1.2], [5.76, -11.5, 0.05, 1.6]], bounce: 0.05, meet: [0, 7.2], ring: 1.9, mark: 0.72, aim: [1.9, 0], zoom: 0.54,
  },
  "cau-long": {
    sport: "cau-long", need: "back", who: "người đánh sau", tiles: 3, start: [4.2, 0.4], slot: [4.9, 0.7], run: [4.4, 0.4], face: -1, solo: "racket", tool: "racket", net: 1.55,
    a: [{ at: [2.1, -0.9], name: "Đánh trước" }], b: [{ at: [-2.2, 0.9] }, { at: [-5, -0.9] }],
    hits: [{ who: 5, T: 5.06, how: "swing", up: 2.2 }, { who: 3, T: 5.19, how: "swing", up: 2.4 }, { who: 4, T: 5.32, how: "swing", up: 2.8 }, { who: 0, T: 5.48, how: "swing", jump: 0.5, up: 0.3 }],
    end: [[5.56, -5.3, 0.05, 0.1]], meet: [0, 7], ring: 1.9, mark: 0.72, aim: [2.2, 0], zoom: 0.54,
  },
  tennis: {
    sport: "tennis", need: "net", who: "người lên lưới", tiles: 1, start: [6, 0.6], slot: [3.8, -1.7], face: -1, solo: "racket", tool: "tennis", net: 1,
    a: [{ at: [11.4, 2], name: "Cuối sân" }], b: [{ at: [-5, 2.2] }, { at: [-11.6, -2.2] }],
    hits: [{ who: 5, T: 5.06, how: "low", up: 1.1 }, { who: 3, T: 5.2, how: "low", up: 1.1 }, { who: 4, T: 5.33, how: "low", up: 1.6 }, { who: 0, T: 5.47, how: "swing", jump: 0.2, up: 0 }],
    end: [[5.55, -7, 0.06, 0.4], [5.66, -14, 1.2, 1.4], [5.78, -17, 0.06, 2]], bounce: 0.06, meet: [0, 10.5], ring: 1.9, mark: 0.85, aim: [4.4, -0.3], zoom: 0.8,
  },
  "bong-ro": {
    sport: "bong-ro", need: "c", who: "trung phong", tiles: 1, start: [2.4, 0.6], slot: [10.2, 1.4], run: [10.9, 0.5], face: 1, solo: "dribble",
    a: [{ at: [1.6, 0.2], name: "Hậu vệ dẫn bóng" }, { at: [6.2, -5.2], name: "Hậu vệ ghi điểm" }, { at: [7.8, 5.2], name: "Tiền phong" }, { at: [9.4, -2.4] }],
    b: [{ at: [4.4, 0.4] }, { at: [7.8, -4.3] }, { at: [9.4, 4.2] }, { at: [11.6, -2.2] }, { at: [12.2, 2.7] }],
    hits: [{ who: 3, T: 5.08, how: "hands", up: 0.3 }, { who: 4, T: 5.2, how: "hands", up: 0.6 }, { who: 0, T: 5.33, how: "hands", up: 0 }, { who: 0, T: 5.47, how: "hands", jump: 0.5, up: 0.8 }],
    end: [[5.57, 12.42, 3.05, 0], [5.63, 12.42, 0.12, 0], [5.7, 12.1, 0.7, 0.5], [5.77, 11.8, 0.12, 0.9]], meet: [0, 0], ring: 4, mark: 0.95, aim: [6.6, 0], zoom: 0.8,
  },
  "bong-chuyen": {
    sport: "bong-chuyen", need: "outside", who: "chủ công", tiles: 1, start: [5, 0.6], slot: [3.4, -3], run: [1.3, -2.6], face: -1, solo: "hands", net: 2.24,
    a: [{ at: [1.5, 1.8], name: "Chuyền hai" }, { at: [1.7, -0.5], name: "Phụ công" }, { at: [7.2, 0.2], name: "Libero" }, { at: [6.3, -3] }, { at: [6.3, 3] }],
    b: [{ at: [-1.5, -2.8] }, { at: [-1.5, 0] }, { at: [-1.5, 2.8] }, { at: [-6.2, -2.8] }, { at: [-7.2, 0] }, { at: [-6.2, 2.8] }],
    hits: [{ who: 12, T: 5.05, how: "swing", up: 1.6 }, { who: 5, T: 5.18, how: "hands", up: 2.2 }, { who: 3, T: 5.32, how: "hands", up: 1.9 }, { who: 0, T: 5.47, how: "swing", jump: 0.65, up: 0.1 }],
    end: [[5.54, -5.2, 0.12, 0.8], [5.64, -9.4, 1, 2], [5.74, -11.5, 0.12, 2.6]], meet: [0, 10.6], ring: 4, mark: 0.8, aim: [2.6, -0.3], zoom: 0.7,
  },
  "bong-ban": {
    sport: "bong-ban", need: "attack", who: "người tấn công", tiles: 5, start: [1.5, 2.4], slot: [2.05, 0.5], face: -1, solo: "racket", tool: "bat",
    a: [{ at: [2.6, -0.7], name: "Phòng thủ" }], b: [{ at: [-2.05, -0.5] }, { at: [-2.6, 0.7] }],
    hits: [{ who: 5, T: 5.06, how: "low", up: 0.12 }, { who: 3, T: 5.18, how: "low", up: 0.14 }, { who: 4, T: 5.31, how: "low", up: 0.16 }, { who: 0, T: 5.46, how: "low", up: 0.03 }],
    end: [[5.51, -0.95, 0.8, 0.3], [5.58, -3.4, 0.7, 0.9], [5.66, -4.6, 0.04, 1.2]], bounce: 0.8, meet: [0, 5], ring: 1.8, mark: 0.5, aim: [0.8, 0.2], zoom: 0.38,
  },
};

const REACH = { swing: [0.2, 2.42], low: [0.62, 1.04], hands: [0.32, 1.95] } as const;
/** The ball's way through the rally: [T, x, y, z, arc towards the next point]. */
export function flight(s: Show): number[][] {
  const at = (h: Hit): number[] => {
    const mine = h.who === 0 || h.who < 3 + s.a.length;
    const p = h.who === 0 ? (s.run ?? s.slot) : (mine ? s.a[h.who - 3] : s.b[h.who - 3 - s.a.length]).at;
    const [out, y] = REACH[h.how];
    return [h.T, p[0] + (mine ? s.face : -s.face) * out, y + (h.jump ?? 0), p[1], h.up];
  };
  const pts = s.hits.map(at);
  const way: number[][] = [[0, pts[0][1], 0.08, pts[0][3], 0], [4.97, pts[0][1], 0.08, pts[0][3], 0.3]];
  pts.forEach((p, i) => {
    way.push(p);
    const q = pts[i + 1];
    if (s.bounce !== undefined && q) {
      const u = s.tool === "bat" ? 0.72 : 0.8;
      way.push([p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u, s.bounce, p[3] + (q[3] - p[3]) * u, 0.05]);
    }
  });
  s.end.forEach((e) => way.push([...e, 0]));
  return way;
}

/** The camera while the rally is on, for every sport but football (which has its own). */
export function rallyCamera(s: Show): number[][] {
  const { len, wid } = COURTS[s.sport];
  const L = Math.max(len, 5) / 2, W = Math.max(wid, 2.6) / 2;
  const [hx, hz] = s.run ?? s.slot;
  if (s.sport === "bong-ro")
    return [
      [4.85, hx - 3.6, 2.4, 6.4, hx, 1.1, 1, 36], [5.1, -2.4, 3.4, 9.6, 3.4, 1.1, 0, 38], [5.3, 4.6, 2.6, 9, 8, 1.3, 0, 38],
      [5.47, 7.4, 1.7, 5.6, 11.4, 2, 0.3, 38], [5.58, 7.9, 1.5, 4.8, 12, 2.4, 0.1, 38], [5.9, 6.8, 1.7, 5.4, 11, 1.2, 0.6, 38],
    ];
  const back = Math.max(3, L * 0.62);
  return [
    [4.85, hx + 2.4, 2.1, hz + 4.6, hx, 1, hz, 34], [5.08, -L * 0.3, 2 + L * 0.16, W + back * 1.3, 0.1 * L, 1.1, 0, 40], [5.34, L * 0.36, 1.9 + L * 0.12, W + back * 1.2, 0.2 * L, 1.25, 0, 40],
    [5.48, hx + 2.7, 1.6, hz + 3.9, hx - 0.5, 1.6, hz, 38], [5.6, hx + 2.6, 2.2, hz + 3.6, -L * 0.3, 0.9, 0, 40], [5.9, hx - 2.6, 1.7, hz + 4.3, hx + 0.7, 1.1, hz + 0.2, 38],
  ];
}
