/** Turns level + position + strengths into a result. The same rules run on the server, which may let Claude word it better. */
import { LEVELS, sportById, type SportId } from "./data";
import { MAX_STRENGTHS, STRENGTHS, bestPositions, positionOf, positionScore, ratingsFrom, reasons, strengthsFor, type SportProfile } from "./skills";

export type Answers = { level: number; positions: string[]; strengths: string[] };

/** Keeps only what this sport really has. Null when there is not enough to judge. */
export function cleanAnswers(sport: SportId, raw: Partial<Record<keyof Answers, unknown>>): Answers | null {
  const list = (x: unknown) => (Array.isArray(x) ? [...new Set(x.map(String))] : []);
  const positions = list(raw.positions).filter((p) => positionOf(sport, p)).slice(0, 3);
  const strengths = list(raw.strengths).filter((s) => STRENGTHS[sport].some((x) => x.id === s)).slice(0, MAX_STRENGTHS);
  const level = Number(raw.level);
  return positions.length && strengths.length && Number.isInteger(level) && level >= 0 && level < LEVELS.length ? { level, positions, strengths } : null;
}

const list = (xs: string[]) => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} và ${xs[xs.length - 1]}`);

export function assess(sport: SportId, a: Answers): SportProfile {
  const ratings = ratingsFrom(sport, a.level, a.positions, a.strengths);
  const wanted = a.positions[0];
  const top = bestPositions(sport, ratings);
  const want = positionScore(sport, wanted, ratings);
  // The wish wins unless another position is clearly the better match.
  const best = top[0].score - want >= 12 ? top[0].pos.id : wanted;
  const p: SportProfile = { ...a, ratings, best, by: "rules" };
  const name = (id: string) => positionOf(sport, id)!.name.toLowerCase();
  const why = reasons(sport, best, p).map((x) => x.toLowerCase());
  p.summary =
    best === wanted
      ? `Bạn hợp ${name(best)}${why.length ? ` nhờ ${list(why)}` : ""}. Tìm kèo ${sportById(sport).name.toLowerCase()} mức ${LEVELS[a.level].toLowerCase()} là vừa sức.`
      : `Bạn muốn chơi ${name(wanted)}, nhưng ${why.length ? list(why) : "điểm mạnh của bạn"} hợp ${name(best)} hơn. Bạn vẫn nhận được lời mời ở cả hai vị trí.`;
  const miss = strengthsFor(sport, wanted).filter((s) => (positionOf(sport, wanted)!.weights[s.skill] ?? 0) >= 2 && !a.strengths.some((id) => STRENGTHS[sport].find((x) => x.id === id)!.skill === s.skill));
  p.tips = miss.length ? [`Muốn chơi ${name(wanted)} chắc hơn thì tập thêm ${miss[0].name.toLowerCase()}.`] : [];
  return p;
}
