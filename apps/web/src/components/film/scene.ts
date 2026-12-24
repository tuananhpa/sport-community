import * as THREE from "three";
import { COURTS } from "@/lib/courts";
import type { SportId } from "@/lib/data";
import { FOG, NIGHT, buildCity, courtSpots, courtTexture, tile } from "./city";
import { Squad, makeBall, type Kit, type Pose } from "./figures";
import { ballFor, hoops, nets, tables, toolFor } from "./props";
import { SHOWS, flight, rallyCamera, type Show } from "./shows";
import { CHAPTERS, clamp, curve, mix, smooth, walk } from "./timeline";

const ORANGE = "#ff6a2b";
const GREEN = "#35c46f";
const CHALK = "#eef3e6";
const GATE = { x: 5.2, z: -10.9 };
/** Which way the opening juggler faces. */
const TURN = -0.95;

type Keys = [number, number, number][];
type Actor = { kit: Kit; no: number | null; keys: Keys; idle: number };

const SKINS = ["#e3ad84", "#d39a6e", "#ecbd98", "#c78b60", "#dfa87c"];
const kit = (i: number, shirt: string, shorts: string, socks: string, boots = "#e8ece0"): Kit => ({ shirt, shorts, socks, skin: SKINS[i % 5], hair: i % 4 === 1 ? "#2b1c12" : "#14110f", boots });
/** Everyone's place in the circle at the end, in the order they stand around it so nobody has to cross. */
function seats(show: Show, homes: [number, number][]) {
  const order = homes.map((h, i) => ({ i, a: Math.atan2(h[0], h[1] + 0.01) })).sort((a, b) => a.a - b.a);
  const n = homes.length;
  const out: [number, number][] = [];
  order.forEach(({ i }, k) => {
    const a = -Math.PI + ((k + 0.5) * 2 * Math.PI) / n;
    out[i] = [show.meet[0] + Math.sin(a) * show.ring, show.meet[1] + Math.cos(a) * show.ring];
  });
  return out;
}

function cast(show: Show): Actor[] {
  const { slot, start, face } = show;
  const team = [...show.a.map((p) => ({ ...p, b: false })), ...show.b.map((p) => ({ ...p, b: true }))];
  const place = seats(show, [slot, ...team.map((p) => p.at)]);
  const spot = show.run ?? slot;
  const idle = (face * Math.PI) / 2;
  // Runner first: alone at the start, on the touchline in the middle, in the gap at the end.
  const missing: Actor = {
    kit: kit(0, ORANGE, "#10231a", ORANGE), no: 9, idle: show.sport === "bong-da" ? 0 : idle,
    keys: [[0, ...start], [0.95, ...start], [1.6, 5.2, -12.8], [3.02, 5.2, -12.8], [3.2, 5.2, -12.1], [4.28, 5.2, -12.1], [4.5, 5.2, -9.6], [4.92, ...slot], [5.36, ...slot], [show.sport === "bong-da" ? 5.56 : 5.46, ...spot], [5.95, ...spot], [6.3, ...place[0]]],
  };
  const waiting = (x: number, i: number, shirt: string): Actor => ({ kit: kit(i, shirt, "#1d2b26", "#dfe6d6"), no: null, idle: 0, keys: [[0, x, -20], [1.1, x, -20], [1.8, x, -12.9]] });
  const NO = [1, 4, 8, 7, 6, 2];
  return [
    missing,
    waiting(6.75, 1, "#7c8a80"),
    waiting(8.2, 2, "#5d6d64"),
    ...team.map((p, i): Actor => {
      const run = p.run ?? p.at;
      return {
        kit: p.b ? kit(i + 3, "#2457c5", "#17337a", "#2457c5") : kit(i + 3, CHALK, "#1d4d39", CHALK, "#ffcf3f"),
        no: NO[p.b ? i - show.a.length : i], idle: p.b ? -idle : idle,
        keys: [[0, p.at[0] * 0.4 - 3, 19], [1.05, p.at[0] * 0.4 - 3, 19], [1.95, ...p.at], [5.12, ...p.at], [5.6, ...run], [5.95, ...run], [6.28, ...place[i + 1]]],
      };
    }),
  ];
}

// T, eye, look-at, field of view. Starts with a panoramic flyover centered on all 7 sports courts before diving into the pitch.
const CAMERA: number[][] = [
  [0, 34, 92, 110, 6, 0, -6, 42],
  [0.45, 50, 86, 82, 12, 0, -10, 42],
  [0.95, 16, 94, 102, 8, 0, -8, 42],
  [1.35, -2, 100, 108, 6, 0, -6, 42],
  [1.75, 0, 96, 102, 6, 0, -6, 42],
  [2.2, -5, 21, 21, 2.5, 0, -0.5, 36],
  [2.45, -2, 17, 18.5, 3.5, 0, -0.5, 36],
  [2.8, 1, 15.5, 17.5, 4, 0, -0.5, 36],
  [3.2, 4.9, 1.7, -4.9, 5.9, 1.1, -12.6, 36],
  [3.78, 5.5, 1.6, -5.3, 5.9, 1.1, -12.6, 36],
  [4.15, 9.4, 1.9, -6.2, 5.6, 1.2, -11, 36],
  [4.5, 10.8, 2, -4.6, 6, 1.15, -9.6, 36],
  [4.85, 15.5, 2.6, 5.4, 11, 1, -0.6, 34],
  [5.12, -7.5, 4.4, 11, -2, 0.6, 1, 38],
  [5.34, 3, 3, 9, 4.5, 0.8, -1.5, 38],
  [5.56, 16.2, 1.7, 6.2, 13.8, 1, -0.6, 36],
  [5.72, 23.5, 1.6, 2.9, 18, 1.05, 0.2, 38],
  [5.9, 23.8, 1.7, 2.2, 17, 1.1, 0, 38],
  [6.3, 4.5, 12.6, 10.4, 0, 0, 0, 34],
  [6.8, -1.5, 13, 10.4, 0, 0, 0, 34],
  [7.2, -7, 13, 25, 0, 1.5, -2, 38],
  [7.6, -13, 25, 47, 0, 1, -8, 38],
  [8, -18, 34, 60, 0, 1, -12, 38],
];

// Phones see a tall slice, so two chapters aim elsewhere.
const TALL: Record<number, number[]> = {
  2.2: [2.2, 5, 22, 20, 6.8, 0, -0.4, 38], 2.45: [2.45, 6, 19, 19, 7, 0, -0.4, 38], 2.8: [2.8, 7.5, 18, 18.5, 7, 0, -0.4, 38],
  3.2: [3.2, 6.4, 1.8, -3.9, 6.65, 1.1, -12.6, 36], 3.78: [3.78, 6.8, 1.7, -4.2, 6.65, 1.1, -12.6, 36],
};

/** Football as filmed; other sports move the same shots to their own court. */
function cameras(show: Show): [wide: number[][], tall: number[][]] {
  if (show.sport === "bong-da") return [CAMERA, CAMERA.map((k) => TALL[k[0]] ?? k)];
  const [ax, az] = show.aim, [mx, mz] = show.meet, r = show.ring / 4;
  const moved = (tall: boolean) =>
    [...CAMERA.filter((k) => k[0] < 4.8 || k[0] > 6), ...rallyCamera(show)].sort((a, b) => a[0] - b[0]).map((k) => {
      const [T, ex, ey, ez, lx, ly, lz, fov] = k;
      if (T > 2 && T < 3) {
        // Phones look at the gap itself, wide screens at the whole court.
        const x = tall ? mix(ax, show.slot[0], 0.7) : ax, z = tall ? mix(az, show.slot[1], 0.5) : az, q = show.zoom * (tall ? 0.94 : 1);
        return [T, x + (ex - lx) * q, ey * q, z + (ez - lz) * q, x, 0, z, fov];
      }
      if (tall && TALL[T]) return TALL[T];
      if (T > 6 && T < 7) return [T, mx + ex * r, Math.max(3.4, ey * r), mz + ez * r, mx, 0.4 * (1 - r), mz, fov];
      return k;
    });
  return [moved(false), moved(true)];
}

// Ball in open play: T, x, y, z.
const R = 0.11;
const BALL = [
  [0.6, 0.1, R, 0.5], [4.95, 0.1, R, 0.5], [5.08, -8.7, R, 1.2], [5.16, -8.4, R, 1.2], [5.27, -0.9, R, 4.4], [5.31, -0.7, R, 4.4],
  [5.42, 8.2, R, -6.4], [5.46, 8.8, R, -6.3], [5.51, 11.4, 1.25, -3.4], [5.56, 14, 0.42, -0.35], [5.63, 20.95, 1.35, 0.85], [5.68, 20.8, 0.5, 0.8], [5.74, 20.5, R, 0.7], [5.96, 20.5, R, 0.7], [6.3, 0, R, 0],
];
const KICKS: { who: number; T: number }[] = [{ who: 4, T: 5.16 }, { who: 5, T: 5.31 }, { who: 6, T: 5.46 }, { who: 0, T: 5.56 }];

/** `dive`: 0..1 on the way from the city view down to the court of that sport. `pan`: free user drag offset on the overview map. */
export type Frame = { T: number; time: number; dive?: { to: SportId; k: number }; pan?: { x: number; z: number }; focus?: SportId | null };
/** Where the film picks up again after a dive: over the line-up. */
export const LANDING = 2.3;
export type Film = { render(f: Frame): void; /** The court under a point of the screen, -1..1 both ways. */ courtAt(x: number, y: number): SportId | null; resize(): void; dispose(): void; warm(v: number): void };

/** Angles of the racket arm around a hit: seconds of film away from it, shoulder, elbow. */
const SWING = [[-0.05, -2.5, -2], [-0.02, -2.75, -1.6], [0, -3, -0.1], [0.03, -0.9, -0.5], [0.08, -0.4, -0.9]];
const LOW = [[-0.05, 0.75, -0.5], [-0.02, 0.4, -0.4], [0, -0.75, -0.55], [0.03, -2.1, -1.2], [0.08, -0.6, -1]];
const HANDS = [[-0.05, -1.6, -1.5], [-0.02, -1.9, -1.3], [0, -2.5, -0.35], [0.03, -2.7, -0.1], [0.08, -1.2, -0.8]];

export async function createFilm(canvas: HTMLCanvasElement, labels: HTMLElement[], sport: SportId): Promise<Film> {
  const show = SHOWS[sport];
  const football = sport === "bong-da";
  const SLOT = show.slot;
  const GOAL_AT = football ? 5.63 : sport === "bong-ro" ? 5.58 : show.end[0][0];
  const [WIDE, HIGH] = cameras(show);
  const way = football ? [] : flight(show);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.Fog(NIGHT, FOG.near, FOG.far);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 600);

  const hemi = new THREE.HemisphereLight("#dcebe6", "#4f8a66", 1.6);
  const key = new THREE.DirectionalLight("#fff6e2", 2.6);
  const rim = new THREE.DirectionalLight("#cfe6ff", 1.7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  scene.add(hemi, key, key.target, rim, rim.target);

  const fb = COURTS[sport];
  const pitchW = sport === "bong-ban" ? 36 : (fb.len + 2 * fb.margin) * show.tiles;
  const pitchD = sport === "bong-ban" ? 15 : fb.wid + 2 * fb.margin;
  const halfW = Math.max(pitchW / 2 + 1.8, 16);
  const halfD = Math.max(pitchD / 2 + 1.8, 13.5);
  const compoundW = halfW * 2;
  const compoundD = halfD * 2;

  const [turf, city] = await Promise.all([courtTexture(sport, 2048), buildCity(sport, compoundW, compoundD)]);
  scene.add(city.group);

  // Pitch: the same court drawing the app uses, with fine blades worked out per pixel.
  const grass = new THREE.MeshStandardMaterial({ map: turf, roughness: 0.92 });
  turf.repeat.set(show.tiles, 1);
  if (football) grass.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vG;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvG = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vG;\nfloat gh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}")
      .replace("#include <map_fragment>", `#include <map_fragment>
        float fade = 1.0 - smoothstep(6.0, 34.0, vViewPosition.z);
        float blade = gh(floor(vG.xz * vec2(95.0, 42.0))) * 0.6 + gh(floor(vG.xz * vec2(31.0, 67.0) + 9.0)) * 0.4;
        float worn = gh(floor(vG.xz * 0.7)) * 0.05;
        diffuseColor.rgb *= mix(1.0, 0.68 + blade * 0.62, fade * 0.8) - worn;`);
  };
  if (sport === "bong-ban") scene.add(tables(turf, show.tiles));
  else {
    const pitch = new THREE.Mesh(new THREE.PlaneGeometry(pitchW, pitchD).rotateX(-Math.PI / 2), grass);
    pitch.receiveShadow = true;
    scene.add(pitch);
  }
  if (show.net) scene.add(nets(show.net, fb, show.tiles, netTexture()));
  if (sport === "bong-ro") scene.add(hoops(netTexture()));
  // Tight court trim instead of an oversized colored rectangle around smaller sports.
  const trim = new THREE.Mesh(
    new THREE.PlaneGeometry(pitchW + 1.4, pitchD + 1.4).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: football ? "#26513a" : sport === "bong-ban" ? "#772626" : new THREE.Color(fb.surround).multiplyScalar(0.68), roughness: 1 }),
  );
  trim.position.set(0, -0.025, sport === "bong-ban" ? -2.8 : 0);
  trim.receiveShadow = true;
  scene.add(trim);
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(compoundW, compoundD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: "#12231c", roughness: 1 }));
  apron.position.set(0, -0.05, 0);
  apron.receiveShadow = true;
  scene.add(apron);

  // Net fence on three sides, fitted tightly to the active sport's compound; the near side stays open for the camera.
  const mesh = netTexture();
  const fence = (w: number, h: number, x: number, z: number, ry: number) => {
    const t = mesh.clone();
    t.repeat.set(w / 1.2, h / 1.2);
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false, color: "#7fb79a" }));
    f.position.set(x, h / 2, z);
    f.rotation.y = ry;
    scene.add(f);
  };
  fence(compoundW, 5.5, 0, -halfD, 0);
  fence(compoundD, 5.5, -halfW, 0, Math.PI / 2);
  fence(compoundD, 5.5, halfW, 0, Math.PI / 2);
  const steel = new THREE.MeshStandardMaterial({ color: "#6d7f76", roughness: 0.5, metalness: 0.5 });
  const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.05, 5.5, 8).translate(0, 2.75, 0), steel, 22);
  const m4 = new THREE.Matrix4();
  for (let i = 0; i < 10; i++) posts.setMatrixAt(i, m4.makeTranslation(-halfW + i * (compoundW / 9), 0, -halfD));
  for (let i = 0; i < 6; i++) {
    const z = -halfD + 2 + i * ((compoundD - 4) / 5);
    posts.setMatrixAt(10 + i, m4.makeTranslation(-halfW, 0, z));
    posts.setMatrixAt(16 + i, m4.makeTranslation(halfW, 0, z));
  }
  scene.add(posts);

  // Floodlights hugged to the actual court perimeter.
  const lampMat = new THREE.MeshBasicMaterial({ color: "#fff8e6", fog: false });
  const halo = haloTexture();
  const halos: THREE.Sprite[] = [];
  const poleGeo = new THREE.CylinderGeometry(0.11, 0.18, 12, 10).translate(0, 6, 0);
  const lightSpots: [number, number][] = [
    [-halfW + 2.2, -halfD + 0.8],
    [halfW - 2.2, -halfD + 0.8],
    [-halfW + 2.2, halfD - 0.8],
    [halfW - 2.2, halfD - 0.8],
  ];
  if (compoundW >= 40) lightSpots.push([0, -halfD + 0.8]);
  for (const [x, z] of lightSpots) {
    const pole = new THREE.Mesh(poleGeo, steel);
    pole.position.set(x, 0, z);
    scene.add(pole);
    const head = new THREE.Group();
    head.position.set(x, 12, z);
    head.lookAt(0, 0, 0);
    const back = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.1, 0.16), steel);
    head.add(back);
    for (let i = 0; i < 6; i++) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.4), lampMat);
      lamp.position.set(-0.68 + (i % 3) * 0.68, i < 3 ? 0.26 : -0.26, 0.1);
      head.add(lamp);
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffeec4", fog: false }));
    s.scale.setScalar(6);
    s.position.set(x, 12, z);
    halos.push(s);
    scene.add(head, s);
  }

  // Goals. The net at +x moves when the ball hits it.
  const white = new THREE.MeshStandardMaterial({ color: "#f5f7f2", roughness: 0.35 });
  let backNet: THREE.Mesh | null = null;
  if (football) for (const side of [-1, 1]) {
    const g = new THREE.Group();
    const bar = (len: number, x: number, y: number, z: number, rx: number, rz: number, r = 0.05) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 12), white);
      b.position.set(x, y, z);
      b.rotation.set(rx, 0, rz);
      b.castShadow = true;
      g.add(b);
    };
    bar(2.05, 0, 1, -1.5, 0, 0);
    bar(2.05, 0, 1, 1.5, 0, 0);
    bar(3.1, 0, 2.03, 0, Math.PI / 2, 0);
    bar(3, 1.1, 0.03, 0, Math.PI / 2, 0, 0.03);
    for (const z of [-1.5, 1.5]) bar(1.1, 0.55, 0.03, z, 0, Math.PI / 2, 0.03);
    const net = (geo: THREE.BufferGeometry, rx: number, ry: number) => {
      const t = mesh.clone();
      t.repeat.set(rx, ry);
      const n = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }));
      g.add(n);
      return n;
    };
    const back = net(new THREE.PlaneGeometry(3, 2.05, 28, 18).rotateY(-Math.PI / 2).translate(1.1, 1.02, 0), 5, 3.4);
    net(new THREE.PlaneGeometry(1.1, 3).rotateX(-Math.PI / 2).translate(0.55, 2.03, 0), 1.8, 5);
    for (const z of [-1.5, 1.5]) net(new THREE.PlaneGeometry(1.1, 2.05).translate(0.55, 1.02, z), 1.8, 3.4);
    g.position.x = side * 20;
    if (side < 0) g.rotation.y = Math.PI;
    else backNet = back;
    scene.add(g);
  }
  const netPos = (backNet as THREE.Mesh | null)?.geometry.getAttribute("position") as THREE.BufferAttribute | undefined;
  const netRest = new Float32Array((netPos?.array as Float32Array | undefined) ?? []);

  // Position rings: chalk for people who are there, orange for the gap.
  const flat = (geo: THREE.BufferGeometry, color: string, opacity = 1) => {
    const x = new THREE.Mesh(geo.rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
    x.position.y = 0.012;
    scene.add(x);
    return x;
  };
  const mat = (o: THREE.Mesh) => o.material as THREE.MeshBasicMaterial;
  const actors = cast(show);
  const rings = actors.map((_, i) => (i < 3 ? null : flat(new THREE.RingGeometry(0.62, 0.7, 48), i < 3 + show.a.length ? CHALK : "#7fa4f0", 0)));
  rings.forEach((r) => r?.scale.setScalar(show.mark));
  const slot = flat(new THREE.RingGeometry(0.84, 1.08, 64), ORANGE, 0);
  const slotFill = flat(new THREE.CircleGeometry(0.84, 48), ORANGE, 0);
  const slotWave = flat(new THREE.RingGeometry(0.98, 1.06, 64), ORANGE, 0);
  for (const o of [slot, slotFill, slotWave]) { o.position.x = SLOT[0]; o.position.z = SLOT[1]; o.scale.setScalar(show.mark); }

  // One slice of the circle for everyone in the game. It turns green when they say yes.
  const n = actors.length - 2;
  const shares = Array.from({ length: n }, (_, k) => {
    const s = flat(new THREE.RingGeometry(1.15, 3.1, 14, 1, -Math.PI / 2 + (k * 2 * Math.PI) / n - Math.PI / n + 0.025, (2 * Math.PI) / n - 0.05), CHALK, 0);
    s.rotation.y = Math.PI / n;
    s.scale.setScalar(show.ring / 4);
    s.position.x = show.meet[0];
    s.position.z = show.meet[1];
    return s;
  });
  const cGreen = new THREE.Color(GREEN);
  const cOrange = new THREE.Color(ORANGE);

  // The phone check: a gate on the touchline.
  const gate = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: "#1a2d25", roughness: 0.45 });
  const strip = new THREE.MeshBasicMaterial({ color: ORANGE });
  for (const sx of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.5, 0.3), frameMat);
    p.position.set(sx * 0.85, 1.25, 0);
    p.castShadow = true;
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.3, 0.31), strip);
    l.position.set(sx * 0.735, 1.22, 0);
    gate.add(p, l);
  }
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.24, 0.3), frameMat);
  top.position.y = 2.56;
  const topL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.045, 0.31), strip);
  topL.position.y = 2.43;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.07, 0.05).translate(0.72, 0, 0), strip);
  arm.position.set(-0.72, 1, 0);
  gate.add(top, topL, arm);
  gate.position.set(GATE.x, 0, GATE.z);
  scene.add(gate);

  const squad = new Squad(actors.map((a) => a.kit), actors.map((a) => a.no), show.tool && toolFor(show.tool));
  scene.add(squad.group);
  const { ball, r: BR, spin } = football ? { ball: makeBall(R) as THREE.Object3D, r: R, spin: "roll" as const } : ballFor(sport);
  scene.add(ball);

  // HTML labels pinned to points in the scene.
  const around = courtSpots(sport);
  const court = (id: string) => around.find((c) => c.sport === id);
  const anchors = labels.map((el) => {
    const id = el.dataset.pin!;
    const [a, b] = el.dataset.at!.split(",").map(Number);
    const c = court(id);
    const fixed = id === sport ? new THREE.Vector3(0, 1, 0) : c ? new THREE.Vector3(c.x, 1, c.z) : id === "slot" ? new THREE.Vector3(SLOT[0], 0.9, SLOT[1]) : id === "gate" ? new THREE.Vector3(GATE.x, 2.95, GATE.z) : null;
    return { el, a, b, fixed, who: fixed ? -1 : Number(id), w: el.offsetWidth, lift: Number(el.dataset.lift ?? 0) };
  });

  const v = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const cam: number[] = [];
  const bp: number[] = [];
  const arm3: number[] = [];
  const tip = new THREE.Vector3();
  const spot = actors.map(() => ({ x: 0, z: 0 }));
  const last = new THREE.Vector3();
  let W = 1, H = 1, dpr = 1, lamps = 0, bulgeWas = -1;
  let focusX = 0, focusZ = 0;

  const resize = () => {
    W = canvas.clientWidth || 1;
    H = canvas.clientHeight || 1;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5) * quality;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
  };
  let quality = 1;
  let slow = 0;
  let prev = 0;

  const ray = new THREE.Raycaster();
  const courtAt = (x: number, y: number) => {
    ray.setFromCamera(new THREE.Vector2(x, y), camera);
    const { origin: o, direction: d } = ray.ray;
    if (d.y >= 0) return null;
    const px = o.x - (o.y / d.y) * d.x, pz = o.z - (o.y / d.y) * d.z;
    return [{ sport, x: 0, z: 0, nx: show.tiles, nz: 1 }, ...around].find((c) => Math.abs(px - c.x) < (tile(c.sport).w * c.nx) / 2 + 2 && Math.abs(pz - c.z) < (tile(c.sport).d * c.nz) / 2 + 2)?.sport ?? null;
  };
  /** Over the court of another sport, from the angle its own film starts at, only higher so no roof is in the way. */
  const there: number[] = [];
  const divePose = (to: SportId, portrait: boolean) => {
    const c = court(to)!;
    curve(cameras(SHOWS[to])[portrait ? 1 : 0], LANDING, there);
    const [ex, ey, ez, lx, , lz] = there;
    const x = c.x + (c.nx % 2 ? 0 : tile(to).w / 2), z = c.z + (c.nz % 2 ? 0 : tile(to).d / 2);
    return [x + lx + (ex - lx) * 0.55, ey * 1.25, z + lz + (ez - lz) * 0.55, x + lx, 0, z + lz, there[6]];
  };

  const render = ({ T, time, dive, pan, focus }: Frame) => {
    // Slow machines get fewer pixels, never fewer frames.
    const now = performance.now();
    const dt = now - prev;
    prev = now;
    const step = Math.min(0.1, Math.max(0.001, dt / 1000));
    slow = dt > 30 && dt < 250 ? slow + 1 : Math.max(0, slow - 0.5);
    if (slow > 40 && quality > 0.55) { quality -= 0.2; slow = 0; resize(); }

    const portrait = W / H < 0.85;
    curve(portrait ? HIGH : WIDE, T, cam);
    if (dive && court(dive.to)) {
      const end = divePose(dive.to, portrait);
      const k = dive.k * dive.k * (3 - 2 * dive.k);
      // Turn towards the court first, then drop.
      for (let i = 0; i < 7; i++) cam[i] = mix(cam[i], end[i], i > 2 && i < 6 ? 1 - (1 - k) * (1 - k) : k);
    }
    eye.set(cam[0], cam[1], cam[2]);
    look.set(cam[3], cam[4], cam[5]);
    if (portrait) eye.sub(look).multiplyScalar(T > 1 && T < 2 ? 1.38 : 1.3).add(look);
    // Over the city every court has to fit, also on screens that are not very wide.
    else if (W / H < 2) eye.sub(look).multiplyScalar(1 + (2 - W / H) * 0.36 * smooth(1, 1.35, T) * (1 - smooth(1.75, 2.1, T)) * (1 - (dive?.k ?? 0))).add(look);

    // Smoothly blend user drag pan and hovered-sport focus while on the city overview.
    const hub = (1 - smooth(1.75, 2.05, T)) * (1 - (dive?.k ?? 0));
    const fc = focus ? (focus === sport ? { x: 0, z: 0 } : court(focus)) : null;
    const ftx = fc ? (fc.x - look.x) * 0.42 : 0;
    const ftz = fc ? (fc.z - look.z) * 0.42 : 0;
    const ease = 1 - Math.exp(-step * 8);
    focusX += (ftx - focusX) * ease;
    focusZ += (ftz - focusZ) * ease;
    const ox = ((pan?.x ?? 0) + focusX) * hub;
    const oz = ((pan?.z ?? 0) + focusZ) * hub;
    eye.x += ox;
    eye.z += oz;
    look.x += ox;
    look.z += oz;

    const calm = 0.01 * eye.distanceTo(look);
    eye.x += Math.sin(time * 0.31) * calm;
    eye.y += Math.sin(time * 0.43 + 1) * calm * 0.5;
    eye.y = Math.max(0.3, eye.y);
    camera.position.copy(eye);
    camera.lookAt(look);
    camera.fov = cam[6] * (portrait ? 1.18 : 1);
    // Leaves room for the words: right of them on wide screens, above them on phones.
    const sx = portrait ? 0 : W < 1000 ? 0.11 : 0.14;
    camera.setViewOffset(W, H, -W * sx, portrait ? H * 0.15 : 0, W, H);
    camera.updateProjectionMatrix();

    // People.
    const cheer = smooth(GOAL_AT + 0.02, GOAL_AT + 0.08, T) * (1 - smooth(5.9, 5.98, T));
    const beat = show.solo === "hands" ? 0.86 : show.solo === "dribble" ? 0.7 : 0.66;
    const u = (time / beat) % 1;
    const juggling = 1 - smooth(0.55, 0.75, T);
    actors.forEach((a, i) => {
      const s = walk(a.keys, T, a.idle);
      const pose: Pose = { x: s.x, y: 0, z: s.z, yaw: s.yaw, stride: s.dist, run: s.run, kick: 0, cheer: 0, juggle: 0, time, seed: i * 1.7 };
      if (T > 6) {
        const f = smooth(6.24, 6.32, T);
        const to = Math.atan2(show.meet[0] - s.x, show.meet[1] - s.z);
        pose.yaw += Math.atan2(Math.sin(to - pose.yaw), Math.cos(to - pose.yaw)) * f * (i === 1 || i === 2 ? 0 : 1);
      }
      if (i === 0) {
        const tap = Math.pow(Math.abs(Math.cos(Math.PI * u)), 5);
        if (show.solo === "feet") pose.juggle = juggling * tap;
        else if (show.solo === "racket") pose.right = [juggling, -0.42 - 0.12 * tap, -1.12 - 0.1 * tap];
        else if (show.solo === "dribble") pose.right = [juggling, -0.35, -0.95 - 0.35 * Math.abs(Math.cos(Math.PI * u))];
        else pose.both = [juggling, -2.35 - 0.25 * tap, -0.95 + 0.6 * tap];
        pose.cheer = cheer;
        if (T < 0.95) pose.yaw = TURN;
      } else if (i >= 3 && i < 3 + show.a.length) pose.cheer = cheer * 0.9;
      if (T > 7) pose.cheer = Math.max(pose.cheer, i === 1 || i === 2 ? 0 : smooth(7.05, 7.25, T) * 0.75);
      if (show.tool && !pose.right) pose.right = [0.85 * (1 - pose.cheer) * (1 - 0.5 * s.run), -0.35, -1.15];
      for (const h of show.hits) if (h.who === i && Math.abs(T - h.T) < 0.12) {
        curve(h.how === "swing" ? SWING : h.how === "low" ? LOW : HANDS, T - h.T, arm3);
        const w = smooth(-0.1, -0.05, T - h.T) * (1 - smooth(0.05, 0.11, T - h.T));
        const was = pose.right ?? [0, arm3[0], arm3[1]];
        if (h.how === "hands") pose.both = [w, arm3[0], arm3[1]];
        else pose.right = [Math.max(w, was[0]), mix(was[1], arm3[0], w), mix(was[2], arm3[1], w)];
        if (h.jump) pose.y = h.jump * smooth(-0.07, 0, T - h.T) * (1 - smooth(0, 0.06, T - h.T));
      }
      if (football) for (const k of KICKS) if (k.who === i) pose.kick += -smooth(k.T - 0.05, k.T - 0.02, T) * (1 - smooth(k.T - 0.014, k.T, T)) + smooth(k.T - 0.014, k.T, T) * (1 - smooth(k.T + 0.015, k.T + 0.05, T));
      spot[i].x = s.x;
      spot[i].z = s.z;
      squad.pose(i, pose);
      const r = rings[i];
      if (r) {
        r.position.x = s.x;
        r.position.z = s.z;
        mat(r).opacity = 0.85 * smooth(1.95, 2.15, T) * (1 - smooth(5.0, 5.12, T));
      }
    });
    squad.commit();

    // Ball: kept up by the clock while alone, then driven by the film.
    if (football) curve(BALL, T, bp);
    else {
      let k = 0;
      while (k < way.length - 2 && way[k + 1][0] <= T) k++;
      const p = way[k], q = way[k + 1], f = clamp((T - p[0]) / (q[0] - p[0]));
      bp[0] = mix(p[1], q[1], f);
      bp[1] = mix(p[2], q[2], f) + 4 * p[4] * f * (1 - f);
      bp[2] = mix(p[3], q[3], f);
    }
    // Alone at the start: on the foot, on the racket, off the floor or off the fingertips.
    const [px0, pz0] = show.start;
    const ahead = show.solo === "hands" ? 0.2 : 0.5;
    v.set(px0 + Math.sin(TURN) * ahead + Math.cos(TURN) * 0.1, R + 0.27 + 4 * 0.82 * u * (1 - u), pz0 + Math.cos(TURN) * ahead - Math.sin(TURN) * 0.1);
    if (juggling > 0 && !football) {
      squad.tip(0, tip);
      if (show.solo === "racket") v.set(tip.x, tip.y + BR + 0.02 + 4 * 0.5 * u * (1 - u), tip.z);
      else if (show.solo === "dribble") v.set(tip.x, BR + (tip.y - 0.1 - 2 * BR) * Math.abs(Math.cos(Math.PI * u)), tip.z);
      else v.set(px0 + Math.sin(TURN) * 0.2, 2.02 + 4 * 0.9 * u * (1 - u), pz0 + Math.cos(TURN) * 0.2);
    }
    ball.position.set(mix(bp[0], v.x, juggling), mix(Math.max(football ? R : BR, bp[1]), v.y, juggling), mix(bp[2], v.z, juggling));
    v.copy(ball.position).sub(last);
    if (spin === "point") {
      // A shuttle flies cork first.
      if (juggling > 0.5 || v.lengthSq() < 1e-6 || v.lengthSq() > 9) ball.quaternion.identity();
      else ball.quaternion.setFromUnitVectors(axis.set(0, -1, 0), v.normalize());
    } else if (juggling > 0.5) ball.rotation.set(-time * 3.1, 0.4, 0.2);
    else {
      const d = Math.hypot(v.x, v.z);
      if (d > 1e-4 && d < 3) ball.rotateOnWorldAxis(axis.set(v.z / d, 0, -v.x / d), d / BR);
    }
    last.copy(ball.position);

    const bulge = smooth(GOAL_AT - 0.012, GOAL_AT + 0.012, T) * (0.34 + 0.4 * (1 - smooth(GOAL_AT + 0.01, GOAL_AT + 0.09, T)));
    if (netPos && bulge !== bulgeWas) {
      const arr = netPos.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const d = Math.hypot(netRest[i + 1] - 1.35, netRest[i + 2] - 0.85);
        arr[i] = netRest[i] + bulge * Math.exp(-d * d * 2.4);
      }
      netPos.needsUpdate = true;
      bulgeWas = bulge;
    }

    // Empty place, then filled.
    const lit = smooth(2.05, 2.25, T) * (1 - smooth(5.0, 5.12, T));
    const filled = smooth(4.84, 4.92, T);
    for (const o of [slot, slotFill, slotWave]) mat(o).color.copy(cOrange).lerp(cGreen, filled);
    mat(slot).opacity = lit;
    mat(slotFill).opacity = lit * (0.2 + 0.12 * Math.sin(time * 3)) * (1 - filled * 0.6);
    const pulse = (time * 0.6) % 1;
    slotWave.scale.setScalar(show.mark * (1 + pulse * 1.1));
    mat(slotWave).opacity = lit * (1 - pulse) * (1 - filled);

    const open = smooth(4.2, 4.3, T);
    // It rises out of the touchline once the choice is made, so it never hides the line-up.
    gate.position.y = -2.8 * (1 - smooth(3.86, 4.08, T));
    gate.visible = T > 3.86 && T < 5.05;
    strip.color.copy(cOrange).lerp(cGreen, open);
    arm.rotation.z = open * 1.5;

    shares.forEach((s, k) => {
      const yes = smooth(6.34 + (k * 0.35) / n, 6.38 + (k * 0.35) / n, T);
      mat(s).opacity = smooth(6.2, 6.3, T) * (1 - smooth(7.25, 7.5, T)) * 0.92;
      mat(s).color.copy(cOrange).lerp(cGreen, yes);
    });

    // Light follows whatever the camera is looking at, so shadows stay sharp there.
    const span = clamp(camera.position.distanceTo(look) * 0.75, 7, 30);
    key.target.position.set(look.x, 0, look.z);
    key.position.set(look.x - 8, 15, look.z + 14);
    rim.target.position.copy(key.target.position);
    rim.position.set(look.x + 5, 11, look.z - 15);
    const sc = key.shadow.camera;
    if (Math.abs(sc.right - span) > 0.5) { sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = 1; sc.far = 70; sc.updateProjectionMatrix(); }
    hemi.intensity = 0.35 + 1.25 * lamps;
    key.intensity = 2.6 * lamps;
    rim.intensity = 0.5 + 2.1 * lamps;
    lampMat.color.setRGB(0.12 + 0.95 * lamps, 0.14 + 0.88 * lamps, 0.13 + 0.75 * lamps);
    halos.forEach((h) => ((h.material as THREE.SpriteMaterial).opacity = 0.5 * lamps));

    city.tick(time, dpr);
    renderer.render(scene, camera);

    for (const a of anchors) {
      if (a.fixed) v.copy(a.fixed);
      else v.set(spot[a.who].x, 1.98, spot[a.who].z);
      v.project(camera);
      const rawY = (-v.y * 0.5 + 0.5) * H - (portrait ? a.lift : 0);
      const isHubPin = a.b <= 1.9;
      const mobileFloor = isHubPin ? H - 340 : H - 210;
      const hideOnMobileText = portrait && isHubPin && rawY > mobileFloor;
      // Keep floating 3D pins clear of the left headline column even on narrower desktop/tablet windows.
      const leftGuard = W < 1024 ? 0.14 : W < 1280 ? 0.0 : -0.14;
      const vis = Math.abs(v.x) > 1.02 || v.z > 1 || (!portrait && v.x < leftGuard) || hideOnMobileText ? 0 : smooth(a.a - 0.06, a.a, T) * (1 - smooth(a.b, a.b + 0.06, T)) * (dive ? 1 - smooth(0.1, 0.4, dive.k) : 1);
      if (vis < 0.01) { if (a.el.style.visibility !== "hidden") { a.el.style.visibility = "hidden"; a.el.style.opacity = "0"; } continue; }
      // Labels stay whole and clear of top bar, left headline, and bottom floating pills.
      const minX = !portrait ? Math.max(a.w / 2 + 12, W * ((leftGuard + 1) * 0.5) + a.w / 2 + 8) : a.w / 2 + 12;
      const px = clamp((v.x * 0.5 + 0.5) * W, minX, W - a.w / 2 - 12);
      const py = clamp(rawY, 68, portrait ? mobileFloor : H - 72);
      a.el.style.visibility = "visible";
      a.el.style.opacity = String(vis);
      a.el.style.transform = `translate3d(${px.toFixed(1)}px, ${py.toFixed(1)}px, 0) translate(-50%, -100%)`;
    }
  };

  resize();
  renderer.compile(scene, camera);
  return {
    render,
    courtAt,
    resize,
    warm: (x) => { lamps = x; },
    dispose: () => {
      scene.traverse((o) => {
        const q = o as THREE.Mesh;
        q.geometry?.dispose();
        for (const x of Array.isArray(q.material) ? q.material : q.material ? [q.material] : []) {
          (x as THREE.MeshBasicMaterial).map?.dispose();
          x.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

export { CHAPTERS };

function netTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.strokeStyle = "rgba(240,246,236,.95)";
  g.lineWidth = 3;
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(i * 64, 0); g.lineTo(i * 64, 256);
    g.moveTo(0, i * 64); g.lineTo(256, i * 64);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, "rgba(255,255,255,.85)");
  r.addColorStop(0.18, "rgba(255,255,255,.28)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}
