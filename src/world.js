// Loads the baked house, and owns the shared surface shader, lamps, doors and lift.
import * as THREE from 'three';
import { Nav, Occ } from './nav.js';
import { LEVEL_Y, floorOf, roomAt } from './config.js';
export const SLOTS = 4;
export const U = { uOcc: { value: null }, uOccMin: { value: new THREE.Vector3() }, uOccSize: { value: new THREE.Vector3(1, 1, 1) }, uLP: { value: Array.from({ length: SLOTS }, () => new THREE.Vector3()) }, uTint: { value: null }, uNight: { value: 0 } };
const VOX = `
uniform highp sampler3D uOcc; uniform sampler2D uTint; uniform vec3 uOccMin, uOccSize, uLP[${SLOTS}]; uniform float uNight; varying vec3 vWP; varying vec4 vC, vM; varying float vSm; varying vec3 vNrm;
float occA(vec3 p){ vec3 u=(p-uOccMin)/uOccSize; return all(greaterThan(u,vec3(0)))&&all(lessThan(u,vec3(1)))?texture(uOcc,u).r:0.; }
float voxShadow(vec3 wn, vec3 lp){ vec3 a=vWP+wn*.27, d=lp-a; float l=length(d); d/=max(l,1e-3); float e=l-.45, t=.05+.24*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))), s=0.;
  for(int i=0;i<24;i++){ if(t>e||s>.95) break; s+=occA(a+d*t)*1.25; t+=.3; } return clamp(1.-s,0.,1.); }
float softAO(vec3 n){ return 1.-.36*clamp(occA(vWP+n*.42)*.5+occA(vWP+n*.75)*.35+occA(vWP+n*1.2)*.25,0.,1.); }
vec3 roomTint(vec3 p){ float f=p.y<-4.6?0.:p.y<-.4?1.:p.y<4.2?2.:3.; return texture2D(uTint,vec2((p.x+26.)/57.,(f+clamp((-p.z+20.)/30.,.001,.999))/4.)).rgb; }
float dots(vec2 q, float s, float r){ q/=s; q.x+=.5*mod(floor(q.y),2.); q=fract(q)-.5; float d=length(q), w=fwidth(d)+.01; return (1.-smoothstep(r-w,r+w,d))*clamp(1.5-w*6.,0.,1.); }
`;
// The house keeps its shapes, but gets toy colours: every room has its own soft colour, dotted wallpaper and honey wood.
export function patch(mat, { glass = false } = {}) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; attribute vec4 aN, aC, aM; varying vec4 vC, vM; varying float vSm; varying vec3 vNrm;').replace('#include <normal_vertex>', 'vNrm = transformedNormal;')
      .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = aN.w > .5 ? aN.xyz : vec3(0.,1.,0.); vSm = aN.w; vC = aC; vM = aM;').replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix*vec4(transformed,1.)).xyz;');
    let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + VOX)
      .replace('#include <normal_fragment_begin>', `float faceDirection = gl_FrontFacing ? 1. : -1.; vec3 nFlat = normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition)));
        vec3 normal = vSm > .5 ? normalize(vNrm) : nFlat; if (dot(normal, nFlat) < 0.) normal = -normal; vec3 nonPerturbedNormal = normal; vec3 wN = inverseTransformDirection(normal, viewMatrix);`)
      .replace('#include <color_fragment>', `{ vec3 wn = normalize(cross(dFdx(vWP), dFdy(vWP))); float kd=floor(vC.w*255.+.5); vec3 s=vC.rgb; float mx=max(s.r,max(s.g,s.b)), mn=min(s.r,min(s.g,s.b)), L=dot(s,vec3(.3,.59,.11)), sat=(mx-mn)/max(mx,.05);
          vec3 T=roomTint(vWP+wn*.12); vec3 c=mix(vec3(L),s,1.5); c=1.-(1.-clamp(c,0.,1.))*.66; vec3 plainC=T*(.62+.42*L);
          if(kd==1.) c=mix(vec3(.80,.55,.36),vec3(1.,.86,.66),clamp(L*1.35,0.,1.)); else if(kd==5.) c=mix(vec3(1.,.86,.62),vec3(1.,.95,.9),L); else if(kd==9.) c=vec3(.48,.80,.42)*(.7+.6*L); else if(kd!=8.) c=mix(plainC,c,smoothstep(.16,.5,sat)*.75);
          float up=abs(wn.y); float base=vWP.y<-4.6?-7.56:vWP.y<-.4?-3.963:vWP.y<4.2?.025:4.485, hh=vWP.y-base; vec2 q=abs(wn.x)>.5?vWP.zy:vWP.xy;
          if((kd==3.||kd==6.||kd==0.)&&up<.3&&hh>1.05) c=mix(c,vec3(1.),dots(q,.42,.13)*.5); if((kd==3.||kd==6.)&&up<.3){ c=mix(c,vec3(1.,.98,.95),(1.-smoothstep(.98,1.02,hh))*.55); c=mix(c,vec3(1.),smoothstep(.96,.98,hh)*(1.-smoothstep(1.05,1.07,hh))*.8); }
          if((kd==2.||kd==6.||kd==0.)&&up>.8&&hh<.1&&hh>-.1){ vec2 g=floor(vWP.xz/.7); c=mix(c,vec3(1.,.99,.96),mod(g.x+g.y,2.)*.5); } if(kd==4.&&up>.8) c=mix(c,vec3(1.),dots(vWP.xz,.24,.12)*.35);
          diffuseColor.rgb=pow(c,vec3(2.2)); ${glass ? 'diffuseColor.rgb=vec3(.72,.9,1.); diffuseColor.a=.2;' : ''} }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vM.x,.35,1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
      .replace('#include <lights_fragment_begin>', LIGHTS)
      .replace('#include <opaque_fragment>', `outgoingLight *= softAO(wN); outgoingLight += diffuseColor.rgb*vM.z*(.35+1.1*uNight);\n#include <opaque_fragment>`);
    sh.fragmentShader = f;
  };
  mat.customProgramCacheKey = () => `cute${glass}`; return mat;
}
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getPointLightInfo( pointLight, geometryPosition, directLight );', `getPointLightInfo( pointLight, geometryPosition, directLight );\n #if UNROLLED_LOOP_INDEX < ${SLOTS}\n if (directLight.visible) directLight.color = min(directLight.color, vec3(1.5)) * voxShadow(wN, uLP[UNROLLED_LOOP_INDEX]);\n #endif`);
export function tintTexture() { // one colour for each place on each floor
  const W = 456, H = 240, d = new Uint8Array(W * H * 4 * 4).fill(255), c = new THREE.Color(); for (let f = 0; f < 4; f++) for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const r = roomAt(-26 + (i + .5) / W * 57, LEVEL_Y[f] + .1, 20 - (j + .5) / H * 30); c.setStyle(r?.color || '#ffeedd', THREE.LinearSRGBColorSpace); const k = (i + W * (j + H * f)) * 4; d[k] = c.r * 255; d[k + 1] = c.g * 255; d[k + 2] = c.b * 255; }
  const t = new THREE.DataTexture(d, W, H * 4); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; return t;
}

export function occTexture(occ) { const t = new THREE.Data3DTexture(occ.d, occ.n[0], occ.n[1], occ.n[2]); t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; occ.tex = t; return t; }
export function useOcc(occ) { U.uOcc.value = occ.tex; U.uOccMin.value.set(...occ.min); U.uOccSize.value.set(...occ.n).multiplyScalar(occ.cell); }

export class House {
  async load(progress) {
    const meta = this.meta = await (await fetch('assets/house.json')).json(), r = await fetch('assets/house.bin.gz'), total = +r.headers.get('Content-Length'); let got = 0;
    const count = new TransformStream({ transform(c, k) { got += c.length; progress(got / total); k.enqueue(c); } });
    const ab = await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    const w = meta.walk; this.nav = new Nav(w, new Uint8Array(ab, w.counts, w.nx * w.nz), new Int16Array(ab, w.hs, w.n)); this.nav.setShaft(-3.3, 4.1, LEVEL_Y);
    this.occ = new Occ(meta.occ, new Uint8Array(ab, meta.occ.o, meta.occ.n[0] * meta.occ.n[1] * meta.occ.n[2])); occTexture(this.occ);
    U.uTint.value = tintTexture(); this.group = new THREE.Group(); this.mat = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide }), {}); this.glass = patch(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false }), { glass: true });
    const geo = c => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ab, c.p, c.nv * 3), 3)); g.setAttribute('aN', new THREE.BufferAttribute(new Int8Array(ab, c.n, c.nv * 4), 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(new Uint8Array(ab, c.c, c.nv * 4), 4, true)); g.setAttribute('aM', new THREE.BufferAttribute(new Uint8Array(ab, c.m, c.nv * 4), 4, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ab, c.i, c.ni), 1)); g.boundingBox = new THREE.Box3(new THREE.Vector3(...c.box.slice(0, 3)), new THREE.Vector3(...c.box.slice(3))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere()); return g; };
    this.chunks = meta.chunks.map(c => { const m = new THREE.Mesh(geo(c), c.glass ? this.glass : this.mat); m.castShadow = !c.glass; m.receiveShadow = true; m.matrixAutoUpdate = false; m.userData = c; this.group.add(m); return m; });
    // movable parts
    this.doors = new Map(); this.boxes = new Map(); this.car = new THREE.Group(); this.group.add(this.car); this.carDoors = []; this.movers = [];
    for (const o of meta.movers) {
      const m = new THREE.Mesh(geo(o), o.glass ? this.glass : this.mat); m.castShadow = !o.glass; m.receiveShadow = true; const g = new THREE.Group(); g.add(m); m.userData = o; const pv = o.pivot && !(o.offset) ? o.pivot : null; if (pv) { g.position.set(...pv); m.position.set(-pv[0], -pv[1], -pv[2]); }
      const part = { g, m, o, pv }; if (o.type === 'car') { this.car.add(g); if (o.carDoor && o.offset) this.carDoors.push(part); continue; } this.group.add(g); this.movers.push(part);
      const map = o.type === 'door' ? this.doors : this.boxes; let d = map.get(o.id); if (!d) map.set(o.id, d = { id: o.id, name: (o.en || '').startsWith('Lift') ? '电梯门' : o.zh || o.en, parts: [], t: 0, target: 0, box: new THREE.Box3(), storedOpen: o.open, lift: o.id.startsWith('lift-door') ? +o.id.slice(-1) : -1 }); d.parts.push(part); d.box.union(m.geometry.boundingBox);
    }
    for (const d of [...this.doors.values(), ...this.boxes.values()]) { d.center = d.box.getCenter(new THREE.Vector3()); }
    for (const d of this.doors.values()) this.setupDoor(d);
    for (const d of this.boxes.values()) d.open = false;
    { // pink bars across the foot of the garden stairs: no way out through the garage
      const iron = new THREE.MeshStandardMaterial({ color: 0xff9ec4, roughness: .5 }), bar = (w, h, x, y) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, .035), iron); q.position.set(x, y, 5.98); q.castShadow = true; gate.add(q); }, gate = this.gate = new THREE.Group(); for (let x = 17.15; x < 19.3; x += .14) bar(.03, 3.2, x, -2.4); for (const y of [-3.75, -2.7, -1.65]) bar(2.2, .06, 18.2, y); this.group.add(gate); }
    this.carFloor = 2; this.carY = LEVEL_Y[2]; this.car.userData.base = LEVEL_Y[2];
    return this;
  }
  // t=0 is the stored pose, t=1 the moved pose
  apply(part, t) { const o = part.o; if (o.offset) part.g.position.set(o.offset[0] * t, o.offset[1] * t, o.offset[2] * t); else if (part.pv) { const a = o.angle * t; if (o.axis === 'y') part.g.rotation.z = -a; else if (o.axis === 'x') part.g.rotation.x = a; else part.g.rotation.y = a; } }
  setupDoor(d) {
    d.closedT = d.storedOpen ? 1 : 0; d.openT = 1 - d.closedT; const box = new THREE.Box3();
    for (const p of d.parts) { this.apply(p, d.closedT); p.g.updateMatrixWorld(true); box.union(p.m.geometry.boundingBox.clone().applyMatrix4(p.m.matrixWorld)); }
    const b = d.blocker = { x0: box.min.x, x1: box.max.x, y0: box.min.y, y1: box.max.y, z0: box.min.z, z1: box.max.z, on: false, door: d }; for (const [p, q] of [['x0', 'x1'], ['z0', 'z1']]) if (b[q] - b[p] > .4) { b[p] += .06; b[q] -= .06; }
    d.shut = d.id === 'piano-lounge'; /* the ground floor has one way out: the front door */ this.nav.blockers.push(b); d.center = box.getCenter(new THREE.Vector3()); d.floor = floorOf(box.min.y + .1); this.setDoor(d, false, true);
  }
  setDoor(d, open, now) { d.open = open; d.target = open ? d.openT : d.closedT; if (now) { d.t = d.target; for (const p of d.parts) this.apply(p, d.t); } d.blocker.on = !open; }
  setBox(d, open) { d.open = open; d.target = open ? 1 : 0; }
  update(dt, eye, dark) {
    for (const map of [this.doors, this.boxes]) for (const d of map.values()) if (d.t !== d.target) { const s = dt * (d.speed || (map === this.boxes ? 2.2 : 1.15)); d.t = d.t < d.target ? Math.min(d.target, d.t + s) : Math.max(d.target, d.t - s); const e = d.t * d.t * (3 - 2 * d.t); for (const p of d.parts) this.apply(p, e); }
    const f = floorOf(eye.y - 1.2), below = eye.y < 1.0, stair = eye.x > 13 && eye.z > 5.5;
    for (const m of this.chunks) { const c = m.userData, b = c.box; let v = c.floor <= 1 ? (f <= 1 ? Math.abs(c.floor - f) <= 1 : stair && f === 2) : f >= 2 || (below && stair); if (v) { const dx = Math.max(b[0] - eye.x, 0, eye.x - b[3]), dz = Math.max(b[2] - eye.z, 0, eye.z - b[5]), D = Math.hypot(dx, dz); v = D < (c.detail ? 9 : 34); m.castShadow = !c.glass && !c.detail && D < 15; } m.visible = v; }
    for (const p of this.movers) { const b = p.o.box; p.g.visible = Math.hypot((b[0] + b[3]) / 2 - eye.x, (b[2] + b[5]) / 2 - eye.z) < (p.o.type === 'box' ? 11 : 24) && Math.abs(b[1] - eye.y) < 6; }
    this.car.position.y = this.carY - LEVEL_Y[2]; this.car.visible = Math.abs(eye.x + 3.3) < 16 && Math.abs(this.carY - eye.y) < 6;
  }
  setCarDoors(t) { for (const p of this.carDoors) this.apply(p, t); }
}
// A few light slots follow the nearest lamps. Lamps fade, so slots never pop.
export class Lamps {
  constructor(scene) { this.slots = Array.from({ length: SLOTS }, () => { const l = new THREE.PointLight(0xffd9a8, 0, 9, 1.6); scene.add(l); return { l, lamp: null, k: 0 }; }); this.list = []; this.tick = 0; }
  use(list) { this.list = list; for (const s of this.slots) { s.lamp = null; s.k = 0; } }
  update(dt, eye, power) {
    if ((this.tick -= dt) <= 0) { this.tick = .25; const c = []; for (const l of this.list) { const dy = Math.abs(l.p[1] - eye.y), d = Math.hypot(l.p[0] - eye.x, l.p[2] - eye.z); if (d < 15 && dy < 4) c.push([d + dy, l]); } c.sort((a, b) => a[0] - b[0]); const want = new Set(c.slice(0, SLOTS).map(q => q[1])); for (const s of this.slots) if (s.lamp && want.has(s.lamp)) { want.delete(s.lamp); s.out = false; } else s.out = true; for (const l of want) { const s = this.slots.find(q => q.out && q.k <= .01); if (s) { s.lamp = l; s.out = false; } } }
    this.slots.forEach((s, i) => { s.k = Math.max(0, Math.min(1, s.k + (s.out ? -dt * 3 : dt * 2))); const l = s.lamp; if (!l) { s.l.intensity = 0; return; } s.l.position.set(...l.p); s.l.color.set(l.color); s.l.intensity = power * s.k; U.uLP.value[i].set(...l.p); });
  }
}
