// Next's static export writes prefetch segments as `__next.X/a/b.txt`, but the client requests `__next.X.a.b.txt`.
// Copy each nested segment to the flat name so client navigation gets its prefetch instead of a 404.
import { copyFileSync, readdirSync, statSync } from "node:fs";
import { basename, dirname, join, relative, sep } from "node:path";

const OUT = new URL("../out", import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1");
let n = 0;

const files = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));

function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (!statSync(p).isDirectory()) continue;
    if (name.startsWith("__next.")) {
      for (const f of files(p)) {
        copyFileSync(f, join(dirname(p), `${basename(p)}.${relative(p, f).split(sep).join(".")}`));
        n++;
      }
    } else walk(p);
  }
}

walk(OUT);
console.log(`flatten-segments: ${n} files`);
