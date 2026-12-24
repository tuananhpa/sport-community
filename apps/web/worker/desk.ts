/** The queue of questions waiting for a person, and the decisions they wrote down. One object for the whole site. */
import type { Rule, Source } from "../src/lib/policy";

export type Ticket = { id: string; q: string; prev: string[]; reason: string; draft?: string; at: number; answer?: string; closedAt?: number };
export type Ruling = Pick<Rule, "id" | "q" | "a"> & { at: number };
type Storage = {
  get<T>(k: string): Promise<T | undefined>;
  put(k: string, v: unknown): Promise<void>;
  delete(k: string): Promise<boolean>;
  list<T>(o: { prefix: string }): Promise<Map<string, T>>;
};
export type DeskOp =
  | { op: "add"; ticket: Omit<Ticket, "id" | "at"> }
  | { op: "get"; id: string }
  | { op: "list" }
  | { op: "rulings" }
  | { op: "decide"; id: string; answer: string; ruleQ?: string }
  | { op: "drop"; id: string };

const KEEP = 90 * 86_400_000;
const json = (d: unknown, status = 200) => new Response(JSON.stringify(d), { status, headers: { "content-type": "application/json" } });

export const rulingSource = (r: Ruling): Source => ({ id: `quyet-dinh:${r.id}`, label: r.q, text: `${r.q} ${r.a}` });

export class Desk {
  constructor(private ctx: { storage: Storage }) {}
  async fetch(req: Request): Promise<Response> {
    const m = (await req.json()) as DeskOp;
    const db = this.ctx.storage;
    if (m.op === "add") {
      const t: Ticket = { ...m.ticket, id: crypto.randomUUID(), at: Date.now() };
      await db.put(`t:${t.id}`, t);
      await this.tickets();
      return json({ id: t.id });
    }
    if (m.op === "get") return json((await db.get<Ticket>(`t:${m.id}`)) ?? null);
    if (m.op === "rulings") return json([...(await db.list<Ruling>({ prefix: "r:" })).values()].sort((a, b) => a.at - b.at));
    if (m.op === "drop") return json({ ok: await db.delete(`r:${m.id}`) });
    if (m.op === "decide") {
      const t = await db.get<Ticket>(`t:${m.id}`);
      if (!t) return json({ error: "not_found" }, 404);
      const now = Date.now();
      await db.put(`t:${t.id}`, { ...t, answer: m.answer, closedAt: now });
      if (m.ruleQ) await db.put(`r:${t.id.slice(0, 8)}`, { id: t.id.slice(0, 8), q: m.ruleQ, a: m.answer, at: now } satisfies Ruling);
      return json({ ok: true });
    }
    return json(await this.tickets());
  }
  /** Oldest first. Questions answered more than 90 days ago are deleted on the way. */
  private async tickets() {
    const db = this.ctx.storage;
    const all = [...(await db.list<Ticket>({ prefix: "t:" })).values()];
    const old = all.filter((t) => t.closedAt && Date.now() - t.closedAt > KEEP);
    await Promise.all(old.map((t) => db.delete(`t:${t.id}`)));
    return all.filter((t) => !old.includes(t)).sort((a, b) => a.at - b.at);
  }
}
