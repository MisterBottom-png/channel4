// Into the carved canyon.
// Two worlds share one camera:
//   1. "paper": the picture, a block of layered wood, cut into 5 depth layers and stood up in 3D
//   2. "world": a real 3D canyon, laid out to line up with the picture
// You start in front of the picture and cut your way in (carve.js). The world is alive behind the wood and
// shows through every hole. Once the hole is big enough you are pulled in, and from there scrolling moves
// the camera down the river. Past the stone ring it is night, and the next carving hangs there like a moon.
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';
import * as sound from './sound.js';
import * as dream from './night.js';
import * as worlds from './worlds.js';
import * as rocks from './rocks.js';
import * as real from './real.js';
import * as fall from './falls.js'; import * as shore from './shore.js';
import { model } from './beasts.js'; import { quiet } from './rest.js';      // quiet: let the page draw before the next piece of work
import { MOOD, COAT, GROUND } from './looks.js';
import * as knife from './blade.js';
import { ALIVE, FACE } from './alive.js';
import * as carve from './carve.js'; import * as finale from './end.js'; import { pack as fold, unpack as unfold } from './link.js';

const $ = id => document.getElementById(id);
const WATER = -2.6, NIGHTW = dream.NIGHTW, RING = 222, END = 342, HALF = .5;                       // HALF: how wide the picture is at distance 1, halved
const SUN = new THREE.Vector3(0, .23, -1).normalize();
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const phone = matchMedia('(pointer: coarse)').matches;

/* ---------- renderer ---------- */
const canvas = $('view');
const gl = new THREE.WebGLRenderer({ canvas, antialias: false, depth: false, powerPreference: 'high-performance' });
gl.autoClear = false;
gl.outputColorSpace = THREE.LinearSRGBColorSpace;   // the last pass writes the final colours itself
const camera = new THREE.PerspectiveCamera(53, 1, .05, 1500); camera.layers.enable(1);
const world = new THREE.Scene(), paper = new THREE.Scene();
gl.setOpaqueSort((a, b) => a.renderOrder - b.renderOrder || (b.object.userData.z ?? -1e4) - (a.object.userData.z ?? -1e4) || a.material.id - b.material.id || a.id - b.id);      // near rock first: what it hides then costs nothing

const U = {                                          // values shared by every shader
  uTime: { value: 0 }, uSun: { value: SUN }, uCam: { value: camera.position },
  uRound: { value: 0 }, uReal: { value: 0 }, uCarve: { value: new THREE.Vector2(30, 82) }, uClip: { value: -99 }, uLite: { value: 0 }, uGrow: { value: new THREE.Vector2() }, uFlat: { value: 1 }, uNight: { value: 0 }, uDusk: { value: 0 }, uReach: { value: 0 }, uTurn: { value: 0 }, uDark: { value: 0 }, uRes: { value: new THREE.Vector3(1, 1, 2) }, uUnder: { value: new THREE.Vector4() }, uFar: { value: 0 }, uMeet: { value: 0 }, uSink: { value: 1 }, tCut: { value: null }, tMask: { value: null }, uGone: { value: 0 }, uCut: { value: new THREE.Vector4() }, uDrop: { value: new THREE.Matrix4() }, uRip: { value: Array.from({ length: 8 }, () => new THREE.Vector4()) },
  uShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uSunK: { value: new THREE.Vector4() }, uLiveM: { value: new THREE.Matrix4() }, uLive: { value: new THREE.Vector4() }, uLiveL: { value: new THREE.Vector3(0, 1, 0) }
};

const dot1 = (r, g, b, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([r, g, b, a]), 1, 1); t.needsUpdate = true; return t; }, GREY = dot1(90, 90, 92), FLAT = dot1(128, 128, 255), RED = dot1(118, 26, 18), BLACK = dot1(0, 0, 0), CLEAR = dot1(0, 0, 0, 0);     // stand-ins until the real ones are here
for (const k of ['tM1', 'tM2', 'tM3', 'tSkin', 'tHide']) { U[k] = { value: GREY }; U[k + 'N'] = { value: FLAT }; }
for (const k of ['tPan', 'tStars', 'tMoon', 'tJup', 'tWa', 'tWb', 'tVol']) U[k] = { value: BLACK };
U.uHush = { value: 0 }; U.uGem = { value: new THREE.Vector4() }; U.tShapes = { value: BLACK }; U.uFace = { value: 0 }; U.tFir = { value: CLEAR }; U.tFish = { value: CLEAR };

/* ---------- loading ---------- */
// The picture comes first and is shown at once. The canyon follows while you look at it, then the night, and each later round while the one before it is running.
const PICTURE = ['L0', 'L1', 'L2', 'L3', 'L4', 'sky', 'alive', 'shapes'], ROCK = ['rockA', 'rockAN', 'rockB', 'rockBN', 'ground', 'groundN', 'pebbles', 'scan1', 'scan1N', 'scan2', 'scan2N', 'wave1', 'wave2', 'trees'], NIGHT = ['stars', 'moon', 'jupiter'];
const SMALL = new Set(phone ? ['coral', 'coralN', 'rockA', 'rockAN', 'rockB', 'rockBN', 'scan1', 'scan1N', 'scan2', 'scan2N', 'sky', 'skyIce', 'skyStorm', 'stars', 'real', 'realN'] : []);      // phones get these from data/s, half as wide
const where = n => 'data/' + (SMALL.has(n) ? 's/' : '') + n + '.webp', nap = ms => new Promise(f => setTimeout(f, ms));
let got = 0, due = phone ? 11955869 : 16360769; const packs = {};
async function grab(path, count) {                       // fetch a file, and try again if the line drops
  for (let i = 0; ; i++) try {
    const r = await fetch(path); if (!r.ok) throw Error(path + ' ' + r.status); if (!count) return new Uint8Array(await r.arrayBuffer());
    const rd = r.body.getReader(), parts = []; let n = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; got += value.length; $('bar').style.width = Math.min(100, got / due * 100) + '%'; }
    const a = new Uint8Array(n); n = 0; for (const p of parts) { a.set(p, n); n += p.length; } return a;
  } catch (e) { if (i > 3) throw e; await nap(shots ? 50 : 1000 << i); }
}
const CODE = new Uint8Array(128); 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'.split('').forEach((c, i) => CODE[c.charCodeAt(0)] = i);
async function pack(name, count) {                       // a .json file whose "b64" holds the shapes: read straight from the bytes, which is many times faster than atob
  const a = await grab('data/' + name + '.json', count), text = (i, j) => new TextDecoder().decode(a.subarray(i, j)); let i = 0; while (!(a[i] === 98 && a[i + 1] === 54 && a[i + 2] === 52 && a[i + 3] === 34)) i++; i += 4; while (a[i] !== 34) i++; const from = ++i, to = a.indexOf(34, from);
  let n = to - from; while (a[from + n - 1] === 61) n--; const bin = new Uint8Array(n * 3 >> 2); for (let p = from, q = 0; q < bin.length; p += 4) { const v = CODE[a[p]] << 18 | CODE[a[p + 1]] << 12 | CODE[a[p + 2] & 127] << 6 | CODE[a[p + 3] & 127]; bin[q++] = v >> 16; bin[q++] = v >> 8; bin[q++] = v; }
  return Object.assign(JSON.parse(text(0, from) + text(to, a.length)), { bin });
}
async function image(blob, { srgb = true, wrap = true, aniso = 8, mips = true } = {}) {
  let img, flat = false;
  try { img = await createImageBitmap(blob, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); flat = true; }      // unpacked away from the page's own thread
  catch { const url = URL.createObjectURL(blob); img = new Image(); img.src = url; await img.decode(); }
  const t = new THREE.Texture(img); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (flat) { t.flipY = false; t.onUpdate = () => { t.onUpdate = null; img.close(); }; }            // once the graphics card has it, the unpacked copy can go
  t.wrapS = t.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; if (!mips) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } else t.minFilter = THREE.LinearMipmapLinearFilter;
  t.anisotropy = Math.min(aniso, gl.capabilities.getMaxAnisotropy()); t.needsUpdate = true; return t;
}

// The real materials of each round: three surfaces (each with a second picture for its bumps), a sky, and extras. A round's set is fetched while the one before it is running.
const SETS = [{ tM1: 'isle', tM2: 'moss', tHide: 'whale' }, { tM1: 'ice', tM2: 'snow', tM3: 'burnt', tPan: 'skyIce', tFir: 'fir', tHide: 'whale' }, { tM1: 'reef', tM2: 'sand', tM3: 'coral', tFish: 'fish', tHide: 'whale' }, { tM1: 'lava', tM2: 'burnt', tPan: 'skyStorm', tSkin: 'dragon', tVol: 'volcano' }, { tM2: 'burnt', tHide: 'whale' }], T = {};
const kind = k => ({ mips: !/^sky|stars|moon|jupiter|volcano|shapes/.test(k), srgb: !/N$|wave|volcano|alive|shapes/.test(k), wrap: !/^L|^alive|^shapes|^sky|^real|leaf|trees|stars|moon|fir|fish|volcano|dragon|whale/.test(k), aniso: /^isle|^moss/.test(k) ? 2 : 8 });
const parts = w => Object.entries(SETS[w]).flatMap(([k, n]) => /^tM|^tSkin|^tHide/.test(k) ? [[k, n], [k + 'N', n + 'N']] : [[k, n]]), waiting = {};
const fetchOne = (n, count) => T[n] ? Promise.resolve(T[n]) : waiting[n] ||= (async () => {
  try { const b = packs[n] ||= new Blob([await grab(where(n), count)], { type: 'image/webp' }), t = await image(b, kind(n)); await quiet(); gl.initTexture(t); return T[n] = t; } catch (e) { console.warn(e); return null; } finally { delete waiting[n]; }
})();
const fetchSet = w => Promise.all(parts(w).map(([, n]) => fetchOne(n)));
function wear(w) {                                       // put a round's materials on
  for (const k of ['tM1', 'tM2', 'tM3']) if (!SETS[w][k]) { U[k].value = GREY; U[k + 'N'].value = FLAT; }      // nothing left over from the round before
  const now = new Set(); for (const [k, n] of parts(w)) { now.add(n); if (T[n]) U[k].value = T[n]; else { U[k].value = /N$/.test(k) ? FLAT : k === 'tSkin' ? RED : /^tM|^tHide/.test(k) ? GREY : k === 'tFir' || k === 'tFish' ? CLEAR : BLACK; fetchOne(n).then(t => { if (t && which === w) U[k].value = t; }); } }
  SETS.forEach((_, v) => v !== w && parts(v).forEach(([, n]) => { if (T[n] && !now.has(n)) { T[n].dispose(); delete T[n]; } }));      // let the graphics card forget the others
}

/* ---------- shader pieces ---------- */
const COMMON = `
precision highp float;
#define TAPS ${phone ? '12.' : '28.'}                 // how often a soft shadow is looked up, and how often to find out how soft it is
#define LOOK ${phone ? '4.' : '8.'}
uniform float uTime,uReal,uDusk; uniform vec3 uSun; uniform vec3 uCam; uniform float uFar,uMeet;                // uMeet: over how many metres the river's water turns into the lake's
precision highp int;
float hi(ivec2 p){uint n=uint(p.x)*1597334677u^uint(p.y)*3812015801u;n=(n^(n>>15))*2246822519u;n=(n^(n>>13))*3266489917u;return float((n^(n>>16))>>8)*5.9604645e-8;}      // whole numbers only: with fractions a phone may round the two sides of a square differently, and the pattern breaks up into blocks
float hash(vec2 p){return hi(ivec2(floor(p*256.+.5)));}
float vn(vec2 p){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*(3.-2.*f);const uint A=1597334677u,B=3812015801u;uint x=uint(i.x)*A,y=uint(i.y)*B;uvec4 n=uvec4(x,x+A,x,x+A)^uvec4(y,y,y+B,y+B);n=(n^(n>>15u))*2246822519u;n=(n^(n>>13u))*3266489917u;vec4 h=vec4((n^(n>>16u))>>8u)*5.9604645e-8;vec2 r=mix(h.xz,h.yw,f.x);return mix(r.x,r.y,f.y);}      // smooth noise: hi() at the four corners, all at once
float fbm(vec2 p){float a=.5,r=0.;for(int i=0;i<4;i++){r+=a*vn(p);p=p*2.03+17.1;a*=.5;}return r;}
uniform highp sampler2DShadow uShadow;uniform mat4 uLiveM;uniform vec4 uLive;uniform vec3 uLiveL;      // uLiveL: where the light for the moving shadows comes from. uLive: on, one metre across and one metre deep in the picture of the shadows, how strong
uniform float uLite;                                    // 1 while drawing what the water mirrors: there, simple shadows will do
uniform mat4 uShadowM;uniform vec4 uSunK;                // the canyon's own shadows. uSunK: one metre across, up and deep in their picture, and is it day
float shade(vec3 p){                                    // 1 in the sun, 0 in the shadow of the canyon. Sharp close to what throws it, soft far away
  if(uSunK.w<.5)return 1.;vec3 s=(uShadowM*vec4(p,1.)).xyz;if(s.x<.01||s.x>.99||s.y<.01||s.y>.6566||s.z>1.)return 1.;
  float a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,l=0.,n=0.,f=0.;
#define SUNTAP(i,c,r,back) texture(uShadow,vec3(clamp(s.xy+vec2(cos(a+i*2.39996),sin(a+i*2.39996))*sqrt((i+.5)/c)*(r)*uSunK.xy,vec2(.001),vec2(.999,.6656)),s.z-(back)*uSunK.z))
  if(uLite>.5)return SUNTAP(0.,1.,0.,.4);float c=floor(clamp(TAPS*14./length(p-uCam),8.,TAPS));      // far away a soft edge is only a few points wide
  for(float i=0.;i<6.;i++)l+=SUNTAP(i,6.,.8,.55);if(l>5.999&&SUNTAP(0.,1.,0.,.33)>.999)return 1.;
  for(float i=0.;i<LOOK;i++){n+=SUNTAP(i,LOOK,.7,3.);f+=SUNTAP(i,LOOK,.7,14.);}
  float r=.05+(1.-n/LOOK)*.22+(1.-f/LOOK)*.50;if(l<.001&&f<.001)return 0.;l=0.;for(float i=0.;i<c;i++)l+=SUNTAP(i,c,r,.31+r*.30);
  return l/c;}
float live(vec3 p){                                     // 1 in the light, 0 in the shadow of something
  if(uLive.x<.5)return 1.;vec3 s=(uLiveM*vec4(p,1.)).xyz;vec2 e=abs(s.xy-.5);float m=max(e.x,e.y);if(m>.49||s.z<0.)return 1.;
  float z=min(s.z,.9999)-.0006,a=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))*6.2832,l=0.,n=0.,f=0.;
#define TAP(i,c,r,z) texture(uShadow,vec3((clamp(s.xy+vec2(cos(a+i*2.39996),sin(a+i*2.39996))*sqrt((i+.5)/c)*(r)*uLive.y,.002,.998)+vec2(0.,2.))*vec2(.5,.33333),z))
  if(uLite>.5)return mix(1.,TAP(0.,1.,0.,z),uLive.w);float c=floor(clamp(TAPS*14./length(p-uCam),8.,TAPS));
  for(float i=0.;i<5.;i++)l+=TAP(i,5.,.9,z);if(l>4.999&&TAP(0.,1.,0.,z)>.999)return 1.;
  for(float i=0.;i<4.;i++){n+=1.-TAP(i,4.,.7,z-3.*uLive.z);f+=1.-TAP(i,4.,.7,z-12.*uLive.z);}      // is the thing close by, or far above? The further, the softer the edge
  float r=clamp((.5+n*1.2+f*4.)*.05,.06,1.);if(r>.3)c=max(c,16.);l=0.;for(float i=0.;i<c;i++)l+=TAP(i,c,r,z);
  return mix(1.,mix(l/c,1.,smoothstep(.42,.49,m)),uLive.w);}
`+MOOD+COAT+`
vec3 haze(vec3 v){                                     // colour of the air, seen along v
  float s=max(dot(v,uSun),0.);float up=clamp(v.y*2.2,0.,1.);
  vec3 c=mix(mix(vec3(.62,.36,.21),vec3(.56,.42,.36),uReal),vec3(.25,.27,.36),up);
  c=mix(c,vec3(.30,.25,.27),(1.-s)*.75);
  return mix(c,dot(c,vec3(.3,.55,.15))*vec3(.98,1.,1.06),.45)*.42+vec3(.88,.52,.27)*pow(s,5.)*.27+vec3(1.3,.86,.46)*pow(s,40.)*.34;
}
vec3 dusky(vec3 c,float k){return mix(c,c*vec3(.25,.165,.36)+dot(c,vec3(.3,.55,.15))*vec3(.015,.012,.060),k);}      // evening light
vec3 paint(vec3 c){
#if WORLD==0
  c=mix(c,dot(c,vec3(.3,.55,.15))*mix(vec3(1.15,.98,.92),vec3(.98,1.30,.78),uDusk),uDusk*mix(.55,.86,uDusk));      // things lose their colour in the dark
#endif
  return dusky(c,uDusk);}
vec3 airE(vec3 v){float k=smoothstep(.55,1.,uDark);return k>=1.?airN(v):mix(dusky(haze(v),uDark)*(1.+uDark*1.2),airN(v),k);}      // colour of the air in the first round, from sunset to night
vec3 airP(vec3 c,vec3 p);
vec3 air(vec3 c,vec3 p){return airP(paint(c),p);}
vec3 airP(vec3 c,vec3 p){
  vec3 d=p-uCam;float l=length(d);vec3 v=d/l;
  float low=exp(-max(p.y+2.6,0.)*.045);
  float f=1.-exp(-pow(max(l-3.,0.)*mix(mix(.0050,.0078,smoothstep(20.,60.,-uCam.z)),.0040,smoothstep(90.,150.,-uCam.z)),1.12)*(.35+.65*low));
  vec3 o=mix(c,paint(haze(v)),clamp(f,0.,.97));
#if WORLD>0
  o=mix(o,fog(c,p),turned());
#endif
#if WORLD==2
  if(uRes.z<1.1){float x=gl_FragCoord.x/uRes.y;float w=abs(turned()-.5);o+=vec3(.55,.85,.85)*(1.-smoothstep(.2,.5,w));}      // the waterline
#endif
  return o;
}`;
const SKY = `
uniform sampler2D tSky,tPic;uniform float uPic;float gCover=0.;uniform vec4 uPicR;
vec3 unf(vec3 y){y=min(y,vec3(.985));vec3 A=2.51-y*2.43,B=.03-y*.59,C=-y*.14;return (-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A);}
vec3 picSky(vec3 v,float disc,float l){                 // the sky exactly as it is in the picture
  vec2 q=vec2(800.+v.x/-v.z/.5*800.,800.-v.y/-v.z/.5*800.),t=(q-uPicR.xy)/(uPicR.zw-uPicR.xy);
  float e=length((q-vec2(800.,440.))/vec2(1.,.82));
  vec3 gold=mix(vec3(1.05,.27,.012),vec3(.30,.115,.022),smoothstep(180.,900.,e))*(.72+.55*l);
  vec4 pc=texture2D(tPic,clamp(vec2(t.x,1.-t.y),.004,.996));float in_=pc.a*step(0.,t.x)*step(t.x,1.)*step(0.,t.y)*step(t.y,1.);
  vec3 ps=unf(pc.rgb);if(disc<.9)ps=min(ps,vec3(1.25,.95,.8));   // softer in the mirror, or orange turns red on the water
  return mix(gold,ps,in_*(1.-smoothstep(150.,370.,e)));
}
vec3 sky(vec3 v,float disc){
  float az=atan(v.x,-v.z)/6.2831853, el=degrees(asin(clamp(v.y,-1.,1.)));
  el=max(el-3.,-.5);                                   // lift the photo so its cloud bank sits under our sun
  vec2 uv=vec2(clamp(az/.64+.5,.002,.998),1.-(59.4-el)/60.3);
  vec3 s=texture2D(tSky,clamp(uv,vec2(.002),vec2(.998))).rgb;
  float l=dot(s,vec3(.3,.59,.11));gCover=smoothstep(.17,.02,s.b-s.r);      // clouds are where the photo isn't blue
  float a=max(dot(v,uSun),0.);
  float low=exp(-max(v.y,0.)*3.1);
  vec3 gold=mix(vec3(.95,.38,.09),vec3(1.0,.56,.14),pow(a,12.));
  vec3 c=mix(s*vec3(.95,.86,.84),gold*(l*1.9),clamp(low*.62+pow(a,3.)*.5,0.,.93)*mix(1.,.52,uReal));
  c*=c*1.15+.12;c*=.75+.75*pow(a,9.);
  float cloud=smoothstep(.52,.20,l);
  c+=vec3(1.7,.95,.36)*(pow(a,90.)*.55+pow(a,900.)*1.6)*(1.-cloud*.8);
  c+=vec3(1.0,.86,.62)*disc*34.*smoothstep(.99960,.99972,a)*(1.-cloud*.9);
  c=mix(c,haze(normalize(vec3(v.x,max(v.y,0.),v.z))),exp(-max(v.y,0.)*24.)*.7);
  if(uPic>.001&&v.z<-.1){
    c=mix(c,picSky(v,disc,l),uPic);
  }
  return c;
}`;

/* ---------- canyon ---------- */
const GROW = `
uniform vec2 uGrow;                                   // x: how far down the river we are, y: 0 to 1 at the very start
float grow(float s,float id){                          // how tall things stand, s down the river: they spring up as we come near
  float t=clamp((40.-(s-uGrow.x)+9.*(id-.5))/22.,0.,1.)-1.,up=1.+2.3*t*t*t+1.3*t*t;
  return uGrow.y*mix(1.,.22+.78*up,1.-smoothstep(42.,66.,s));
}
`;
const rockVS = GROW + `
uniform float uReach,uTime,uSink,uRound;
attribute vec4 aP; attribute vec4 aN; attribute vec2 aUV; attribute vec4 aL;
varying vec3 vP,vN; varying vec2 vUV; varying vec4 vL;
void main(){
  vec4 w=modelMatrix*vec4(aP.xyz,1.);if(w.y>-2.6)w.y=-2.6+(w.y+2.6)*grow(-w.z,aL.z>.9?aUV.x:.5);
  if(w.z<-124.&&w.z>-158.)w.y=mix(w.y,-7.,uSink*smoothstep(-125.,-137.,w.z)*(uRound==3.?smoothstep(-14.,-4.,w.x):1.));      // the canyon's last rocks sink into the lake (not in the round of light)
  if(uReach>0.&&aL.z>.9){                                 // the sheets bend as the change runs over them, and settle as rough rock
    float d=uReach-length(w.xyz+vec3(0.,1.,0.)),k=clamp(d*.22,0.,1.),b=exp(-pow(d*.20-.2,2.))*step(uReach,400.),h=smoothstep(-2.7,-1.2,w.y);vec3 q=w.xyz;
    vec3 o=vec3(sin(q.y*2.3+q.z*1.7)+.6*sin(q.z*5.1+q.y*3.7+1.),.7*sin(q.x*2.9+q.z*2.1+2.)+.4*sin(q.z*6.3),sin(q.x*2.1+q.y*2.7+4.)+.6*sin(q.y*6.1+q.x*4.3));
    w.xyz+=(o*.10*k+b*.16*vec3(sin(q.y*1.9+uTime*2.1+q.z*.8),.5*sin(q.z*1.7+uTime*1.7),sin(q.y*2.4-uTime*1.9+q.x)))*h*smoothstep(1.2,3.,length(q.xz-cameraPosition.xz));
  }
  vP=w.xyz; vN=normalize(mat3(modelMatrix)*aN.xyz); vUV=vec2(aUV.x,aUV.y); vL=vec4(aL.xy*aL.xy,aL.z*2.55,aL.w);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const NOTNEAR = `
#if WORLD==4
  if(vP.z<-112.&&vP.z>-204.&&abs(vP.x)<43.+9.*vn(vP.yz*.3))discard;      // the far mountains are coarse: not where you would pass right beside them
#endif
`;
const rockFS = COMMON + real.SUNLIT + `
uniform sampler2D tA,tAN,tB,tBN,tG,tGN,tPb,tS1,tS2;
#if WORLD==0
uniform sampler2D tS1N,tS2N;                              // the other rounds need the room for their own materials
#else
#define tS1N tAN
#define tS2N tAN
#endif
uniform float uClip;
#if WORLD==0
uniform vec4 uFall[8];                                  // where water comes out of the towers: x, how wide, how high
vec2 spring(vec3 p){vec2 r=vec2(0.);for(int i=0;i<8;i++){vec4 f=uFall[i];float d=(p.x-f.x)/f.y+(vn(p.yx*vec2(.9,1.3)+f.x)-.5)*.9,h=p.y-f.z;r.x=max(r.x,smoothstep(2.6,1.1,abs(d))*smoothstep(.9,-.6,h));r.y=max(r.y,smoothstep(1.,.55,length(vec2(d*1.05,(h-.1)/(.55+.55*f.y)))));}return r;}      // x: wet, y: the dark mouth it comes out of
#endif
varying vec3 vP,vN; varying vec2 vUV; varying vec4 vL;
vec4 g3(sampler2D t,vec3 p,float k,int a){return a==0?textureGrad(t,p.zy,gX.zy*k,gY.zy*k):a==1?textureGrad(t,p.xz,gX.xz*k,gY.xz*k):textureGrad(t,p.xy,gX.xy*k,gY.xy*k);}
vec3 triN(sampler2D t,vec3 p,float k,vec3 w){             // p: the place times k. Sides that add nothing are not looked up
  vec3 r=vec3(0.),x;if(w.x>0.){x=g3(t,p,k,0).xyz*2.-1.;r+=vec3(0.,x.y,x.x)*w.x;}if(w.y>0.){x=g3(t,p,k,1).xyz*2.-1.;r+=vec3(x.x,0.,x.y)*w.y;}if(w.z>0.){x=g3(t,p,k,2).xyz*2.-1.;r+=vec3(x.x,x.y,0.)*w.z;}return r;
}
vec3 triC(sampler2D t,vec3 p,float k,vec3 w){vec3 r=vec3(0.);if(w.x>0.)r+=g3(t,p,k,0).rgb*w.x;if(w.y>0.)r+=g3(t,p,k,1).rgb*w.y;if(w.z>0.)r+=g3(t,p,k,2).rgb*w.z;return r;}
vec3 bump(vec3 n,vec3 p,vec2 uv,vec3 m){               // normal map without stored tangents
  vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,n),f=cross(n,a);
  vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));
  return normalize(T*k*m.x+B*k*m.y+n*m.z);
}
void main(){
  vec3 N=normalize(vN),V=normalize(uCam-vP);float s=-vP.z;
  vec3 w=pow(abs(N),vec3(7.));w/=w.x+w.y+w.z;w=max(w-.015,0.);w/=w.x+w.y+w.z;grain(vP);
#if WORLD>0
  float kk=spread(vP);
  gHeat=vUV.x*step(vL.z,.2);gThin=vL.y;gEdge=vUV;
  if(kk>.0){ vec3 fc=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(fc,N)<0.)fc=-fc;gFace=fc*1.6*smoothstep(60.,30.,length(vP-uCam));w=pow(abs(N+gFace),vec3(7.));w/=w.x+w.y+w.z;w=max(w-.015,0.);w/=w.x+w.y+w.z;vec3 q=vP*.19+3.7;float near=smoothstep(34.,6.,length(vP-uCam));gGrit=dot(triC(tB,q,.19,w),vec3(.35,.5,.15))/.205;gLean=triN(tBN,q,.19,w)*.8;if(near>0.&&uLite<.5){q=vP*1.05+1.7;gGrit*=mix(1.,clamp(dot(triC(tB,q,1.05,w),vec3(.35,.5,.15))/.205,.35,1.7),near*.75);gLean+=triN(tBN,q,1.05,w)*.8*near;} }      // photographed stone under every round's own look
  if(kk>=1.){float sheet=vL.z>2.25?1.-smoothstep(40.,70.,s+(fbm(vP.xy*.4)-.5)*22.):0.;gl_FragColor=vec4(airP(coat(vP,N,sheet,vL.x,shade(vP+N*.06)),vP),1.);return;}
#else
  float kk=spread(vP);
#endif
  vec3 alb,n; float big=fbm(vP.xz*.11+vP.y*.07),wet=1.-smoothstep(.02,.30+.2*big,vP.y-(${WATER.toFixed(1)}));
  if(vL.z>2.25){
    float down=vUV.y*8.,top=smoothstep(.55,.85,N.y);n=N;
    float rock=smoothstep(40.,70.,s+(fbm(vP.xy*.4)-.5)*22.);
#if WORLD==0
    rock=max(rock,kk);
#endif
    float op=vL.x,sh=shade(vP+N*.06);vec3 c=vec3(0.);
    if(rock<.999){
    // white card up close, then tan, then the burnt orange of the far cliffs
    float warm=smoothstep(9.,30.,s+vP.y*1.6+(vUV.x-.5)*5.+(fbm(vP.xz*.3)-.5)*6.);
    vec3 card;card=mix(vec3(.56,.50,.43),mix(vec3(.42,.25,.12),vec3(.46,.125,.014),smoothstep(.35,1.,warm)),warm);
    card*=.86+.28*vUV.x;
    { float al=vP.x*.7+vP.z*.7+vUV.x*20.,gr=vn(vec2(al*34.+1.2*vn(vec2(al*3.,vP.y*.8)),vP.y*1.3))*.6+vn(vec2(al*90.,vP.y*4.))*.4;card*=1.+(gr-.5)*.42*(1.-smoothstep(6.,22.,length(vP-uCam)));}              // wood grain, running up the sheet
    vec3 key=normalize(vec3(-.62,.55,.56));float kd=.30+.80*clamp(dot(n,key)*1.15,0.,1.);
    float deep=mix(.07,1.,pow(op,2.1)),nl=max(dot(n,uSun),0.);
    float side=mix(1.,.36,smoothstep(-1.,4.5,vP.x-uCam.x*.5)*(1.-.5*warm));   // the right bank stands in shade
    vec3 cool=mix(vec3(.90,.94,1.04),vec3(1.05,.92,.76),smoothstep(4.,26.,s));
    float hgt=smoothstep(-2.6,2.5,vP.y);
    c=card*cool*kd*deep*side*mix(1.12,.92,warm)*(.80+.35*hgt);
    c+=card*vec3(1.0,.50,.10)*pow(max(dot(-V,uSun),0.),3.)*.30*op*warm;                      // sunset glow between the sheets
    c+=card*vec3(3.0,1.9,.95)*nl*sh*mix(.50,1.0,warm)*side;
    float fd=fwidth(down);
    c+=card*vec3(1.0,.72,.42)*smoothstep(.022+fd*1.2,.0,down)*(1.-smoothstep(.012,.045,fd))*(1.-top)*.35*op*side;           // the cut edge catches a little light
    }
    if(rock>.001){
      float k=smoothstep(.42,.58,fbm(vP.xz*.16+vec2(vP.y*.12,4.)));vec3 a=vec3(0.),b=a;if(k<1.)a=triC(tA,vP*.2,.2,w);if(k>0.)b=triC(tB,vP*.17+3.7,.17,w);vec3 al=mix(a*vec3(1.12,1.0,.95),b*vec3(.98,.80,.66),k);al*=mix(1.,.45,wet);
      vec3 nr=normalize(N+triN(tAN,vP*.2,.2,w)*1.2);float fw=.5+.5*dot(nr,normalize(vec3(0.,.12,-1.)));
      vec3 rr=al*(vec3(5.9,3.95,2.35)*max(dot(nr,uSun),0.)*sh+(mix(vec3(.44,.49,.70),vec3(1.22,.92,.70),fw*fw)+vec3(.14,.17,.24))*op*1.15+.045);
      c=mix(c,rr,rock);
    }

#if WORLD>0
    if(kk>0.){vec3 k=coat(vP,n,1.-rock,op,sh);gl_FragColor=vec4(airP(mix(paint(c),k,kk)+front(kk,vP),vP),1.);return;}
#endif
    #if WORLD==0
    c+=front(kk,vP);
    #endif
    gl_FragColor=vec4(air(c,vP),1.);return;
  }
  if(vL.z<.5){
    float far=smoothstep(128.,150.,s);float ka=vL.w>.5?.10:far>.5?.07:.2,kb=vL.w>.5?.082:far>.5?.06:.17,m=smoothstep(.42,.58,fbm(vP.xz*.16+vec2(vP.y*.12,4.)));vec3 p=vP*ka,pb=vP*kb+3.7,a=vec3(0.),b=a;n=N;
    if(m<1.){a=triC(tA,p,ka,w);n+=triN(tAN,p,ka,w)*1.35*(1.-m);}if(m>0.){b=triC(tB,pb,kb,w);n+=triN(tBN,pb,kb,w)*1.35*m;}n=normalize(n);
    alb=mix(a*vec3(1.12,1.0,.95),b*vec3(.98,.80,.66),m);
    float hi=vP.y-(-2.6);float flatg=smoothstep(.66,.84,N.y+(dot(alb,vec3(.33))-.2)*.5);
    if(flatg>0.){vec3 g=mix(textureGrad(tG,vP.xz*.42,gX.xz*.42,gY.xz*.42).rgb,textureGrad(tG,vP.zx*.11,gX.zx*.11,gY.zx*.11).rgb,.35)*vec3(1.35,1.25,1.2);
    vec3 pe=textureGrad(tPb,vP.xz*.62,gX.xz*.62,gY.xz*.62).rgb*vec3(1.0,.86,.72);
    float shore=1.-smoothstep(.12,.55,hi+(fbm(vP.xz*1.3)-.5)*.5);g=mix(g,pe,shore);
    alb=mix(alb,g,flatg);n=normalize(mix(n,N+(textureGrad(tGN,vP.xz*.42,gX.xz*.42,gY.xz*.42).xzy*2.-1.)*vec3(.9,0.,-.9),flatg));}
  }else if(vL.z<1.5){alb=texture2D(tS1,vUV).rgb*vec3(1.12,.92,.76);n=bump(N,vP,vec2(vUV.x,-vUV.y),texture2D(tS1N,vUV).xyz*2.-1.);}
  else{alb=texture2D(tS2,vUV).rgb*vec3(1.35,1.06,.84);n=bump(N,vP,vec2(vUV.x,-vUV.y),texture2D(tS2N,vUV).xyz*2.-1.);}
  { float dl=length(vP-uCam),dk=smoothstep(30.,5.,dl);if(dk>0.&&uLite<.5){vec3 q=vP*1.15+1.7;alb*=mix(1.,clamp(.34+dot(triC(tB,q,1.15,w),vec3(.33))/.19*.66,.35,1.7),dk*.7);n=normalize(n+triN(tBN,q,1.15,w)*.7*dk);}      // finer grain close by
    alb=mix(alb,dot(alb,vec3(.35,.5,.15))*vec3(1.10,1.,.90),.30); }
  // broad colour bands, so the texture never looks repeated
  float band=vP.y+1.3*big+.03*vP.x;
  alb*=mix(vec3(.84,.80,.80),vec3(1.16,1.07,1.0),smoothstep(.25,.75,vn(vec2(band*.9,3.))*.65+big*.45));
#if WORLD==0
  float mouth=0.;if(s>195.){vec2 f=spring(vP);wet=max(wet,f.x*.9);mouth=f.y;}
#if WORLD==0
  // the spray wets the rock on both sides, wider towards the foot of each fall
  if(s>195.){float w=0.,q=(vn(vP.xy*vec2(.8,.35))-.5)*1.6+(vn(vP.xy*vec2(3.1,.9))-.5)*.7;for(int i=0;i<8;i++){vec4 f=uFall[i];float k=clamp((f.z-vP.y)/(f.z+2.6),0.,1.);w=max(w,smoothstep(2.4+3.4*k,1.+1.7*k,abs(vP.x-f.x-f.w*k)/f.y+q)*step(vP.y,f.z));}wet=max(wet,w);}
#endif
#endif
  alb*=mix(1.,.45,wet);
  alb=mix(alb,vec3(dot(alb,vec3(.35,.5,.15))),.22*uReal);
  float sh=dot(N,uSun)<-.12&&kk<=0.?0.:shade(vP+N*.05);        // what faces away from the sun needs no shadow
  vec3 real=sunlit(alb,N,n,V,vL.x,vL.y,wet,sh);

#if WORLD==0
  real*=1.-.93*mouth;
#else
  if(kk>0.){gl_FragColor=vec4(airP(mix(paint(real),coat(vP,N,0.,vL.x,sh),kk)+front(kk,vP),vP),1.);return;}
#endif
  gl_FragColor=vec4(air(real,vP),1.);
}`;

/* ---------- water ---------- */
// the water's own waves: many small wave trains, each pushing the next. xy: slope, z: height, about 0 to 1
const WAVES = `vec3 waves(vec2 p,int n){float f=1.25,a=1.,s=1.05,it=0.,h=0.,sum=0.;vec2 g=vec2(0.);for(int i=0;i<n;i++){vec2 d=vec2(sin(it),cos(it)*1.25);float x=dot(d,p)*f+uTime*s,w=exp(sin(x)-1.),k=w*cos(x);p-=d*k*a*.24;h+=w*a;g+=d*k*f*a;sum+=a;a*=.80;f*=1.19;s*=1.075;it+=2.3999;}return vec3(g,h)/sum;}
const float SWELL=.13;`;
const waterVS = `varying vec3 vP;varying vec4 vR;varying float vH;uniform mat4 uMirror;uniform float uTime,uReach;uniform sampler2D tBed;${WAVES}
void main(){vec3 p=position;float l=length(p.xz);p.xz+=cameraPosition.xz;p.z=min(p.z,5.);p.y=${WATER.toFixed(1)};vH=.4;
#if WORLD==2
  p.y-=20.*texture2D(tBed,vec2(.5,clamp(1.+p.z/240.,0.,1.))).a;      // the sand goes down into the trench
#endif
  vR=uMirror*vec4(p,1.);
#if WORLD==0
  vec2 b=vec2((p.x+60.)/120.,1.+p.z/240.);float dp=b.x>0.&&b.x<1.&&b.y>0.?texture2D(tBed,b).r:1.,k=clamp((uReach-length(p))*.12,0.,1.)*smoothstep(75.,20.,l);if(k>0.){vH=waves(p.xz,7).z;p.y+=(vH-.40)*SWELL*k*(.25+.75*smoothstep(.02,.4,dp));}
#endif
  vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const waterFS = COMMON + `
`+dream.RIPPLES+`uniform sampler2D tMirror,tW1,tW2,tBed,tPb;
#if WORLD==0
#endif
uniform vec4 uFoot[9];uniform sampler2D tShore;         // uFoot: where the falls land: x, z, how wide, how strong. The last is the one you cut open. tShore: where rock stands in the river, see shore.js
varying vec3 vP;varying vec4 vR;varying float vH;
vec4 shoreAt(vec2 p){vec2 b=vec2((p.x+60.)/120.,-p.y/240.);return mix(texture2D(tShore,b),vec4(1.,0.,.502,.5),smoothstep(.985,.999,max(abs(b.x*2.-1.),abs(b.y*2.-1.))));}
float feet(vec2 p){float o=0.;for(int i=p.y<-150.?0:8;i<9;i++){vec4 f=uFoot[i];if(f.w<=0.)continue;float r=length((p-f.xy)/vec2(1.,1.35))/f.z,g=.5+.5*sin(r*7.-uTime*3.2+vn(p*1.3)*3.);o=max(o,f.w*smoothstep(3.6,.7,r)*(.62+.38*g*smoothstep(.6,1.6,r)));}return o;}
`+WAVES+`
vec2 nrm(sampler2D t,vec2 p){return texture2D(t,p).xy*2.-1.;}
// waves are carried by the current: two copies slide along and take turns, so they never stretch
vec2 flow(vec2 p,vec2 f,float sc,float spd){
  float t=uTime*spd,a=fract(t),b=fract(t+.5),k=abs(a*2.-1.);vec2 d=f/spd*.55;
  return mix(nrm(tW1,(p-d*(a-.5))*sc)+nrm(tW2,(p-d*(a-.5))*sc*1.83+.3)*.7,nrm(tW1,(p-d*(b-.5))*sc+.47)+nrm(tW2,(p-d*(b-.5))*sc*1.83+.81)*.7,k);
}
`+GROUND+`
vec4 bedMap(vec2 p){vec2 b=vec2((p.x+60.)/120.,-p.y/240.);if(b.x<0.||b.x>1.||b.y>1.||b.y<0.)return vec4(1.,.5,.25,1.);return texture2D(tBed,vec2(b.x,1.-b.y));}
vec4 bedAt(vec2 p){vec4 m=bedMap(p);
#if WORLD!=4
  m.r=mix(m.r,1.,smoothstep(-116.,-134.,p.y));
#endif
  return m;}      // past the canyon the river runs out into a deep lake
void waves_(){
  vec3 d=uCam-vP;float l=length(d);vec3 V=d/l;vec2 p=vP.xz;
  vec4 m=bedAt(p);
#if WORLD==3
  { vec4 b=shoreAt(p);gBank=vec3(b.r*3.,b.g*smoothstep(.02,.2,b.r),feet(p)); }
#endif
#if WORLD>0
  float kk=spread(vP);if(kk>=1.){vec3 g=airP(ground(vP,vR,tMirror,V,1.-smoothstep(.02,.25,m.r)),vP);
#if WORLD==2
    g=mix(g,dome(-V),smoothstep(26.,95.,length(vP-uCam)));
#endif
    gl_FragColor=vec4(g,1.);return;}
#endif
  vec2 f=vec2((m.g-.502)*2.,-m.b);
#if WORLD==0
  vec4 bank=shoreAt(p);float wall=bank.r*3.;vec2 run=vec2((bank.b-.502)*2.,0.);run.y=-sqrt(max(1.-run.x*run.x,0.));f=run*(.12+1.55*bank.a);      // fast in the middle and where it is narrow, slow along the banks, and it parts around rocks
#endif
  float depth=m.r*1.6;
  // three sizes of real ripple: long swell, river chop, fine wrinkles
  vec2 w=flow(p,f*.55,.050,.10)*.50+flow(p,f*.8,.17,.22)*.66+flow(p+3.,f,.55,.42)*.62*smoothstep(38.,6.,l);
  w+=nrm(tW2,p*.021+vec2(.002,.004)*uTime)*.55;
  float calmer=mix(.55,1.,smoothstep(.02,.35,depth))*(1./(1.+l*.012));
  float sr=-p.y,cut=1.-smoothstep(20.,50.,sr+(fbm(p*.3)-.5)*14.);
#if WORLD==0
  float kk=spread(vP);cut*=1.-kk;
#endif
  // cut-paper water: many short, thin ridges lying across the river
  float rk=0.,lip=0.,edge=0.;
  if(cut>.001){
    float bend=.22*sin(p.x*1.5+sr*.5)+.50*(vn(p*vec2(1.1,.8))-.5)+.24*(vn(p*vec2(3.7,2.4)+9.)-.5)+.07*(vn(p*vec2(11.,5.))-.5),far=smoothstep(5.,11.,l);
    for(int i=0;i<2;i++){                                // fine ridges close by, wider ones farther off
      float k=i==0?1.-far:far;if(k<.01)continue;
      float rq=(sr+bend-uTime*.035)*(i==0?15.:8.),rw=fwidth((sr+bend)*(i==0?15.:8.)),f1=fract(rq),id=floor(rq);
      float broken=smoothstep(.40,.66,vn(vec2(p.x*(i==0?2.6:1.5)+id*3.7,id*1.3))*.7+.3*vn(vec2(p.x*(i==0?7.:3.)+id,id*2.1)));
      float v=k*(1.-smoothstep(.45,1.2,rw));rk+=v;
      lip+=v*smoothstep(.50,.78,f1)*(1.-smoothstep(.86,.98,f1))*broken;edge+=v*smoothstep(.84,.95,f1)*broken;
    }
    rk*=cut;
  }
  w=mix(w,w*.35,cut);vec3 rip=ripples(p);w+=rip.xy*2.6;
#if WORLD==0
  vec2 away=vec2(0.);if(wall<1.6&&l<60.){away=vec2(shoreAt(p+vec2(.16,0.)).r-shoreAt(p-vec2(.16,0.)).r,shoreAt(p+vec2(0.,.16)).r-shoreAt(p-vec2(0.,.16)).r);away/=max(length(away),1e-3);      // small waves run out from every rock
    w+=away*cos(wall*19.-uTime*2.7+vn(p*1.9)*4.)*exp(-wall*2.4)*(.35+.9*bank.a)*smoothstep(60.,20.,l)*1.1*(1.-cut);}
#endif

  vec2 sw=vec2(0.);float crest=0.;
#if WORLD==0
  { float live=(1.-cut)*calmer;if(live>.01){vec3 wv=waves(p,l<9.?17:l<30.?11:7);sw=wv.xy*.115*live*(.30+.70*smoothstep(.02,.4,depth*.6));crest=smoothstep(.40,.80,wv.z)*live;w*=1.05;
    float by=smoothstep(22.,4.,l);if(by>0.){float gust=.35+.65*smoothstep(.30,.70,vn(p*.28+uTime*vec2(.05,.12)));sw+=(waves(mat2(.77,.64,-.64,.77)*p*2.1+wv.xy*.3,6).xy*.085+waves(mat2(.6,-.8,.8,.6)*p*5.3+wv.yx*.4,5).xy*.060)*live*by*gust;}} }
#endif
  vec3 n=normalize(vec3(-sw.x+w.x*.155*calmer+rk*.05*(vn(p*3.)-.5),1.,-sw.y+w.y*.155*calmer+rk*(lip*.14-.05)));
  float nv=max(dot(n,V),0.);float F=.02+.98*pow(1.-nv,5.);F=mix(F,F*.82,smoothstep(20.,90.,l));
  // the mirror image, broken up by the ripples and drawn out toward the eye
  vec2 uv=vR.xy/vR.w;vec2 off=vec2(dot(n.xz,vec2(-V.z,V.x))/max(length(V.xz),.05)*.30,dot(n.xz,V.xz)*.95);
  uv+=vec2(-off.x,off.y)*(.55+.45*smoothstep(0.,14.,l));
  float sm=.0024+.0036*smoothstep(4.,60.,l);
  vec3 refl=(texture2D(tMirror,clamp(uv,.002,.998)).rgb*2.+texture2D(tMirror,clamp(uv+vec2(0.,sm*2.),.002,.998)).rgb+texture2D(tMirror,clamp(uv-vec2(0.,sm*2.),.002,.998)).rgb)*.25;
  // looking down into it: pebbles on the bed, bent by the surface, losing red first as it gets deeper
  vec3 rd=refract(-V,n,.75);float path=depth/max(-rd.y,.3);vec2 bp=p+rd.xz*path;
  float cz=abs(nrm(tW1,bp*.33+vec2(.03,.05)*uTime).x+nrm(tW2,bp*.41-vec2(.04,.02)*uTime).y);float caus=pow(clamp(1.-cz*1.7,0.,1.),5.);
  vec3 peb=mix(texture2D(tPb,bp*1.05).rgb,texture2D(tPb,bp.yx*.37+.4).rgb,.35)*vec3(.95,.84,.70);
  vec3 lightIn=vec3(1.0,.74,.50)*(.55+.55*max(dot(-V,uSun),0.));
  float sun=mix(shade(vP+vec3(0.,.05,0.)),1.,uDusk);
  peb*=lightIn*(.85+caus*.7*smoothstep(.05,.4,depth)*sun)*mix(.62,1.,sun);
  float real=smoothstep(26.,80.,-vP.z);
  vec3 absb=exp(-path*mix(vec3(1.6,.88,1.02),vec3(1.65,.95,1.15),real));
  vec3 deep=mix(vec3(.016,.044,.037),vec3(.016,.038,.032),real)*(.65+.6*max(dot(-V,uSun),0.));
  vec3 body=peb*absb+deep*mix(.80,1.,sun)*(1.-absb);
  float toSun=pow(max(dot(reflect(-V,vec3(0.,1.,0.)),uSun),0.),7.);   // the bright path under the sun
  vec3 teal=mix(vec3(.010,.060,.066),vec3(.035,.125,.125),vn(p*vec2(3.,1.2)))*(.8+.4*lip);teal=mix(teal,vec3(.15,.125,.095),.55*(1.-smoothstep(.0,.35,depth)));teal*=mix(.75,1.,sun);
  body=mix(body,teal,cut*.94);
  body=paint(body);vec3 c=mix(body,refl,clamp(F,0.,1.)*mix(1.,.62,cut));
  vec3 cream=mix(vec3(.20,.21,.18),vec3(.72,.54,.29),smoothstep(.10,.75,toSun));cream=paint(cream);
  cream*=mix(.45,1.,sun);c=mix(c,cream,min(lip*cut,1.)*(.22+.66*smoothstep(.05,.6,toSun)));c=mix(c,cream*vec3(1.05,.80,.55)*.8,(cut-rk)*.14*smoothstep(.1,.7,toSun));
  c*=1.-rk*edge*.62;
  c+=vec3(1.0,.66,.34)*rip.z*.16;
#if WORLD==0
  c+=paint(vec3(.030,.058,.043)*(.30+1.5*pow(max(dot(-V,normalize(vec3(uSun.x,0.,uSun.z))),0.),3.))*crest*(1.-F));                    // light shining through the tops of the waves
#endif
  // sun sparkle, softer with distance
  vec3 h=normalize(V+uSun);float nh=max(dot(n,h),0.);float gl=mix(900.,190.,smoothstep(4.,70.,l));
  c+=paint(vec3(1.9,1.10,.48))*(1.-uDusk)*(pow(nh,gl)*2.6+pow(nh,gl*.12)*.05)*smoothstep(3.,12.,-vP.z)*mix(.25,1.,sun);
#if WORLD==0
  { float fo=feet(p);
    if(fo>0.){float t=vn(p*2.6+w*2.+vec2(0.,uTime*.5))*.55+vn(p*8.+w*3.-vec2(0.,uTime*.9))*.45;c=mix(c,paint(vec3(.74,.76,.80)+vec3(.35,.22,.10)*toSun),smoothstep(1.05-fo,1.45-fo*.9,t+.28)*.85);} }      // the churned water under the falls
#endif
  // thin broken foam where water meets rock
  float lap=sin(depth*26.-uTime*1.1+vn(p*1.7)*5.)*.5+.5;float ed=1.-smoothstep(.0,.20,depth);
  float lace=smoothstep(.52,.78,vn(p*7.+w*1.5)*.6+vn(p*17.+w*2.)*.4+ed*.16);
  c=mix(c,paint(vec3(.82,.66,.52)),lace*ed*(.2+.5*lap)*.42*(1.-cut));
#if WORLD==0
  if(cut<.99&&l<90.){                                    // white water: a line that comes and goes along every rock, more where the current runs into one, and streaks behind it that drift away
    float near=1.-smoothstep(45.,90.,l),t=uTime*.16,a=fract(t),b=fract(t+.5),k=abs(a*2.-1.);vec2 sd=vec2(-run.y,run.x),dr=f*6.2;
    vec2 u=vec2(dot(p-dr*(a-.5),sd),dot(p-dr*(a-.5),run)),v=vec2(dot(p-dr*(b-.5),sd),dot(p-dr*(b-.5),run))+5.;
    float n1=mix(vn(u*vec2(7.,2.1))*.6+vn(u*vec2(19.,7.))*.4,vn(v*vec2(7.,2.1))*.6+vn(v*vec2(19.,7.))*.4,k),n2=vn(p*13.+w*1.5)*.6+vn(p*31.+w*3.)*.4;
    float lp=.05+.07*vn(p*2.3+vec2(0.,uTime*.45))+.035*sin(uTime*1.25+vn(p*.7)*11.),bow=max(-dot(run,away),0.)*bank.a,line=smoothstep(lp+.07+l*.002,lp*.5,wall)*smoothstep(.30,.58,n2+.25*bow);
    float push=bow*exp(-wall*3.6)*smoothstep(.30,.62,n2)*1.4,tail=bank.g*smoothstep(.02,.18,wall)*(.35+bank.a),fleck=smoothstep(.55,.95,bank.a)*smoothstep(.55,.80,vn(p*.22+9.));
    float fm=max(max(line*.80,push),max(smoothstep(.80-.42*tail,.98-.34*tail,n1)*min(1.,tail*2.2),smoothstep(.74,.86,n1)*fleck*.45));
    c=mix(c,paint(mix(vec3(.46,.47,.52),vec3(.98,.80,.60),.25+.75*toSun)*mix(.6,1.,sun)),clamp(fm,0.,1.)*.78*near*(1.-cut));}
#endif

#if WORLD==0
  { float q=vn(p*6.+sw*4.)*.6+vn(p*19.)*.4,h=smoothstep(.2,.6,kk)*smoothstep(1.,.6,kk);c+=front(kk,vec3(p.x,0.,p.y)*1.3)*.5+vec3(3.4,1.9,.65)*smoothstep(.62,.80,q)*h;}      // the edge of the change, glittering over the water
#else
  c=mix(c,ground(vP,vR,tMirror,V,1.-smoothstep(.02,.25,m.r)),kk)+front(kk,vP);
#endif
  gl_FragColor=vec4(airP(c,vP),1.);
}
void main(){waves_();gl_FragColor.a=1.-uFar*smoothstep(-219.,-222.-uMeet,vP.z);}`;

/* ---------- trees, birds, sky dome ---------- */
const treeVS = GROW + `
attribute vec4 iP;attribute vec2 iT;varying vec2 vUV;varying vec3 vP;varying float vL;varying float vH;uniform float uTime;
void main(){
  vec3 c=iP.xyz;float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;vec2 q=position.xy*clamp(up*1.2-.1,0.,1.);vec2 f=normalize(vec2(cameraPosition.x-c.x,cameraPosition.z-c.z)+1e-4);
  float flip=fract(iP.w*91.7)>.5?1.:-1.;vec3 r=vec3(f.y,0.,-f.x);
  vec3 p=c+(r*q.x*flip+vec3(0,1,0)*q.y)*iP.w;p.x+=sin(uTime*1.1+c.x*3.+c.z)*.012*q.y*q.y;
  float k=floor(iT.x+.5);vUV=vec2((q.x+.5+mod(k,2.))*.5,(q.y+(k<1.5?1.:0.))*.5);vP=p;vL=iT.y;vH=q.y;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`;
const treeFS = COMMON + `
uniform sampler2D tT;varying vec2 vUV;varying vec3 vP;varying float vL,vH;uniform vec2 uCarve;uniform float uClip;
float iem(vec2 e){return 6.28*vn(e*3.);}
void main(){
  vec4 t=texture2D(tT,vUV);if(t.a<.42)discard;
  vec4 q=uShadowM*vec4(vP,1.);float sh=uSunK.w<.5?1.:texture(uShadow,vec3(q.xy,q.z-.9*uSunK.z));
  vec3 a=t.rgb*vec3(1.05,.95,.62)+.008;
  vec3 V=normalize(vP-uCam);
  vec3 c=a*(vec3(1.0,.66,.40)*vL*1.1*(.45+.55*vH)+.05)+a*vec3(1.9,1.45,.85)*sh*(.45+.30*pow(max(dot(V,uSun),0.),3.))*(.55+.45*vH);
  float carve=1.-smoothstep(uCarve.x,uCarve.y,-vP.z);
#if WORLD==0
  carve*=1.-spread(vP);                                   // the paper trees come alive too
#endif
  c=mix(c,mix(vec3(.56,.37,.22),vec3(.62,.20,.05),smoothstep(14.,30.,-vP.z))*(.14+vL*.75)*(.35+dot(t.rgb,vec3(1.9)))*(.6+.5*vH),carve*.92);c=paint(c);
#if WORLD>0
  float kk=spread(vP),lum=dot(t.rgb,vec3(.4,.5,.1));
#if WORLD==1
  { float sn=smoothstep(.02,.20,lum+(vn(vP.xy*9.+vP.z*7.)-.5)*.12)*(.45+.4*vH);vec3 li=mix(vec3(.50,.60,.72)+vec3(1.9,1.35,.9)*sh*.5,vec3(.10,.155,.21),uDark);c=mix(c,mix(t.rgb*.8+.01,vec3(.78,.84,.88)*(.55+min(lum*4.,.5)),sn)*li*(.55+.45*vH),kk); }      // hoar frost
#elif WORLD==2
  if(kk>.5)discard;
#elif WORLD==3
  { vec2 e=vec2(vP.x+vP.z,vP.y);float bare=vn(e*21.)*.55+vn(e*7.)*.45;if(kk>.5&&vH>.22&&bare>.47&&t.a<.995-.25*lum)discard;if(kk>.5&&vH>.30&&bare>.60)discard;      // the leaves are gone in places
    float em=smoothstep(.60,.78,vn(e*vec2(52.,40.))*.5+vn(e*17.+vec2(0.,-uTime*.3))*.5)*smoothstep(.25,.8,vH),ed=smoothstep(.36,.46,bare);
    c=mix(c,vec3(.060,.030,.018)*(.12+lum*5.)*(.4+.6*vH)+vec3(3.6,.66,.06)*em*(.35+lum*4.)*(.5+.5*sin(uTime*2.+iem(e)))+vec3(.55,.09,.012)*ed*lum*3.+vec3(.34,.07,.012)*lum*(1.-vH),kk)+front(kk,vP); }      // burnt, still glowing
#else
  { vec3 q=vec3(0.);float y=level(vP),i=floor(y);for(int k=-1;k<2;k++){float d=(y-i-.5-float(k))*GAP;q+=tube(i+float(k))/(.3+d*d*2.);}c=mix(c,(t.rgb*vec3(.92,1.02,.86)+.003)*(.5+.5*vH)*(q*.5+vec3(.26,.31,.42)+vec3(.6,.67,.85)*vL*.6),kk); }
#endif
#endif
  gl_FragColor=vec4(airP(c,vP),1.);
}`;
let scans;
const birdVS = `attribute vec4 aB;uniform float uTime;varying vec3 vP;void main(){
  float t=uTime*.10+aB.x*.13;vec3 c=vec3(sin(t+aB.x*.35)*15.+aB.y*3.,11.+aB.z*3.2+sin(t*2.+aB.x)*1.2,-196.+cos(t+aB.x*.35)*17.+aB.y*3.);
  vec3 dir=normalize(vec3(cos(t+aB.x*.35)*15.,0.,-sin(t+aB.x*.35)*17.)),sd=vec3(-dir.z,0.,dir.x);
  float fl=sin(uTime*5.+aB.x*4.)*smoothstep(-.2,.6,sin(uTime*.7+aB.x*2.));
  vec3 p=c+(sd*position.x+dir*position.z+vec3(0,1,0)*abs(position.x)*(.25+.6*fl))*.5;
  vP=p;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`;
const birdFS = COMMON + `varying vec3 vP;void main(){
#if WORLD==3
  if(uTurn>.5)discard;
#elif WORLD==4
  gl_FragColor=vec4(airP(glare(vP.x*.05+uTime*.1)*1.4,vP),1.);return;
#endif
  gl_FragColor=vec4(air(vec3(.025,.018,.02),vP),1.);}`;
const fallVS = `attribute vec4 aK;varying vec4 vF;varying vec3 vP,vN;void main(){vF=aK;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*w;}`;
const fallFS = COMMON + `varying vec4 vF;varying vec3 vP,vN;uniform float uClip,uPour;void main(){
  if(vP.y<uClip||vP.y<uPour)discard;float a=vF.x,q=vF.y,H=vF.z,id=floor(vF.w),ly=floor(fract(vF.w)*2.),sd=id*7.3+ly*19.,l=length(vP-uCam);
#if WORLD==2
  if(turned()>.5)discard;
#elif WORLD==3
  if(uTurn>.5){                                           // lava: thick and slow, bright where it is fresh, with a dark skin that tears as it drops
    if(ly>.5)discard;float d=q*H,x=a*1.7+.35*(vn(vec2(d*.7,sd))-.5),fl=d*.30-uTime*.14/(1.+.4*abs(a)),st=vn(vec2(x*3.+sd,fl*2.2))*.55+vn(vec2(x*8.+sd,fl*4.5))*.30+vn(vec2(x*19.,fl*9.))*.15,w=abs(a)+(vn(vec2(d*1.1+sd,a>0.?3.:8.))-.5)*.55+(vn(vec2(d*4.,a>0.?5.:1.)-uTime*vec2(.5,0.))-.5)*.16;if(w>.80)discard;
    vec3 t=texture2D(tM1,vec2(x*.28+sd*.13,fl*.55)).rgb;float ed=smoothstep(.80,.25,w),h=clamp(smoothstep(.10,.60,t.r-t.b)*.55+smoothstep(.36,.68,st)*.85-.42*(1.-ed)+.10*smoothstep(.12,.0,q),0.,1.25),rl=(st-vn(vec2((x+.07)*3.+sd,fl*2.2))*.55-vn(vec2((x+.07)*8.+sd,fl*4.5))*.30-.08);
    vec3 c=vec3(.050,.022,.016)*(1.+3.*rl)+t*.05+mix(vec3(1.05,.060,.003),vec3(6.0,2.15,.33),smoothstep(.15,1.05,h))*h*(.92+.08*sin(uTime*2.+d));gl_FragColor=vec4(airP(c,vP),smoothstep(.80,.74,w));return;}
#endif
  // water: the pattern is laid out in falling time, so it speeds up and stretches by itself on the way down. Many thin threads, thick in the middle, torn at the sides and at the foot of every drop
  float T=sqrt(q*H+.05),t=T*1.25-uTime*1.35,x=a+(vn(vec2(T*1.3-uTime*.4,sd))-.5)*.10;
  float s1=vn(vec2(x*4.+sd,t*.55)),s2=vn(vec2(x*15.+sd*2.,t*1.1)),s3=vn(vec2(x*41.+sd,t*2.3)),s4=vn(vec2(x*97.+sd,t*4.2)),body=s1*.26+s2*.28+s3*.26+s4*.20,foam=smoothstep(.70,1.,q),far_=smoothstep(26.,70.,l);
  float thick=1.12-1.15*pow(abs(a),1.5)-.30*ly-.10*foam,al=smoothstep(.30,.86,thick*.62+(body-.5)*mix(1.9,1.3,far_)+.10)*(1.-smoothstep(.80,1.02,q+(s2-.5)*.34+(s3-.5)*.20))*smoothstep(.0,.05,q+.05*(s2-.5))*(1.-.40*ly);
  float lum=.50+.75*smoothstep(.34,.70,body)+(s3-.5)*.45+.30*foam;vec3 V=normalize(vP-uCam);float back=pow(max(dot(V,uSun),0.),2.);
  vec3 col=mix(vec3(.30,.35,.37),vec3(.84,.83,.80),smoothstep(.35,1.05,lum))*lum*(vec3(.62,.60,.62)+vec3(1.05,.62,.30)*back);
#if WORLD==4
  { vec3 k=vec3(0.);float y=level(vP),i=floor(y);for(int j=-1;j<2;j++){float z=(y-i-.5-float(j))*GAP;k+=tube(i+float(j))*step(.52,hash(vec2(i+float(j),3.)))/(.25+z*z);}col=mix(col,lum*(k*.50+vec3(.13,.15,.22)),uTurn); }     // white water, lit by the tubes beside it
#endif
  gl_FragColor=vec4(air(col,vP),clamp(al*1.05,0.,.96));}`;
const mistVS = `attribute vec4 iM;varying vec2 vQ;varying float vA;varying vec3 vP;uniform float uTime;void main(){
  float k=iM.w<1.?1.:.36,t=fract(uTime*.045/k+iM.w);vec3 c=iM.xyz+vec3(sin(iM.w*40.+uTime*.2)*1.2,t*4.6,t*3.)*k;float z=(2.2+t*5.)*k;vA=smoothstep(0.,.2,t)*(1.-t)*(1.-t);
#if WORLD==0
  vA*=iM.w<1.?.8:.4;
#endif
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);c=(modelMatrix*vec4(c,1.)).xyz;vP=c+normalize(cameraPosition-c)*2.2*k+r*position.x*z+vec3(0,1,0)*position.y*z*.8;vQ=position.xy;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const mistFS = COMMON + `varying vec2 vQ;varying float vA;varying vec3 vP;void main(){float r=length(vQ);
#if WORLD==1||WORLD==2||WORLD==4
  if(turned()>.5)discard;
#elif WORLD==3
  if(uTurn>.5){float a=smoothstep(1.,.0,r)*vA*smoothstep(-2.6,-.9,vP.y)*(.4+.8*fbm(vP.xy*.7+uTime*.12));gl_FragColor=vec4(vec3(.75,.17,.03),a*.5);return;}
#endif
#if WORLD==0
  float a=smoothstep(1.,.0,r)*vA*smoothstep(-2.6,-.9,vP.y)*(.55+.6*fbm(vP.xy*.7+uTime*.12));vec3 v=normalize(vP-uCam);float back=pow(max(dot(v,uSun),0.),3.);gl_FragColor=vec4(airP(paint(mix(vec3(.60,.64,.74),vec3(1.25,.98,.74),.25+.75*back)),vP),a*.62);
#else
  float a=smoothstep(1.,.0,r)*vA*smoothstep(-2.6,-.9,vP.y)*(.55+.6*fbm(vP.xy*.7+uTime*.12));gl_FragColor=vec4(paint(vec3(.98,.76,.55)),a*.42);
#endif
}`;
const skyVS = `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.);gl_Position=p.xyww;}`;
const skyFS = COMMON + SKY + `uniform float uDisc;varying vec3 vD;void main(){
  vec3 v=normalize(vD),c0;
#if WORLD>0
  float kk=turned();if(kk>=1.){gl_FragColor=vec4(dome(v),1.);return;}
#endif
  float dk=uDark,sink=.40*smoothstep(0.,.8,dk),y=max(v.y,0.);
#if WORLD==0
  if(dk>=1.)c0=airN(v);else
#endif
  {
  c0=dusky(sky(sink>0.?normalize(v+vec3(0.,sink,0.)):v,uDisc),dk)*(1.+dk*1.2);
  if(dk>0.){                                             // the sun has gone: afterglow below, night above
    float side=exp(-pow(atan(v.x,-v.z)*1.1,2.));vec3 g=mix(vec3(1.05,.30,.16)*(.35+.75*side),vec3(.36,.10,.32),smoothstep(0.,.17,y));g=mix(g,vec3(.030,.026,.125),smoothstep(.10,.52,y));
    c0=mix(c0,g+c0*.35,smoothstep(.30,1.,dk));c0=mix(c0,airN(v),smoothstep(.55,1.,dk));}
  }
  vec3 c=c0;
#if WORLD==0
  if(dk>0.)c=heaven(c,v,dk,dk<1.?gCover*(1.-smoothstep(.50,.98,dk)):0.);
  if(uPic<1.){vec3 a=airE(normalize(vec3(v.x,.03,v.z)));float k=smoothstep(.35,1.,dk);c=mix(c,hills(c,v,mix(vec3(.17,.060,.036),vec3(.012,.013,.020),k),mix(vec3(.46,.185,.105),vec3(.055,.070,.105),k),a,1.15),1.-uPic);}
#endif
#if WORLD>0
  c=mix(c,dome(v),kk);
#endif
  gl_FragColor=vec4(c,1.);}`;

/* ---------- the picture ---------- */
const paperVS = carve.WOODV + `attribute float aS;varying vec2 vUV;varying float vS,vD;varying vec2 vI;varying vec3 vP;uniform vec4 uRect;uniform float uFlat;
void main(){vUV=uv;vI=mix(uRect.xy,uRect.zw,vec2(uv.x,1.-uv.y));vS=aS;vP=position;vec3 q=position;if(uFlat<1.)q*=pow(-q.z/5.2,uFlat-1.);q=dropped(q);
  vec4 m=viewMatrix*vec4(q,1.);vD=uFlat<1.||uCut.w>.5?9.:-m.z;gl_Position=projectionMatrix*m;}`;
// The last pass applies a film curve; undo it here so the picture keeps its exact colours.
const paperFS = COMMON + ALIVE + FACE + carve.WOOD + `
uniform sampler2D tP;uniform float uKeep,uFlat;uniform float uRound;varying vec2 vUV,vI;varying float vS,vD;varying vec3 vP;
vec3 unfilm(vec3 y){y=min(y,vec3(.985));vec3 A=2.51-y*2.43,B=.03-y*.59,C=-y*.14;return (-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A);}
void main(){
  if(uGone>1.3){grain(vP);gWay=triW(normalize(cross(dFdx(vP),dFdy(vP))));gNear=smoothstep(1.3,2.3,uGone);}
  if(uKeep<.5&&length(vI/800.-1.)>.9)discard;
  vec4 t=texture2D(tP,vUV);float a=t.a;if(a<.004)discard;vec3 c0=unfilm(t.rgb),c=face(c0,vI,vS,0.);
  bool here=cutHere(vI);float go=giveWay(vI,vS)*smoothstep(.25,.9,vD);if(go<.004||here&&uCut.x>.999&&uCut.z>.999&&(go*=noSky(vI,vS))<.004)discard;vec3 al=here?mix(c,live(c0,vI,vS,vP,0.,uRound),uCut.z):c;wood(c,a,al,vI,vS,uRound);if(gWood<1.&&(uCut.x<=.999||uCut.z<=.999))a*=mix(1.,noSky(vI,vS),(1.-gWood)*uCut.z);a*=go;if(a<.004)discard;
  gl_FragColor=vec4(c,a);
}`;
const wallFS = COMMON + `uniform float uA,uNight,uHole;uniform vec3 uSpill;varying vec3 vP;
vec3 unfilm(vec3 y){vec3 A=2.51-y*2.43,B=.03-y*.59,C=-y*.14;return (-B+sqrt(max(B*B-4.*A*C,0.)))/(2.*A);}
vec3 wallCol(vec2 p){
  float v=clamp(p.y*.5+.5,0.,1.);
  vec3 c=mix(vec3(.002,.004,.012),vec3(.030,.047,.068),smoothstep(.15,1.05,v));c+=vec3(.10,.135,.155)*exp(-dot((p-vec2(.12,1.02))*vec2(.85,1.25),(p-vec2(.12,1.02))*vec2(.85,1.25))*2.2);
  c+=(hash(gl_FragCoord.xy)-.5)*.0012;return unfilm(max(c,0.));
}
void main(){vec2 p=vP.xy;float r=length(p);if(r<uHole)discard;
  if(uNight<=0.){gl_FragColor=vec4(wallCol(p)+uSpill*(exp(-(r-uHole)*7.)*.75+exp(-(r-uHole)*2.)*.25),uA);return;}      // the light from inside falls on the wall around the picture
  float edge=.9+(1.-uNight)*17.;                         // coming home, the wall grows out from around the carving
  gl_FragColor=vec4(wallCol(p),uA*(uNight>0.?1.-smoothstep(edge-7.,edge,r):1.));}`;
const backFS = COMMON + SKY + ALIVE + FACE + carve.WOOD + `uniform float uFlat,uRound;varying vec3 vP;void main(){if(length(vP.xy)>40.5)discard;vec3 v=normalize(vP),w=v;float az=atan(v.x,-v.z)/6.2831853,el=max(degrees(asin(clamp(v.y,-1.,1.)))-3.,-.5);
  float l=dot(texture2D(tSky,clamp(vec2(az/.64+.5,1.-(59.4-el)/60.3),vec2(.002),vec2(.998))).rgb,vec3(.3,.59,.11));vec3 c0=picSky(v,1.,l);float a=1.;vec2 I=vec2(800.+vP.x/45.*800.,800.-vP.y/45.*800.);vec3 c=face(c0,I,90.,1.);float go=giveWay(I,90.);if(go<.004)discard;vec3 al=cutHere(I)?mix(c,live(c0,I,90.,vP,1.,uRound),uCut.z):c;wood(c,a,al,I,90.,uRound);a*=go;if(a<.004)discard;gl_FragColor=vec4(c,a);}`;
/* ---------- final pass ---------- */
const quadVS = `varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}`;
const brightFS = `precision highp float;varying vec2 vUV;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=vec3(0);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1:1,(i==0||i==2)?-1:1);vec3 s=min(texture2D(t,vUV+o*px).rgb,vec3(14.));c+=s/(1.+.15*max(s.r,max(s.g,s.b)));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(.75,2.,l),1.);}`;
const blurFS = `precision highp float;varying vec2 vUV;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUV).rgb*.1964;vec2 a=d*1.411,b=d*3.294,e=d*5.176;c+=(texture2D(t,vUV+a).rgb+texture2D(t,vUV-a).rgb)*.2969+(texture2D(t,vUV+b).rgb+texture2D(t,vUV-b).rgb)*.0945+(texture2D(t,vUV+e).rgb+texture2D(t,vUV-e).rgb)*.0104;gl_FragColor=vec4(c,1.);}`;
const rayFS = `precision highp float;varying vec2 vUV;uniform sampler2D t;uniform vec2 sun;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}void main(){vec2 d=(sun-vUV)*.85/28.;vec2 p=vUV+d*h(gl_FragCoord.xy);vec3 c=vec3(0);float w=1.;for(int i=0;i<28;i++){c+=texture2D(t,p).rgb*w;w*=.955;p+=d;}gl_FragColor=vec4(c/16.,1.);}`;
// Close shadows, worked out from how far away every spot in the picture is.
// red: how open a spot is (dark in corners and under things), green: is something small standing in its light, blue: how far away it is
const NEAR = .05, FAR = 1500, LIN = `uniform highp sampler2D tZ;float lin(float d){return ${(NEAR * FAR).toFixed(1)}/(${FAR.toFixed(1)}-d*${(FAR - NEAR).toFixed(2)});}`;
const closeFS = `precision highp float;varying vec2 vUV;uniform vec2 uT,px;uniform vec3 uL;` + LIN + `
vec3 at(vec2 u){u=(floor(u/px)+.5)*px;float l=lin(textureLod(tZ,u,0.).r);return vec3((u*2.-1.)*uT*l,-l);}
void main(){
  vec2 o=vUV-.25*px;vec3 c=at(o);float l=-c.z;if(l>140.){gl_FragColor=vec4(1.,1.,min(l,1e4),1.);return;}
  vec3 x1=at(o+vec2(px.x,0.))-c,x2=c-at(o-vec2(px.x,0.)),y1=at(o+vec2(0.,px.y))-c,y2=c-at(o-vec2(0.,px.y));
  vec3 n=normalize(cross(abs(x1.z)<abs(x2.z)?x1:x2,abs(y1.z)<abs(y2.z)?y1:y2));
  ivec2 g=ivec2(gl_FragCoord.xy)&3;float k=float((g.x*5+g.y*7+((g.x&g.y)<<1))&15)/16.,a=k*6.2832,R=clamp(.55+.055*l,.55,3.4),s=0.;vec2 r=min(R/(l*uT),vec2(.16)*vec2(uT.y/uT.x,1.));
  for(int i=0;i<TAPS;i++){float q=(float(i)+.3+.7*k)/float(TAPS),b=a+float(i)*2.39996;vec3 v=at(o+vec2(cos(b),sin(b))*r*q)-c;float d=dot(v,v);s+=max(0.,1.-d/(R*R))*max(dot(v,n)/sqrt(d+1e-5)-.10-.0012*l,0.);}
  float ao=max(0.,1.-s*3.3/float(TAPS)),sh=1.,nl=dot(n,uL);
  if(nl>.02&&l<70.){float w=clamp(.30+.05*l,.30,2.2);vec3 p=c+n*(.012+.004*l);
    for(int i=0;i<STEPS;i++){float t=(float(i)+.25+.75*k)/float(STEPS);t*=t;vec3 q=p+uL*w*t;if(q.z>-.06)break;vec2 u=q.xy/(-q.z*uT)*.5+.5;if(u.x<0.||u.x>1.||u.y<0.||u.y>1.)break;float dz=-q.z-lin(textureLod(tZ,u,0.).r);if(dz>.004*l+.006&&dz<.25+.55*w){sh=smoothstep(.35,1.,t);break;}}
    sh=mix(1.,sh,smoothstep(.02,.22,nl)*smoothstep(70.,45.,l));}
  gl_FragColor=vec4(ao,sh,l,1.);}`;
const softFS = `precision highp float;varying vec2 vUV;uniform sampler2D t;uniform vec2 d;void main(){vec3 c=texture2D(t,vUV).rgb;vec2 s=c.rg;float w=1.;for(int i=-3;i<=3;i++){if(i==0)continue;vec3 q=texture2D(t,vUV+d*float(i)).rgb;float k=exp(-float(i*i)*.10)*max(0.,1.-abs(q.b-c.b)/(.03*c.b+.05));s+=q.rg*k;w+=k;}gl_FragColor=vec4(s/w,c.b,1.);}`;
const outFS = `precision highp float;varying vec2 vUV;uniform sampler2D t,b1,b2,ray,tClose;uniform vec2 pc;uniform vec4 uClose;uniform float uFx,uRay,uTime,uFast,uDream,uHush,uRound;uniform vec2 px,uAt;`+LIN+`
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
float L(vec3 c){return sqrt(dot(c,vec3(.3,.59,.11)));}
vec3 glow,dark=vec3(1.);float vig;
vec3 lens(vec3 c){float m=max(c.r,max(c.g,c.b)),k=smoothstep(.45,1.,uFx)*step(uRound,.5);return film(mix(c,vec3(dot(c,vec3(.25,.6,.15))),.5*smoothstep(.6,3.5,m)*k)*mix(1.,1.06,k));}
vec3 S(vec2 u){vec3 c=texture2D(t,u).rgb;return lens((c*mix(dark,vec3(1.),smoothstep(.9,2.6,max(c.r,max(c.g,c.b))))+glow)*vig);}      // what glows is not darkened
vec2 gUV;
void main(){
  gUV=vUV;float z=lin(textureLod(tZ,vUV,0.).r);
  if(abs(uRound-3.)<.5&&uFx>.5){float k=smoothstep(5.,45.,z)*smoothstep(.72,.30,vUV.y);vec2 q=vUV*vec2(px.y/px.x,1.);gUV+=vec2(sin(q.y*95.-uTime*5.1+3.*sin(q.x*23.+uTime*.7)),.6*sin(q.y*61.-uTime*4.+4.*sin(q.x*31.-uTime)))*.00085*k;}      // the air over the lava is hot and trembles
  if(uClose.w>0.&&z<140.){vec2 g=vUV/pc-.5,f=fract(g),b=(floor(g)+.5)*pc,s=vec2(0.);float w=0.;
    for(int i=0;i<4;i++){vec2 o=vec2(i&1,i>>1);vec3 q=texture2D(tClose,b+o*pc).rgb;float k=(mix(1.-f.x,f.x,o.x)*mix(1.-f.y,f.y,o.y)+.01)/(.01+abs(q.b-z)/z);s+=q.rg*k;w+=k;}
    s=mix(vec2(1.),s/w,uClose.w*exp(-z*.012)*smoothstep(140.,90.,z));dark=pow(vec3(max(s.x,.02)),uClose.xyz)*mix(vec3(.42)*(2.-uClose.xyz),vec3(1.),s.y);}
  vec2 q=vUV-.5;vig=(1.-uFx*dot(q,q)*.55)*(1.-.34*uHush);
  glow=uFx*(texture2D(b1,vUV).rgb*.07+texture2D(b2,vUV).rgb*.09+texture2D(ray,vUV).rgb*uRay*.12*mix(.22,1.,smoothstep(25.,170.,z)));      // the rays hang in the air: there is less of it in front of what is near
  glow*=1.+uDream*1.1;glow+=texture2D(b1,vUV).rgb*.05*uDream;
  // light edge smoothing, done on the finished colours so bright edges stay clean
  vec3 m=S(gUV);float a=L(S(gUV+px*vec2(-1,-1))),b=L(S(gUV+px*vec2(1,-1))),c=L(S(gUV+px*vec2(-1,1))),d=L(S(gUV+px)),e=L(m);
  float lo=min(e,min(min(a,b),min(c,d))),hi=max(e,max(max(a,b),max(c,d)));vec2 g=vec2(-((a+b)-(c+d)),(a+c)-(b+d));
  g=clamp(g/(min(abs(g.x),abs(g.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*px;vec3 s=.5*(S(gUV-g/6.)+S(gUV+g/6.)),s2=s*.5+.25*(S(gUV-g*.5)+S(gUV+g*.5));
  float l2=L(s2);vec3 col=(l2<lo||l2>hi)?s:s2;col=mix(m,col,smoothstep(.05,.14,hi-lo)*smoothstep(.0,.25,uFx));
  if(uFast>.02){vec3 z=vec3(0.);float n=h(gl_FragCoord.xy);for(int i=0;i<7;i++){float k=(float(i)+n)/7.;z+=S(vUV+(uAt-vUV)*k*.13*uFast);}col=mix(col,z/7.,smoothstep(.05,.45,length(vUV-uAt))*min(1.,uFast*1.6));}   // speed
  col=mix(col*12.92,1.055*pow(max(col,1e-5),vec3(1./2.4))-.055,step(.0031308,col));
  col+=(h(vUV*vec2(913.,717.)+fract(uTime))-.5)*(.005+.011*uFx);
  gl_FragColor=vec4(col,1.);
}`;

/* ---------- build ---------- */
// Every material exists once per round (WORLD). m.in(w) gives the version for round w; they all share the same values.
const mat = (vs, fs, uniforms = {}, o = {}) => {
  const all = { ...U, ...uniforms }, made = [], make = w => { const m = new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, defines: { WORLD: w }, ...o }); m.uniforms = all; m.in = v => made[v] = made[v] || make(v); return m; };
  return made[0] = make(0);
};
// what moves and throws a shadow: the same shape once more, drawn from where the light is
const castSun = new THREE.Scene(), castDay = new THREE.Scene(), castNight = new THREE.Scene(), liveCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 320), mid = new THREE.Vector3(), MOONLIGHT = new THREE.Vector3(-.550, .550, .628).normalize(), SEALIGHT = new THREE.Vector3(.33, .74, -.586).normalize(), LOWSUN = new THREE.Vector3(.21, .44, -.87).normalize(), FIRESUN = new THREE.Vector3(.08, .36, -.93).normalize();
const cast = (dark, like, fs = 'void main(){gl_FragColor=vec4(1.);}') => { const v = like.material, o = new THREE.Mesh(like.geometry, mat(v.vertexShader, fs, v.uniforms, { side: THREE.DoubleSide })); o.frustumCulled = false; o.userData = { on: like.userData.on, like }; if (o.userData.on) o.layers.mask = 0; (dark ? castNight : castDay).add(o); return like; };
const twins = [], light = on => { for (const f of twins) f(on); };                              // things that have a light version, for the mirror in the water
const twin = (o, thin, at) => { const full = o.geometry; twins.push(on => { o.geometry = on || spot < at ? thin : full; }); };                 // the light version in the mirror, and until you are at metres down the river
let spot = 0; const FARTHER = 40;                       // phones draw the canyon's light version from this many metres on
const lands = [], farSide = [], farShape = [];      // farShape: the same mountains, only as depth, so that they fade as one
let land = null, bedAt = { value: BLACK }, shoreMap = { value: dot1(255, 0, 128, 128) };                       // lands: the canyon of each round, land: the one you are in now
let rocky, rockHush;  let falls = [], back, night, extra, layers = [], wall, water, skyDome, veil, rockFar, shadowRT;
const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fsScene = new THREE.Scene(), fsCam = new THREE.Camera(); fsq.frustumCulled = false; fsScene.add(fsq);
const pass = { bright: mat(quadVS, brightFS, { t: { value: null }, px: { value: new THREE.Vector2() } }), blur: mat(quadVS, blurFS, { t: { value: null }, d: { value: new THREE.Vector2() } }),
  close: mat(quadVS, closeFS.replaceAll('TAPS', phone ? '9' : '14').replaceAll('STEPS', phone ? '7' : '12'), { tZ: { value: null }, uT: { value: new THREE.Vector2() }, px: { value: new THREE.Vector2() }, uL: { value: new THREE.Vector3() } }), soft: mat(quadVS, softFS, { t: { value: null }, d: { value: new THREE.Vector2() } }),
  ray: mat(quadVS, rayFS, { t: { value: null }, sun: { value: new THREE.Vector2() } }),
  out: mat(quadVS, outFS, { t: { value: null }, b1: { value: null }, b2: { value: null }, ray: { value: null }, uFx: { value: 0 }, uRay: { value: 1 }, uFast: { value: 0 }, uDream: { value: 0 }, tClose: { value: null }, tZ: { value: null }, pc: { value: new THREE.Vector2() }, uClose: { value: new THREE.Vector4() }, uAt: { value: new THREE.Vector2(.5, .5) }, px: { value: new THREE.Vector2() } }) };
for (const k in pass) { pass[k].depthTest = pass[k].depthWrite = false; }
const rt = (w, h, depth) => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: !!depth, generateMipmaps: false });
const RT = { close: rt(4, 4), close2: rt(4, 4), main: rt(4, 4, 1), mirror: rt(4, 4, 1), a: rt(4, 4), a2: rt(4, 4), b: rt(4, 4), b2: rt(4, 4), ray: rt(4, 4) };
RT.main.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
const uMirror = { value: new THREE.Matrix4() };
const lineAt = (k, s) => { const f = clamp((s + 10) / 2, 0, k.length - 1.001), i = f | 0; return k[i] + (k[i + 1] - k[i]) * (f - i); };

const u = x => ({ value: x });
let cut, phase = 'wood', pulled = 0, lit = 0;             // phase: 'wood' while you stand in front of the picture and cut, 'pull' while you are pulled through the hole, then 'ride'. lit: is the world behind the wood ready to be seen
let J, blade, held = true, whole = false, made = {};
async function buildPicture() {                          // the picture's layers, stood up in 3D
  const [scene, lay] = await Promise.all([grab('data/scene.json').then(a => JSON.parse(new TextDecoder().decode(a))), pack('layers', true), ...PICTURE.map(n => fetchOne(n, true))]); J = scene; if (PICTURE.some(n => !T[n])) throw Error('picture'); U.tMask.value = T.alive; U.tShapes.value = T.shapes;
  skyDome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), mat(skyVS, skyFS, { tSky: u(T.sky), uDisc: u(1), tPic: u(T.L4), uPic: u(1), uPicR: u(new THREE.Vector4(J.layers[4].x0, J.layers[4].y0, J.layers[4].x1, J.layers[4].y1)) }, { side: THREE.BackSide, depthWrite: false, depthFunc: THREE.LessEqualDepth })); skyDome.frustumCulled = false; skyDome.renderOrder = 5;
  veil = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000), mat(`varying vec3 vD;void main(){vec3 p=vec3(position.xy,-226.);vD=p-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, skyFS, skyDome.material.uniforms, { depthWrite: false, transparent: true })); veil.frustumCulled = false; veil.visible = false;
  let off = 0; const buf = lay.bin.buffer;
  layers = J.layers.map((L, i) => {
    const n = L.n, D = new Uint16Array(buf.slice(off, off + n * n * 2)), pos = new Float32Array(n * n * 3), uv = new Float32Array(n * n * 2), S = new Float32Array(n * n), ix = []; off += n * n * 2;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const k = y * n + x, d = Math.max(D[k] - 1, 0) / 65534, z = i === 4 ? 60 : 1 / (.277 * d + .0167), px = L.x0 + (L.x1 - 1 - L.x0) * x / (n - 1), py = L.y0 + (L.y1 - 1 - L.y0) * y / (n - 1);
      pos[k * 3] = (px + .5 - 800) / 800 * HALF * z; pos[k * 3 + 1] = (800 - py - .5) / 800 * HALF * z; pos[k * 3 + 2] = -z; uv[k * 2] = (px + .5 - L.x0) / (L.x1 - L.x0); uv[k * 2 + 1] = 1 - (py + .5 - L.y0) / (L.y1 - L.y0); S[k] = i === 4 ? 90 : z;
      if (x < n - 1 && y < n - 1 && (D[k] && D[k + 1] && D[k + n] && D[k + n + 1])) ix.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setAttribute('aS', new THREE.BufferAttribute(S, 1)); g.setIndex(ix);
    const m = new THREE.Mesh(g, mat(paperVS, paperFS, { tP: u(T['L' + i]), uKeep: u(i === 0 ? 1 : 0), uRect: u(new THREE.Vector4(L.x0, L.y0, L.x1, L.y1)) }, { transparent: true, side: THREE.DoubleSide })); m.renderOrder = 10 - i; m.frustumCulled = false; paper.add(m); return m;
  });
  { const z = 5.2, g = new THREE.PlaneGeometry(1600, 1600); wall = new THREE.Mesh(g, mat(`varying vec3 vP;void main(){vP=position/${(HALF * z).toFixed(4)};gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`, wallFS, { uA: u(1), uHole: u(.9), uSpill: u(new THREE.Vector3()) }, { transparent: true })); wall.position.z = -z; wall.renderOrder = 9.5; paper.add(wall);
    back = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), mat(carve.WOODV + `varying vec3 vP;uniform float uFlat;void main(){vP=vec3(position.xy,-90.);vec3 q=vP;q*=pow(90./5.2,uFlat-1.);q=dropped(q);gl_Position=projectionMatrix*viewMatrix*vec4(q,1.);}`, backFS, { tSky: u(T.sky), tPic: u(T.L4), uPic: u(1), uPicR: skyDome.material.uniforms.uPicR }, { transparent: true })); back.renderOrder = 1; back.frustumCulled = false; paper.add(back);
    }
  cut = carve.build({ mat, U, COMMON, HALF, calm, phone, sound });
  ending = finale.build({ mat, COMMON, HALF, phone });
}

const bay = { rocks: [], falls: [], more: [], feet: Array.from({ length: 9 }, () => new THREE.Vector4(0, 999, 1, 0)) };            // the rock towers around the stone ring (rocks.js), and the water that runs down them
const hash1 = i => { const x = Math.sin(i * 91.7 + 3.1) * 43758.5453; return x - Math.floor(x); };
// The canyon of round w: its rock, its trees, where its river runs and how deep it is. Each round has its own (data/way0.json and so on)
const landOf = w => lands[w] ||= (async () => { const L = await buildLand(w, await pack('way' + w)); L.done = true; return lands[w] = L; })().catch(e => { delete lands[w]; throw e; });
async function buildLand(w, data) {
  const buf = data.bin.buffer, low = Math.min(...J.ways[w].f), DEEP = Math.ceil(-low) + 6, HIGH = 48 + DEEP, L = { w, solid: [], spots: { up: [], down: [], side: [], drip: [] } }, { solid, spots } = L, full = new Uint8Array(224 * 2 * HIGH * 480), under = [];      // full: a coarse map of where there is rock, half a metre fine
  const cellAt = (x, y, z) => { const a = (x + 56) * 2 | 0, b = (y + DEEP) * 2 | 0, c = -z * 2 | 0; return a < 0 || b < 0 || c < 0 || a > 223 || b >= 2 * HIGH || c > 479 ? -1 : (c * 2 * HIGH + b) * 224 + a; };
  await MeshoptDecoder.ready;
  for (const c of data.chunks) {
    await quiet(); const far = c.st === 1 / 16;               // far: the rough mountains all around, only in the round of light. The others have finer ones in their sky (hills in looks.js)
    const v = new Uint8Array(c.nv * 20), ix = new Uint8Array(c.ni * 4);
    MeshoptDecoder.decodeGltfBuffer(v, c.nv, 20, new Uint8Array(buf, ...c.v), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(ix, c.ni, 4, new Uint8Array(buf, ...c.i), 'TRIANGLES');
    const g = new THREE.BufferGeometry(), at = (A, n, o, norm) => new THREE.InterleavedBufferAttribute(A, n, o, norm), P = new Uint16Array(v.buffer), N = new Int8Array(v.buffer);
    const i16 = new THREE.InterleavedBuffer(P, 10), i8 = new THREE.InterleavedBuffer(N, 20), u8 = new THREE.InterleavedBuffer(v, 20);
    g.setAttribute('aP', at(i16, 4, 0, false)); g.setAttribute('aN', at(i8, 4, 8, true)); g.setAttribute('aUV', at(i16, 2, 6, true)); g.setAttribute('aL', at(u8, 4, 16, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1));
    if (!far) for (let i = 0; i < c.nv; i++) {
      const x = P[i * 10] * c.st + c.o[0], y = P[i * 10 + 1] * c.st + c.o[1], z = P[i * 10 + 2] * c.st + c.o[2], nx = N[i * 20 + 8] / 127, ny = N[i * 20 + 9] / 127, nz = N[i * 20 + 10] / 127, k = cellAt(x, y, z); if (k >= 0) { full[k] = 1; if (ny < -.3 && y > -1.6) under.push(x, y, z, k, nx, ny, nz); }
      if (i % 5 === 0) { if (ny > .72 || ny < -.55) (ny > 0 ? spots.up : spots.down).push([x, y, z, ny]); else if (ny > -.2) spots.side.push([x, y, z, nx, nz]); }
    }
    const whole = c.cells.reduce((n, q) => n + q[1], 0); g.setDrawRange(0, whole); solid.push({ geometry: g, position: new THREE.Vector3(...c.o), scale: new THREE.Vector3(c.st, c.st, c.st) });
    for (const [at0, n, at1, n1, x, y, z, r] of c.cells) {       // pieces of about 10 by 14 metres, so that only what is in view gets drawn. Each has a light version for the mirror in the water
      const q = new THREE.BufferGeometry(); for (const k in g.attributes) q.setAttribute(k, g.attributes[k]); q.setIndex(g.index); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(x - c.o[0], y - c.o[1], z - c.o[2]).divideScalar(c.st), r / c.st);
      const m = new THREE.Mesh(q, far ? rockFar : rocky); m.position.set(...c.o); m.scale.setScalar(c.st); m.userData = { z: far ? -999 : z + r * .5, on: [w] }; m.layers.mask = 0; world.add(m); if (far) { farSide.push(m); const k = new THREE.Mesh(q, rockHush); k.position.copy(m.position); k.scale.copy(m.scale); k.userData = { z: -999, on: [w] }; k.layers.mask = 0; k.renderOrder = -4.5; k.visible = false; world.add(k); farShape.push(k); } twins.push(on => on || phone && -z - r - spot > FARTHER ? q.setDrawRange(at1, n1) : q.setDrawRange(at0, n)); q.setDrawRange(at0, n);
    }
  }
  { const had = new Set(), row = 224; for (let i = 0; i < under.length; i += 7) { const k = under[i + 3]; if (had.has(k)) continue; let n = 1; while (n < 20 && k - n * row >= 0 && !full[k - n * row]) n++; const free = Math.min((n - 1) * .5, under[i + 1] - WATER); if (free >= 1) { had.add(k); let up = 2; while (up < 12 && !full[k + up * row]) up++; spots.drip.push([under[i], under[i + 1], under[i + 2], free, ...under.slice(i + 4, i + 7), up * .5]); } } }
  // trees: x, y, z, how big, which kind, how light it is there
  { const a = [...new Float32Array(buf.slice(data.tb[0], data.tb[0] + data.tb[1]))]; if (w < 4) for (let i = 0; i < bay.ledges.length; i++) { const q = bay.ledges[i]; if (q[1] > .5 && hash1(i) < .10) a.push(q[0], q[1] - .1, q[2], (1.1 + 1.2 * hash1(i + 9)) * (q[1] < 4 ? .6 : 1), Math.floor(hash1(i + 5) * 4), .5); }
    const n = a.length / 6, p = new Float32Array(n * 4), t = new Float32Array(n * 2); for (let i = 0; i < n; i++) { p.set(a.slice(i * 6, i * 6 + 4), i * 4); t.set(a.slice(i * 6 + 4, i * 6 + 6), i * 2); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('iP', new THREE.InstancedBufferAttribute(p, 4)); g.setAttribute('iT', new THREE.InstancedBufferAttribute(t, 2)); g.instanceCount = n;
    if (n) { const m = new THREE.Mesh(g, mat(treeVS, treeFS, { tT: u(T.trees) }, { side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.on = [w]; m.layers.mask = 0; world.add(m); L.trees = m; } }
  // how deep the river is, half a metre fine, and which way it flows
  { const d = new Uint8Array(buf, ...data.bed), a = new Uint8Array(d.length * 4), c = J.ways[w].c; for (let j = 0; j < 480; j++) { const s = j / 2, turn = (lineAt(c, s + 1) - lineAt(c, s - 1)) / 2, l = Math.hypot(1, turn), y = 479 - j; for (let i = 0; i < 240; i++) { const k = (y * 240 + i) * 4; a[k] = d[j * 240 + i]; a[k + 1] = 128 + 127 * turn / l; a[k + 2] = 255 * .9 / l; a[k + 3] = 255 * Math.min(1, (WATER - lineAt(J.ways[w].f, s)) / 20); } }      // last: how far down the bottom is, for the trench under the sea
   
    const t = new THREE.DataTexture(a, 240, 480); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; L.bed = t; L.deep = d; }
  // what throws the canyon's own shadows
  L.casts = solid.map(o => { const k = still(o, rockVS.replace('grow(-w.z,aL.z>.9?aUV.x:.5)', '1.'), SHADE, {}); return k; }); if (L.trees) { L.casts.push(L.shade = castTrees(L.trees)); }
  for (const k of L.casts) k.visible = false; return L;
}
const SHADE = 'void main(){gl_FragColor=vec4(1.);}', still = (o, vs, fs, uniforms) => { const k = new THREE.Mesh(o.geometry, mat(vs, fs, uniforms, { side: THREE.DoubleSide })); k.position.copy(o.position); if (o.scale) k.scale.copy(o.scale); k.frustumCulled = false; castSun.add(k); return k; };
const castTrees = o => still(o, treeVS.replace('grow(-c.z,.5)', '1.'), 'uniform sampler2D tT;varying vec2 vUV;void main(){if(texture2D(tT,vUV).a<.42)discard;gl_FragColor=vec4(1.);}', { tT: u(T.trees) });
async function buildCanyon(ground) {                           // everything between the picture and the stone ring
  U.tWa.value = T.wave1; U.tWb.value = T.wave2;
  const rockU = { tA: u(T.rockA), tAN: u(T.rockAN), tB: u(T.rockB), tBN: u(T.rockBN), tG: u(T.ground), tGN: u(T.groundN), tPb: u(T.pebbles), tS1: u(T.scan1), tS1N: u(T.scan1N), tS2: u(T.scan2), tS2N: u(T.scan2N), uFall: u(Array.from({ length: 8 }, () => new THREE.Vector4(0, 1, -999, 0))) }; rocky = mat(rockVS, rockFS, rockU); rockFar = mat(rockVS, rockFS.replace('void main(){', 'void main(){' + NOTNEAR), rockU, { side: THREE.DoubleSide }); rockHush = mat(rockVS, COMMON + `uniform float uClip;varying vec3 vP;void main(){${NOTNEAR}gl_FragColor=vec4(0.);}`, {}, { side: THREE.DoubleSide, transparent: true, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  { const S = phone ? 2048 : 4096; shadowRT = new THREE.WebGLRenderTarget(S, S * 1.5, { format: THREE.RedFormat, depthTexture: new THREE.DepthTexture(S, S * 1.5, THREE.UnsignedIntType) }); const dt = shadowRT.depthTexture; dt.compareFunction = THREE.LessEqualCompare; dt.minFilter = dt.magFilter = THREE.LinearFilter; U.uShadow.value = dt; shadowRT.scissorTest = true; }      // the canyon's own shadows: sun and rocks never move, so they are drawn once a round. The strip above them is for what moves: see castLive
  await quiet(); const bays = bay.spots = { up: [], side: [] }, geos = rocks.towers(bays); bay.ledges = bays.up; bay.solids = geos.map(q => ({ geometry: q, position: { x: 0, y: 0, z: 0 }, scale: { x: 1, y: 1, z: 1 } })); bay.more = [[-71.5, 1.5], [-66, .8], [75, 1.6], [70, .9]].map(([x, w]) => rocks.fall([geos[x < 0 ? 0 : 2]], x, w));
  for (const g of geos) { const o = new THREE.Mesh(g, rocky); o.userData.z = -170; o.userData.on = [0, 1, 2, 3]; world.add(o); bay.rocks.push(o); } castSun.bay = bay.rocks.map(o => still(o, rockVS.replace('grow(-w.z,aL.z>.9?aUV.x:.5)', '1.'), SHADE, {}));
  lands[0] = await buildLand(0, ground); lands[0].done = true;
  await dress(0, await scans);
  // birds
  { const pos = [], b = [], N = 34; for (let i = 0; i < N; i++) { const q = [i * 1.7 + Math.sin(i * 9) * .8, Math.sin(i * 5.1), Math.cos(i * 7.7)]; for (const t of [[-1, 0, -.12], [0, 0, .16], [0, 0, -.16], [1, 0, -.12], [0, 0, -.16], [0, 0, .16]]) { pos.push(...t); b.push(...q, 0); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4)); const m = new THREE.Mesh(g, mat(birdVS, birdFS, {}, { side: THREE.DoubleSide })); m.frustumCulled = false; m.userData.on = [0, 3, 4]; world.add(m); }
  // waterfalls beside the ring, with mist where they land
  [...J.falls, ...bay.more].map(worlds.spring).forEach((F, i) => rockU.uFall.value[i].set(F.x, F.w, F.y[0] + .2, 0));
  { const mist = [];
    const { g: fg, mist: fm } = worlds.cascade(J.falls.map(worlds.spring)); mist.push(...fm);
    { const o = new THREE.Mesh(fg, mat(fallVS, fallFS, { uPour: u(-99) }, { transparent: true, depthWrite: false, side: THREE.DoubleSide })); o.renderOrder = 6; o.frustumCulled = false; o.userData.on = [2]; world.add(o); falls.push(o); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(mist), 4)); g.instanceCount = mist.length / 4;
    const m = new THREE.Mesh(g, mat(mistVS, mistFS, {}, { transparent: true, depthWrite: false })); m.frustumCulled = false; m.renderOrder = 7; m.userData.on = [2]; world.add(m); falls.push(m);
    { const { g: f2, mist: m2 } = worlds.cascade(bay.more.map(worlds.spring)), G = g.clone(); G.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(m2), 4)); G.instanceCount = m2.length / 4;
      for (const [q, like, on] of [[f2, falls[0], [2]], [G, m, [2]]]) { const o = new THREE.Mesh(q, like.material); o.frustumCulled = false; o.renderOrder = like.renderOrder; o.userData.on = on; world.add(o); falls.push(o); bay.falls.push(o); } }
    (await pour(0)).forEach(([, , , dx], i) => { rockU.uFall.value[i].w = dx; }); }
  // sky and water
  await quiet();
  { const g = new THREE.BufferGeometry(), A = 150, R = 104, v = [], ix = [];                                                 // the water: a fan around the eye, fine close by and wide far off
    for (let j = 0; j <= R; j++) for (let i = 0; i <= A; i++) { const a = (i / A - .5) * 4.4, r = j ? .22 * Math.exp(j / R * 8.6) : 0; v.push(Math.sin(a) * r, 0, -Math.cos(a) * r); }
    for (let j = 0; j < R; j++) for (let i = 0; i < A; i++) { const a = j * (A + 1) + i, b = a + A + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); water = new THREE.Mesh(g, mat(waterVS, waterFS, { tMirror: u(RT.mirror.texture), tW1: u(T.wave1), tW2: u(T.wave2), tPb: u(T.pebbles), tBed: bedAt, uMirror, uFoot: u(bay.feet), tShore: shoreMap }, { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); water.frustumCulled = false; world.add(water); }

  await quiet(); const [nightData, whale] = await Promise.all([pack('night'), pack('whale').then(model)]);
  night = await dream.build(nightData, (await scans).light, whale, gl, mat, cast, twin, U, COMMON, T.trees, phone); world.add(night.paper, night.dusk, night.dayBurst); { const o = new THREE.Mesh(skyDome.geometry, mat(skyVS, skyFS, skyDome.material.uniforms, { side: THREE.BackSide, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 5; night.solid.add(o); }      // the same sky on both sides of the stone ring
  await quiet();
  blade = knife.build({ mat, gl, C: COMMON, U, camera, RT, world, night, worlds, cuts: J.cuts, ways: J.ways, center, calm, phone, sound, ripple, notes: NOTES, shift, path: dream.path, hear: from, splash: (x, z, k) => { ripple(x, z, 1); night.spark(x, WATER + .3, z, clock, [1.2, 1.5, 1.7], 3 * k); } });
  world.add(cut.alive); extra = worlds.build({ mat, cast, twin, U, COMMON, GROW, world, falls: [...J.falls, ...bay.more], night, phone });
  night.event = (name, level) => sound[name](level, laps % ROUNDS.length, from(v => night.source(name, v), true));
}
const DATA = { 2: () => pack('sea'), 3: () => pack('dragon').then(model) };
// water or lava that runs down the rock in round w: one sheet laid over the real rock (falls.js), the mist at its foot and the drops it throws up. Gives back where it lands
const sheet = async (w, list, solids, o, uPour, hold) => { let { g, mist, feet, drops } = await fall.drape(list, solids, { thick: w === 3, drops: phone ? 26 : w === 3 ? 40 : 80, ...o }), G = falls[1].geometry.clone(), side = { side: THREE.DoubleSide }, soft = { transparent: true, depthWrite: false }; if (o.eye === 0) mist = mist.filter((q, i) => (i >> 2) % (w ? 4 : 2) === 0).map((q, i) => i % 4 === 3 && q < 1 ? q + 1 : q);      // small, close falls: a little mist only
  G.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(mist), 4)); G.instanceCount = mist.length / 4;
  const a = new THREE.Mesh(g, mat(fall.VS, [fall.FS, , , fall.LAVA, fall.NEON][w](COMMON), { uPour }, { ...soft, ...side })), b = new THREE.Mesh(G, falls[1].material), c = new THREE.Mesh(drops, mat(fall.DROPVS, fall.DROPFS(COMMON), { uPour }, { ...soft, ...side })); for (const [q, n, late] of [[a, 6], [b, 7, w ? 2.6 : 1.3], [c, 7]]) { q.renderOrder = n; q.frustumCulled = false; q.userData = { on: [w], late }; if (w) q.layers.mask = 0; world.add(q); hold.push(q); } return feet; };
const pour = async w => lands[w].feet = await sheet(w, (w < 4 ? [...J.falls, ...bay.more] : J.falls).map(worlds.spring), [...lands[w].solid, ...(w < 4 ? bay.solids : [])], { near: w < 4 ? 1e4 : -204 }, u(-99), bay.falls);
// the one you cut open yourself (blade.js)
const stream = async w => { const F = J.cuts[w], t = blade.T[w]; lands[w].foot = (await sheet(w, [F], lands[w].solid, { zone: [-Math.max(...F.s) - 8, -Math.min(...F.s) + 6], eye: 0 }, t.pour, blade.flood[w]))[0]; for (const o of blade.flood[w]) o.visible = false; t.foot = bay.feet[8]; };
// where rock stands in the river of round w (shore.js)
const banks = async w => { const L = lands[w], keep = [U.uRound.value, U.uSink.value]; U.uRound.value = w; U.uSink.value = 1; const made = shore.build({ gl, mat, phone, quiet, deep: L.deep, things: [...L.casts.filter(o => o !== L.shade && !o.userData.leaf), ...castSun.bay], lean: s => (wayAt(w, 'c', s + 1) - wayAt(w, 'c', s - 1)) / 2, center: s => wayAt(w, 'c', s) }); [U.uRound.value, U.uSink.value] = keep; L.shore = await made; };
// the scanned rocks and bushes of round w, laid over its own canyon (real.js)
const REAL = [null, { heaps: phone ? 60 : 130, bare: s => s > 34 && s < 96, trees: true }, { heaps: phone ? 50 : 110, loose: phone ? 40 : 90, lip: phone ? 40 : 90, weeds: phone ? 34 : 90 }, { trees: true }, { trees: true }];
const dress = async (w, T3) => { const L = lands[w], at = J.cuts[w], way = lineAt, { heaps, bare, trees, loose, lip, weeds } = REAL[w] || {};
  (await real.build({ kinds: T3.kinds ||= real.read(T3.bin, T3.light), L, w, mat, C: COMMON, GROW, tex: { ...T3, grain: T.rockB }, center: s => wayAt(w, 'c', s), height: s => heightOf(w, s), phone, heaps, bare, loose, lip, weeds, trees: trees && L.trees && L.trees.geometry, ...(w === 2 && { floor: s => way(J.ways[w].f, s), arch: [[-5.4, -13.1, -92.4], [-4.2, -12.9, -93.4], [-2.8, -12.4, -95], [-1.4, -12, -96.6], [0, -11, -96.2], [1.1, -9.7, -95.5], [2.3, -10, -95.4], [3.6, -10.8, -95.4], [5, -11.3, -95.7], [6.6, -11, -95]] }), avoid: at ? [[at.x, 4, -at.s[0], 3.5]] : [] })).forEach(o => { o.layers.mask = 0; world.add(o); if (o.userData.thin) twin(o, o.userData.thin, phone ? -o.userData.z - 18 : -1e4);
    if (o.userData.small) return; const k = still(o, real.CAST.vs, o.userData.leaf ? real.CAST.leaf : real.CAST.rock, o.material.uniforms); k.visible = false; k.userData.leaf = o.userData.leaf; L.casts.unshift(k); }); };
const prepare = w => made[w] ||= (async () => { const [L, data] = await Promise.all([landOf(w), DATA[w] && DATA[w]()]); await quiet(); if (REAL[w]) await dress(w, await scans); await quiet(); if (w > 2) await pour(w); await quiet(); if (J.cuts[w]) { await stream(w); await quiet(); await banks(w); } const near = L.spots, more = w < 4 ? bay.spots : { up: [], side: [] }; await extra.make(w, data, { spots: { up: [...near.up, ...more.up], side: [...near.side, ...more.side], down: near.down, drip: near.drip }, river: s => wayAt(w, 'c', s), height: s => heightOf(w, s), floor: s => lineAt(J.ways[w].f, s), solids: w < 4 ? [...L.solid, ...bay.solids] : L.solid }); L.spots = null; made[w].done = true; })().catch(e => { delete made[w]; throw e; });         // make what lives in round w


/* ---------- rounds ---------- */
// Every time you fly through the carving the next round begins, in another world (see looks.js and worlds.js).
// whales: how many, fall: 1 snow, 2 bubbles, 3 embers, mirror: does the water reflect, ray: how strong the sunbeams are, glow: how much bright things glow by day
const ROUNDS = [
  { name: '', tap: 'the flowers', whales: 0, fall: 0, mirror: true, ray: 1, glow: 0 },
  { name: 'frozen', tap: 'the ice', whales: 1, fall: 1, mirror: true, ray: .8, glow: .15 },
  { name: 'under the sea', tap: 'the jellyfish', whales: 3, fall: 2, mirror: false, ray: 1.5, glow: .3 },
  { name: 'fire', tap: 'the flames', whales: 0, fall: 3, mirror: false, ray: .3, glow: .25 },
  { name: 'light', tap: 'the cubes', whales: 0, fall: 0, mirror: true, ray: .25, glow: 1 }
];
let round = ROUNDS[0], which = 0, touched = false;
const casts = () => [world, night.solid, night.glow, night.fall, castDay, castNight], isOn = (o, w) => !o.userData.on || o.userData.on.includes(w);
function setRound(n) {
  which = n % ROUNDS.length; round = ROUNDS[which]; touched = false; cut.wear(which); U.uSink.value = which === 4 ? 0 : 1; land = lands[which]; lands.forEach(L => L.casts && L.casts.forEach(k => k.visible = L === land)); bedAt.value = land.bed; if (land.shore) shoreMap.value = land.shore; bay.feet.forEach((q, i) => { const f = i < 8 ? (land.feet || [])[i] : land.foot; f ? q.set(f[0], f[1], f[2], i < 8 ? 1 : 0) : q.set(0, 999, 1, 0); }); for (const k of castSun.bay) k.visible = which !== 4; night.round(round, which); wear(which); blade.wear(which);
  for (const s of casts()) s.traverse(o => { if (!o.material || !o.material.in) return; o.layers.mask = !isOn(o, which) ? 0 : s === world && (o.material.transparent || o === skyDome || o === veil || o === water || farSide.includes(o)) ? 2 : 1; if (isOn(o, which)) o.material = o.material.in(which); });      // 2: drawn after what lies behind the stone ring, see behind()
}
async function warm(w) {                                 // prepare the next round's things, materials and shaders while this one is running, so that it starts without a stutter
  await prepare(w); await quiet(); for (const [, n] of parts(w)) await fetchOne(n); await compile(w);
}
function compile(w) {
  const s = new THREE.Scene(), seen = new Set(); for (const c of casts()) c.traverse(o => { if (o.material && o.material.in && isOn(o, w)) { const m = o.material.in(w); if (seen.has(m)) return; seen.add(m); const k = new THREE.Mesh(o.geometry, m); k.frustumCulled = false; s.add(k); } });
  return gl.compileAsync(s, camera).catch(() => {});
}
async function enter(n) {                                // begin round n. If it isn't ready yet, you wait in front of the picture
  const w = n % ROUNDS.length; if (!made[w]?.done) { held = true; try { await prepare(w); } catch (e) { console.error(e); laps = n = n - w; } } setRound(n); held = false; setTimeout(() => warm((which + 1) % ROUNDS.length).catch(() => {}), 4000);
}

/* ---------- camera ---------- */
const KEY = [[0, 0], [0.0438, 0.9], [0.0920, 3.2], [0.1410, 7], [0.1961, 14], [0.2603, 29], [0.3243, 54], [0.3847, 88], [0.4450, 126], [0.4978, 158], [0.5393, 188], [.5695, RING], [.615, 239], [.665, 252], [.72, 264], [.78, 278], [.83, 292], [.90, 312], [.955, 329], [1, END]];
const M = KEY.map((k, i) => { if (!i) return 6; if (i === KEY.length - 1) return 150; const a = (k[1] - KEY[i - 1][1]) / (k[0] - KEY[i - 1][0]), b = (KEY[i + 1][1] - k[1]) / (KEY[i + 1][0] - k[0]); return 2 * a * b / (a + b); });
function along(p) { let i = 0; while (i < KEY.length - 2 && p > KEY[i + 1][0]) i++; const [a, y0] = KEY[i], [b, y1] = KEY[i + 1], h = b - a, t = (p - a) / h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * y0 + (t3 - 2 * t2 + t) * h * M[i] + (-2 * t3 + 3 * t2) * y1 + (t3 - t2) * h * M[i + 1]; }
const dip = (s, at, w) => Math.exp(-(((s - at) / w) ** 2));
const wayAt = (w, k, s) => { let a = 0; for (const o of [-3, -1.5, 0, 1.5, 3]) a += lineAt(J.ways[w][k], s + o); return a / 5; }, heightOf = (w, s) => { const k = smooth(3, 9, s), a = lineAt(J.ways[w].h, s); return k ? a + (wayAt(w, 'h', s) - a) * k : a; };
const center = s => wayAt(which, 'c', s), height = s => heightOf(which, s);      // sideways and up, s metres down the river: each round flies its own way
const TILT = [.2, .35, .62, .3, .3];                       // how much you look where the way goes up or down
const eye = new THREE.Vector3(), look = new THREE.Vector3(), mouse = { x: 0, y: 0, sx: 0, sy: 0 };
let W = 0, H = 0, dpr = 1, p = 0, want = 0, rush = 0;   // rush: 0 to 1, how fast the visitor is flying
const RIMZ = 5.7, SPILL = [[1.5, .66, .18], [.55, .85, 1.15], [.06, .55, .70], [1.7, .34, .05], [.80, .30, 1.25]];      // how far away the wall around the picture counts as being (as deep as the picture's edge goes), and the light that falls out of the picture in each round
function stage(s, dark) {                               // what is on show, by day or by night
  U.uFace.value = dark ? which < 4 ? which + 1 : 0 : phase === 'wood' && !shots ? laps % 5 : phase === 'end' ? 0 : which;      // by night the picture of the next round, after the last one the first picture again
  paper.visible = s < 4.4 || dark; wall.visible = s < 2.65 || dark; back.visible = true;
  layers.forEach((l, i) => l.visible = i < 4);
  wall.material.depthTest = wall.material.depthWrite = false; const z = dark ? 5.2 : RIMZ; wall.position.z = -z; wall.scale.setScalar(z / 5.2); wall.material.uniforms.uHole.value = dark ? .9 : .892;      // by day the wall sits as deep as the picture's edge goes and is drawn over it, so nothing shows between the two while you fly in
  const k = dark ? 0 : .10 * lit * Math.max(smooth(0, .3, cut.share), smooth(.05, 1, s)); wall.material.uniforms.uSpill.value.set(...SPILL[which]).multiplyScalar(k);
}
function place(p) {
  const s = along(p), a = W / H, start = a >= 1 ? .5 : .5 / a, dark = s >= RING;
  stage(s, dark); if (dark) { placeNight(END - s, a, start); return s; }
  const on = smooth(4, 13, s), cx = center, turn = smooth(which === 2 ? 7 : 5, 20, s), T = calm ? 0 : U.uTime.value;
  eye.set(cx(s) * on, height(s), -s); const f = 9 + s * .07;
  look.set(cx(s + f) * on * .85, height(s) + (height(s + f) - height(s)) * (.2 + (TILT[which] - .2) * smooth(14, 30, s) * (1 - smooth(104, 124, s))) + .4 * smooth(10, 40, s) + 5.2 * smooth(112, 158, s) - 3.6 * smooth(172, 210, s), -s - f);
  const m = 1 - .6 * smooth(3, 10, s), into = s * (1 - smooth(3.6, 14, s)) * HALF; eye.x += mouse.sx * .32 * m + .3 * cut.hole.x * into; eye.y = Math.max(eye.y + mouse.sy * .22 * m - .3 * cut.hole.y * into, -1.9 + lineAt(J.ways[which].f, s) - WATER);      // a little toward the hole, wherever you cut it
  if (blade && blade.shake) { eye.x += Math.sin(T * 47) * .035 * blade.shake; eye.y += Math.sin(T * 39 + 1) * .030 * blade.shake; }
  const lean = (cx(s + f) - cx(s)) * .030 * on + .10 * dip(s, 92, 13) * -1 + .09 * dip(s, 118, 12) + .16 * dip(s, 196, 12)
    + (which === 2 ? .035 * Math.sin(T * .5) * turn : which === 4 && !calm ? .30 * Math.sin(s * .075) * turn * (1 - smooth(160, 200, s)) : 0);   // lean into the turns
  camera.position.copy(eye); camera.up.set(Math.sin(lean), Math.cos(lean), 0); camera.lookAt(look);
  const end = a >= 1 ? (a > 1.5 ? .46 : .55) : Math.min(.62, .5 / a), last = a >= 1.25 ? .53 : Math.min(.95, .52 / a), t0 = start + (end - start) * smooth(2, 16, s);
  lens(t0 + (last - t0) * smooth(118, 160, s) + .28 * smooth(180, 214, s), a);
  U.uHush.value = 0; if (blade) blade.pearl(false, U.uGem.value); U.uFlat.value = 1; wall.material.uniforms.uA.value = 1 - smooth(2.2, 2.6, s); U.uNight.value = 0;      // it is gone before the front sheet of the picture dissolves
  if (night) night.dusk.visible = s > 100 && (which === 0 || which === 2); U.uGrow.value.set(999, 1);
  U.uCut.value.set(smooth(.02, 1.1, s), 1, lit, 0); U.uGone.value = s; U.uRound.value = which;
  for (const o of farSide) o.visible = true; for (const o of bay.rocks) o.visible = s > 60; for (const o of bay.falls) o.visible = s > 60;
  U.uReal.value = smooth(48, 112, s); U.uDusk.value = smooth(92, 192, s); U.uDark.value = U.uDusk.value; U.uTurn.value = which ? 1 : 0; U.uReach.value = 999; U.uRes.value.z = 2;                        // behind the wood everything is alive from the start
  { const f = 7.5 + Math.sin(T * .13) * 2.2; U.uUnder.value.set(cx(s + f) + Math.sin(T * .21) * 1.1, -s - f, (cx(s + f + 2) - cx(s + f - 2)) * -.25 + .15 * Math.cos(T * .21), which === 1 ? smooth(20, 40, s) * (1 - smooth(178, 200, s)) : 0); const t = blade && blade.trap; if (t) { const a = T * .7, k = smooth(74, 84, s); U.uUnder.value.x += (t[0] + .9 * Math.cos(a) - U.uUnder.value.x) * k; U.uUnder.value.y += (t[1] + .9 * Math.sin(a) - U.uUnder.value.y) * k; U.uUnder.value.z += (a - U.uUnder.value.z) * k; } }      // the whale under the ice swims ahead of you, until it is caught
  skyDome.material.uniforms.uPic.value = 0;
  return s;
}
function lens(t, a) { camera.fov = 2 * Math.atan(t * (1 + rush * .16)) * 180 / Math.PI; camera.aspect = a; camera.updateProjectionMatrix(); camera.updateMatrixWorld(); }
// Night: the camera is d metres in front of the point where the ride begins, and ends exactly on it.
const path0 = d => dream.path(Math.max(0, d - 7))[0] - dream.path(d)[0];   // where the way bends next
const gap = new THREE.Vector3(), shift = () => gap.set(dream.path(END - RING)[0] - center(RING), NIGHTW - WATER, END);      // the canyon and the land behind the stone ring are one place: add this to a spot in the canyon to get the same spot in the other numbers
function placeNight(d, a, start) {
  night.side = 4 * clamp((1.3 - a) / .6); blade.pearl(true, U.uGem.value); night.move(d, U.uTime.value); extra.move(which, END - d, night.ph(), U.uTime.value, dream, shift()); U.uHush.value = night.hush;       // nearer the middle on a narrow screen
  const [x, y0] = dream.path(d), y = y0 + (height(RING) + shift().y - dream.path(END - RING)[1]) * smooth(90, END - RING, d), m = smooth(0, 6, d), near = path0(d); eye.set(x + mouse.sx * .32 * m, y + mouse.sy * .22 * m, d);
  const f = 9, far = smooth(0, 30, d), k = 9 / (d + 5.2), tilt = a >= 1 ? .13 : .17;     // look at the carving, a little above it, and a little along the way
  look.set((-x * k * .75 + near * .45) * far, (height(f) * .2) * (1 - far) + (y - y * k * .55 + tilt * 9 * smooth(12, 40, d) + night.lift * 9) * far, d - f);
  const lean = -near * .055 * far; camera.position.copy(eye); camera.up.set(Math.sin(lean), Math.cos(lean), 0); camera.lookAt(look);
  const wide = a >= 1 ? .60 : Math.min(.84, .5 / a), door = (a >= 1.25 ? .53 : Math.min(.95, .52 / a)) + .28; lens(start + (wide + (door - wide) * smooth(96, 120, d) - start) * smooth(2, 30, d), a);
  U.uDusk.value = 0; U.uDark.value = smooth(92, 192, END - d); U.uFar.value = 0; U.uReach.value = 999; U.uTurn.value = 1; U.uRes.value.z = 2; U.uUnder.value.w = 0; U.uFlat.value = .02; U.uCut.value.set(0, 0, 1, 0); U.uGone.value = 0; wall.material.uniforms.uA.value = 1; U.uNight.value = smooth(1.2, 17, d); U.uReal.value = smooth(10, 40, d); skyDome.material.uniforms.uPic.value = 0;
}

/* ---------- drawing ---------- */
const TINT = [[.95, 1.08, 1.16], [1.22, 1.06, .86], [1.18, 1, .94], [.55, .70, .75], [1.05, 1.05, .95]], toSun = new THREE.Vector3();      // the colour of the close shadows: above 1 takes more of the red, green or blue away
const FROM = [SUN, LOWSUN, SEALIGHT, FIRESUN, new THREE.Vector3(.1458, .3280, -.9333)];      // where the light comes from by day, one for each round
let sunFrom = null, castOf = -1, castNow = -1, castSkip = false;
function castStill() {                                   // the canyon's own shadows, once at the start of each round
  if (sunFrom === FROM[which] && castOf === which) return; sunFrom = FROM[which]; castOf = which; const S = shadowRT.width, h = Math.max(40, 120 * sunFrom.y + 9), c = new THREE.OrthographicCamera(-52, 52, h, -h, 1, 420), at = new THREE.Vector3(0, 6, -118);
  c.position.copy(at).addScaledVector(sunFrom, 210); c.lookAt(at); c.updateMatrixWorld(); if (land.trees) land.casts.at(-1).visible = which !== 2;
  shadowRT.viewport.set(0, 0, S, S); shadowRT.scissor.copy(shadowRT.viewport); gl.setRenderTarget(shadowRT); gl.clear(); gl.render(castSun, c); gl.setRenderTarget(null); shadowRT.viewport.set(0, S, S / 2, S / 2); shadowRT.scissor.copy(shadowRT.viewport);
  U.uShadowM.value.set(.5, 0, 0, .5, 0, 1 / 3, 0, 1 / 3, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse); U.uSunK.value.set(1 / 104, 1 / (3 * h), 1 / 419, 1);
}
function castLive(dark, s) {                             // live shadows: everything that throws one is drawn from where the light is, anew for every picture
  castStill(); U.uSunK.value.w = dark ? 0 : 1; const now = which * 2 + dark; if (phone && !shots && now === castNow && (dark || s <= 128) && (castSkip = !castSkip)) return; castNow = now;      // phones draw them for every other picture, except near the ring, where day and night take turns
  const L = U.uLive.value, d = END - s, ring = !dark && which === 3; let half = dark ? 48 : 44;
  if (dark) mid.set(dream.path(Math.max(0, d - 30))[0], 0, d - 42); else if (ring) { half = 30; mid.copy(extra.dragon.uSpine.value[15]); } else mid.set(center(s + 30), 0, -s - 36);
  L.set(dark || which > 0 && which < 4 && (!ring || extra.dragon.o.visible) ? 1 : 0, .5 / half, 1 / 320, 1); if (!L.x) return;
  const dir = dark ? MOONLIGHT : FROM[which], scene = dark ? castNight : castDay; U.uLiveL.value.copy(dir); for (const o of scene.children) o.visible = o.userData.like.visible;
  liveCam.left = liveCam.bottom = -half; liveCam.right = liveCam.top = half; liveCam.updateProjectionMatrix(); liveCam.position.copy(mid).addScaledVector(dir, 140); liveCam.up.set(0, 1, 0); liveCam.lookAt(mid); liveCam.updateMatrixWorld();
  U.uLiveM.value.copy(bias).multiply(liveCam.projectionMatrix).multiply(liveCam.matrixWorldInverse); gl.setRenderTarget(shadowRT); gl.clear(false, true, false); gl.render(scene, liveCam);
}
const mirrorCam = new THREE.PerspectiveCamera(), under = new THREE.Vector4(), bias = new THREE.Matrix4().set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1), flip = new THREE.Matrix4().makeScale(1, -1, 1).setPosition(0, 2 * WATER, 0);
function size(w0 = innerWidth, h0 = innerHeight) {
  W = w0; H = h0; gl.setPixelRatio(1); const w = Math.round(W * dpr), h = Math.round(H * dpr); gl.setSize(w, h, false);
  RT.main.setSize(w, h); RT.close.setSize(w >> 1, h >> 1); RT.close2.setSize(w >> 1, h >> 1); const m = phone ? .5 : .62; RT.mirror.setSize(Math.round(w * m), Math.round(h * m)); const q = [w >> 2, h >> 2], e = [w >> 4, h >> 4].map(x => Math.max(x, 8)); RT.a.setSize(...q); RT.a2.setSize(...q); RT.ray.setSize(...q); RT.b.setSize(...e); RT.b2.setSize(...e);
}
function draw(m, target, set) { for (const k in set) m.uniforms[k].value = set[k]; fsq.material = m; gl.setRenderTarget(target); if (target) forget('COLOR_ATTACHMENT0'); gl.render(fsScene, fsCam); }
function forget(what) { const c = gl.getContext(); c.invalidateFramebuffer(c.FRAMEBUFFER, [c[what]]); }      // what is in there is not needed any more: saves a phone from copying it back and forth
const v2 = (x, y) => new THREE.Vector2(x, y), sunP = new THREE.Vector3();
const dreamscape = cam => { gl.render(night.solid, cam); gl.render(paper, cam); const n = U.uNight.value; U.uNight.value = n * (1 - .93 * U.uHush.value); gl.render(night.glow, cam); U.uNight.value = n; };   // the carving hangs in the middle of it
const dayQ = new THREE.Quaternion(), dayE = new THREE.Vector3(), t0 = new THREE.Vector3(), dayP = new THREE.Matrix4(), dayI = new THREE.Matrix4();
function aimAs(at) { camera.position.copy(at); camera.quaternion.copy(dayQ); camera.updateMatrixWorld(); camera.projectionMatrix.copy(dayP); camera.projectionMatrixInverse.copy(dayI); }
function reflect(level) {                                 // the same scene from an eye mirrored in the water
  flip.elements[13] = 2 * level; mirrorCam.projectionMatrix.copy(camera.projectionMatrix); mirrorCam.layers.enable(1); mirrorCam.matrixAutoUpdate = false; mirrorCam.matrixWorldAutoUpdate = false;
  mirrorCam.matrixWorld.multiplyMatrices(flip, camera.matrixWorld).multiply(new THREE.Matrix4().makeScale(1, -1, 1)); mirrorCam.matrixWorldInverse.copy(mirrorCam.matrixWorld).invert(); mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  { const e = mirrorCam.projectionMatrix.elements, c = under.set(0, 1, 0, .02 - level).applyMatrix4(mirrorCam.matrixWorld.clone().transpose()); c.multiplyScalar(2 / ((Math.sign(c.x) + e[8]) / e[0] * c.x + (Math.sign(c.y) + e[9]) / e[5] * c.y - c.z + (1 + e[10]) / e[14] * c.w)); e[2] = c.x; e[6] = c.y; e[10] = c.z + 1; e[14] = c.w; }      // nothing under the water is drawn: the picture's near side is laid along the water. A test in the shaders would do it too, but then a phone can't skip the rock that is hidden behind other rock, in the main picture neither
  uMirror.value.copy(bias).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse); U.uClip.value = level - .02; U.uLite.value = 1; light(true); gl.setRenderTarget(RT.mirror);
}
function drawNight(s, seen) {                            // seen: the canyon is already drawn, only fill in what lies behind it
  castLive(true, s);
  if (round.mirror) { const z = U.uRes.value; z.set(RT.mirror.width, RT.mirror.height, z.z); allOf(RT.mirror); reflect(NIGHTW); gl.clear(); night.uMir.value.copy(uMirror.value); night.tMir.value = null; night.lake.visible = wall.visible = false; dreamscape(mirrorCam); forget('DEPTH_ATTACHMENT'); night.lake.visible = wall.visible = true; night.tMir.value = RT.mirror.texture; U.uClip.value = -99; U.uLite.value = 0; light(false); }
  U.uRes.value.set(RT.main.width, RT.main.height, U.uRes.value.z); gl.setRenderTarget(RT.main); if (!seen) gl.clear(); dreamscape(camera);
}
function behind(far) {                                   // far: 0 the land behind the stone ring is lost in the haze, 1 the air is clear. -1: too far away to matter
  const on = far >= 0 && far < 1, cover = (o, order) => { const m = o.material; o.renderOrder = far < 0 ? o === skyDome ? 5 : 0 : order; m.transparent = far >= 0; m.blending = on && o !== water ? THREE.CustomBlending : THREE.NormalBlending; m.blendSrc = THREE.ConstantAlphaFactor; m.blendDst = THREE.OneMinusConstantAlphaFactor; m.blendAlpha = 1 - far; };
  U.uFar.value = Math.max(0, far); U.uMeet.value = which === 4 ? 1 : 140 * (1 - smooth(172, 220, spot)); skyDome.visible = far < 0; veil.visible = on; cover(veil, -5); for (const o of farSide) { if (far >= 1) o.visible = false; cover(o, -4); } for (const o of farShape) o.visible = on; cover(water, -3);
}
function only(t, x0, y0, x1, y1) { const w = t.width, h = t.height, a = Math.floor(x0 * w), b = Math.floor(y0 * h); t.scissorTest = true; t.scissor.set(a, b, Math.max(1, Math.ceil(x1 * w) - a), Math.max(1, Math.ceil(y1 * h) - b)); }
const allOf = t => { t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); };
function peepAt([x0, y0, x1, y1]) { const e = camera.projectionMatrix.elements, X = x => clamp((x * HALF * e[0] + 1) / 2), Y = y => clamp((1 - y * HALF * e[5]) / 2), m = .07; only(RT.main, X(x0 - m), Y(y1 + m), X(x1 + m), Y(y0 - m)); }      // through a hole in the wood you only see a bit of the world, so only that bit is drawn
function shoreline() { const m = camera.matrixWorld.elements, e = camera.projectionMatrix.elements, at = x => (m[9] - m[1] * x / e[0]) * e[5] / m[5]; return Math.max(at(-1), at(1)) * .5 + .5; }        // how high on the screen water can reach
let shown = -1, hung = false;
function freeNow(s) {                                    // what you cut open in the canyon comes along through the ring: the whale, the pearl, the dragon, and the lines you drew
  night.free = blade.opened || !!friend && friend.free[which]; if (s > 150) kept.free[which] = night.free; if (which !== 4) return; if (s < 128) hung = false; else if (!hung) { hung = true; night.lines(friend && friend.lines.length ? friend.lines : blade.strokes); } }
function frame(time) {
  U.uTime.value = time; const now = along(p), dark = now >= RING; spot = now; light(false); if (night && blade) freeNow(now);
  if (phase === 'end' || !whole || now < .05 && (!cut.holes || !lit) || now < .9 && cut.holes && shown === which) { place(p); U.uRes.value.set(RT.main.width, RT.main.height, 2); gl.setRenderTarget(RT.main); gl.clear(); board(); return finish(now, false); }      // nothing but the picture to see
  shown = now < .9 ? which : -1;                            // the world behind the picture is drawn once as soon as there is a hole, so that nothing stutters when it comes into view
  if (now < RING) extra.move(which, now, 200, time, dream, shift());
  const joined = !dark && now > 128, far = joined ? smooth(128, 188, now) : -1; if (!dark) behind(far);
  if (joined) {                                           // the canyon first, then the land behind the stone ring wherever the rock leaves it open, then water, haze and spray
    place(p); behind(far); dayQ.copy(camera.quaternion); dayE.copy(camera.position); dayP.copy(camera.projectionMatrix); dayI.copy(camera.projectionMatrixInverse);
    if (now > 196) { stage(now, true); placeNight(END - now, W / H, .5); dayQ.slerp(camera.quaternion, smooth(196, 221.5, now)); place(p); behind(far); aimAs(dayE); }
    castLive(false, now); U.uRes.value.set(RT.main.width, RT.main.height, U.uRes.value.z); gl.setRenderTarget(RT.main); gl.clear(); camera.layers.set(0); gl.render(world, camera); camera.layers.enable(1);
    stage(now, true); placeNight(END - now, W / H, .5); aimAs(t0.copy(dayE).add(shift())); drawNight(now, true);
  }
  const s = place(p); if (joined) { behind(far); aimAs(dayE); }
  if (dark && U.uNight.value > 0) drawNight(s);
  else if (dark) { gl.setRenderTarget(RT.main); gl.clear(); gl.render(paper, camera); }
  else {
    castLive(false, s);
    if (round.mirror) {
      U.uRes.value.set(RT.mirror.width, RT.mirror.height, 2); reflect(WATER); if (!joined) { gl.clear(); const top = 1 - shoreline() - .10; if (top > .02 && top < .95) { only(RT.mirror, 0, top, 1, 1); gl.setRenderTarget(RT.mirror); } } water.visible = false; skyDome.material.uniforms.uDisc.value = .5; gl.render(world, mirrorCam); forget('DEPTH_ATTACHMENT'); water.visible = true; skyDome.material.uniforms.uDisc.value = 1; U.uClip.value = -99; U.uLite.value = 0; light(false); allOf(RT.mirror);
    }
    U.uRes.value.set(RT.main.width, RT.main.height, 2); gl.setRenderTarget(RT.main); if (joined) camera.layers.set(1); else gl.clear(); const peep = s < .05 && !cut.awake; if (peep) { peepAt(cut.box); gl.setRenderTarget(RT.main); } gl.render(world, camera); camera.layers.enable(0); if (peep) { allOf(RT.main); gl.setRenderTarget(RT.main); }
    if (paper.visible) { gl.clearDepth(); board(); }
  }
  night.weather(dark ? smooth(4, 20, END - s) * (1 - U.uHush.value) : smooth(8, 26, s), dark ? 1 : U.uDusk.value); gl.render(night.fall, camera);
  return finish(s, dark);
}
function board() {                                      // the wood, the piece that falls out of it, and the shavings in front
  gl.render(paper, camera);
  if (cut.dropping) { const seen = wall.visible; wall.visible = false; U.uCut.value.w = 1; gl.render(paper, camera); U.uCut.value.w = 0; wall.visible = seen; }
  if (phase === 'end') gl.render(ending.scene, camera);
  if (cut.busy) gl.render(cut.front, camera);
}
function finish(s, dark) {                               // close shadows, glow, sunbeams, and onto the screen
  const w = RT.main.width, h = RT.main.height, fx = dark ? smooth(1.5, 24, END - s) : Math.max(smooth(1.2, 9, s), .4 * lit * clamp(cut.share * 8));
  if (fx > 0) {                                           // the close shadows, at half size, then smoothed
    const e = camera.projectionMatrix.elements, cw = 1 / RT.close.width, ch = 1 / RT.close.height, z = RT.main.depthTexture; toSun.copy(dark ? MOONLIGHT : FROM[which]).transformDirection(camera.matrixWorldInverse);
    draw(pass.close, RT.close, { tZ: z, uT: v2(1 / e[0], 1 / e[5]), px: v2(1 / w, 1 / h), uL: toSun }); draw(pass.soft, RT.close2, { t: RT.close.texture, d: v2(cw, 0) }); draw(pass.soft, RT.close, { t: RT.close2.texture, d: v2(0, ch) });
    pass.out.uniforms.pc.value.set(cw, ch);
  }
  pass.out.uniforms.uClose.value.set(...TINT[which], fx); pass.out.uniforms.tClose.value = RT.close.texture; pass.out.uniforms.tZ.value = RT.main.depthTexture;
  draw(pass.bright, RT.a, { t: RT.main.texture, px: v2(1 / w, 1 / h) });
  const sink = which ? 0 : .40 * smooth(0, .8, U.uDusk.value); if (dark) sunP.set(0, .3, -5.2); else sunP.set(SUN.x, SUN.y - sink, SUN.z).multiplyScalar(900).add(camera.position); sunP.project(camera); draw(pass.ray, RT.ray, { t: RT.a.texture, sun: v2(sunP.x * .5 + .5, sunP.y * .5 + .5) });
  for (const k of [1.6, .8]) { draw(pass.blur, RT.a2, { t: RT.ray.texture, d: v2(k / RT.a.width, 0) }); draw(pass.blur, RT.ray, { t: RT.a2.texture, d: v2(0, k / RT.a.height) }); }      // no grain in the rays
  const qx = 1 / RT.a.width, qy = 1 / RT.a.height, ex = 1 / RT.b.width, ey = 1 / RT.b.height;
  draw(pass.blur, RT.a2, { t: RT.a.texture, d: v2(qx, 0) }); draw(pass.blur, RT.a, { t: RT.a2.texture, d: v2(0, qy) });
  draw(pass.blur, RT.b, { t: RT.a.texture, d: v2(ex, 0) }); draw(pass.blur, RT.b2, { t: RT.b.texture, d: v2(0, ey) }); draw(pass.blur, RT.b, { t: RT.b2.texture, d: v2(ex * 2, 0) }); draw(pass.blur, RT.b2, { t: RT.b.texture, d: v2(0, ey * 2) });
  const aimed = dark ? smooth(RING, RING + 24, s) : 1 - smooth(150, 195, s);                      // speed streaks run to the sun, later to the carving
  draw(pass.out, null, { t: RT.main.texture, b1: RT.a.texture, b2: RT.b2.texture, ray: RT.ray.texture, uFx: fx, uDream: dark ? U.uNight.value * (which === 3 ? .45 : 1 + .3 * round.glow) : Math.max(round.glow * U.uTurn.value, smooth(200, RING, s)), uRay: sunP.z < 1 ? (dark || !which ? 1 : 1 + (round.ray - 1) * U.uTurn.value) * (dark ? smooth(RING + 2, RING + 26, s) : 1 - smooth(110, 165, s)) : 0, uFast: calm ? 0 : clamp(rush ** 1.4 * .7 * fx + .5 * dip(s, 205, 14) * clamp(rush * 3)), uAt: v2(.5 + (clamp(sunP.x * .5 + .5) - .5) * aimed, .5 + (clamp(sunP.y * .5 + .5) - .5) * aimed), px: v2(1 / w, 1 / h) });
  return s;
}

/* ---------- run ---------- */
const readScroll = () => { want = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight)); };
let last = 0, slow = 0, laps = 0, clock = 20, tapped = -1e9;
const say = t => { if ($('hint').textContent !== t) $('hint').textContent = t; };
let before = 0, chirp = 0;
// Where a sound comes from: how far right, up and back it is, as the camera sees it. get puts the spot into v. beyond: is it in the numbers of the land behind the stone ring?
const ear = new THREE.Vector3(), turned = beyond => { const there = along(p) >= RING; if (beyond !== there) beyond ? ear.sub(shift()) : ear.add(shift()); return ear.applyMatrix4(camera.matrixWorldInverse).toArray(); };
const from = (get, beyond = false) => () => { get(ear); return turned(beyond); };
function pouring() {                                     // the water, lava or neon water falling around you: where each lands and how wide it is
  if (!whole || !night || which === 1 || which === 2) return []; const all = []; for (const q of bay.feet) if (q.w > .01 && q.x < 900) { ear.set(q.x, WATER + 1.5, q.y); all.push([...turned(false), q.z * q.w]); }
  if (!which) for (const [x, y, z, w] of night.falls) { ear.set(x, y, z); all.push([...turned(true), w]); } return all;
}
function events(s, was) {                                // things that make a sound when you pass them
  if (s < was || s - was > 30) return; const past = at => was < at && s >= at;
  if (which === 2 && past(2.5)) sound.splash(.8, 0);
  if (which === 1 && past(6)) sound.crack(.9); if (which === 3 && past(6)) sound.roar(.35);
  if (which === 2 && past(120)) sound.whale(.9, 2, from(extra.giant)); if (which === 3 && past(140) && night.free) sound.roar(1, 3, from(v => night.source('roar', v), true));
  if (which === 4) for (const at of extra.rings) if (past(at)) { const k = chirp++; sound.note('flower', NOTES[[0, 2, 3, 5, 7, 8, 10, 8, 7, 5, 3, 2][k % 12]] * (s > RING ? 1.5 : 1), Math.sin(k)); }
}
let pace = 16, settle = 0, tries = 0, stillCalm = false, moving = 0; const top = () => Math.min(devicePixelRatio || 1, phone ? 1.5 : 1.75);
function adapt(ms, dt) {                                 // a little less sharp if this device can't keep up, sharper again when it can
  if (dt > .25 || held || phase === 'pull') { settle = ms + 1500; return; } pace += (Math.min(60, dt * 1000) - pace) * .06; if (ms < settle) return;
  if (pace > (phone ? dpr > .95 ? 20 : 37 : dpr > 1 ? 24 : 37) && dpr > .7) { dpr = Math.max(.7, dpr * .84); if (moving === 1) tries++; moving = 0; pace = 17; settle = ms + 1500; size(); }
  else if (pace < 17.6 && dpr < top() && tries < 2 && ms > settle + 9000) { dpr = Math.min(top(), dpr / .84); moving = 1; settle = ms + 1500; size(); }
}
// Add #fps to the address to see how well this device keeps up: pictures a second, the longest wait between two of them, how sharp it draws, and the graphics chip
const meter = location.hash === '#fps' && (() => {
  const o = document.createElement('pre'), c = gl.getContext(), e = c.getExtension('WEBGL_debug_renderer_info'), chip = e ? c.getParameter(e.UNMASKED_RENDERER_WEBGL) : ''; o.style.cssText = 'position:absolute;left:8px;top:8px;margin:0;padding:6px 8px;background:#000a;color:#fff;font:12px/1.4 monospace;pointer-events:none;white-space:pre-wrap;max-width:60vw'; $('stage').append(o);
  let from = 0, n = 0, worst = 0, ever = 0; return (ms, gap) => { n++; worst = Math.max(worst, gap); if (ms - from < 1000) return; if (from) { if (whole) ever = Math.max(ever, worst); o.textContent = `${Math.round(n * 1000 / (ms - from))} fps, longest wait ${Math.round(worst)} ms (ever ${Math.round(ever)})\nsharpness ${dpr.toFixed(2)}, ${RT.main.width} x ${RT.main.height}\nround ${which + 1}, ${Math.round(spot)} m\n${chip}`; } from = ms; n = worst = 0; };
})();
function tick(ms) {
  requestAnimationFrame(tick); if (ms - last < 9 && (phone || Math.abs(want - p) < 1e-4)) return;       // 60 to 80 pictures a second are plenty: on a fast screen every other one is left out
  const dt = Math.min(.1, (ms - last) / 1000); adapt(ms, (ms - last) / 1000); if (meter) meter(ms, ms - last); last = ms;
  if (calm && want === p && stillCalm && ms - tapped > 5200) return; stillCalm = want === p && !held;        // nothing moves, so there is nothing to draw
  if (phase === 'end') atEnd(dt); else if (phase !== 'ride') enterWood(dt);
  const from = p; if (phase === 'ride') p += (want - p) * (calm ? 1 : 1 - Math.exp(-dt * 5)); if (Math.abs(want - p) < 1e-5) p = want;
  if (!calm) { const k = phase === 'ride' ? 1 : phase === 'pull' ? 0 : cut.down ? 0 : .3; mouse.sx += (mouse.x * k - mouse.sx) * Math.min(1, dt * 3); mouse.sy += (mouse.y * k - mouse.sy) * Math.min(1, dt * 3); }      // the wood lies still under the knife
  let moved = p - from; if (want > .9995 && p > .9988) { p = want = 0; mouse.sx = mouse.sy = 0; scrollTo({ top: 1, behavior: 'instant' }); before = 0; lit = 0; cut.reset(); if (which === 4) theEnd(); else { laps++; atWood(); enter(laps); } }   // through the carving and on to the next one
  rush += (clamp(Math.abs(moved) / Math.max(dt, .001) / .10) - rush) * Math.min(1, dt * (Math.abs(moved) > 1e-4 ? 3 : 2)); if (calm) rush = 0;
  if (!calm) clock = ms / 1000; else if (ms - tapped < 5000) clock += dt;   // with reduced motion time stands still, except just after a touch
  cut.update(dt, along(p), clock, center, height);
  if (blade && whole) { const k = blade.update(dt, clock, along(p)); if (phase === 'ride') sound.carve(k * .8); }
  const s = frame(clock); if (whole && phase === 'ride' && !ending.views[which] && s >= finale.VIEW[which] && s < finale.VIEW[which] + 25) snap(); if (blade && whole) blade.seen(); sound.update(s, moved, dt, ms / 1000, which, lit * clamp(cut.share * 7), U.uHush.value, pouring()); if (whole) events(s, before); before = s;
  $('sound').classList.toggle('small', cut.worked > 60 || p > .03 || $('sound').getAttribute('aria-pressed') === 'true');
  const d = END - s, ask = s > RING && d < 108 && d > 62 && !touched && night.hush < .15;
  const missed = s > RING && d < 106 && d > 80 && !night.free ? MISSED[which] : '';
  const done = cut.share > carve.ENOUGH, go = phase === 'ride' && !laps && p < P1 + .012;
  const todo = whole && phase === 'ride' && s < RING && !go ? blade.ask(s) : '';
  if (phase === 'end') say(endSay); else if (go) say(phone ? 'Swipe up to ride on' : 'Scroll to ride on'); else if (todo) say(phone ? todo[0].toUpperCase() + todo.slice(1) : 'Hold and drag: ' + todo); else if (missed) say(missed); else if (ask) say((phone ? 'Tap ' : 'Click ') + round.tap);
  else if (phase === 'wood' && friend) say((held || !whole ? 'The world behind it is still loading' : (laps ? 'Round ' + (laps + 1) + ': ' + (round.name || 'sunset') : 'Someone cut a way through here for you') + (phone ? '. Swipe to follow it' : '. Scroll to follow it')));
  else if (phase === 'wood') say(done && (held || !whole) ? 'Almost there, the world behind it is still loading' : done && cut.down ? 'Let go to go in' : cut.holes ? 'Make the hole bigger' : cut.worked > 90 ? 'Go over it again to cut deeper' : laps ? 'Round ' + (laps + 1) + ': ' + (round.name || 'sunset') + '. Cut your way in' : phone ? 'Cut the wood with your finger' : 'Hold and drag to cut the wood');
  $('hint').classList.toggle('on', phase === 'end' && !!endSay || phase === 'wood' && !cut.dropping || go || ask || !!missed || !!todo);
}
const MISSED = ['', 'The lake stays still. The whale is still under the ice', 'It is dark down here. The pearl is still in the clam', 'No dragon. The lava is still in the rock', ''];
/* ---------- the last carving ---------- */
// kept: what this journey leaves behind: the five holes, what was set free, the drawn lines. friend: the same from someone else, when the page was opened with their link
let ending, kept = { holes: [], free: [false, false, false, false, false], lines: [] }, friend = null, endAt = 0, endSay = '', mine = '';
const FRIEND = /^#c-([0-9A-Za-z]+)$/, framed = window.self !== window.top, readLink = () => { const m = FRIEND.exec(location.hash); return m && m[1] !== mine ? unfold(m[1]) : null; };
const ROUNDHOLE = () => Uint8Array.from({ length: carve.G * carve.G }, (_, i) => +(Math.hypot((i % carve.G + .5) / carve.G * 2 - 1, ((i / carve.G | 0) + .5) / carve.G * 2 - 1) < .4));
const saver = framed ? window.claude?.use?.('downloads') : null;      // inside a Claude page a file can only be saved this way
function snap() { ending.snap(which, RT.main.width, RT.main.height, t => draw(pass.out, t, { uFast: 0 })); }      // keep the view as it is now
function theEnd() {                                      // all five rounds are done
  if (friend) kept = friend; else kept.lines = blade.strokes.map(L => L.map(q => [...q])); for (let i = 0; i < 5; i++) kept.holes[i] = kept.holes[i] || ROUNDHOLE();
  phase = 'end'; endAt = 0; endSay = ''; lit = 0; canvas.style.touchAction = 'none'; canvas.style.cursor = ''; ending.set(kept.holes); ending.show(0); $('again').textContent = friend ? 'Cut your own' : 'Start again';
}
function atEnd(dt) {
  p = want = 0; const was = ending.done; endAt = calm ? 99 : endAt + dt; const i = ending.show(endAt, calm ? 0 : mouse.sx + .5 * Math.sin(clock * .23), calm ? 0 : mouse.sy + .4 * Math.sin(clock * .17));
  if (i >= 0) { const [x, y, r] = ending.at[i]; sound.snap(1 - .1 * i); cut.burst(x, y, r); if (i === 4) sound.bloom(.7); }
  if (ending.done && !was) { endSay = friend ? 'The five holes someone cut for you' : 'Your five holes and their worlds'; $('end').classList.add('on'); }
}
function again() {                                       // back to the first round
  $('end').classList.remove('on'); ending.clear(); kept = { holes: [], free: [false, false, false, false, false], lines: [] }; laps = 0; p = want = before = lit = 0; endSay = ''; scrollTo({ top: 1, behavior: 'instant' }); cut.reset(); atWood(); enter(0);
}
function photo() {                                       // the carving as a square picture
  const Z = phone ? 1600 : 2000, keep = dpr, m = [mouse.sx, mouse.sy], c = document.createElement('canvas'); c.width = c.height = Z; mouse.sx = mouse.sy = 0; dpr = 1; size(Z, Z); frame(clock); c.getContext('2d').drawImage(canvas, 0, 0); dpr = keep; [mouse.sx, mouse.sy] = m; size(); frame(clock); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('picture')), 'image/jpeg', .93));
}
const tell = t => { endSay = t; say(t); };
$('save').onclick = async () => {
  tell('Making the picture'); tapped = last;
  try { const data = await photo(), filename = 'my-carved-canyon.jpg'; if (framed) { const d = await saver; if (!d) { tell('Saving does not work here. Take a screenshot instead'); return; } await d.save({ filename, data }); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(data); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 20000); } tell('Picture saved'); }
  catch (e) { console.error(e); tell('The picture was not saved. Try again'); }
};
$('link').onclick = async () => {
  tapped = last; mine = fold(kept); location.hash = 'c-' + mine; const there = 'Your link is in the address bar now. Copy it there and send it';
  if (framed) { tell(there); return; } try { await navigator.clipboard.writeText(location.href); tell('Link copied. Whoever opens it flies through your holes'); } catch { tell(there); }
};
$('again').onclick = () => { friend = null; mine = ''; if (location.hash) try { history.replaceState(null, '', location.pathname + location.search); } catch { location.hash = ''; } again(); };
addEventListener('hashchange', () => { const f = readLink(); if (f && whole) { friend = f; again(); } });
/* ---------- the wood ---------- */
const P1 = .165; let coasting = false, lastWheel = 0;      // P1: how far you are pulled in. coasting: the scroll that brought you here is still rolling, so it doesn't count as cutting
const KNIFE = 'url("data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="44" height="44"><path d="M3 41c1-7 4-12 9-16l7 7c-4 5-9 8-16 9z" fill="#e8edf2" stroke="#1b2530" stroke-width="1.5"/><path d="M5 39l11-11" stroke="#8b98a5" stroke-width="1.5"/><path d="M12 25l4-4 7 7-4 4z" fill="#c9a04a" stroke="#1b2530" stroke-width="1.5"/><path d="M16 21L32 5c3-3 10 4 7 7L23 28z" fill="#8a4b22" stroke="#1b2530" stroke-width="1.5"/></svg>') + '") 3 41, crosshair';
function atWood() {                                      // in front of the picture: a finger or the mouse cuts, and the page doesn't scroll
  cut.guide(friend ? friend.holes[laps % 5] : null); phase = 'wood'; pulled = 0; coasting = true; lastWheel = performance.now(); canvas.style.touchAction = 'none'; canvas.style.cursor = KNIFE; addEventListener('wheel', wheel, { passive: false });
}
function enterWood(dt) {
  const ready = whole && !held; lit = calm ? +ready : clamp(lit + (ready ? dt * 1.4 : -dt * 3));
  if (phase === 'wood') { p = want = 0; if (ready && lit > .6 && cut.ready) { phase = 'pull'; cut.down = false; if (!friend) kept.holes[which] = cut.mask(); cut.open(); } else return; }
  pulled = calm ? 1 : Math.min(1, pulled + dt / 3.8); want = p = P1 * smooth(0, 1, pulled ** .9);
  if (pulled === 1) { phase = 'ride'; canvas.style.touchAction = 'pan-y'; canvas.style.cursor = ''; removeEventListener('wheel', wheel); scrollTo({ top: P1 * (document.documentElement.scrollHeight - innerHeight), behavior: 'instant' }); readScroll(); }
}
function nudge(k) {                                       // scrolling or a key in front of the wood: the knife works by itself
  const now = performance.now(), rest = now - lastWheel; lastWheel = now; if (coasting && rest < 350) return; coasting = false; tapped = last; if (phase === 'wood' && !cut.down) cut.push(k);
}
function wheel(e) { if (e.ctrlKey) return; e.preventDefault(); nudge(Math.min(.12, Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1) / 1100)); }
addEventListener('scroll', () => { if (phase === 'ride') return readScroll(); if (phase === 'end') return; if (scrollY > 2) { if (phase === 'wood') nudge(.10); scrollTo({ top: 1, behavior: 'instant' }); } }, { passive: true });
addEventListener('keydown', e => { if (phase === 'ride' || phase === 'end' || !/^( |Arrow|Page|End|Enter)/.test(e.key) || e.target === $('sound') && /^( |Enter)/.test(e.key)) return; e.preventDefault(); coasting = false; nudge(.2); });
const onWood = e => { const v = aim(e.clientX, e.clientY), t = (-4.5 - camera.position.z) / v.z; cut.cut((camera.position.x + v.x * t) / (4.5 * HALF), -(camera.position.y + v.y * t) / (4.5 * HALF)); };
canvas.addEventListener('pointerdown', e => { if (phase !== 'wood' || e.button || !e.isPrimary) return; tapped = last; cut.down = !friend; try { canvas.setPointerCapture(e.pointerId); } catch {} if (friend) { led = [e.clientX, e.clientY]; cut.push(.06); } else onWood(e); });
let led = null;                                            // a finger or mouse that pushes the knife along a friend's cut
canvas.addEventListener('pointermove', e => { if (led && phase === 'wood') { const l = Math.hypot(e.clientX - led[0], e.clientY - led[1]); if (e.buttons && l > 8) { cut.push(Math.min(.15, l / Math.min(innerWidth, innerHeight) * .8)); led = [e.clientX, e.clientY]; tapped = last; } return; } if (!cut.down || !e.isPrimary) return; tapped = last; const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) onWood(q); });
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { led = null; if (!cut.down || !e.isPrimary) return; cut.down = false; cut.up(); });
// the same knife during the ride: hold the mouse and draw, or draw sideways with a finger (up and down still scrolls, except on something that waits to be cut)
let pull = null, justCut = 0;
const riding = () => phase === 'ride' && whole && blade && along(p) < RING - 6 && along(p) > 5;
canvas.addEventListener('pointerdown', e => { if (!riding() || e.button || !e.isPrimary) return; pull = { x: e.clientX, y: e.clientY, on: false }; });
canvas.addEventListener('pointermove', e => {
  if (!pull || !e.isPrimary) return; if (!riding()) { pull = null; blade.end(); return; } tapped = last;
  if (!pull.on) { if (Math.hypot(e.clientX - pull.x, e.clientY - pull.y) < 6) return; pull.on = true; try { canvas.setPointerCapture(e.pointerId); } catch {} blade.start(pull.x / innerWidth, 1 - pull.y / innerHeight); }
  const all = e.getCoalescedEvents ? e.getCoalescedEvents() : []; for (const q of all.length ? all : [e]) { if (Math.hypot(q.clientX - pull.x, q.clientY - pull.y) < 4) continue; pull.x = q.clientX; pull.y = q.clientY; blade.move(q.clientX / innerWidth, 1 - q.clientY / innerHeight); }
});
for (const n of ['pointerup', 'pointercancel']) canvas.addEventListener(n, e => { if (!pull || !e.isPrimary) return; if (pull.on) { justCut = performance.now(); blade.end(); } pull = null; });
let hold = false;
canvas.addEventListener('touchstart', e => { const t = e.touches[0]; hold = e.touches.length === 1 && riding() && blade.near(t.clientX / innerWidth, 1 - t.clientY / innerHeight); }, { passive: true });
canvas.addEventListener('touchmove', e => { if (hold && e.cancelable) e.preventDefault(); }, { passive: false });
addEventListener('resize', () => { if (phone && innerWidth === W && Math.abs(innerHeight - H) < 120) return; size(); readScroll(); });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { mouse.x = e.clientX / innerWidth * 2 - 1; mouse.y = 1 - e.clientY / innerHeight * 2; if (window.ready === undefined && night && land) drag(e.clientX, e.clientY, true); } });
/* ---------- touch ---------- */
const ray = new THREE.Vector3(), NOTES = [220, 246.94, 277.18, 329.63, 369.99, 440, 493.88, 554.37, 659.26, 739.99, 880];   // A major, five notes, like the music
function aim(x, y) { return ray.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, .5).unproject(camera).sub(camera.position).normalize(); }
const SPARK = [0, [1, 1.2, 1.5], [.5, 1.2, 1.2], [1.6, 1, .5], [.6, 1.1, 1.7]], TAP = ['water', 'ice', 'bubble', 'ember', 'star'];   // what a touch does in each round
let nextRip = 0;
function ripple(x, z, power) { const v = U.uRip.value[nextRip]; nextRip = (nextRip + 1) % 6; v.set(x, z, clock, power); }         // places 6 and 7 belong to the whale
const onWater = (v, level) => { if (v.y > -.01) return null; const t = (level - camera.position.y) / v.y; return t < 90 ? [camera.position.x + v.x * t, camera.position.z + v.z * t, t] : null; };
const isRiver = (x, z) => { const u = (x + 60) / 120, v = -z / 240; if (u < 0 || u > 1 || v < 0 || v > 1) return true; return land.deep[(v * 480 | 0) * 240 + (u * 240 | 0)] > 14; };
function touch(x, y) {
  tapped = last; if (!whole) return; const s = along(p), v = aim(x, y), side = x / innerWidth * 2 - 1;
  if (s >= RING) {
    if (U.uNight.value < .3) return; touched = true;
    const hit = night.touch(camera.position, v, clock), at = hit && hit.at;
    if (hit) { sound.note(hit.kind, NOTES[hit.note % NOTES.length], side); if (hit.kind === 'flower') ripple(at.x, at.z, .7); return; }
    const w = onWater(v, NIGHTW); if (w) { ripple(w[0], w[1], 1); night.spark(w[0], NIGHTW + .1, w[1], clock, which ? SPARK[which] : [.25, 1.1, 1.0], .5); sound.note(TAP[which], NOTES[3 + Math.min(7, w[2] / 7 | 0)], side); return; }
    const q = v.multiplyScalar(17).add(camera.position); night.spark(q.x, q.y, q.z, clock, [1.3, 1.1, 1.5], 1); sound.note('star', NOTES[5 + Math.floor(Math.random() * 6)] * 2, side); return;
  }
  if (s < 5) return;
  const early = s > 130 && night.touch(camera.position, v, clock, false, true); if (early) { touched = true; sound.note('jelly', NOTES[early.note], side); return; }
  const w = onWater(v, WATER); if (w && isRiver(w[0], w[1])) { ripple(w[0], w[1], 1); if (which) { night.spark(w[0], WATER + .15, w[1], clock, SPARK[which], .6); sound.note(TAP[which], NOTES[3 + Math.min(7, w[2] / 7 | 0)], side); return; } sound.note('water', NOTES[3 + Math.min(7, w[2] / 7 | 0)], side); return; }
  const q = v.multiplyScalar(w ? Math.min(9, w[2] * .8) : 9).add(camera.position); if (which) { night.spark(q.x, q.y, q.z, clock, SPARK[which], 1); sound.note(TAP[which], NOTES[4 + Math.floor(Math.random() * 6)], side); return; } night.flutter(q, clock); sound.note('paper', 0, side);
}
canvas.addEventListener('click', e => { if (performance.now() - justCut > 120) touch(e.clientX, e.clientY); });
let lastDrag = 0;
function drag(x, y, mouse) {                             // a finger or the mouse moving over the water leaves a faint wake
  if (calm || !whole || pull && pull.on || last - lastDrag < 170) return; lastDrag = last; const s = along(p), dark = s >= RING; if (dark ? U.uNight.value < .3 : s < 5) return;
  const v = aim(x, y), w = onWater(v, dark ? NIGHTW : WATER); if (mouse) canvas.style.cursor = dark ? night.touch(camera.position, v, clock, true) ? 'pointer' : '' : phase === 'ride' ? KNIFE : '';
  if (w && w[2] < 40 && (dark || isRiver(w[0], w[1]))) ripple(w[0], w[1], .3);
}
addEventListener('touchmove', e => drag(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
let busy = false;
$('sound').onclick = async () => {
  if (busy) return; busy = true;
  const b = $('sound'), t = $('soundText'), set = v => b.setAttribute('aria-pressed', v); if (b.getAttribute('aria-pressed') !== 'true') t.textContent = 'Loading sound';
  try { set(await sound.toggle()); t.textContent = 'Turn on sound'; } catch (e) { console.error(e); set(false); t.textContent = 'Sound did not load. Try again'; }
  busy = false;
};
canvas.addEventListener('webglcontextlost', () => { $('msg').textContent = 'The 3D view stopped. Please reload the page.'; $('load').classList.remove('off'); });

const shots = location.hash === '#still';               // for taking pictures
gl.debug.checkShaderErrors = shots;
async function start() {
  history.scrollRestoration = 'manual'; scrollTo(0, 0); await buildPicture(); dpr = top(); size(); friend = readLink(); atWood();
  if (!shots) { await compilePaper(); $('load').classList.add('small'); $('sound').classList.add('on'); requestAnimationFrame(t => { last = t; settle = t + 3000; tick(t); }); if (!calm && !friend) setTimeout(() => cut.demo(), 1800); }
  const later = NIGHT.concat(parts(0).map(([, n]) => n)), [ground] = await Promise.all([pack('way0', true), ...ROCK.map(n => fetchOne(n, true))]); if (ROCK.some(n => !T[n])) throw Error('rock');
  const extras = Promise.all(later.map(n => fetchOne(n))).then(() => { U.tStars.value = T.stars; U.tMoon.value = T.moon; U.tJup.value = T.jupiter; });
  const light = pack('light', true); scans = Promise.all([pack('real', true), light, ...['real', 'realN', 'leaf'].map(n => fetchOne(n, true))]).then(([{ bin }, light, real, realN, leaf]) => ({ bin, light, real, realN, leaf })); await buildCanyon(ground); await prepare(0); if (!shots) await compile(0); world.add(skyDome, veil); setRound(0); if (!shots) rehearse();
  whole = true; held = false; $('load').classList.add('off');
  if (shots) { await extras; setRound(0); const go = setRound; window.setRound = async n => { await prepare(n % 5); await fetchSet(n % 5); go(n); }; window.fetchSet = fetchSet; window.cut = cut; window.blade = blade; Object.assign(window, { world, ending, night, snap, theEnd, atEnd, photo, fold, unfold, kept: () => kept, setP: q => p = q }); window.cam = camera; window.still = (q, t = 20) => { p = q; dpr = 1; lit = 1; rush = window.rush || 0; size(); clock = t; cut.update(1 / 30, along(p), t, center, height); blade.update(1 / 30, t, along(p)); return frame(t); }; window.ready = true; return; }
  await extras; setTimeout(() => warm(1).catch(() => {}), 1500);
}
const compilePaper = () => Promise.all([gl.compileAsync(paper, camera), gl.compileAsync(cut.front, camera)]).catch(() => {});
function rehearse() {                                    // draw the canyon once, very small, so that everything is on the graphics card before you fly into it
  const keep = p, size0 = [RT.main.width, RT.main.height]; RT.main.setSize(32, 32); RT.mirror.setSize(16, 16); p = .3; W = W || innerWidth; const main = gl.getRenderTarget(); castStill(); place(p); extra.move(which, along(p), 200, U.uTime.value, dream, shift());
  U.uRes.value.set(32, 32, 2); for (const o of world.children) { o.userData.fc = o.frustumCulled; o.frustumCulled = false; } gl.setRenderTarget(RT.main); gl.clear(); gl.render(world, camera); gl.render(night.solid, camera); gl.render(night.glow, camera); for (const o of world.children) o.frustumCulled = o.userData.fc;
  p = keep; RT.main.setSize(...size0); size(); gl.setRenderTarget(main);
}
start().catch(e => { console.error(e); window.ready = 1; $('load').classList.remove('small', 'off'); $('msg').textContent = 'This could not load. Please reload the page, or try another browser.'; });
