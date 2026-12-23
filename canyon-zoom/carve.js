// The wood. The picture is a block of layered wood, and you cut your way through it.
// How deep every spot has been cut is kept in a small map (N x N, the picture is 1600 x 1600 points):
//   red: depth, 1 or more is a hole. green: how far from the hole, filled in when it opens. blue: a piece that is falling out
// The shaders of the picture read it (WOOD). This file also moves the shavings, which come alive once you are through.
import * as THREE from 'three';
import { G } from './link.js';
import { soften } from './end.js';

const N = 256, RIM = .872, KNIFE = .088, ENOUGH = .055; export { ENOUGH, G };     // RIM: the wooden ring around the picture can't be cut. KNIFE: how wide the knife is. ENOUGH: how much of the picture has to be gone. All measured in picture halves
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };

// ---- what the cut looks like. I: the spot in the picture, S: how far away this sheet stands ----
export const WOODV = `uniform vec4 uCut;uniform mat4 uDrop;
vec3 dropped(vec3 q){if(uCut.w<.5)return q;return (uDrop*vec4(q*(3.1/-q.z)*pow(-q.z/3.1,.02),1.)).xyz;}      // the piece that falls out is one flat board
`;
export const WOOD = `
uniform sampler2D tCut;uniform vec4 uCut;               // uCut: how far the hole has torn open, is there anything to cut, is the world behind ready, 1 while drawing the falling piece
vec3 unf2(vec3 y){y=clamp(y,0.,.985);vec3 A=2.51-y*2.43,B=.03-y*.59,C=-y*.14;return (-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A);}
bool cutHere(vec2 I){if(uCut.y<.5||uCut.z<=0.)return false;if(uCut.x>0.)return true;vec4 m=texture2D(tCut,I/1600.);return m.r>.5||m.b>0.;}
float gWood=1.;                                          // how much of the wood is still here
void wood(inout vec3 c,inout float a,vec3 al,vec2 I,float S,float round_){      // al: the same spot, alive
  if(uCut.y<.5)return;vec2 q=I/1600.;vec4 m=texture2D(tCut,q);float fr=fwidth(m.r)+.12*min(fwidth(I.y)+fwidth(I.x),3.)*.4;if(uCut.w>.5?m.b<.5:m.b>.5){if(uCut.w>.5)a=0.;else{c=al;gWood=0.;}return;}
  const float e=1.3/256.;float hx=texture2D(tCut,q+vec2(e,0.)).r-texture2D(tCut,q-vec2(e,0.)).r,hy=texture2D(tCut,q+vec2(0.,e)).r-texture2D(tCut,q-vec2(0.,e)).r;
  if(m.r<.002&&uCut.x<=0.)return;
  float bend=vn(I*vec2(.004,.012))*46.,ga=vn(vec2(I.x*.010,(I.y+bend)*.17)),gb=vn(vec2((I.x+bend)*.17,I.y*.010)),fa=vn(vec2(I.x*.045,(I.y+bend)*.85)),fb=vn(vec2((I.x+bend)*.85,I.y*.045));      // the grain of a sheet, and of the sheet below it, which lies the other way
  float torn=(ga-.5)*.13+(fa-.5)*.10,h=m.r+torn*smoothstep(.03,.4,m.r),g=dot(c,vec3(.3,.55,.15)),n=vn(I*vec2(.0075,.013))*.62+vn((I+vec2(0.,bend*.6))*vec2(.016,.060))*.28+fa*.10;
  float wide=uCut.x>0.?m.g*2.4-uCut.x*2.95+(n-.5)*.30+.10:9.;      // once you are through, the wood turns by itself, from the hole outward
  float k=min((1.-h)*.30,wide),px=(uCut.x>0.?.010:fr*.30)+1e-4,wd=smoothstep(0.,px*1.5,k);if(uCut.w>.5){a*=wd;if(a<.004)return;}else if(wd<.004){c=al;gWood=0.;return;}
  float H=max(h,uCut.x>0.?1.-clamp(wide*9.,0.,1.):0.),skin=smoothstep(.050,.085,H);
  if(skin>0.){
    float ply=H*6.5,i=floor(ply),f=fract(ply),odd=mod(i,2.),w=fr*6.5+.02,gr=mix(ga,gb,odd),fi=mix(fa,fb,odd);
    vec3 col=mix(vec3(.86,.66,.42),vec3(.66,.45,.26),odd)*(.72+.34*gr+.22*fi)*(1.+.10*(hash(vec2(i,3.))-.5));col=pow(col,vec3(1.55))*1.22;col*=1.-.55*smoothstep(.10+w,.02,f)*smoothstep(1.2,.3,w);      // sheet upon sheet, with a dark line of glue between
    vec3 nn=normalize(vec3(hx*8.+(fi-.5)*.35*odd,-hy*8.+(fi-.5)*.35*(1.-odd),1.));float d=max(dot(nn,normalize(vec3(-.55,.62,.56))),0.),s=pow(max(dot(nn,normalize(vec3(-.32,.40,.86))),0.),26.);
    float dark=0.;for(float j=1.;j<5.;j++)dark=max(dark,min(h,1.)-texture2D(tCut,q+vec2(-.0105,-.0125)*j*.55).r-j*.085);      // the edge of the groove throws a shadow into it
    col*=(.26+.92*d)*(1.-.30*smoothstep(.1,1.,H))*mix(vec3(1.),vec3(.46,.36,.29),smoothstep(0.,.28,dark));col+=vec3(1.,.86,.62)*s*.10;c=mix(c,unf2(col),skin);
  }else c*=1.-.45*smoothstep(0.,.05,H);                    // a bruised edge where the knife went in
  // where the wood is thin, the world behind it shines through, each in its own way
  float x=exp(-k*26.),y=exp(-k*90.),on=smoothstep(.55,.95,H)*uCut.z;
  if(round_<.5)c+=(vec3(2.4,.95,.20)*x*.42+vec3(3.,1.7,.6)*y*.7)*on;
  else if(round_<1.5){float r=smoothstep(.15,.7,x+.35*(vn(I*.09)-.5));c=mix(c,vec3(.52,.72,.86)*(.45+.8*fa),r*.85*on)+vec3(.5,.9,1.2)*y*.6*on;}
  else if(round_<2.5)c=mix(c,c*vec3(.22,.55,.62),clamp(x*1.3,0.,.85)*on)+vec3(.10,.65,.75)*(x*.22+y*.6)*on;
  else if(round_<3.5){float r=smoothstep(.10,.55,x+.3*(vn(I*.12)-.5));c=mix(c,vec3(.014,.009,.007),r*on)+vec3(5.,1.25,.14)*y*(.35+1.1*vn(I*.07+vec2(0.,uTime*.8)))*on;}
  else c=mix(c,c*.35,x*on)+mix(vec3(.3,1.3,2.),vec3(1.9,.25,1.5),step(.5,fract(floor(H*6.5)*.5)))*y*1.5*on;
  if(uCut.w<.5){c=mix(al,c,wd);gWood=wd;}
}`;
// ---- shavings ----
// One strip of 14 squares does it all: rolled up it is a shaving; unrolled it is a bird, a fish, a snowflake, a spark or a light
const chipVS = `attribute vec4 iA,iB,iC,iD;uniform float uPart,uTime;varying vec3 vN,vC,vP;varying vec2 vT;varying float vM;
mat3 turn(vec3 a,float t){float c=cos(t),s=sin(t),k=1.-c;return mat3(a.x*a.x*k+c,a.x*a.y*k+a.z*s,a.x*a.z*k-a.y*s,a.x*a.y*k-a.z*s,a.y*a.y*k+c,a.y*a.z*k+a.x*s,a.x*a.z*k+a.y*s,a.y*a.z*k-a.x*s,a.z*a.z*k+c);}
void main(){
  float m=iB.w,t=position.x,y=position.y,z=iA.w;vT=vec2(t,y);vM=m;vC=iD.rgb;
  if(z<=0.||(uPart<.5)!=(m<=0.)){gl_Position=vec4(2.,2.,2.,1.);return;}
  float roll=iC.y,a=t*roll+.001,R=1./max(roll,.05)*(1.-.45*t*smoothstep(2.,7.,roll));vec3 q=vec3(sin(a)*R,(1.-cos(a))*R,y*(.17+.10*sin(iC.x*40.))*(1.-.35*t*t)),n=vec3(-sin(a),cos(a),0.);
  mat3 T=turn(normalize(vec3(sin(iC.x*91.),cos(iC.x*57.),sin(iC.x*33.)+.01)),iC.z);q=T*(q-vec3(.12,.1,0.));n=T*n;vec3 c=iA.xyz;
  if(m>0.){                                               // alive: it looks where it is going
    vec3 f=normalize(iB.xyz+vec3(0.,0.,-1e-4)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f),p,o;vec3 cr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),cu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
#if WORLD==0
    float x=t*2.-1.,b=abs(x),fl=sin(uTime*(8.+3.*iC.x)+iC.x*40.)*smoothstep(-.6,.3,sin(uTime*.9+iC.x*17.)),up=b*(.18+.62*fl)-b*b*.30*fl;p=r*x*1.15+u*up+f*(y*(.30*(1.-b)+.05)-.26*b*b);o=normalize(u-r*sign(x)*(.2+.6*fl));
#elif WORLD==2
    float w=sin(uTime*(7.+4.*iC.x)-t*4.5+iC.x*40.)*.16*t*t,h=(sin(min(t*1.22,1.)*3.1416)*.27+smoothstep(.80,1.,t)*.22)*y;p=f*(.5-t)*1.3+u*h+r*w;o=normalize(r+f*cos(uTime*8.-t*4.5)*.3*t);
#else
    p=cr*(t-.5)*.62+cu*y*.31;o=-f;
#endif
    q=mix(q,p,m);n=normalize(mix(n,o,m)+1e-4);
  }
  vN=n;vP=c+q*z;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const chipFS = C => C + `varying vec3 vN,vC,vP;varying vec2 vT;varying float vM;void main(){
  vec3 n=normalize(gl_FrontFacing?vN:-vN);float fi=vn(vec2(vT.x*5.,vT.y*9.+vC.r*40.)),d=.42+.70*max(dot(n,normalize(vec3(-.5,.7,.5))),0.);vec3 c=(gl_FrontFacing?vec3(.92,.56,.24):mix(vC,vec3(.80,.45,.17),.35))*(.75+.45*fi)*d*1.25;
  if(vM>0.){vec3 V=normalize(vP-uCam);float r=length(vec2(vT.x*2.-1.,vT.y));
#if WORLD==0
    c=mix(c,vec3(.050,.030,.028)+vec3(1.5,.62,.20)*pow(max(dot(V,uSun),0.),6.)*.55+c*.12,vM);c=air(c,vP);
#elif WORLD==1
    float a=atan(vT.y,vT.x*2.-1.),s=1.-smoothstep(.30,1.,r*(1.15-.42*abs(cos(a*3.))));if(s<.12*vM)discard;c=mix(c,vec3(.95,1.02,1.12)*(.55+.6*s),vM);c=airP(c,vP);
#elif WORLD==2
    float b=smoothstep(.1,.9,vT.y*.5+.5);c=mix(c,mix(vec3(.85,.88,.80),vC*vec3(.35,.95,1.1),b)*(.35+.6*d)*(1.-.75*smoothstep(.07,.03,length(vec2(vT.x-.13,vT.y*.25-.03)))),vM);c=airP(c,vP);
#elif WORLD==3
    float s=exp(-r*r*5.);if(s<.10*vM)discard;c=mix(c,vec3(5.,1.35,.18)*s*1.3,vM);
#else
    float s=exp(-r*r*5.);if(s<.10*vM)discard;c=mix(c,(vC.r>.5?vec3(2.6,.35,1.9):vC.b>.35?vec3(.35,1.7,2.8):vec3(2.5,1.9,.7))*s*1.3,vM);
#endif
    gl_FragColor=vec4(c,1.);return;}
  vec3 y=min(c,vec3(.98)),A=2.51-y*2.43,B=.03-y*.59,D=-y*.14;gl_FragColor=vec4((-B+sqrt(max(B*B-4.*A*D,0.)))/(2.*A),1.);}`;

export function build({ mat, U, COMMON, HALF, calm, phone, sound }) {
  const depth = new Float32Array(N * N), far = new Float32Array(N * N), loose = new Uint8Array(N * N), half = new Uint16Array(N * N * 4), to = THREE.DataUtils.toHalfFloat, inside = new Uint8Array(N * N);
  let all = 0; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = (x + .5) / N * 2 - 1, b = (y + .5) / N * 2 - 1; if (a * a + b * b < RIM * RIM) { inside[y * N + x] = 1; all++; } }
  const tex = new THREE.DataTexture(half, N, N, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  U.tCut.value = tex;
  let dirty = false, holes = 0, thin = 0, last = null, blade = null, quietFor = 0, trail = 0, speed = 0, drop = null, worked = 0;
  const upload = () => { for (let i = 0, j = 0; i < N * N; i++, j += 4) { half[j] = to(depth[i]); half[j + 1] = to(far[i]); half[j + 2] = loose[i] ? 15360 : 0; } tex.needsUpdate = true; dirty = false; };
  const box = [9, 9, -9, -9], reach = (i, j) => { const x = i / N * 2 - 1, y = j / N * 2 - 1; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x); box[3] = Math.max(box[3], y); };      // box: the part of the picture that has holes in it
  function reset() { box.splice(0, 4, 9, 9, -9, -9); for (const c of chips) c.on = false; depth.fill(0); far.fill(0); loose.fill(0); holes = thin = worked = 0; last = blade = drop = null; auto.u = auto.want = 0; through = false; me.awake = false; upload(); }

  // ---- shavings ----
  const M = phone ? 110 : 190, A = new Float32Array(M * 4), B = new Float32Array(M * 4), C = new Float32Array(M * 4), D = new Float32Array(M * 4), chips = Array.from({ length: M }, () => ({ z: 0, x: 0, y: 0, d: 0, vx: 0, vy: 0, vz: 0, age: 0, spin: 0, m: 0, on: false }));
  const g = new THREE.InstancedBufferGeometry(), v = [], ix = []; for (let i = 0; i <= 14; i++) v.push(i / 14, -1, 0, i / 14, 1, 0); for (let i = 0; i < 14; i++) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); [['iA', A], ['iB', B], ['iC', C], ['iD', D]].forEach(([n, a]) => { const t = new THREE.InstancedBufferAttribute(a, 4); t.usage = THREE.DynamicDrawUsage; g.setAttribute(n, t); }); g.instanceCount = M;
  const part = k => { const o = new THREE.Mesh(g, mat(chipVS, chipFS(COMMON), { uPart: { value: k } }, { side: THREE.DoubleSide })); o.frustumCulled = false; return o; };
  const front = new THREE.Scene(), chipsHere = part(0), alive = part(1); front.add(chipsHere); alive.userData.z = 50;
  const PAINTS = [[[.78, .36, .14], [.86, .52, .22], [.40, .17, .10], [.22, .34, .42], [.62, .25, .12], [.90, .66, .36]], [[.62, .78, .92], [.30, .55, .80], [.86, .92, .97], [.10, .28, .48]], [[.10, .55, .60], [.30, .72, .70], [.90, .38, .30], [.86, .78, .55]], [[.90, .32, .06], [.98, .62, .12], [.20, .08, .05], [.42, .16, .08]], [[.40, .14, .50], [.10, .62, .80], [.20, .14, .34], [.85, .25, .62]]]; let next = 0;
  function chip(x, y, big, vx, vy) {                       // x, y in the picture
    const i = next; next = (next + 1) % M; const c = chips[i], d = 2.9; Object.assign(c, { on: true, x: x * HALF * d, y: -y * HALF * d, d: -d, vx, vy, vz: 0, z: big, age: 0, m: 0, spin: (Math.random() - .5) * 7, held: false }); const PAINT = PAINTS[world], q = PAINT[Math.random() * PAINT.length | 0];
    C[i * 4] = Math.random(); C[i * 4 + 1] = 2.2 + Math.random() * 5; C[i * 4 + 2] = Math.random() * 6; for (let k = 0; k < 3; k++) D[i * 4 + k] = q[k] * (.8 + .4 * Math.random()); return i;
  }

  // ---- the knife ----
  function stamp(x, y, r, a, most = 1.3) {                 // press the knife in at one spot
    const cx = (x + 1) / 2 * N - .5, cy = (y + 1) / 2 * N - .5, R = r / 2 * N, x0 = Math.max(0, Math.ceil(cx - R)), x1 = Math.min(N - 1, Math.floor(cx + R)), y0 = Math.max(0, Math.ceil(cy - R)), y1 = Math.min(N - 1, Math.floor(cy + R)); let out = 0;
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const k = j * N + i; if (!inside[k] || loose[k] || guide && !guide[k]) continue; const q = ((i - cx) ** 2 + (j - cy) ** 2) / (R * R); if (q >= 1) continue; const h = depth[k]; if (h >= most) continue; const w = 1 - q, n = Math.min(most, h + a * w * (.35 + .65 * w)); depth[k] = n; if (h < 1) out += n - h; if (h < 1 && n >= 1) { holes++; reach(i, j); } }
    if (out) { dirty = true; worked += out; } return out;
  }
  function cut(x, y, r = KNIFE, a = .125, most) {           // move the knife here
    if (!last) { last = [x, y]; stamp(x, y, r, a, most); return; }
    const dx = x - last[0], dy = y - last[1], len = Math.hypot(dx, dy), step = r * .2; if (len < step) return; const n = Math.min(400, Math.floor(len / step)), ux = dx / len, uy = dy / len; let out = 0;
    for (let i = 1; i <= n; i++) out += stamp(last[0] + ux * step * i, last[1] + uy * step * i, r, a, most); const go = step * n; last = [last[0] + ux * go, last[1] + uy * go]; speed = Math.max(speed, clamp(out / (n * 9)) * clamp(go * 14)); quietFor = 0;
    if (out < n * .6) { let_go(ux, uy); return; }
    // a shaving grows in front of the knife, rolls up, and springs off
    trail += go; if (blade === null || !chips[blade].held) { blade = chip(last[0], last[1], .02, 0, 0); chips[blade].held = true; trail = 0; }
    const c = chips[blade], d = 2.9; c.x = (last[0] + ux * r * .6) * HALF * d; c.y = -(last[1] + uy * r * .6) * HALF * d + .03; c.z = .06 + Math.min(.26, trail * .80); C[blade * 4 + 1] = 1.5 + trail * 16; C[blade * 4 + 2] += go * 9;
    if (trail > .24 + .2 * C[blade * 4]) let_go(ux, uy);
    if (Math.random() < go * 13) chip(last[0] + (Math.random() - .5) * r, last[1] + (Math.random() - .5) * r, .018 + .03 * Math.random(), ux * .5 + (Math.random() - .5) * .9, -uy * .5 + .4 + Math.random() * .6);
  }
  function let_go(ux = 0, uy = 0) { if (blade === null) return; const c = chips[blade]; if (c.held) { c.held = false; c.age = 0; c.vx = ux * .55 + (Math.random() - .5) * .5; c.vy = -uy * .55 + .7 + Math.random() * .5; c.vz = .5; } blade = null; }
  function up() {                                          // the knife leaves the wood. Has a piece come loose?
    let_go(); last = null; if (!holes || drop) return; const seen = new Uint8Array(N * N), list = new Int32Array(N * N); let n = 0, j = 0;
    const add = k => { if (!seen[k] && !loose[k] && (depth[k] < 1 || !inside[k])) { seen[k] = 1; list[n++] = k; } }; add(0); while (j < n) { const k = list[j++], x = k % N; if (x) add(k - 1); if (x < N - 1) add(k + 1); if (k >= N) add(k - N); if (k < N * (N - 1)) add(k + N); }
    let m = 0, sx = 0, sy = 0; const bits = []; for (let k = 0; k < N * N; k++) if (inside[k] && !seen[k] && depth[k] < 1) { bits.push(k); m++; sx += k % N; sy += k / N | 0; }
    if (m < 14) { for (const k of bits) { depth[k] = 1.3; holes++; reach(k % N, k / N | 0); } if (m) dirty = true; return; }
    for (const k of bits) { loose[k] = 1; reach(k % N, k / N | 0); } holes += m; drop = { t: 0, x: (sx / m + .5) / N * 2 - 1, y: (sy / m + .5) / N * 2 - 1, r: Math.sqrt(m / Math.PI) / N * 2, side: Math.random() < .5 ? -1 : 1, bits }; dirty = true; sound.snap(1);
    for (let i = 0; i < 16; i++) { const a = Math.random() * 6.28; chip(drop.x + Math.cos(a) * drop.r, drop.y + Math.sin(a) * drop.r, .02 + .05 * Math.random(), Math.cos(a) * .5, .3 - Math.sin(a) * .5); }
  }
  // someone who only scrolls or uses the keyboard: the knife works by itself, all the way round, until the middle falls out
  // On a friend's journey the knife follows the edge of the hole that was cut there before, and can't cut anywhere else (guide).
  let guide = null, round = [], pace = 0, through = false;
  function edge(m) {                                       // once round the biggest piece of a hole
    const seen = new Uint8Array(N * N); let first = -1, most = 0; for (let k = 0; k < N * N; k++) if (m[k] && !seen[k]) { const list = [k]; seen[k] = 1; for (let j = 0; j < list.length; j++) { const q = list[j]; for (const n of [q - 1, q + 1, q - N, q + N]) if (m[n] && !seen[n]) { seen[n] = 1; list.push(n); } } if (list.length > most) { most = list.length; first = k; } }
    const D = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]], L = []; let x = first % N, y = first / N | 0, d = 6; const x0 = x, y0 = y; for (let i = 0; i < 9000; i++) { L.push([(x + .5) / N * 2 - 1, (y + .5) / N * 2 - 1]); let k = 0; for (; k < 8; k++) { const e = (d + 6 + k) % 8; if (m[(y + D[e][1]) * N + x + D[e][0]]) { x += D[e][0]; y += D[e][1]; d = e; break; } } if (k > 7 || x === x0 && y === y0 && i > 2) break; }
    const n = L.length, w = 5, S = L.map((_, i) => { let a = 0, b = 0; for (let j = -w; j <= w; j++) { const q = L[((i + j) % n + n) % n]; a += q[0]; b += q[1]; } return [a / (2 * w + 1), b / (2 * w + 1)]; }); return S;
  }
  const auto = { u: 0, want: 0 }; let show = -1;            // show: the little cut at the start that says what to do
  function clean() { for (let k = 0; k < N * N; k++) if (guide[k] && inside[k] && depth[k] < 1) { depth[k] = 1.3; holes++; reach(k % N, k / N | 0); } dirty = through = true; }      // now it is exactly the hole that was there
  const m4 = new THREE.Matrix4(), e = new THREE.Euler();
  const me = {
    front, alive, reset, up, box, awake: false, hole: { x: 0, y: 0 }, down: false,
    get holes() { return holes; }, get share() { return holes / all; }, get worked() { return worked; }, get dropping() { return !!drop; },
    cut(x, y) { show = 9; cut(x, y); }, push(x) { auto.want = Math.min(1.04, Math.max(auto.want, auto.u) + x); show = 9; }, demo() { if (show < 0) show = 0; },
    guide(m) { guide = m ? soften(m, N) : null; if (!guide) return; for (let k = 0; k < N * N; k++) if (!inside[k]) guide[k] = 0; round = edge(guide); let l = 0; for (let i = 1; i < round.length; i++) l += Math.hypot(round[i][0] - round[i - 1][0], round[i][1] - round[i - 1][1]); pace = clamp(.022 / Math.max(l, .1), .0045, .014); },
    mask() { const m = new Uint8Array(G * G); for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) { let n = 0, a = 0; for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const k = ((y + (j + .5) / 3) * N / G | 0) * N + ((x + (i + .5) / 3) * N / G | 0); n++; if (inside[k] && depth[k] >= 1) a++; } m[y * G + x] = +(a * 2 >= n); } return m; },      // the hole as a small map
    burst(x, y, r) { for (let i = 0; i < 14; i++) { const a = Math.random() * 6.28; chip(x + Math.cos(a) * r * .5, y + Math.sin(a) * r * .5, .02 + .05 * Math.random(), Math.cos(a) * .8, .5 - Math.sin(a) * .8); } },
    get ready() { return !drop && guide ? through : !drop && (holes / all > .34 || holes / all > ENOUGH && !me.down && quietFor > .45); },
    open(n = Math.round(M * .6)) {                                          // through! From here the hole tears open, and the shavings go ahead of you
      let sx = 0, sy = 0, m = 0; for (let k = 0; k < N * N; k++) if (inside[k] && depth[k] >= 1) { sx += k % N; sy += k / N | 0; m++; } if (m) { me.hole.x = (sx / m + .5) / N * 2 - 1; me.hole.y = (sy / m + .5) / N * 2 - 1; } else me.hole.x = me.hole.y = 0;
      const W = 1.4; for (let k = 0; k < N * N; k++) far[k] = depth[k] >= 1 ? 0 : 9e3; const near = (k, j, w) => { if (far[j] + w < far[k]) far[k] = far[j] + w; };       // how far every spot is from the hole: once down, once up
      for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const k = y * N + x; near(k, k - 1, 1); near(k, k - N, 1); near(k, k - N - 1, W); near(k, k - N + 1, W); } for (let y = N - 2; y; y--) for (let x = N - 2; x; x--) { const k = y * N + x; near(k, k + 1, 1); near(k, k + N, 1); near(k, k + N + 1, W); near(k, k + N - 1, W); }
      for (let i = 0; i < N; i++) for (const [a, b] of [[i, i + N], [i + N * (N - 1), i + N * (N - 2)], [i * N, i * N + 1], [i * N + N - 1, i * N + N - 2]]) far[a] = Math.min(far[a], far[b] + 1); for (const k of [0, N - 1, N * (N - 1), N * N - 1]) far[k] = N; for (let k = 0; k < N * N; k++) far[k] = Math.min(1, far[k] * 2 / N / 2.4); upload(); me.awake = true; let_go(); last = null; sound.snap(1.1);
      for (let i = 0; i < n; i++) { const c = chips[i], a = Math.random() * 6.28, r = .06 + .2 * Math.random(); if (!c.on || c.age > 1.1) { const q = chip(me.hole.x + Math.cos(a) * r, me.hole.y + Math.sin(a) * r, .03 + .08 * Math.random(), Math.cos(a) * .8, -Math.sin(a) * .8 + .5); chips[q].age = -.1; } }
      chips.forEach((c, i) => { if (c.on) { c.held = false; c.wait = .15 + 1.1 * Math.random(); c.lead = 6 + 20 * Math.random(); c.a = Math.random() * 6.28; c.r = .7 + 3.6 * Math.sqrt(Math.random()); c.w = (.35 + .7 * Math.random()) * (i & 1 ? 1 : -1); c.goal = [.14, .10, .26, .10, .15][world] * (.7 + .7 * Math.random()); c.from = c.z; } });
    },
    wear(w) { world = w; },
    // dt: seconds since the last picture, s: metres down the river, way(s): where the river is there, eyes: where we look from
    update(dt, s, time, way, height) {
      quietFor += dt; speed *= Math.exp(-dt * 9); sound.carve(me.down || auto.u < auto.want || show >= 0 && show < 1 ? speed : 0);
      if (show >= 0 && show < 1 && !me.down) { show += dt / 1.3; const t = clamp(show), a = -2.5 + 1.9 * t; cut(.05 + .46 * Math.cos(a), .20 + .46 * Math.sin(a), KNIFE, .15, .55); if (show >= 1) { let_go(); last = null; } worked = 0; }
      if (auto.u < auto.want && !me.down) { const n = Math.max(1, Math.ceil(dt * 60)); for (let i = 0; i < n && auto.u < auto.want; i++) { auto.u = Math.min(auto.want, auto.u + .009); if (guide) { auto.u += pace - .009; const q = round[Math.min(round.length * 1.03, auto.u * round.length) % round.length | 0]; cut(q[0], q[1], .078, .46); } else { const a = -1.2 + auto.u * 6.35; cut(.40 * Math.cos(a), .02 + .40 * Math.sin(a), .066, .42); } } if (auto.u >= 1.035) { auto.want = 0; auto.u = 2; up(); if (guide && !drop) clean(); } }
      if (drop) {                                          // the piece jumps in its hole, tips over and falls
        drop.t += dt; const t = drop.t, f = Math.max(0, t - .22), d = 3.1, x = drop.x * HALF * d, y = -drop.y * HALF * d; e.set(1.9 * f * f + .05 * smooth(0, .12, t), 0, drop.side * (.9 * f * f + .03 * smooth(0, .1, t)));
        U.uDrop.value.makeTranslation(x + drop.side * .15 * f, y - 3.4 * f * f, -d + .06 * smooth(0, .15, t) + .9 * f).multiply(m4.makeRotationFromEuler(e)).multiply(m4.makeTranslation(-x, -y, d));
        if (t > 1.25) { for (const k of drop.bits) { depth[k] = 1.3; loose[k] = 0; } drop = null; dirty = true; quietFor = 0; if (guide) clean(); }
      }
      if (dirty) upload();
      let n = 0; const k6 = 1 - Math.exp(-dt * 2.4), gone = 1 - smooth(74, 112, s);
      for (let i = 0; i < M; i++) {
        const c = chips[i], j = i * 4; if (!c.on) { A[j + 3] = 0; continue; } n++; c.age += dt;
        if (me.awake && c.goal !== undefined && (c.wait -= dt) < 0) {                              // on its way down the river, ahead of us
          c.m = Math.min(1, c.m + dt * .9); const at = s + c.lead * (.55 + .45 * Math.sin(time * .13 + c.a * 3)), a = c.a + time * c.w, x = way(at) + Math.cos(a) * c.r, y = Math.max(-1.9, (height(at) + .7 + c.r * .28) + Math.sin(a * 1.3) * c.r * .45), z = -at;
          const nx = (x - c.x) * k6, ny = (y - c.y) * k6, nz = (z - c.d) * k6, q = 1 / Math.max(dt, .004); c.x += nx; c.y += ny; c.d += nz; const h = Math.min(1, dt * 5); c.vx += (nx * q - c.vx) * h; c.vy += (ny * q - c.vy) * h; c.vz += (nz * q - c.vz) * h; const size = (c.from + (c.goal - c.from) * c.m) * gone * (c.m < .2 ? 1 : smooth(1.5, 5.5, -s - c.d + .01));
          A[j] = c.x; A[j + 1] = c.y; A[j + 2] = c.d; A[j + 3] = size; const l = Math.hypot(c.vx, c.vy, c.vz) + 1e-3; B[j] = c.vx / l; B[j + 1] = c.vy / l; B[j + 2] = c.vz / l; B[j + 3] = Math.max(.001, smooth(0, 1, c.m)); if (s < .02 && !me.awake) c.on = false; continue;
        }
        if (!c.held) { c.vy -= 3.6 * dt; c.vx *= 1 - .8 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.d = Math.min(-1.2, c.d + c.vz * dt); C[j + 2] += c.spin * dt; if (c.y < -2.4) { c.on = false; } }
        A[j] = c.x; A[j + 1] = c.y; A[j + 2] = c.d; A[j + 3] = c.z; B[j + 3] = 0;
      }
      me.busy = n > 0; if (n || was) for (const a of ['iA', 'iB', 'iC', 'iD']) g.attributes[a].needsUpdate = true; was = n;
    }
  }; let was = 0, world = 0;
  upload(); return me;
}
