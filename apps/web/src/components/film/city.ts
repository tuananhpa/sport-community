import * as THREE from "three";
import { COURTS, courtSvg } from "@/lib/courts";
import type { SportId } from "@/lib/data";

export const NIGHT = "#0a1d17";
export const FOG = { near: 70, far: 330 };

type CourtSpot = { sport: SportId; x: number; z: number; nx: number; nz: number };
/** The sports around the pitch, packed tightly around the center so all 7 stay framed without clipping at screen corners. */
const AROUND: CourtSpot[] = [
  { sport: "pickleball", x: -16, z: 28, nx: 2, nz: 1 },
  { sport: "tennis", x: 42, z: -2, nx: 1, nz: 1 },
  { sport: "cau-long", x: -29, z: -34, nx: 2, nz: 2 },
  { sport: "bong-ro", x: 11, z: -34, nx: 1, nz: 1 },
  { sport: "bong-chuyen", x: 43, z: -32, nx: 1, nz: 1 },
  { sport: "bong-ban", x: 24, z: 27, nx: 4, nz: 3 },
];
/** Whatever is played in the middle leaves its block to football, nudged slightly so a 43x23 pitch never overlaps neighbours. */
export const courtSpots = (main: SportId): CourtSpot[] =>
  AROUND.map((c) => {
    if (c.sport !== main) return c;
    if (main === "tennis") return { sport: "bong-da", x: 44, z: -2, nx: 1, nz: 1 };
    if (main === "bong-chuyen") return { sport: "bong-da", x: 50, z: -34, nx: 1, nz: 1 };
    if (main === "pickleball") return { sport: "bong-da", x: -12, z: 31, nx: 1, nz: 1 };
    if (main === "bong-ban") return { sport: "bong-da", x: 28, z: 31, nx: 1, nz: 1 };
    return { sport: "bong-da", x: c.x, z: c.z - 2, nx: 1, nz: 1 };
  });

export const tile = (s: SportId) => ({ w: COURTS[s].len + 2 * COURTS[s].margin, d: COURTS[s].wid + 2 * COURTS[s].margin });

export async function courtTexture(sport: SportId, px: number) {
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(courtSvg(sport, px))}`;
  await img.decode();
  const { w, d } = tile(sport);
  const c = document.createElement("canvas");
  c.width = px;
  c.height = Math.round((px * d) / w);
  c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

const HASH = "float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}";
const FOG_GLSL = `float f=smoothstep(${FOG.near.toFixed(1)},${FOG.far.toFixed(1)},vDepth);`;

/** Streets, tube houses with lit windows, motorbikes, and the six courts. Shades itself, so pitch lights never touch it. */
export async function buildCity(main: SportId, centerW = 52, centerD = 32) {
  const spots = courtSpots(main);
  const group = new THREE.Group();
  const night = new THREE.Color(NIGHT);
  const time = { value: 0 };

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      uniforms: { uNight: { value: night } },
      vertexShader: "varying vec3 vW; varying float vDepth; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vec4 mv=viewMatrix*w; vDepth=-mv.z; gl_Position=projectionMatrix*mv; }",
      // Asphalt with lane marks and warm pools under the street lamps.
      fragmentShader: `uniform vec3 uNight; varying vec3 vW; varying float vDepth;
        void main(){
          float rz=abs(mod(vW.z+17.0,34.0)-17.0); float rx=abs(mod(vW.x+30.0,60.0)-30.0);
          float road=max(1.0-smoothstep(3.6,3.9,rz),1.0-smoothstep(3.6,3.9,rx));
          vec3 c=mix(vec3(0.022,0.05,0.04),vec3(0.05,0.075,0.07),road);
          vec2 a=vec2(mod(vW.x+7.5,15.0)-7.5,rz-3.4); vec2 b=vec2(mod(vW.z+7.5,15.0)-7.5,rx-3.4);
          c+=vec3(1.0,0.62,0.26)*0.2*(exp(-dot(a,a)*0.075)+exp(-dot(b,b)*0.075));
          float dash=step(0.5,fract(vW.x/5.0))*(1.0-smoothstep(0.08,0.2,rz));
          c+=vec3(0.16)*dash;
          ${FOG_GLSL}
          gl_FragColor=vec4(mix(c,uNight,f),1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  ground.position.y = -0.08;
  group.add(ground);

  const blocked = [
    { x: 0, z: 0, w: centerW + 6, d: centerD + 6 },
    ...spots.map((c) => ({ x: c.x, z: c.z, w: tile(c.sport).w * c.nx + 6, d: tile(c.sport).d * c.nz + 6 })),
  ];
  const rnd = mulberry(7);
  const lots: { x: number; z: number; w: number; d: number; h: number; s: number }[] = [];
  for (let row = -7; row <= 6; row++)
    for (const side of [-1, 1])
      for (let i = -44; i <= 44; i++) {
        const x = i * 5 + 2.5;
        const z = row * 34 + side * 6.6 + 17;
        if (Math.abs(((x + 1000) % 60) - 30) > 26.5) continue;
        const w = 4.5 + rnd() * 0.4;
        const d = 9.5 + rnd() * 3;
        if (blocked.some((b) => Math.abs(x - b.x) < (b.w + w) / 2 && Math.abs(z - b.z) < (b.d + d) / 2)) continue;
        if (rnd() < 0.05) continue;
        const front = z > 24 && z < 58 && x > -44 && x < 54;
        const near = Math.hypot(x, z) < 70 || (z > 20 && Math.abs(x) < 50);
        const h = front
          ? 3.2 * (1 + Math.floor(rnd() * 2))
          : 3.4 * (2 + Math.floor(rnd() * (near ? 4 : 5))) + (rnd() < 0.035 && !near ? 26 : 0);
        lots.push({ x, z, w, d, h, s: rnd() });
      }
  const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const seeds = new Float32Array(lots.length);
  const houses = new THREE.InstancedMesh(
    box,
    new THREE.ShaderMaterial({
      uniforms: { uNight: { value: night }, uTime: time },
      vertexShader: `attribute float aSeed; varying vec3 vW; varying vec3 vN; varying float vS; varying float vDepth; varying float vH;
        void main(){ vec4 w=modelMatrix*instanceMatrix*vec4(position,1.0); vW=w.xyz; vN=normal; vS=aSeed; vH=length(instanceMatrix[1].xyz);
        vec4 mv=viewMatrix*w; vDepth=-mv.z; gl_Position=projectionMatrix*mv; }`,
      fragmentShader: `uniform vec3 uNight; uniform float uTime; varying vec3 vW; varying vec3 vN; varying float vS; varying float vDepth; varying float vH; ${HASH}
        void main(){
          vec3 tint=mix(vec3(0.20,0.27,0.23),vec3(0.36,0.33,0.25),fract(vS*7.0));
          tint=mix(tint,vec3(0.15,0.25,0.27),step(0.72,fract(vS*13.0)));
          float light=vN.y>0.5?0.42:(abs(vN.z)>0.5?0.34:0.22);
          vec3 c=tint*light*(0.55+0.45*smoothstep(0.0,14.0,vW.y));
          if(vN.y<0.5){
            float along=abs(vN.z)>0.5?vW.x:vW.z;
            vec2 g=vec2(along/1.55,vW.y/3.4); vec2 id=floor(g); vec2 q=fract(g);
            float on=step(0.66,h1(id+floor(vS*91.0)));
            float px=clamp(fwidth(g.x)*1.5,0.02,0.5);
            float win=smoothstep(0.2-px,0.2+px,q.x)*smoothstep(0.8+px,0.8-px,q.x)*smoothstep(0.26,0.3,q.y)*smoothstep(0.76,0.72,q.y);
            vec3 lit=mix(vec3(1.0,0.72,0.38),vec3(0.82,0.93,0.95),step(0.7,h1(id*1.7+vS)));
            c=mix(c,mix(c*0.55,lit*(0.55+0.4*h1(id+3.0)),on),win);
            if(vW.y<3.0) c+=vec3(0.30,0.19,0.08)*(1.0-vW.y/3.0)*0.28;
          } else { c*=0.8+0.3*h1(floor(vW.xz*0.8)); }
          ${FOG_GLSL}
          gl_FragColor=vec4(mix(c,uNight,f),1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    lots.length,
  );
  const m = new THREE.Matrix4();
  lots.forEach((b, i) => {
    houses.setMatrixAt(i, m.makeScale(b.w, b.h, b.d).setPosition(b.x, 0, b.z));
    seeds[i] = b.s;
  });
  box.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
  houses.frustumCulled = false;
  group.add(houses);

  // Motorbikes: points that circle their street forever.
  const N = 620;
  const road = new Float32Array(N * 3);
  const info = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) {
    const alongX = rnd() < 0.72;
    const lane = rnd() < 0.5 ? -1 : 1;
    const r = Math.floor(rnd() * 14) - 7;
    const line = alongX ? r * 34 + lane * 1.7 : Math.round((rnd() - 0.5) * 7) * 60 + lane * 1.7;
    road.set([alongX ? 0 : line, 0.7, alongX ? line : 0], i * 3);
    info.set([rnd() * 440, (5 + rnd() * 6) * lane * (alongX ? 1 : -1)], i * 2);
  }
  const bikes = new THREE.BufferGeometry();
  bikes.setAttribute("position", new THREE.BufferAttribute(road, 3));
  bikes.setAttribute("aGo", new THREE.BufferAttribute(info, 2));
  const pts = new THREE.Points(
    bikes,
    new THREE.ShaderMaterial({
      uniforms: { uTime: time, uPx: { value: 1 } },
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec2 aGo; uniform float uTime; uniform float uPx; varying float vRed; varying float vA;
        void main(){ vec3 p=position; float s=mod(aGo.x+uTime*aGo.y,440.0)-220.0; bool ax=abs(position.x)<0.001; if(ax)p.x=s; else p.z=s;
        vec4 mv=viewMatrix*vec4(p,1.0); vec3 dir=ax?vec3(sign(aGo.y),0.0,0.0):vec3(0.0,0.0,sign(aGo.y));
        vRed=dot(dir,normalize(cameraPosition-p))>0.0?0.0:1.0; vA=1.0-smoothstep(120.0,300.0,-mv.z);
        bool pitch=abs(p.x)<30.0&&abs(p.z)<21.0; if(pitch)vA=0.0;
        gl_Position=projectionMatrix*mv; gl_PointSize=clamp(uPx*520.0/-mv.z,2.0,9.0); }`,
      fragmentShader: `varying float vRed; varying float vA; void main(){ float d=length(gl_PointCoord-0.5); float a=smoothstep(0.5,0.15,d)*vA; if(a<0.02)discard;
        gl_FragColor=vec4(mix(vec3(1.0,0.93,0.75),vec3(1.0,0.22,0.14),vRed),a); }`,
    }),
  );
  pts.frustumCulled = false;
  group.add(pts);

  await Promise.all(
    spots.map(async (c) => {
      const t = await courtTexture(c.sport, 512);
      t.repeat.set(c.nx, c.nz);
      const { w, d } = tile(c.sport);
      const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w * c.nx, d * c.nz).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t }));
      mesh.position.set(c.x, 0.05, c.z);
      group.add(mesh);
    }),
  );
  return { group, tick: (t: number, px: number) => { time.value = t; (pts.material as THREE.ShaderMaterial).uniforms.uPx.value = px; } };
}

function mulberry(a: number) {
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
