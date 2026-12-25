/**
 * Keeps the Supabase database level with this one. Every change is noted by the database itself (triggers), so no operation can forget to.
 * It goes out through one Postgres function that only the server's key may call. Sessions and photo files stay here.
 */
import type { Sql } from "./site";

export type SyncEnv = { SUPABASE_URL?: string; SUPABASE_SECRET_KEY?: string };
export const syncReady = (e: SyncEnv) => !!(e.SUPABASE_URL && e.SUPABASE_SECRET_KEY);

const TABLES: Record<string, string> = { users: "id", venues: "slug", matches: "id", invites: "id", chats: "id", messages: "id", polls: "id", bookings: "id", notices: "id", inbox: "id", support_msgs: "id", settings: "k" };
const JSON_COLUMNS = ["data", "members"];
const BATCH = 100;

type Row = Record<string, unknown>;
export type Change = { t: string; k: string; row: Row | null };

/** Password and recovery hashes travel to a table of their own, away from the profile. */
export function changesOf(t: string, k: string, row: Row | undefined): Change[] {
  const out: Row | null = row ? { ...row } : null;
  if (out) for (const c of JSON_COLUMNS) if (typeof out[c] === "string") out[c] = JSON.parse((out[c] as string) || "null");
  if (t !== "users") return [{ t, k, row: out }];
  if (!out) return [{ t, k, row: null }, { t: "user_secrets", k, row: null }];
  const { salt, hash, data, ...open } = out;
  const { recoveryHash, ...profile } = (data ?? {}) as Row;
  return [{ t, k, row: { ...open, data: profile } }, { t: "user_secrets", k, row: { id: k, salt, hash, recovery_hash: recoveryHash ?? null } }];
}

/** Postgres refuses a zero byte and half an emoji (a text cut at its limit), and one refused row would hold up all the others. */
const clean = (_: string, v: unknown) => (typeof v === "string" ? v.replaceAll("\0", "").replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "") : v);

export class Outbox {
  private busy = false;
  constructor(private sql: Sql) {
    sql.exec("CREATE TABLE IF NOT EXISTS outbox(t TEXT, k TEXT, n INT, PRIMARY KEY(t, k))");
    const note = (t: string, k: string) => `INSERT INTO outbox VALUES('${t}', ${k}, 1) ON CONFLICT(t, k) DO UPDATE SET n=n+1;`;
    for (const [t, pk] of Object.entries(TABLES)) {
      sql.exec(`CREATE TRIGGER IF NOT EXISTS out_${t}_i AFTER INSERT ON ${t} BEGIN ${note(t, `NEW.${pk}`)} END`);
      sql.exec(`CREATE TRIGGER IF NOT EXISTS out_${t}_u AFTER UPDATE ON ${t} BEGIN ${note(t, `NEW.${pk}`)} END`);
      sql.exec(`CREATE TRIGGER IF NOT EXISTS out_${t}_d AFTER DELETE ON ${t} BEGIN ${note(t, `OLD.${pk}`)} END`);
      // Everything that was here before the triggers were.
      if (!sql.exec("SELECT 1 x FROM settings WHERE k=?", `outbox_${t}`).toArray().length) {
        sql.exec(`INSERT OR IGNORE INTO outbox SELECT '${t}', ${pk}, 1 FROM ${t}`);
        sql.exec("INSERT INTO settings VALUES(?, '1')", `outbox_${t}`);
      }
    }
  }
  left() { return Number(this.sql.exec("SELECT count(*) n FROM outbox").toArray()[0].n); }
  /** Sends what is waiting. With nothing waiting it still calls once, which keeps a free Supabase project awake. */
  async flush(env: SyncEnv, send: typeof fetch = fetch): Promise<{ ok: boolean; left: number }> {
    if (!syncReady(env) || this.busy) return { ok: !this.busy, left: this.left() };
    this.busy = true;
    try {
      do {
        const waiting = this.sql.exec("SELECT t, k, n FROM outbox LIMIT ?", BATCH).toArray() as { t: string; k: string; n: number }[];
        const changes = waiting.flatMap(({ t, k }) => changesOf(t, k, this.sql.exec(`SELECT * FROM ${t} WHERE ${TABLES[t]}=?`, k).toArray()[0] as Row | undefined));
        const key = env.SUPABASE_SECRET_KEY!;
        const r = await send(`${env.SUPABASE_URL!.replace(/\/$/, "")}/rest/v1/rpc/sync_apply`, {
          method: "POST",
          headers: { "content-type": "application/json", apikey: key, ...(key.startsWith("eyJ") ? { authorization: `Bearer ${key}` } : {}) },
          body: JSON.stringify({ changes }, clean),
        }).catch(() => null);
        if (!r?.ok) {
          // The status only: the answer could quote a person's row.
          console.error(JSON.stringify({ at: "sync.failed", status: r?.status ?? 0 }));
          return { ok: false, left: this.left() };
        }
        // A row that changed again while it was on its way stays for the next round.
        for (const { t, k, n } of waiting) this.sql.exec("DELETE FROM outbox WHERE t=? AND k=? AND n=?", t, k, n);
      } while (this.left());
      return { ok: true, left: 0 };
    } finally { this.busy = false; }
  }
}
