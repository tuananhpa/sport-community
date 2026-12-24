import type { SportId } from "./data";

/**
 * What a player says about themselves, per sport: the level they want to play at, where, and up to four strengths.
 * `ratings` (1 to 5) is worked out from those by ratingsFrom(), never typed in by anyone.
 */
export type SportProfile = {
  positions: string[];
  ratings: Record<string, number>;
  /** Index into LEVELS. */
  level?: number;
  strengths?: string[];
  /** The position the result settled on, and why. */
  best?: string;
  summary?: string;
  tips?: string[];
  by?: "ai" | "rules";
};
export type Strength = { id: string; name: string; skill: string };
export type Skill = { id: string; name: string };
export type Position = {
  id: string;
  name: string;
  short: string;
  /** Weight of each skill for this position. Missing = does not count. */
  weights: Record<string, number>;
  /** Spot on the sport's court drawing, 0..1 along its length and width. */
  x: number;
  y: number;
};
export type SportSkills = { skills: Skill[]; positions: Position[] };

const S = (o: Record<string, string>): Skill[] => Object.entries(o).map(([id, name]) => ({ id, name }));

export const SKILLS: Record<SportId, SportSkills> = {
  "bong-da": {
    skills: S({ shoot: "Dứt điểm", speed: "Tốc độ", dribble: "Rê bóng", pass: "Chuyền", defend: "Phòng ngự", stamina: "Thể lực", keep: "Bắt bóng" }),
    positions: [
      { id: "gk", name: "Thủ môn", short: "TM", weights: { keep: 6, pass: 1, defend: 1 }, x: 0.05, y: 0.5 },
      { id: "cb", name: "Hậu vệ", short: "HV", weights: { defend: 5, stamina: 2, pass: 2, speed: 1 }, x: 0.2, y: 0.5 },
      { id: "cm", name: "Tiền vệ", short: "TV", weights: { pass: 4, stamina: 3, dribble: 2, defend: 1 }, x: 0.4, y: 0.72 },
      { id: "wg", name: "Tiền đạo cánh", short: "Cánh", weights: { speed: 4, dribble: 4, pass: 1, shoot: 2 }, x: 0.62, y: 0.18 },
      { id: "cf", name: "Tiền đạo cắm", short: "CF", weights: { shoot: 5, speed: 2, dribble: 2, stamina: 1 }, x: 0.78, y: 0.5 },
    ],
  },
  "cau-long": {
    skills: S({ net: "Bỏ nhỏ, lưới", smash: "Đập cầu", defend: "Phòng thủ", move: "Di chuyển", serve: "Giao cầu" }),
    positions: [
      { id: "front", name: "Đánh trước", short: "Trước", weights: { net: 5, serve: 2, move: 2 }, x: 0.38, y: 0.5 },
      { id: "back", name: "Đánh sau", short: "Sau", weights: { smash: 5, move: 3, defend: 1 }, x: 0.12, y: 0.5 },
      { id: "single", name: "Đánh đơn", short: "Đơn", weights: { move: 4, defend: 3, net: 2, smash: 2 }, x: 0.25, y: 0.24 },
    ],
  },
  pickleball: {
    skills: S({ dink: "Dink", drive: "Drive", volley: "Vô lê", serve: "Giao bóng", move: "Di chuyển" }),
    positions: [
      { id: "kitchen", name: "Đánh lưới", short: "Lưới", weights: { dink: 5, volley: 4, move: 1 }, x: 0.36, y: 0.3 },
      { id: "base", name: "Cuối sân", short: "Cuối", weights: { drive: 5, serve: 2, move: 3 }, x: 0.08, y: 0.7 },
    ],
  },
  tennis: {
    skills: S({ forehand: "Thuận tay", backhand: "Trái tay", serve: "Giao bóng", volley: "Vô lê", stamina: "Thể lực" }),
    positions: [
      { id: "baseline", name: "Cuối sân", short: "Cuối", weights: { forehand: 4, backhand: 4, stamina: 2 }, x: 0.06, y: 0.5 },
      { id: "net", name: "Lên lưới", short: "Lưới", weights: { volley: 5, serve: 3, forehand: 1 }, x: 0.36, y: 0.5 },
    ],
  },
  "bong-ro": {
    skills: S({ handle: "Dẫn bóng", three: "Ném xa", layup: "Lên rổ", pass: "Chuyền", rebound: "Bắt bảng", defend: "Phòng thủ" }),
    positions: [
      { id: "pg", name: "Hậu vệ dẫn bóng", short: "PG", weights: { handle: 5, pass: 4, three: 1 }, x: 0.42, y: 0.5 },
      { id: "sg", name: "Hậu vệ ghi điểm", short: "SG", weights: { three: 5, handle: 2, defend: 2 }, x: 0.3, y: 0.18 },
      { id: "sf", name: "Tiền phong", short: "SF", weights: { layup: 4, defend: 3, rebound: 2, three: 1 }, x: 0.2, y: 0.82 },
      { id: "c", name: "Trung phong", short: "C", weights: { rebound: 5, defend: 4, layup: 2 }, x: 0.1, y: 0.5 },
    ],
  },
  "bong-chuyen": {
    skills: S({ set: "Chuyền hai", spike: "Đập bóng", block: "Chắn", receive: "Đỡ bước một", serve: "Phát bóng" }),
    positions: [
      { id: "setter", name: "Chuyền hai", short: "C2", weights: { set: 6, serve: 1, block: 1 }, x: 0.42, y: 0.76 },
      { id: "outside", name: "Chủ công", short: "CC", weights: { spike: 5, receive: 2, serve: 2 }, x: 0.4, y: 0.16 },
      { id: "middle", name: "Phụ công", short: "PC", weights: { block: 5, spike: 3 }, x: 0.42, y: 0.46 },
      { id: "libero", name: "Libero", short: "L", weights: { receive: 6, set: 1 }, x: 0.12, y: 0.5 },
    ],
  },
  "bong-ban": {
    skills: S({ attack: "Giật, bạt", block: "Chặn đẩy", serve: "Giao bóng", spin: "Xoáy", move: "Di chuyển" }),
    positions: [
      { id: "attack", name: "Tấn công", short: "Công", weights: { attack: 5, serve: 2, spin: 2, move: 1 }, x: 0.12, y: 0.28 },
      { id: "defend", name: "Phòng thủ", short: "Thủ", weights: { block: 5, spin: 3, move: 2 }, x: 0.12, y: 0.74 },
    ],
  },
};

const T = (o: Record<string, [name: string, skill: string]>): Strength[] => Object.entries(o).map(([id, [name, skill]]) => ({ id, name, skill }));

/** What people pick from. Each strength feeds one of the skills above. */
export const STRENGTHS: Record<SportId, Strength[]> = {
  "bong-da": T({
    finish: ["Dứt điểm gần", "shoot"], long: ["Sút xa", "shoot"], head: ["Đánh đầu", "shoot"], pace: ["Bứt tốc", "speed"], dribble: ["Rê bóng qua người", "dribble"], control: ["Khống chế bóng", "dribble"],
    short: ["Chuyền ngắn, phối hợp", "pass"], vision: ["Chuyền dài, nhìn sân", "pass"], tackle: ["Tranh bóng", "defend"], cover: ["Bọc lót, đọc tình huống", "defend"], engine: ["Chạy cả trận", "stamina"], reflex: ["Phản xạ bắt bóng", "keep"], claim: ["Ra vào, chỉ huy hàng thủ", "keep"],
  }),
  "cau-long": T({
    drop: ["Bỏ nhỏ", "net"], kill: ["Chụp lưới", "net"], smash: ["Đập cầu", "smash"], clear: ["Phông cầu sâu", "smash"], block: ["Đỡ đập", "defend"], drive: ["Tạt cầu", "defend"], foot: ["Di chuyển nhanh", "move"], endure: ["Bền sức", "move"], serve: ["Giao cầu", "serve"],
  }),
  pickleball: T({
    dink: ["Dink bền", "dink"], reset: ["Hãm bóng về kitchen", "dink"], drive: ["Drive mạnh", "drive"], third: ["Cú thứ ba", "drive"], volley: ["Vô lê trên lưới", "volley"], hands: ["Phản xạ gần lưới", "volley"], serve: ["Giao bóng sâu", "serve"], foot: ["Di chuyển, bọc đồng đội", "move"],
  }),
  tennis: T({
    fore: ["Thuận tay", "forehand"], spin: ["Bóng xoáy", "forehand"], back: ["Trái tay", "backhand"], slice: ["Cắt bóng", "backhand"], serve: ["Giao bóng mạnh", "serve"], ret: ["Trả giao bóng", "backhand"], volley: ["Vô lê", "volley"], smash: ["Đập bóng bổng", "volley"], endure: ["Đánh bền", "stamina"],
  }),
  "bong-ro": T({
    handle: ["Dẫn bóng chắc", "handle"], cross: ["Đổi hướng qua người", "handle"], three: ["Ném ba điểm", "three"], mid: ["Ném trung bình", "three"], layup: ["Lên rổ", "layup"], post: ["Đánh dưới rổ", "layup"], pass: ["Chuyền tạo cơ hội", "pass"], board: ["Bắt bảng", "rebound"], block: ["Chắn bóng", "defend"], press: ["Kèm người", "defend"],
  }),
  "bong-chuyen": T({
    set: ["Chuyền hai chuẩn", "set"], touch: ["Cảm giác bóng", "set"], spike: ["Đập mạnh", "spike"], tip: ["Bỏ nhỏ, đánh khéo", "spike"], block: ["Chắn bóng", "block"], jump: ["Bật cao", "block"], receive: ["Đỡ bước một", "receive"], dig: ["Cứu bóng", "receive"], serve: ["Phát bóng", "serve"],
  }),
  "bong-ban": T({
    loop: ["Giật bóng", "attack"], smash: ["Bạt nhanh", "attack"], block: ["Chặn đẩy", "block"], chop: ["Cắt bóng", "block"], serve: ["Giao bóng khó", "serve"], ret: ["Đỡ giao bóng", "spin"], spin: ["Tạo xoáy", "spin"], foot: ["Di chuyển nhanh", "move"],
  }),
};
export const MAX_STRENGTHS = 4;
export const strengthNames = (sport: SportId, ids: string[] = []) => ids.map((id) => STRENGTHS[sport].find((s) => s.id === id)?.name).filter((x): x is string => !!x);

/** Strengths in the order they help this position, so the useful ones come first in the list. */
export function strengthsFor(sport: SportId, posId?: string): Strength[] {
  const w = positionOf(sport, posId ?? "")?.weights ?? {};
  return [...STRENGTHS[sport]].sort((a, b) => (w[b.skill] ?? 0) - (w[a.skill] ?? 0));
}

const BASE = [2, 2.6, 3.2, 3.8];
/** The level sets the floor, every strength lifts its own skill. Goalkeeping stays at 1 unless it was asked for. */
export function ratingsFrom(sport: SportId, level: number, positions: string[], strengths: string[]): Record<string, number> {
  const base = BASE[Math.min(3, Math.max(0, Math.round(level)))];
  return Object.fromEntries(
    SKILLS[sport].skills.map((k) => {
      const n = strengths.filter((id) => STRENGTHS[sport].find((s) => s.id === id)?.skill === k.id).length;
      const floor = k.id === "keep" && !positions.includes("gk") && !n ? 1 : base;
      return [k.id, Math.min(5, Math.round((floor + (n ? 1.2 + (n - 1) * 0.4 : 0)) * 10) / 10)];
    }),
  );
}

export const positionOf = (sport: SportId, id: string) => SKILLS[sport].positions.find((p) => p.id === id);
/** 0..100: the weighted average of the skills this position needs. */
export function positionScore(sport: SportId, posId: string, ratings: Record<string, number>): number {
  const pos = positionOf(sport, posId);
  if (!pos) return 0;
  let sum = 0;
  let total = 0;
  for (const [k, w] of Object.entries(pos.weights)) {
    const r = Math.min(5, Math.max(1, ratings[k] ?? 1));
    sum += ((r - 1) / 4) * w;
    total += w;
  }
  return Math.round((sum / total) * 100);
}

/** Why someone fits: their own strengths that this position uses, most useful first. */
export function reasons(sport: SportId, posId: string, profile: SportProfile): string[] {
  const w = positionOf(sport, posId)?.weights ?? {};
  const mine = profile.strengths ?? [];
  return strengthsFor(sport, posId).filter((s) => mine.includes(s.id) && w[s.skill]).slice(0, 2).map((s) => s.name);
}

/** Where these ratings would do best, best first. */
export const bestPositions = (sport: SportId, ratings: Record<string, number>) =>
  SKILLS[sport].positions.map((p) => ({ pos: p, score: positionScore(sport, p.id, ratings) })).sort((a, b) => b.score - a.score);

export type Candidate = { id: string; verified: boolean; skills: Partial<Record<SportId, SportProfile>> };

/**
 * People for an open position, best score for that position first. On equal scores, whoever chose that position goes first.
 * Only verified phone numbers, unless `anyone` (the site cannot send codes yet, so nobody could be verified).
 */
export function rankForPosition<T extends Candidate>(people: T[], sport: SportId, posId: string, anyone = false) {
  return people
    .filter((p) => (anyone || p.verified) && p.skills[sport])
    .map((p) => {
      const prof = p.skills[sport]!;
      const plays = prof.positions.includes(posId);
      const score = positionScore(sport, posId, prof.ratings);
      return { person: p, score, plays, why: reasons(sport, posId, prof) };
    })
    .sort((a, b) => b.score - a.score || Number(b.plays) - Number(a.plays) || a.person.id.localeCompare(b.person.id));
}

export type Need = { pos: string; count: number };

/** Positions still open: what the host asked for, minus the people who came in to fill them (not everyone who plays there). */
export function openNeeds(m: { needs?: Need[]; members: { status: string; pos?: string; filled?: boolean }[] }): Need[] {
  const taken = m.members.filter((x) => x.status === "going" && x.filled).map((x) => x.pos);
  return (m.needs ?? []).map((n) => ({ pos: n.pos, count: Math.max(0, n.count - taken.filter((t) => t === n.pos).length) })).filter((n) => n.count > 0);
}

/** The open position this player suits best, or null when they do not play the sport or nothing is open. */
export function bestNeed(sport: SportId, open: Need[], profile?: SportProfile) {
  if (!profile || !open.length) return null;
  return open
    .map((n) => ({ pos: n.pos, plays: profile.positions.includes(n.pos), score: positionScore(sport, n.pos, profile.ratings) }))
    .sort((a, b) => b.score - a.score || Number(b.plays) - Number(a.plays))[0];
}
