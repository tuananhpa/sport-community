/**
 * Lets Claude word the result of a player profile. It sees only choices from our own lists, never a name or a number,
 * and it cannot set scores: worker/site.ts recomputes those. Any failure falls back to the rules in src/lib/assess.ts.
 */
import type Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Answers } from "../src/lib/assess";
import { LEVELS, LEVEL_NOTES, sportById, type SportId } from "../src/lib/data";
import { SKILLS, positionOf, strengthNames } from "../src/lib/skills";
import { MODEL } from "./chat";

export type Verdict = { best: string; summary: string; tips: string[] };
const Shape = z.object({ best: z.string(), summary: z.string(), tips: z.array(z.string()) });

const SYSTEM = `Bạn xếp vị trí cho người chơi thể thao phong trào ở Việt Nam, dựa trên trình độ họ mong muốn, vị trí họ thích và điểm mạnh họ chọn.

- best: id của một vị trí trong danh sách. Ưu tiên vị trí họ thích; chỉ chọn khác khi điểm mạnh rõ ràng hợp vị trí kia hơn.
- summary: hai câu ngắn, xưng hô "bạn", nói vị trí nào hợp và vì điểm mạnh nào, rồi mức kèo nên tìm. Chỉ dựa vào điều họ đã chọn.
- tips: một hoặc hai việc cụ thể nên tập để chơi vị trí đó tốt hơn, mỗi việc một câu.
- Tiếng Việt đời thường, không khen quá lời, không chấm điểm hay nêu con số, không ký hiệu định dạng.`;

export const prompt = (sport: SportId, a: Answers) =>
  [
    `Môn: ${sportById(sport).name}`,
    `Trình độ mong muốn: ${LEVELS[a.level]} (${LEVEL_NOTES[a.level]})`,
    `Vị trí thích, theo thứ tự: ${a.positions.map((p) => positionOf(sport, p)!.name).join(", ")}`,
    `Điểm mạnh: ${strengthNames(sport, a.strengths).join(", ")}`,
    `Các vị trí được chọn: ${SKILLS[sport].positions.map((p) => `${p.id} = ${p.name}`).join("; ")}`,
  ].join("\n");

/** Null when the answer is not usable. */
export function accept(sport: SportId, v: Verdict | null | undefined): Verdict | null {
  if (!v || !positionOf(sport, v.best)) return null;
  const summary = v.summary.trim();
  const tips = v.tips.map((t) => t.trim()).filter(Boolean).slice(0, 2);
  const odd = (s: string) => /https?:|www\.|[<>*#]|\d/.test(s.replace(/\b(3x3|5v5)\b/g, ""));
  if (summary.length < 20 || summary.length > 400 || odd(summary) || tips.some((t) => t.length > 160 || odd(t))) return null;
  return { best: v.best, summary, tips };
}

export async function askClaude(client: Anthropic, sport: SportId, a: Answers): Promise<Verdict | null> {
  try {
    const res = await client.beta.messages.parse(
      {
        model: MODEL,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: SYSTEM,
        messages: [{ role: "user", content: prompt(sport, a) }],
        output_config: { effort: "low", format: betaZodOutputFormat(Shape) },
      },
      { timeout: 20_000, maxRetries: 0 },
    );
    return res.stop_reason === "end_turn" ? accept(sport, res.parsed_output) : null;
  } catch (e) {
    console.error(JSON.stringify({ at: "assess.error", kind: e instanceof Error ? e.name : "unknown" }));
    return null;
  }
}
