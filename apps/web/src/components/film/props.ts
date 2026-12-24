import * as THREE from "three";
import type { CourtSpec } from "@/lib/courts";
import { COURTS } from "@/lib/courts";
import type { SportId } from "@/lib/data";

/** Nets, hoops, tables, rackets and balls: what tells one sport from another. */

const steel = () => new THREE.MeshStandardMaterial({ color: "#6d7f76", roughness: 0.5, metalness: 0.5 });
const plain = (color: string, roughness = 0.5) => new THREE.MeshStandardMaterial({ color, roughness });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => {
  const o = new THREE.Mesh(g, m);
  o.position.set(x, y, z);
  o.castShadow = true;
  return o;
};

/** A net across each court, hung `h` metres high. Badminton and volleyball nets start well above the floor. */
export function nets(h: number, c: CourtSpec, tiles: number, net: THREE.Texture) {
  const g = new THREE.Group();
  const span = c.wid + 0.6;
  const deep = h > 2 ? 1 : h > 1.2 ? 0.76 : h;
  net.repeat.set(span / 0.7, deep / 0.7);
  const web = new THREE.MeshBasicMaterial({ map: net, transparent: true, opacity: 0.7, side: THREE.DoubleSide, depthWrite: false });
  const tape = plain("#f5f7f2");
  const pole = steel();
  for (let i = 0; i < tiles; i++) {
    const x = (i - (tiles - 1) / 2) * (c.len + 2 * c.margin);
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(span, deep).rotateY(Math.PI / 2), web);
    sheet.position.set(x, h - deep / 2, 0);
    g.add(sheet, mesh(new THREE.BoxGeometry(0.03, 0.07, span), tape, x, h, 0));
    for (const s of [-1, 1]) g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, h + 0.04, 10), pole, x, h / 2, (s * span) / 2));
  }
  return g;
}

/** Two baskets at their real height and place. */
export function hoops(net: THREE.Texture) {
  const g = new THREE.Group();
  const glass = new THREE.MeshStandardMaterial({ color: "#f5f7f2", roughness: 0.3, transparent: true, opacity: 0.9 });
  const rim = plain("#ff5a1f", 0.4);
  const pole = steel();
  net.repeat.set(4, 1.4);
  const web = new THREE.MeshBasicMaterial({ map: net, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
  for (const s of [-1, 1]) {
    const board = mesh(new THREE.BoxGeometry(0.05, 1.05, 1.8), glass, s * 12.8, 3.43, 0);
    const frame = mesh(new THREE.BoxGeometry(0.06, 0.05, 0.6), rim, s * 12.77, 3.5, 0);
    const ring = mesh(new THREE.TorusGeometry(0.235, 0.018, 8, 28).rotateX(Math.PI / 2), rim, s * 12.42, 3.05, 0);
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.15, 0.42, 20, 1, true), web);
    basket.position.set(s * 12.42, 2.83, 0);
    const arm = mesh(new THREE.BoxGeometry(2.1, 0.14, 0.14), pole, s * 13.85, 3.3, 0);
    g.add(board, frame, ring, basket, arm, mesh(new THREE.BoxGeometry(0.22, 3.4, 0.22), pole, s * 14.9, 1.7, 0));
  }
  return g;
}

/** Table tennis: a row of tables 76 cm high, topped with the same drawing the app uses. */
export function tables(map: THREE.Texture, n: number) {
  const c = COURTS["bong-ban"];
  const g = new THREE.Group();
  const w = c.len + 2 * c.margin, d = c.wid + 2 * c.margin;
  // Only the table itself, not the floor drawn around it.
  map.repeat.set(c.len / w, c.wid / d);
  map.offset.set(c.margin / w, c.margin / d);
  const top = new THREE.MeshStandardMaterial({ map, roughness: 0.55 });
  const edge = plain("#16386f");
  const leg = steel();
  const net = new THREE.MeshBasicMaterial({ color: "#eef3e6", transparent: true, opacity: 0.45, side: THREE.DoubleSide });
  const topGeo = new THREE.BoxGeometry(c.len, 0.04, c.wid);
  for (let i = 0; i < n; i++)
    for (const z of [0, -5.6]) {
      const x = (i - (n - 1) / 2) * 7.5;
      const t = new THREE.Mesh(topGeo, [edge, edge, top, edge, edge, edge]);
      t.position.set(x, 0.74, z);
      t.castShadow = t.receiveShadow = true;
      const line = new THREE.Mesh(new THREE.PlaneGeometry(c.wid + 0.3, 0.15).rotateY(Math.PI / 2), net);
      line.position.set(x, 0.835, z);
      g.add(t, line, mesh(new THREE.BoxGeometry(0.02, 0.015, c.wid + 0.3), plain("#f5f7f2"), x, 0.915, z));
      for (const lx of [-0.95, 0.95]) for (const lz of [-0.55, 0.55]) g.add(mesh(new THREE.BoxGeometry(0.05, 0.72, 0.05), leg, x + lx, 0.36, z + lz));
    }
  return g;
}

/** Held in the right hand: the handle at 0, the head down -y, its face along z. */
export function toolFor(kind: "racket" | "tennis" | "paddle" | "bat") {
  const K = { racket: { r: 0.115, at: 0.5, long: 1.2 }, tennis: { r: 0.14, at: 0.46, long: 1.22 }, paddle: { r: 0.11, at: 0.24, long: 1.3 }, bat: { r: 0.08, at: 0.15, long: 1 } }[kind];
  const strung = kind === "racket" || kind === "tennis";
  const frame = plain(kind === "racket" ? "#ff6a2b" : kind === "tennis" ? "#e8ece0" : "#1a2d25", 0.35);
  const face = strung ? new THREE.MeshBasicMaterial({ color: "#f4f8ee", transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }) : plain(kind === "bat" ? "#c8321f" : "#ff6a2b", 0.6);
  const grip = plain("#10231a", 0.8);
  const head = strung ? new THREE.TorusGeometry(K.r, kind === "racket" ? 0.007 : 0.012, 8, 32).scale(1, K.long, 1) : null;
  const sheet = strung ? new THREE.CircleGeometry(K.r, 28).scale(1, K.long, 1) : new THREE.CylinderGeometry(K.r, K.r, 0.016, 28).rotateX(Math.PI / 2).scale(1, K.long, 1);
  const rod = K.at - K.r * K.long + 0.01;
  const shaft = new THREE.CylinderGeometry(kind === "racket" ? 0.006 : 0.012, 0.012, rod, 8).translate(0, -rod / 2, 0);
  const wrap = new THREE.CylinderGeometry(0.016, 0.018, 0.13, 10).translate(0, -0.03, 0);
  return {
    reach: K.at,
    make: () => {
      const g = new THREE.Group();
      g.add(mesh(shaft, frame), mesh(wrap, grip), mesh(sheet, face, 0, -K.at, 0));
      if (head) g.add(mesh(head, frame, 0, -K.at, 0));
      return g;
    },
  };
}

const paint = (draw: (g: CanvasRenderingContext2D) => void) => {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 256;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

/** Small balls are drawn a little larger than life, or nobody would see them fly. */
export function ballFor(sport: SportId): { ball: THREE.Object3D; r: number; spin: "roll" | "point" } {
  const ball = (r: number, map: THREE.Texture | null, color = "#ffffff") => ({ ball: mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshStandardMaterial({ color, map, roughness: 0.6 })), r, spin: "roll" as const });
  if (sport === "bong-ro")
    return ball(0.12, paint((g) => {
      g.fillStyle = "#d9661f"; g.fillRect(0, 0, 512, 256);
      g.strokeStyle = "#1b120c"; g.lineWidth = 7;
      for (const x of [0, 256, 512]) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
      g.beginPath(); g.moveTo(0, 128); g.lineTo(512, 128); g.stroke();
      for (const x of [128, 384]) { g.beginPath(); g.ellipse(x, 128, 62, 104, 0, 0, Math.PI * 2); g.stroke(); }
    }));
  if (sport === "bong-chuyen")
    return ball(0.11, paint((g) => {
      ["#f4f6ee", "#f6c832", "#2457c5", "#f4f6ee", "#f6c832", "#2457c5"].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(i * 86, 0); g.quadraticCurveTo(i * 86 + 60, 128, i * 86, 256); g.lineTo(i * 86 + 90, 256); g.quadraticCurveTo(i * 86 + 150, 128, i * 86 + 90, 0); g.fill(); });
      g.strokeStyle = "rgba(20,30,40,.35)"; g.lineWidth = 3;
      for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(i * 86, 0); g.quadraticCurveTo(i * 86 + 60, 128, i * 86, 256); g.stroke(); }
    }));
  if (sport === "tennis")
    return ball(0.055, paint((g) => {
      g.fillStyle = "#cfe23a"; g.fillRect(0, 0, 512, 256);
      g.strokeStyle = "#f6f8ee"; g.lineWidth = 12; g.beginPath();
      for (let x = 0; x <= 512; x += 8) g.lineTo(x, 128 + Math.sin((x / 512) * Math.PI * 4) * 70);
      g.stroke();
    }));
  if (sport === "pickleball")
    return ball(0.055, paint((g) => {
      g.fillStyle = "#e8e23a"; g.fillRect(0, 0, 512, 256);
      g.fillStyle = "#7f7a12";
      for (let y = 0; y < 5; y++) for (let x = 0; x < 9; x++) { g.beginPath(); g.arc(x * 57 + (y % 2) * 28, 32 + y * 48, 9, 0, 7); g.fill(); }
    }));
  if (sport === "cau-long") {
    const g = new THREE.Group();
    const cork = mesh(new THREE.SphereGeometry(0.022, 14, 10), plain("#f3ead6"), 0, -0.035, 0);
    const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.02, 0.105, 16, 1, true).translate(0, 0.02, 0), new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide, roughness: 0.8 }));
    skirt.castShadow = true;
    g.add(cork, skirt);
    return { ball: g, r: 0.05, spin: "point" };
  }
  return ball(0.032, null, "#ffffff");
}
