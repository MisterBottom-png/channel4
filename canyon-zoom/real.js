// The scanned things: cliffs, boulders, stones and bushes (data/real.json holds their shapes, real.webp, realN.webp and leaf.webp their skins).
// They are laid over the canyon's own rock: slabs of cliff on the walls, boulders and stones where the water meets them, bushes on the ledges near the way.
// Every round uses the same shapes. In the first they keep their own colours; in the others the round's own look goes over them (coat() in looks.js), with drifts of snow or sand at the foot of the walls.
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';
import { rests } from './rest.js';
const WATER = -2.6, rnd = i => { const x = Math.sin(i * 127.1 + 4.7) * 43758.5453; return x - Math.floor(x); };

// How the low sun and the sky light a surface in the first round, for the canyon's rock and the scans alike.
// The colours follow a photographed sunset: the light from near the sun is warm, the rest of the sky fills the shade with blue.
export const SUNLIT = `
vec3 sunlit(vec3 alb,vec3 N,vec3 n,vec3 V,float open,float bounce,float wet,float sh){
  float nl=dot(n,uSun),sun=max(nl,0.)*sh*smoothstep(-.12,.10,dot(N,uSun)),fw=.5+.5*dot(n,normalize(vec3(uSun.x,.12,uSun.z))),up=.5+.5*n.y;
  vec3 sky=mix(vec3(.44,.49,.70),vec3(1.22,.92,.70),fw*fw)*(.55+.45*up)+vec3(.14,.18,.28)*up;
  vec3 c=alb*(vec3(5.9,3.95,2.35)*sun+sky*open*(.62+.38*clamp(dot(n,N),0.,1.))*1.25+vec3(1.6,.98,.58)*bounce*2.+vec3(.046,.042,.044));
  vec3 h=normalize(uSun+V);float f=.04+.96*pow(1.-max(dot(n,V),0.),5.);
  c+=vec3(1.6,1.05,.62)*pow(max(dot(n,h),0.),mix(18.,90.,wet))*sh*max(nl,0.)*mix(.10,1.6,wet);
  return c+mix(vec3(.30,.36,.50),vec3(1.1,.86,.62),fw)*(min(f,.30)*.9+.035)*wet*open;}      // wet stone mirrors a little of the sky
`;

// w: the round. In the later rounds the scans rise out of the river with the canyon's own rock (GROW, see main.js)
const VS = `attribute vec4 iA,iB;attribute vec3 iC;uniform vec4 uBox;uniform vec3 uSlab;varying vec3 vP,vN;varying vec2 vUV;varying float vH,vS;uniform float uTime,uLeaf,uReach;
vec3 turn(vec3 v,vec4 q){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){vec3 q=position*uBox.w+uBox.xyz;
  if(uSlab.x>0.){vec2 e=vec2(q.x/uSlab.x,(q.y-uSlab.y)/uSlab.y);float k=max(length(e),max(abs(e.x),abs(e.y)));q.z-=uSlab.z*(smoothstep(.55,1.,k)*.55+pow(smoothstep(.72,1.05,k),2.)*1.6);}      // a slab is only a front: its edges are bent back into the wall
 vec3 w=iA.xyz+turn(q*iA.w,iB);vH=q.y;vS=iC.x;
  if(uLeaf>.5){float s=q.y*q.y*iA.w;w.xz+=vec2(sin(uTime*1.3+iA.x*3.+q.x*4.),cos(uTime*1.1+iA.z*2.+q.z*5.))*.035*s;}
  vP=w;vN=turn(normal,iB);vUV=uv;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`;
const FS = C => C + SUNLIT + `
uniform sampler2D tR,tRN,tD;uniform float uSoft;varying vec3 vP,vN;varying vec2 vUV;varying float vH,vS;
void main(){vec3 V=normalize(uCam-vP),N=normalize(vN),n=N;
  vec3 m=texture2D(tRN,vUV).xyz;float l=length(uCam-vP);
  { vec2 lean=m.xy*2.-1.;vec3 a=dFdx(vP),b=dFdy(vP);vec2 c=dFdx(vUV),d=dFdy(vUV);vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));n=normalize(T*k*lean.x+B*k*lean.y+N*sqrt(max(1.-dot(lean,lean),.05))); }
  vec3 alb=texture2D(tR,vUV).rgb;float g=dot(alb,vec3(.35,.5,.15));
  alb=mix(alb,g*vec3(1.78,.88,.50),.62)*vec3(1.12,.96,.86)*mix(.86,1.14,vS);                 // the red of this canyon
  alb*=mix(vec3(.90,.88,.88),vec3(1.10,1.04,1.),smoothstep(.3,.7,vn(vec2(vP.y*1.1+vP.x*.05,3.+vS*7.))));
  { float k=smoothstep(26.,4.,l);if(k>0.&&uLite<.5){vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;vec3 q=vP*.95;float d=dot(texture2D(tD,q.zy).rgb*w.x+texture2D(tD,q.xz).rgb*w.y+texture2D(tD,q.xy).rgb*w.z,vec3(.33))/.19,d2=dot(texture2D(tD,q.zy*3.7).rgb*w.x+texture2D(tD,q.xz*3.7).rgb*w.y+texture2D(tD,q.xy*3.7).rgb*w.z,vec3(.33))/.19;
    alb*=mix(1.,clamp(.35+.65*d,.4,1.6),k*.6)*mix(1.,clamp(.4+.6*d2,.45,1.55),smoothstep(12.,2.,l)*.6);} }      // the finest grain, which the scans are too coarse for
  float line=fbm(vP.xz*1.1)*.22,wet=1.-smoothstep(.02,.22+line,vP.y-(${WATER.toFixed(1)}));alb*=mix(1.,.45,wet);
  float sh=dot(N,uSun)<-.12?0.:shade(vP+N*.05);
  vec3 c=sunlit(alb,N,n,V,m.z*mix(.62,1.,smoothstep(-2.8,-1.4,vP.y)),.0,wet,sh);
  gl_FragColor=vec4(air(c,vP),1.);}`;
const LEAFFS = C => C + `
uniform sampler2D tL;varying vec3 vP,vN;varying vec2 vUV;varying float vH,vS;
void main(){vec4 t=texture2D(tL,vUV);float l=length(uCam-vP);if(t.a<mix(.45,.25,smoothstep(4.,16.,l)))discard;
  vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;float sh=shade(vP+vec3(0.,.04,0.)),nl=dot(N,uSun),fw=.5+.5*dot(N,normalize(vec3(uSun.x,.12,uSun.z))),in_=smoothstep(-.05,.45,vH);
  vec3 a=t.rgb*mix(vec3(.95,.92,.80),vec3(1.10,1.02,.78),vS);
  vec3 c=a*(vec3(5.0,3.4,2.0)*max(nl,0.)*sh+mix(vec3(.44,.49,.70),vec3(1.1,.86,.66),fw*fw)*mix(.45,1.05,in_));
  c+=a*vec3(1.05,1.15,.45)*vec3(3.6,2.6,1.4)*max(-nl,0.)*sh*.55;                               // light coming through the leaves
  gl_FragColor=vec4(air(c,vP),1.);}`;

export function read(a, light) {                         // the shapes, out of real.json, and light versions of the big ones, out of light.json
  const v = new DataView(a.buffer, a.byteOffset), n = v.getUint32(0, true), list = JSON.parse(new TextDecoder().decode(a.subarray(4, 4 + n))), at = 4 + n, kinds = {};
  for (const [j, q] of list.entries()) {
    const less = light.real[j], few = less && new Uint8Array(less[2] * 4); if (few) MeshoptDecoder.decodeGltfBuffer(few, less[2], 4, light.bin.subarray(less[0], less[0] + less[1]), 'TRIANGLES');
    const b = new Uint8Array(q.nv * 16), i = new Uint8Array(q.ni * 4); MeshoptDecoder.decodeGltfBuffer(b, q.nv, 16, a.subarray(at + q.v[0], at + q.v[0] + q.v[1]), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(i, q.ni, 4, a.subarray(at + q.i[0], at + q.i[0] + q.i[1]), 'TRIANGLES');
    const s = new THREE.InterleavedBuffer(new Uint16Array(b.buffer), 8), s8 = new THREE.InterleavedBuffer(new Int8Array(b.buffer), 16), base = q.kind === 'leaf' ? 0 : 0, mid = [q.size[0] / 2, base, q.size[2] / 2];
    (kinds[q.n] ||= []).push({ ...q, pos: new THREE.InterleavedBufferAttribute(s, 3, 0, false), nor: new THREE.InterleavedBufferAttribute(s8, 3, 8, true), uv: new THREE.InterleavedBufferAttribute(s, 2, 6, true), ix: new THREE.BufferAttribute(new Uint32Array(i.buffer), 1), thin: few && new THREE.BufferAttribute(new Uint32Array(few.buffer), 1), box: new THREE.Vector4(-mid[0], -mid[1], -mid[2], q.st) });
  } return kinds;
}

// bare: where along the river no rock may be laid. heaps: how many drifts. loose: how many stones lie about on the bottom. lip: how many stones and drifts break up the edge where the sea floor drops off. weeds: how many plants grow along the walls. trees: the flat pictures of bushes, of which the near ones are replaced
// L: the canyon of the round (its spots and how deep the river is). avoid: places to leave free, x, y, z and how far around. mid, high: where the way runs at s metres. Gives back what to draw and what throws a shadow
// Rounds after the first (w): their rock grows out of the river (GROW, see main.js) and changes as the new world spreads
const LATER = (vs, GROW) => vs.replace('void main(){', `#if WORLD>0
${GROW}
#endif
void main(){`).replace('vec3 w=iA.xyz+turn(q*iA.w,iB);', `vec3 k=1.+vec3(iC.yz,0.);
#if WORLD>0
  q*=k;
#endif
  vec3 w=iA.xyz+turn(q*iA.w,iB);
#if WORLD>0
  if(w.y>-2.6)w.y=-2.6+(w.y+2.6)*grow(-iA.z,.5);
#endif
`).replace('vN=turn(normal,iB)', 'vN=turn(normalize(normal/k),iB)');
const COATED = C => C + `
uniform sampler2D tR,tRN,tD;uniform float uSoft;varying vec3 vP,vN;varying vec2 vUV;varying float vH,vS;
void main(){float kk=spread(vP);vec3 V=normalize(uCam-vP),N=normalize(vN);grain(vP);
  if(uSoft>.5){if(N.y<0.)N=-N;gl_FragColor=vec4(airP(heap(vP,N,V,shade(vP+N*.05))+front(kk,vP),vP),1.);return;}      // a drift
  vec3 m=texture2D(tRN,vUV).xyz,n;float l=length(uCam-vP);
  { vec2 lean=m.xy*2.-1.;vec3 a=gX,b=gY;vec2 c=dFdx(vUV),d=dFdy(vUV);vec3 e=cross(b,N),f=cross(N,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));n=normalize(T*k*lean.x+B*k*lean.y+N*sqrt(max(1.-dot(lean,lean),.05))); }
  float g=dot(texture2D(tR,vUV).rgb,vec3(.35,.5,.15))/.133;
  { float k=smoothstep(26.,4.,l);if(k>0.&&uLite<.5){vec3 w=pow(abs(N),vec3(4.));w/=w.x+w.y+w.z;g*=mix(1.,clamp(.35+.65*dot(t3(tD,vP,.95,w),vec3(.33))/.19,.4,1.6),k*.6)*mix(1.,clamp(.4+.6*dot(t3(tD,vP,3.5,w),vec3(.33))/.19,.45,1.55),smoothstep(12.,2.,l)*.6);} }
  gGrit=g*mix(.86,1.14,vS);gLean=n-N;gScan=1.;
  gl_FragColor=vec4(airP(coat(vP,N,0.,m.z*mix(.62,1.,smoothstep(-2.8,-1.4,vP.y)),dot(N,uSun)<-.12?0.:shade(vP+N*.05))+front(kk,vP),vP),1.);}`;
const LEAVED = C => C + `
uniform sampler2D tL;varying vec3 vP,vN;varying vec2 vUV;varying float vH,vS;
void main(){float kk=spread(vP);vec4 t=texture2D(tL,vUV);float l=length(uCam-vP);if(t.a<mix(.45,.25,smoothstep(4.,16.,l)))discard;
  vec3 V=normalize(uCam-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;gl_FragColor=vec4(airP(leafy(vP,N,V,t.rgb*mix(.85,1.1,vS),smoothstep(-.05,.45,vH),shade(vP+vec3(0.,.04,0.)))+front(kk,vP),vP),1.);}`;
function drift() {                                       // a low heap, 2 wide and 1 high, thin at the edge
  const p = [], n = [], uv = [], ix = [], R = 9, A = 26, at = (r, a) => (1 - r * r) ** 2 * (1 + .22 * Math.sin(a * 2 + 1) * r + .16 * Math.sin(a * 3 + r * 4) * r);
  for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const r = j / R, a = i / A * 6.2832, e = .02, f = (x, z) => { const q = Math.min(1, Math.hypot(x, z)); return at(q, Math.atan2(z, x)); }, x = Math.cos(a) * r, z = Math.sin(a) * r, d = new THREE.Vector3(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize(); p.push(x, at(r, a), z); n.push(d.x, d.y, d.z); uv.push(r, i / A); }
  for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  return { n: 'drift', kind: 'drift', size: [2, 1, 2], ni: ix.length, pos: new THREE.Float32BufferAttribute(p, 3), nor: new THREE.Float32BufferAttribute(n, 3), uv: new THREE.Float32BufferAttribute(uv, 2), ix: new THREE.BufferAttribute(new Uint32Array(ix), 1), box: new THREE.Vector4(0, 0, 0, 1) };
}

export async function build({ kinds, L, mat, C, tex, center, height, phone, avoid = [], w: W = 0, GROW = '', floor = () => WATER, bare = () => false, heaps = 0, loose = 0, lip = 0, weeds = 0, arch = null, trees = null }) {
  const rest = rests(), put = {}, Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), add = (kind, k, x, y, z, s, q, c = rnd(x * 7 + z), sx = 0, sy = 0) => (put[kind + ':' + k] ||= []).push([x, y, z, s, q.x, q.y, q.z, q.w, c, sx, sy]); if (heaps) kinds = { ...kinds, drift: [drift()] };
  const turn = (a, tilt = 0, dir = 0) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(dir), 0, Math.sin(dir)), tilt).multiply(Q.setFromAxisAngle(Y, a)).clone();
  const wet = (x, z) => { const u = (x + 60) / 120, v = -z / 240; return u >= 0 && u < 1 && v >= 0 && v < 1 && L.deep[(v * 480 | 0) * 240 + (u * 240 | 0)] > 10; };
  const clear = (x, y, z, r) => { let d = 1e9; for (let s = -z - r - 1; s <= -z + r + 1; s += .75) d = Math.min(d, Math.hypot(x - center(s), y - height(s), -z - s)); return d - r; };      // how much room is left to the eye
  const sides = L.spots.side.filter(q => -q[2] > 5 && -q[2] < 122);
  // slabs of cliff on the walls: where the rock faces the river
  const slabs = [], S = { cliff2: [20.2, 7.2, .52], cliff1: [8.3, 5, .8] }; let id = 0;
  // the same spots, sorted into squares of 1.7 metres, so that only the ones close by have to be looked at. around: goes through all that may lie within r metres
  const SQ = 1.7, squares = new Map(), square = v => Math.floor(v / SQ); for (const p of sides) { const k = square(p[0]) * 4096 + square(p[2]), l = squares.get(k); l ? l.push(p) : squares.set(k, [p]); }
  const around = (x, z, r, hit) => { for (let i = square(x - r); i <= square(x + r); i++) for (let j = square(z - r); j <= square(z + r); j++) { const l = squares.get(i * 4096 + j); if (l) for (const p of l) if (hit(p)) return true; } return false; };
  for (const q of sides.map((q, i) => [q, rnd(i + 3)]).sort((a, b) => a[1] - b[1]).map(q => q[0])) {
    await rest(); const [x, y, z] = q, s = -z, side = Math.sign(x - center(s)); if (y < floor(s) + .8 || y > 15 || s > 112 || s < 8 || bare(s, y)) continue;
    const near = []; around(x, z, 3.4, p => { if (Math.abs(p[1] - y) < 2.2 && (p[0] - x) ** 2 + (p[2] - z) ** 2 < 11.56) near.push(p); }); if (near.length < 14) continue;
    let nx = 0, nz = 0, px = 0, py = 0, pz = 0; for (const p of near) { nx += p[3]; nz += p[4]; px += p[0]; py += p[1]; pz += p[2]; } const l = Math.hypot(nx, nz) / near.length; if (l < .55) continue; const m = Math.hypot(nx, nz); nx /= m; nz /= m; px /= near.length; pz /= near.length; if (nx * side > -.25) continue;
    const kind = rnd(++id) < .42 ? 'cliff2' : 'cliff1', [w, h, k0] = S[kind], k = k0 * (.75 + .5 * rnd(id + 40)); if (slabs.some(o => Math.hypot(o[0] - px, (o[1] - y) * 1.25, o[2] - pz) < (o[3] + w * k) * .36)) continue;
    let held = 0; for (const a of [-.36, 0, .36]) for (const b of [-.46, -.05, .33]) { const tx = px + nz * a * w * k, ty = Math.max(floor(s) + .7, y + b * h * k), tz = pz - nx * a * w * k; if (around(tx, tz, 1.25, p => { const dx = p[0] - tx, dy = p[1] - ty, dz = p[2] - tz, off = dx * nx + dz * nz; return dx * dx + dy * dy + dz * dz - off * off < .8 && Math.abs(off) < .85 && p[3] * nx + p[4] * nz > .25; })) held++; } if (held < 9 || avoid.some(o => Math.hypot(px - o[0], pz - o[2]) < o[3] + w * k * .45)) continue;      // solid wall behind all of it
    if (L.spots.down.filter(p => { const dx = p[0] - px, dz = p[2] - pz, dy = p[1] - y; return Math.abs(dx * nz - dz * nx) < .42 * w * k && dy > -.6 * h * k && dy < .35 * h * k && Math.abs(dx * nx + dz * nz) < 2.2; }).length > 3) continue;      // never over the roof of a cave: it would hang there like a plate
    const D = kinds[kind][0].size[2] * k, sink = .16 * D, X = px - nx * sink, Z = pz - nz * sink, a = Math.atan2(nx, nz) + (rnd(id + 9) - .5) * .22; if (clear(px + nx * D * .45, y, pz + nz * D * .45, .6) < .9) continue;
    slabs.push([px, y, pz, w * k]); add(kind, 0, X, y - h * k * .5, Z, k, turn(a, (rnd(id + 5) - .5) * .16, rnd(id + 6) * 6.28)); if (slabs.length > (phone ? 34 : 60)) break;
  }
  // boulders and stones along the water
  const B = ['boulder3', 'boulder4', 'boulder6', 'boulder2'], edge = []; let n = 0;
  for (let s = 4; s < 124; s += .55) for (const side of [-1, 1]) { const c = center(s); let x = c, k = 0; while (wet(x, -s) && k++ < 160) x += side * .25; if (k < 160 && k > 1) edge.push([x, -s, side, Math.abs(x - c)]); }
  await rest(); edge.forEach(([x, z, side, wide], i) => { const r = rnd(i * 3 + 1), WATER = floor(-z); if (W && bare(-z, WATER)) return;
    if (r < .20) { const kind = B[Math.floor(rnd(i + 70) * 3.4)], size = kinds[kind][0].size, want = (.45 + 1.5 * rnd(i + 11) ** 2) * Math.min(1.4, .55 + wide * .12), k = want / Math.max(size[0], size[2]) * 1.5, R = want * .75, X = x + side * R * (.55 - .5 * rnd(i + 5)), y = WATER - size[1] * k * (.28 + .22 * rnd(i + 8)); if (clear(X, y + size[1] * k * .6, z, R) > .55) add(kind, 0, X, y, z, k, turn(rnd(i) * 6.28, (rnd(i + 2) - .5) * .5, rnd(i + 4) * 6.28)); }
    const many = phone ? 3 : 7; for (let j = 0; j < many; j++) { const h = i * 11 + j, set = rnd(h) < .6 ? 'rocks1' : 'stones1', v = Math.floor(rnd(h + 1) * kinds[set].length), g = kinds[set][v], want = .07 + .30 * rnd(h + 2) ** 3, k = want / Math.max(...g.size), X = x + side * (.55 * rnd(h + 3) - .42), Z = z + (rnd(h + 4) - .5) * .9; add(set, v, X, WATER - g.size[1] * k * (.10 + .55 * rnd(h + 5)) , Z, k, turn(rnd(h + 6) * 6.28, (rnd(h + 7) - .5) * .7, rnd(h + 8) * 6.28)); } });
  // drifts along the foot of the walls, longer than they are wide
  for (let i = 0; i < heaps && edge.length; i++) { const [x, z, side, wide] = edge[Math.floor(rnd(i + 900) * edge.length)], R = (.5 + 1.5 * rnd(i + 901) ** 2) * Math.min(1, .4 + wide * .16), h = .16 + .26 * rnd(i + 902), a = Math.atan2(center(-z + 1.5) - center(-z - 1.5), 3), X = x + side * R * (.30 - .55 * rnd(i + 903)); if (bare(-z, floor(-z)) || clear(X, floor(-z) + h * R, z, R * .5) < .5) continue; add('drift', 0, X, floor(-z) - .03, z, R, turn(-a + (rnd(i + 904) - .5) * .5 + Math.PI / 2, 0, 0), rnd(i), .6 + 1.2 * rnd(i + 905), h - 1); }
  // a small arch over the way, given as a line of points: stones packed along it hide its few flat faces, and none of them hangs into the way
  if (arch) for (let i = 0, m = phone ? 34 : 64; i < m; i++) { const t = (i + rnd(i + 980) * .8) / m * (arch.length - 1), a = Math.min(arch.length - 2, Math.floor(t)), f = t - a, h = rnd(i + 981) * 6.28, o = .15 + .5 * rnd(i + 982), R = .5 + .5 * rnd(i + 983), at = v => arch[a][v] + (arch[a + 1][v] - arch[a][v]) * f, x = at(0), y = at(1) + Math.sin(h) * o + .12, z = at(2) + Math.cos(h) * o; if (clear(x, y, z, R) < .7) continue;
    const kind = B[Math.floor(rnd(i + 984) * 4)], size = kinds[kind][0].size, k = R * 2 / Math.max(...size); add(kind, 0, x, y - size[1] * k * .5, z, k, turn(rnd(i + 985) * 6.28, (rnd(i + 986) - .5) * .7, rnd(i + 987) * 6.28)); }
  for (let i = 0; i < lip; i++) {                          // in a few heaps: a big one with smaller ones and sand around it
    const h = i % 7, big = i % 9 < 1, sx = [-9.5, -5.2, 6.4, 10.5, 3.1, -13, 14.5][h], s = [117.5, 119, 118.4, 116.6, 119.6, 118, 118.6][h] + (rnd(i + 981) - .5) * (big ? 1 : 5), x = center(s) + sx + (rnd(i + 982) - .5) * (big ? .8 : 5.5), R = big ? .9 + .7 * rnd(i + 983) : .10 + .60 * rnd(i + 984) ** 2.2, kind = B[Math.floor(rnd(i + 985) * 3)], size = kinds[kind][0].size, k = R * 2 / Math.max(size[0], size[2]), y = floor(s) - size[1] * k * (.30 + .25 * rnd(i + 986));
    if (clear(x, y + size[1] * k, -s, R) < .6) continue; add(kind, 0, x, y, -s, k, turn(rnd(i + 987) * 6.28, (rnd(i + 988) - .5) * .7, rnd(i + 989) * 6.28)); if (big) add('drift', 0, x + (rnd(i + 990) - .5) * R * 2, floor(s - .3 * R) - .24 * R, -s + .3 * R, R * 1.7, turn(rnd(i) * 6.28, Math.atan((floor(s + 1) - floor(s - 1)) / 2)), rnd(i), .8, .34 - 1); }      // laid along the slope
  for (let i = 0; i < loose; i++) { const s = 6 + 112 * rnd(i + 950), x = center(s) + (rnd(i + 951) - .5) * 9, R = .10 + .62 * rnd(i + 952) ** 3; if (!wet(x, -s) || !wet(x + R, -s) || !wet(x - R, -s) || bare(s, 0)) continue; const kind = B[Math.floor(rnd(i + 953) * 3)], size = kinds[kind][0].size, k = R * 2 / Math.max(size[0], size[2]), y = floor(s) - size[1] * k * (.35 + .25 * rnd(i + 954)); if (clear(x, y + size[1] * k, -s, R) < .5) continue; add(kind, 0, x, y, -s, k, turn(rnd(i + 955) * 6.28, (rnd(i + 956) - .5) * .6, rnd(i + 957) * 6.28)); if (heaps && i % 2) add('drift', 0, x + .4 * R, floor(s) - .03, -s + .5 * R, R * 1.7, turn(rnd(i) * 6.28), rnd(i), .5, .22 - 1); }
  await rest(); { const at = L.spots.up.filter(q => -q[2] > 5 && -q[2] < 122 && q[3] > .6).concat(edge.map(([x, z, side]) => [x + side * .1, floor(-z), z, 1])); let had = 0; for (let i = 0; i < weeds * 14 && had < weeds; i++) { const [x, y, z] = at[Math.floor(rnd(i + 970) * at.length)], d = clear(x, y + .3, z, .4); if (d < .5 || d > 9) continue; const set = rnd(i + 971) < .6 ? 'wild_rooibos_bush' : 'searsia_lucida', v = Math.floor(rnd(i + 972) * kinds[set].length), g = kinds[set][v], k = (.30 + .55 * rnd(i + 973)) * Math.min(1, d * .5 + .3); add(set, v, x, y - .04, z, k, turn(rnd(i + 974) * 6.28, (rnd(i + 975) - .5) * .4, rnd(i) * 6.28)); had++; } }
  // the pictures of bushes close to the way make room for real ones
  await rest(); if (trees) { const P = trees.attributes.iP, had = []; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), s = P.getW(i); if (-z < 5 || -z > 122 || clear(x, y + s * .4, z, 0) > 9) continue; had.push([rnd(i + 2), i, x, y, z, s]); }
    had.sort((a, b) => a[0] - b[0]).forEach(([, i, x, y, z, s], j) => { P.setW(i, 0); if (j >= (phone ? 34 : 90)) return; const set = rnd(i + 5) < .5 ? 'wild_rooibos_bush' : 'searsia_lucida', v = Math.floor(rnd(i + 6) * kinds[set].length), g = kinds[set][v], k = Math.min(1.5, s * (.8 + .4 * rnd(i + 7)) / g.size[1]); if (clear(x, y + g.size[1] * k * .5, z, Math.max(...g.size) * k * .5) < .35) return; add(set, v, x, y - .05, z, k, turn(rnd(i + 8) * 6.28, (rnd(i + 9) - .5) * .25, rnd(i) * 6.28)); }); P.needsUpdate = true; }
  // bushes on the ledges close to the way
  await rest(); if (!W) { const taken = []; L.spots.up.forEach((q, i) => { const [x, y, z, ny] = q, s = -z; if (s < 6 || s > 110 || y < -2.1 || y > 7 || ny < .74 || rnd(i + 2) > .5) return; const d = clear(x, y + .4, z, .6); if (d < .7 || d > 11 || taken.some(t => Math.hypot(t[0] - x, t[1] - y, t[2] - z) < t[3] + .5)) return;
      const dry = rnd(i + 5) < .45, set = dry ? 'wild_rooibos_bush' : 'searsia_lucida', v = Math.floor(rnd(i + 6) * kinds[set].length), g = kinds[set][v], k = (.55 + .75 * rnd(i + 7)) * (dry ? 1.25 : 1); taken.push([x, y, z, Math.max(g.size[0], g.size[2]) * k * .55]); if (taken.length > (phone ? 30 : 64)) return; add(set, v, x, y - .05, z, k, turn(rnd(i + 8) * 6.28, (rnd(i + 9) - .5) * .25, rnd(i) * 6.28)); }); }
  // one drawing for each shape in each stretch of 24 metres, so that only what is in view gets drawn
  const out = [], u = v => ({ value: v });
  for (const key in put) { await rest(); const [name, v] = key.split(':'), g0 = kinds[name][v], leaf = g0.kind === 'leaf', heap = g0.kind === 'drift', cells = {}; for (const p of put[key]) (cells[Math.floor(-p[2] / 24)] ||= []).push(p);
    const m = mat(W ? LATER(VS, GROW) : VS, W ? (leaf ? LEAVED(C) : COATED(C)) : leaf ? LEAFFS(C) : FS(C), { uBox: u(g0.box), uLeaf: u(leaf ? 1 : 0), uSlab: u(/cliff/.test(name) ? new THREE.Vector3(g0.size[0] / 2, g0.size[1] / 2, Math.max(g0.size[2], 4)) : new THREE.Vector3()), uSoft: u(heap ? 1 : 0), tR: u(tex.real), tRN: u(tex.realN), tD: u(tex.grain), tL: u(tex.leaf) }, { side: leaf || heap ? THREE.DoubleSide : THREE.FrontSide });      // the backs of stones are never seen
    for (const c in cells) { const P = cells[c], g = new THREE.InstancedBufferGeometry(), A = new Float32Array(P.length * 4), R = new Float32Array(P.length * 4), X = new Float32Array(P.length * 3), box = new THREE.Box3(), t = new THREE.Vector3(), far = Math.hypot(...g0.size); P.forEach((p, i) => { A.set(p.slice(0, 4), i * 4); R.set(p.slice(4, 8), i * 4); X.set(p.slice(8, 11), i * 3); box.expandByPoint(t.set(p[0], p[1], p[2]).addScalar(far * p[3])); box.expandByPoint(t.set(p[0], p[1], p[2]).addScalar(-far * p[3])); });
      g.setAttribute('position', g0.pos); g.setAttribute('normal', g0.nor); g.setAttribute('uv', g0.uv); g.setIndex(g0.ix); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(R, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(X, 3)); g.instanceCount = P.length; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere());
      const o = new THREE.Mesh(g, m); o.userData = { on: [W], z: -c * 24, leaf, small: /stones|rocks1|drift/.test(name), n: P.length * g0.ni / 3 }; if (g0.thin) { const t = o.userData.thin = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) t.setAttribute(k, g.attributes[k]); t.setIndex(g0.thin); t.instanceCount = P.length; t.boundingSphere = g.boundingSphere; } out.push(o); } }
  const total = {}; for (const k in put) total[k.split(':')[0]] = (total[k.split(':')[0]] || 0) + put[k].length; if (location.hash === '#still') console.log('info real', W, JSON.stringify(total), Math.round(out.reduce((a, o) => a + o.userData.n, 0) / 1000) + 'k triangles in ' + out.length + ' drawings');
  return out;
}
export const CAST = { vs: VS, rock: 'void main(){gl_FragColor=vec4(1.);}', leaf: 'uniform sampler2D tL;varying vec2 vUV;void main(){if(texture2D(tL,vUV).a<.4)discard;gl_FragColor=vec4(1.);}' };
