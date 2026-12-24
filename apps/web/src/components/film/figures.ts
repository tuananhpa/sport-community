import * as THREE from "three";

/**
 * Players built from jointed parts. Every part type is one InstancedMesh, so a full pitch costs about twenty draw
 * calls however many people stand on it. Poses are functions of (stride, time), so scrubbing backwards just works.
 */

export type Kit = { shirt: string; shorts: string; socks: string; skin: string; hair: string; boots: string };
export type Pose = {
  x: number; y: number; z: number; yaw: number;
  /** Distance covered so far, drives the stride. */ stride: number;
  /** 0 standing, 1 sprinting. */ run: number;
  /** -1 wound up, 1 followed through, 0 no kick. */ kick: number;
  /** 0..1 arms up. */ cheer: number;
  /** 0..1 knee lifted to keep the ball up. */ juggle: number;
  /** The racket arm, or both arms, taken over: how much, shoulder angle, elbow angle. */ right?: [number, number, number]; both?: [number, number, number];
  time: number; seed: number;
};

type Part = { node: THREE.Object3D; mesh: THREE.InstancedMesh; slot: number; tint: keyof Kit; person: number };

/** Profiles may be written top-down; the lathe needs them bottom-up or the faces point inwards. */
const lathe = (pts: [number, number][], seg = 20) => new THREE.LatheGeometry((pts[0][1] > pts[pts.length - 1][1] ? [...pts].reverse() : pts).map(([r, y]) => new THREE.Vector2(r, y)), seg);

function geometries() {
  const torso = lathe([[0, 0], [0.155, 0], [0.158, 0.06], [0.165, 0.18], [0.19, 0.34], [0.2, 0.43], [0.17, 0.5], [0.09, 0.545], [0, 0.55]]);
  torso.scale(1.06, 1, 0.68);
  const pelvis = lathe([[0, 0.05], [0.158, 0.05], [0.165, -0.03], [0.16, -0.1], [0, -0.13]]);
  pelvis.scale(1.06, 1, 0.74);
  const head = new THREE.SphereGeometry(0.105, 20, 16);
  head.scale(0.92, 1.14, 1.02);
  const hair = new THREE.SphereGeometry(0.114, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.5);
  hair.scale(0.96, 1.1, 1.06);
  hair.rotateX(-0.42);
  hair.translate(0, 0.012, -0.006);
  const eye = new THREE.SphereGeometry(0.0125, 8, 8);
  eye.scale(1, 1.25, 0.6);
  const brow = new THREE.CapsuleGeometry(0.0055, 0.03, 3, 6).rotateZ(Math.PI / 2);
  const ear = new THREE.SphereGeometry(0.024, 8, 8);
  ear.scale(0.5, 1.2, 0.8);
  const nose = new THREE.SphereGeometry(0.0165, 8, 8);
  nose.scale(0.8, 1.2, 1.1);
  const shortLeg = lathe([[0.1, 0.05], [0.112, -0.06], [0.12, -0.29], [0.1, -0.3], [0, -0.24]]);
  const sleeve = lathe([[0, 0.07], [0.045, 0.062], [0.074, 0.02], [0.077, -0.06], [0.075, -0.18], [0.058, -0.185], [0, -0.16]]);
  const foot = new THREE.CapsuleGeometry(0.045, 0.15, 4, 10);
  foot.rotateX(Math.PI / 2);
  foot.scale(0.92, 0.85, 1);
  foot.translate(0, 0, 0.05);
  const thigh = lathe([[0, 0.02], [0.088, 0], [0.086, -0.15], [0.068, -0.34], [0.061, -0.42], [0.05, -0.465], [0, -0.49]]);
  const shin = lathe([[0, 0.0], [0.052, -0.025], [0.062, -0.06], [0.07, -0.13], [0.06, -0.26], [0.043, -0.4], [0, -0.42]]);
  const upper = lathe([[0, 0.02], [0.052, 0], [0.05, -0.14], [0.042, -0.27], [0.03, -0.31], [0, -0.32]], 12);
  const fore = lathe([[0, 0.035], [0.036, 0.015], [0.043, -0.05], [0.038, -0.13], [0.027, -0.25], [0, -0.27]], 12);
  const neck = new THREE.CylinderGeometry(0.05, 0.066, 0.13, 14);
  const hand = new THREE.SphereGeometry(0.036, 10, 8);
  hand.scale(0.8, 1.3, 0.6);
  return { eye, brow, ear, nose, torso, pelvis, head, hair, shortLeg, sleeve, foot, thigh, shin, upper, fore, neck, hand };
}

type Rig = {
  root: THREE.Object3D; hips: THREE.Object3D; chest: THREE.Object3D; skull: THREE.Object3D;
  thigh: THREE.Object3D[]; knee: THREE.Object3D[]; ankle: THREE.Object3D[]; arm: THREE.Object3D[]; elbow: THREE.Object3D[]; grip: THREE.Object3D;
};

export class Squad {
  readonly group = new THREE.Group();
  private parts: Part[] = [];
  private rigs: Rig[] = [];
  private meshes: THREE.InstancedMesh[] = [];
  private color = new THREE.Color();

  /** `tool`: a racket for every hand, pointing down its own -y, with its middle at `reach`. */
  constructor(private kits: Kit[], numbers: (number | null)[], tool?: { make: () => THREE.Object3D; reach: number }) {
    const g = geometries();
    const n = kits.length;
    const cloth = new THREE.MeshStandardMaterial({ roughness: 0.78 });
    const skin = new THREE.MeshStandardMaterial({ roughness: 0.55 });
    const leather = new THREE.MeshStandardMaterial({ roughness: 0.35 });
    const make = (geo: THREE.BufferGeometry, mat: THREE.Material, per: number) => {
      const m = new THREE.InstancedMesh(geo, mat, n * per);
      m.castShadow = true;
      m.receiveShadow = true;
      m.frustumCulled = false;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.meshes.push(m);
      this.group.add(m);
      return m;
    };
    const M = {
      torso: make(g.torso, cloth, 1), pelvis: make(g.pelvis, cloth, 1), shortLeg: make(g.shortLeg, cloth, 2), sleeve: make(g.sleeve, cloth, 2),
      shin: make(g.shin, cloth, 2), head: make(g.head, skin, 1), neck: make(g.neck, skin, 1), thigh: make(g.thigh, skin, 2),
      upper: make(g.upper, skin, 2), fore: make(g.fore, skin, 2), hand: make(g.hand, skin, 2), hair: make(g.hair, cloth, 1), foot: make(g.foot, leather, 2),
      eye: make(g.eye, leather, 2), brow: make(g.brow, cloth, 2), ear: make(g.ear, skin, 2), nose: make(g.nose, skin, 1),
    };
    for (let p = 0; p < n; p++) {
      const node = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
        const o = new THREE.Object3D();
        o.position.set(x, y, z);
        parent.add(o);
        return o;
      };
      const put = (at: THREE.Object3D, mesh: THREE.InstancedMesh, tint: keyof Kit, slot = p) => this.parts.push({ node: at, mesh, slot, tint, person: p });
      const root = new THREE.Object3D();
      const hips = node(root, 0, 0.93);
      put(hips, M.pelvis, "shorts");
      const chest = node(hips, 0, 0.03);
      put(chest, M.torso, "shirt");
      put(node(chest, 0, 0.58), M.neck, "skin");
      const skull = node(chest, 0, 0.72, 0.012);
      put(skull, M.head, "skin");
      put(skull, M.hair, "hair");
      put(node(skull, 0, -0.012, 0.106), M.nose, "skin");
      [-1, 1].forEach((s, i) => {
        put(node(skull, s * 0.036, 0.012, 0.096), M.eye, "hair", p * 2 + i);
        put(node(skull, s * 0.037, 0.043, 0.098), M.brow, "hair", p * 2 + i);
        put(node(skull, s * 0.097, 0, 0), M.ear, "skin", p * 2 + i);
      });
      const r: Rig = { root, hips, chest, skull, thigh: [], knee: [], ankle: [], arm: [], elbow: [], grip: root };
      [-1, 1].forEach((s, i) => {
        const slot = p * 2 + i;
        const th = node(hips, s * 0.095, -0.02);
        put(th, M.thigh, "skin", slot);
        put(th, M.shortLeg, "shorts", slot);
        const kn = node(th, 0, -0.43);
        put(kn, M.shin, "socks", slot);
        const an = node(kn, 0, -0.425);
        put(an, M.foot, "boots", slot);
        const ar = node(chest, s * 0.215, 0.455);
        put(ar, M.upper, "skin", slot);
        put(ar, M.sleeve, "shirt", slot);
        const el = node(ar, 0, -0.28);
        put(el, M.fore, "skin", slot);
        const palm = node(el, 0, -0.275);
        put(palm, M.hand, "skin", slot);
        if (s < 0) {
          r.grip = node(palm, 0, -(tool?.reach ?? 0.05));
          if (tool) { palm.add(tool.make()); this.group.add(root); }
        }
        r.thigh.push(th); r.knee.push(kn); r.ankle.push(an); r.arm.push(ar); r.elbow.push(el);
      });
      const num = numbers[p];
      if (num !== null) {
        const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.22), new THREE.MeshStandardMaterial({ map: numberTexture(num), transparent: true, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2 }));
        plate.position.set(0, 0.32, -0.139);
        plate.rotation.y = Math.PI;
        chest.add(plate);
        this.group.add(root);
      }
      this.rigs.push(r);
    }
    kits.forEach((_, i) => this.dress(i, kits[i]));
  }

  dress(person: number, kit: Partial<Kit>) {
    this.kits[person] = { ...this.kits[person], ...kit };
    for (const q of this.parts)
      if (q.person === person && kit[q.tint]) {
        q.mesh.setColorAt(q.slot, this.color.set(kit[q.tint]!));
        q.mesh.instanceColor!.needsUpdate = true;
      }
  }

  pose(i: number, p: Pose) {
    const r = this.rigs[i];
    const a = p.run;
    const ph = p.stride * 2.15 + p.seed;
    const breathe = Math.sin(p.time * 1.7 + p.seed * 3);
    r.root.position.set(p.x, p.y, p.z);
    r.root.rotation.y = p.yaw;
    r.hips.position.y = 0.93 - 0.035 * a + Math.abs(Math.sin(ph)) * 0.06 * a + p.cheer * Math.abs(Math.sin(p.time * 5 + p.seed)) * 0.16;
    r.hips.rotation.z = (1 - a) * Math.sin(p.time * 0.7 + p.seed) * 0.025;
    r.chest.rotation.set(0.05 + 0.2 * a - 0.12 * Math.max(0, p.kick) - 0.1 * p.cheer, Math.sin(ph) * 0.16 * a, breathe * 0.012);
    r.chest.scale.setScalar(1);
    r.skull.rotation.set(-0.1 * a + p.juggle * 0.34, Math.sin(p.time * 0.45 + p.seed * 5) * 0.4 * (1 - a) * (1 - p.juggle), 0);
    [0, 1].forEach((k) => {
      const s = k ? 1 : -1;
      const w = ph + (k ? Math.PI : 0);
      // Stride: thigh swings, knee folds while the leg travels forward.
      let thigh = -Math.sin(w) * 0.85 * a - 0.04 - 0.12 * a;
      let knee = (0.12 + 1.25 * Math.max(0, Math.cos(w))) * a + 0.06;
      if (k === 1 && p.kick !== 0) {
        thigh = p.kick < 0 ? -p.kick * 0.85 : -p.kick * 1.25;
        knee = p.kick < 0 ? -p.kick * 1.35 : 0.12;
      }
      if (k === 1 && p.juggle) {
        thigh -= p.juggle * 0.72;
        knee += p.juggle * 0.34;
      }
      r.thigh[k].rotation.set(thigh, 0, s * 0.03);
      r.knee[k].rotation.x = knee;
      r.ankle[k].rotation.x = -(thigh + knee) * (1 - a) * 0.85 - 0.05 + (p.kick > 0 && k ? 0.5 : 0);
      const swing = Math.sin(w) * 0.8 * a;
      const lift = p.cheer;
      r.arm[k].rotation.set(swing * (1 - lift) + breathe * 0.02 - lift * 2.75, 0, s * (0.1 + 0.08 * a + 0.32 * p.juggle + 0.35 * Math.abs(p.kick) + lift * 0.25));
      r.elbow[k].rotation.x = -(0.22 + 1.2 * a) * (1 - lift) - 0.25 * lift - p.juggle * 0.4;
      const own = k === 0 && p.right ? p.right : p.both;
      if (own) {
        const [w, arm, elbow] = own;
        r.arm[k].rotation.x += (arm - r.arm[k].rotation.x) * w;
        r.arm[k].rotation.z += (s * 0.06 - r.arm[k].rotation.z) * w;
        r.elbow[k].rotation.x += (elbow - r.elbow[k].rotation.x) * w;
      }
    });
  }

  /** Where the racket, or the empty hand, of this person is. Right after commit(). */
  tip = (i: number, out: THREE.Vector3) => out.setFromMatrixPosition(this.rigs[i].grip.matrixWorld);

  /** Copies every joint to the GPU. Call once per frame after posing. */
  commit() {
    for (const r of this.rigs) r.root.updateMatrixWorld(true);
    for (const q of this.parts) q.mesh.setMatrixAt(q.slot, q.node.matrixWorld);
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }
}

function numberTexture(n: number) {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  g.fillStyle = "#10231a";
  g.font = "800 104px Archivo, Arial, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(String(n), 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A real 32-panel ball: twelve pentagons and twenty hexagons worked out per pixel, with stitched seams. */
export function makeBall(radius: number) {
  const f = (1 + Math.sqrt(5)) / 2;
  const pent: THREE.Vector3[] = [];
  for (const s of [-1, 1]) for (const t of [-f, f]) pent.push(new THREE.Vector3(0, s, t), new THREE.Vector3(s, t, 0), new THREE.Vector3(t, 0, s));
  pent.forEach((v) => v.normalize());
  const hex: THREE.Vector3[] = [];
  const near = 1.2;
  for (let a = 0; a < 12; a++)
    for (let b = a + 1; b < 12; b++)
      for (let c = b + 1; c < 12; c++)
        if (pent[a].distanceTo(pent[b]) < near && pent[b].distanceTo(pent[c]) < near && pent[a].distanceTo(pent[c]) < near)
          hex.push(pent[a].clone().add(pent[b]).add(pent[c]).normalize());
  const mat = new THREE.MeshPhysicalMaterial({ roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uFaces = { value: [...pent, ...hex] };
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vDir;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvDir = position;");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vDir;\nuniform vec3 uFaces[32];")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        vec3 dir = normalize(vDir);
        float best = -1.0; float second = -1.0; int id = 0;
        for (int i = 0; i < 32; i++) {
          // Pentagon faces sit slightly further out than hexagon faces on the real solid.
          float d = dot(dir, uFaces[i]) * (i < 12 ? 0.9745 : 1.0);
          if (d > best) { second = best; best = d; id = i; } else if (d > second) { second = d; }
        }
        float seam = smoothstep(0.0, 0.014, best - second);
        vec3 panel = id < 12 ? vec3(0.045, 0.09, 0.07) : vec3(0.93, 0.94, 0.9);
        diffuseColor.rgb = mix(panel * 0.28, panel, seam);`,
      );
  };
  const m = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 32), mat);
  m.castShadow = true;
  return m;
}
