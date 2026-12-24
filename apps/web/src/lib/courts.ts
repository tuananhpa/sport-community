import type { SportId } from "./data";

/**
 * Each sport's court drawn top-down to its real dimensions (metres), with its own surface colours.
 * One SVG string per sport feeds the UI frames and the 3D court texture.
 */
export type CourtSpec = {
  len: number; // along x
  wid: number; // along y
  margin: number;
  surround: string;
  surface: string;
  line: string;
  lineW: number;
  dims: string; // shown to people
  draw: () => string; // markings in metre coordinates
};

const R = (x: number, y: number, w: number, h: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none"/>`;
const L = (x1: number, y1: number, x2: number, y2: number) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
const C = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none"/>`;
const F = (x: number, y: number, w: number, h: number, c: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="none"/>`;
const DOT = (cx: number, cy: number, r: number) => `<circle cx="${cx}" cy="${cy}" r="${r}" stroke="none" fill="currentColor"/>`;
const net = (x: number, y0: number, y1: number, w: number) =>
  `<line x1="${x}" y1="${y0}" x2="${x}" y2="${y1}" stroke-width="${w}" stroke-dasharray="${w} ${w * 0.6}" opacity=".85"/>` + DOT(x, y0, w * 1.2) + DOT(x, y1, w * 1.2);

export const COURTS: Record<SportId, CourtSpec> = {
  "bong-da": {
    len: 40, wid: 20, margin: 1.5, surround: "#2f7d3f", surface: "#3b9a4d", line: "#ffffff", lineW: 0.14,
    dims: "Sân 5 người · 40 × 20 m",
    draw: () =>
      Array.from({ length: 11 }, (_, i) => (i % 2 ? F(-2 + i * 4, -2, 4, 24, "#43a656") : "")).join("") +
      R(0, 0, 40, 20) + L(20, 0, 20, 20) + C(20, 10, 3) + DOT(20, 10, 0.2) +
      R(0, 4, 6, 12) + R(34, 4, 6, 12) + DOT(6, 10, 0.18) + DOT(34, 10, 0.18) +
      R(-1, 8.5, 1, 3) + R(40, 8.5, 1, 3) +
      `<path d="M0 1 A1 1 0 0 0 1 0 M39 0 A1 1 0 0 0 40 1 M40 19 A1 1 0 0 0 39 20 M1 20 A1 1 0 0 0 0 19" fill="none"/>`,
  },
  pickleball: {
    len: 13.41, wid: 6.1, margin: 1.4, surround: "#3f8a5c", surface: "#2f6fb7", line: "#ffffff", lineW: 0.05,
    dims: "Sân 13,41 × 6,1 m · vùng kitchen 2,13 m",
    draw: () =>
      F(4.575, 0, 4.26, 6.1, "#3c82cc") +
      R(0, 0, 13.41, 6.1) + L(4.575, 0, 4.575, 6.1) + L(8.835, 0, 8.835, 6.1) + L(0, 3.05, 4.575, 3.05) + L(8.835, 3.05, 13.41, 3.05) +
      net(6.705, -0.3, 6.4, 0.06),
  },
  "cau-long": {
    len: 13.4, wid: 6.1, margin: 1.2, surround: "#b88452", surface: "#2b7a5b", line: "#ffffff", lineW: 0.04,
    dims: "Sân đôi 13,4 × 6,1 m · thảm PU",
    draw: () =>
      R(0, 0, 13.4, 6.1) + L(0, 0.46, 13.4, 0.46) + L(0, 5.64, 13.4, 5.64) +
      L(4.72, 0, 4.72, 6.1) + L(8.68, 0, 8.68, 6.1) + L(0.76, 0, 0.76, 6.1) + L(12.64, 0, 12.64, 6.1) +
      L(0, 3.05, 4.72, 3.05) + L(8.68, 3.05, 13.4, 3.05) + net(6.7, -0.25, 6.35, 0.05),
  },
  tennis: {
    len: 23.77, wid: 10.97, margin: 2.2, surround: "#b5562c", surface: "#c96a3c", line: "#ffffff", lineW: 0.06,
    dims: "Sân 23,77 × 10,97 m · đất nện",
    draw: () =>
      R(0, 0, 23.77, 10.97) + L(0, 1.37, 23.77, 1.37) + L(0, 9.6, 23.77, 9.6) +
      L(5.485, 1.37, 5.485, 9.6) + L(18.285, 1.37, 18.285, 9.6) + L(5.485, 5.485, 18.285, 5.485) +
      L(0, 5.485, 0.2, 5.485) + L(23.57, 5.485, 23.77, 5.485) + net(11.885, -0.9, 11.87, 0.08),
  },
  "bong-ro": {
    len: 28, wid: 15, margin: 1.5, surround: "#9c6334", surface: "#d39558", line: "#ffffff", lineW: 0.06,
    dims: "Sân 28 × 15 m · sàn gỗ",
    draw: () => {
      const end = (flip: boolean) => {
        const X = (x: number) => (flip ? 28 - x : x);
        const s = flip ? 0 : 1;
        return (
          F(Math.min(X(0), X(5.8)), 5.05, 5.8, 4.9, "#b9733e") + R(Math.min(X(0), X(5.8)), 5.05, 5.8, 4.9) + C(X(5.8), 7.5, 1.8) +
          L(X(0), 0.9, X(2.99), 0.9) + L(X(0), 14.1, X(2.99), 14.1) +
          `<path d="M${X(2.99)} 0.9 A6.75 6.75 0 0 ${s} ${X(2.99)} 14.1" fill="none"/>` + C(X(1.575), 7.5, 0.225) + L(X(1.2), 6.6, X(1.2), 8.4)
        );
      };
      return R(0, 0, 28, 15) + L(14, 0, 14, 15) + C(14, 7.5, 1.8) + end(false) + end(true);
    },
  },
  "bong-chuyen": {
    len: 18, wid: 9, margin: 1.8, surround: "#d9bd84", surface: "#e6cd98", line: "#1f4fa0", lineW: 0.06,
    dims: "Sân 18 × 9 m · cát",
    draw: () => R(0, 0, 18, 9) + L(6, 0, 6, 9) + L(12, 0, 12, 9) + net(9, -1, 10, 0.1),
  },
  "bong-ban": {
    len: 2.74, wid: 1.525, margin: 0.6, surround: "#8f2f2f", surface: "#1f4f9c", line: "#ffffff", lineW: 0.02,
    dims: "Bàn 2,74 × 1,525 m · cao 76 cm",
    draw: () => R(0.01, 0.01, 2.72, 1.505) + L(0, 0.7625, 2.74, 0.7625) + net(1.37, -0.15, 1.675, 0.025),
  },
};

/** Standalone SVG markup for a sport's court. `px` sets the intrinsic width (for textures). */
export function courtSvg(id: SportId, px?: number) {
  const c = COURTS[id];
  const m = c.margin;
  const vw = c.len + 2 * m;
  const vh = c.wid + 2 * m;
  const size = px ? ` width="${px}" height="${Math.round((px * vh) / vw)}"` : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-m} ${-m} ${vw} ${vh}"${size} preserveAspectRatio="xMidYMid slice" aria-hidden="true">` +
    `<rect x="${-m}" y="${-m}" width="${vw}" height="${vh}" fill="${c.surround}"/>` +
    `<rect x="0" y="0" width="${c.len}" height="${c.wid}" fill="${c.surface}"/>` +
    `<g stroke="${c.line}" color="${c.line}" stroke-width="${c.lineW}" stroke-linecap="square">${c.draw()}</g></svg>`
  );
}

export const courtAspect = (id: SportId) => (COURTS[id].len + 2 * COURTS[id].margin) / (COURTS[id].wid + 2 * COURTS[id].margin);
