import { DatabaseSync } from "node:sqlite";
import type { Sql } from "../../worker/site";

/** Plain SQLite with the one call a Durable Object offers. Tests only. */
export function sqlite(): Sql {
  const d = new DatabaseSync(":memory:");
  return {
    exec: (q, ...b) => {
      const rows = d.prepare(q).all(...(b.map((x) => (x instanceof ArrayBuffer ? new Uint8Array(x) : x)) as never[])) as never;
      return { toArray: () => rows };
    },
  };
}
