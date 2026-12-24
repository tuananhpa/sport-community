/** Everything on the pitch is a function of T (0 = first frame, 8 = last), so the film can be scrubbed both ways. */

export const CHAPTERS = 8;
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

type Key = number[];
/** Smooth curve through keys [T, ...values], with tangents from the neighbours. */
export function curve(keys: Key[], T: number, out: number[]) {
  const n = keys.length;
  if (T <= keys[0][0]) { for (let c = 1; c < keys[0].length; c++) out[c - 1] = keys[0][c]; return out; }
  if (T >= keys[n - 1][0]) { for (let c = 1; c < keys[0].length; c++) out[c - 1] = keys[n - 1][c]; return out; }
  let i = 0;
  while (keys[i + 1][0] < T) i++;
  const a = keys[i], b = keys[i + 1], p = keys[i - 1] ?? a, q = keys[i + 2] ?? b;
  const h = b[0] - a[0];
  const t = (T - a[0]) / h;
  const t2 = t * t, t3 = t2 * t;
  for (let c = 1; c < a.length; c++) {
    const m0 = b[0] === p[0] ? 0 : (b[c] - p[c]) / (b[0] - p[0]);
    const m1 = q[0] === a[0] ? 0 : (q[c] - a[c]) / (q[0] - a[0]);
    out[c - 1] = (2 * t3 - 3 * t2 + 1) * a[c] + (t3 - 2 * t2 + t) * h * m0 + (-2 * t3 + 3 * t2) * b[c] + (t3 - t2) * h * m1;
  }
  return out;
}

/** Position, facing and stride along straight runs between keys [T, x, z]. */
export function walk(keys: [number, number, number][], T: number, faceIdle: number) {
  let dist = 0;
  let x = keys[0][1], z = keys[0][2], run = 0, yaw = faceIdle;
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i], b = keys[i + 1];
    const len = Math.hypot(b[1] - a[1], b[2] - a[2]);
    if (T <= a[0]) break;
    const u = clamp((T - a[0]) / (b[0] - a[0]));
    const e = u * u * (3 - 2 * u);
    x = mix(a[1], b[1], e);
    z = mix(a[2], b[2], e);
    dist += len * e;
    if (len > 0.3) {
      const dir = Math.atan2(b[1] - a[1], b[2] - a[2]);
      const moving = Math.sin(Math.PI * u);
      run = u < 1 ? Math.min(1, moving * 1.6) * Math.min(1, 0.45 + len / 14) : 0;
      let d = faceIdle - dir;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      yaw = dir + d * (u >= 1 ? 1 : smooth(0.86, 1, u));
      if (u < 0.12 && u > 0) yaw = faceIdle - d * smooth(0, 0.12, u);
    }
  }
  return { x, z, run, yaw, dist };
}
