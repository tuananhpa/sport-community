import { describe, expect, it } from "vitest";
import { PEOPLE, SPORTS } from "./data";
import { rsvp } from "./match";
import { looksFake, maskPhone, normalizePhone } from "./phone";
import { assess, cleanAnswers } from "./assess";
import { extractSportParam, startFlowHref } from "./flow";
import { MAX_STRENGTHS, SKILLS, STRENGTHS, bestNeed, openNeeds, positionScore, rankForPosition, ratingsFrom, type Candidate } from "./skills";
import { COOLDOWN, HOUR, MAX_TRIES, TTL, check, empty, hmac, mayRequest, newCode, readToken, signToken } from "../../worker/otp";

const rate = (o: Record<string, number>) => ({ shoot: 1, speed: 1, dribble: 1, pass: 1, defend: 1, stamina: 1, keep: 1, ...o });

describe("position score", () => {
  it("runs from 0 to 100", () => {
    expect(positionScore("bong-da", "cf", rate({}))).toBe(0);
    expect(positionScore("bong-da", "cf", rate({ shoot: 5, speed: 5, dribble: 5, stamina: 5 }))).toBe(100);
  });
  it("puts a finisher up front and a keeper in goal", () => {
    const striker: Candidate = { id: "s", verified: true, skills: { "bong-da": { positions: ["cf"], ratings: rate({ shoot: 5, speed: 4 }) } } };
    const keeper: Candidate = { id: "k", verified: true, skills: { "bong-da": { positions: ["gk"], ratings: rate({ keep: 5, pass: 3 }) } } };
    expect(rankForPosition([keeper, striker], "bong-da", "cf")[0].person.id).toBe("s");
    expect(rankForPosition([keeper, striker], "bong-da", "gk")[0].person.id).toBe("k");
  });
  it("never suggests someone whose phone is not verified", () => {
    const best: Candidate = { id: "x", verified: false, skills: { "bong-da": { positions: ["cf"], ratings: rate({ shoot: 5 }) } } };
    expect(rankForPosition([best], "bong-da", "cf")).toHaveLength(0);
    expect(rankForPosition(PEOPLE, "bong-da", "cf").every((r) => r.person.verified)).toBe(true);
  });
  it("only weighs skills the sport has", () => {
    for (const s of SPORTS) for (const p of SKILLS[s.id].positions) for (const k of Object.keys(p.weights)) expect(SKILLS[s.id].skills.map((x) => x.id)).toContain(k);
  });
});

describe("profile from choices", () => {
  it("ties every strength to a skill the sport has, enough to fill four", () => {
    for (const s of SPORTS) {
      expect(STRENGTHS[s.id].length).toBeGreaterThanOrEqual(8);
      for (const x of STRENGTHS[s.id]) expect(SKILLS[s.id].skills.map((k) => k.id)).toContain(x.skill);
      for (const k of SKILLS[s.id].skills) expect(STRENGTHS[s.id].some((x) => x.skill === k.id), `${s.id} ${k.id}`).toBe(true);
    }
  });
  it("keeps the wished position unless the strengths clearly say otherwise", () => {
    expect(assess("bong-da", { level: 1, positions: ["cf"], strengths: ["finish", "pace"] }).best).toBe("cf");
    expect(assess("bong-da", { level: 1, positions: ["cf"], strengths: ["reflex", "claim"] }).best).toBe("gk");
  });
  it("scores a stronger level and fitting strengths higher, inside 1 to 5", () => {
    const low = ratingsFrom("bong-da", 0, ["cf"], []), high = ratingsFrom("bong-da", 3, ["cf"], ["finish", "long", "head"]);
    expect(positionScore("bong-da", "cf", high)).toBeGreaterThan(positionScore("bong-da", "cf", low));
    expect(Math.max(...Object.values(high))).toBeLessThanOrEqual(5);
  });
  it("drops choices that do not exist and more than four strengths", () => {
    expect(cleanAnswers("tennis", { level: 1, positions: ["cf"], strengths: ["fore"] })).toBeNull();
    expect(cleanAnswers("tennis", { level: 9, positions: ["net"], strengths: ["fore"] })).toBeNull();
    expect(cleanAnswers("bong-da", { level: 0, positions: ["cf"], strengths: STRENGTHS["bong-da"].map((s) => s.id) })?.strengths).toHaveLength(MAX_STRENGTHS);
  });
});

describe("open positions", () => {
  it("closes when someone takes one, not because others already play there", () => {
    const m = { needs: [{ pos: "cb", count: 1 }], members: [{ userId: "a", status: "going" as const, joinedAt: 1, pos: "cb" }] };
    expect(openNeeds(m)).toEqual([{ pos: "cb", count: 1 }]);
    const joined = rsvp(m.members, 10, "b", "going", 2, "cb").members;
    expect(openNeeds({ ...m, members: joined })).toEqual([]);
    const left = rsvp(joined, 10, "b", "declined", 3).members;
    expect(openNeeds({ ...m, members: left })).toEqual([{ pos: "cb", count: 1 }]);
  });
  it("offers the position a player suits best", () => {
    const me = { positions: ["cf"], ratings: rate({ shoot: 5, speed: 5 }) };
    expect(bestNeed("bong-da", [{ pos: "gk", count: 1 }, { pos: "cf", count: 1 }], me)?.pos).toBe("cf");
    expect(bestNeed("bong-da", [], me)).toBeNull();
  });
});

describe("phone", () => {
  it("accepts the ways people write a number", () => {
    for (const p of ["0901 234 568", "+84 901 234 568", "84901234568", "0901.234.568"]) expect(normalizePhone(p)).toBe("0901234568");
  });
  it("rejects landlines, short numbers and unissued prefixes", () => {
    for (const p of ["02838123456", "090123456", "0101234567", "+1 415 555 0100", ""]) expect(normalizePhone(p)).toBeNull();
  });
  it("spots made-up numbers and hides the middle", () => {
    expect(looksFake("0900000000")).toBe(true);
    expect(looksFake("0903214615")).toBe(false);
    expect(maskPhone("0903214615")).toBe("0903 ••• 615");
  });
});

describe("one-time code", () => {
  it("is six digits", () => {
    for (let i = 0; i < 50; i++) expect(newCode()).toMatch(/^\d{6}$/);
  });
  it("waits a minute between sends and stops at five an hour", () => {
    let r = empty();
    let t = 1e12;
    for (let i = 0; i < 5; i++) {
      const q = mayRequest(r, t);
      expect(q.ok).toBe(true);
      if (q.ok) r = { ...r, sends: q.sends };
      expect(mayRequest(r, t + 1000).ok).toBe(false);
      t += COOLDOWN;
    }
    expect(mayRequest(r, t).ok).toBe(false);
    expect(mayRequest(r, 1e12 + HOUR + COOLDOWN).ok).toBe(true);
  });
  it("works once, expires, and locks after five wrong tries even for the right code", async () => {
    const good = await hmac("k", "0901234568:111111");
    const bad = await hmac("k", "0901234568:222222");
    const r = { hash: good, exp: 1000 + TTL, tries: 0, sends: [] };
    const ok = check(r, good, 1000);
    expect(ok.result).toBe("ok");
    expect(check(ok.next, good, 1001).result).toBe("expired");
    expect(check(r, good, 1000 + TTL + 1).result).toBe("expired");
    let cur = r as Parameters<typeof check>[0];
    for (let i = 0; i < MAX_TRIES; i++) cur = check(cur, bad, 1000).next;
    expect(check(cur, good, 1000).result).toBe("locked");
  });
  it("signs a token nobody can edit", async () => {
    const t = await signToken("k", "0901234568", 1000);
    expect(await readToken("k", t, 2000)).toBe("0901234568");
    expect(await readToken("other", t, 2000)).toBeNull();
    expect(await readToken("k", `x${t}`, 2000)).toBeNull();
    expect(await readToken("k", t, 1000 + 31 * 24 * HOUR)).toBeNull();
  });
});

describe("start flow routing", () => {
  it("lets guests browse public pages freely and routes account actions to login", () => {
    expect(startFlowHref("/san/?mon=bong-da", null)).toBe("/san/?mon=bong-da");
    expect(startFlowHref("/keo/", null)).toBe("/keo/");
    expect(startFlowHref("/nguoi-choi/", null)).toBe("/nguoi-choi/");
    expect(startFlowHref("/keo/tao/?mon=bong-da", null)).toBe("/dang-nhap/?next=%2Fkeo%2Ftao%2F%3Fmon%3Dbong-da");
    expect(startFlowHref("/dat-san/", null)).toBe("/dang-nhap/?next=%2Fdat-san%2F");
    const ready = { id: "u1", name: "An", phone: "0901234568", role: "player" as const, verified: "sms" as const, open: true, area: "Quận 1", areas: ["Quận 1"], showPhone: false, skills: { "bong-da": { positions: ["cf"], ratings: rate({ shoot: 4 }) } } };
    expect(startFlowHref("/keo/tao/?mon=bong-da", ready)).toBe("/keo/tao/?mon=bong-da");
    expect(extractSportParam("/keo/?mon=pickleball")).toBe("pickleball");
    expect(extractSportParam("/san/")).toBeNull();
  });
});
