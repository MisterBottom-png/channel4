// The last carving: the five holes you cut, one inside the other, and through every hole the world you saw behind it.
// The views are pictures taken along the way (snap), just as they were on your screen. The holes come as maps of G x G dots (see link.js).
import * as THREE from 'three';
import { G } from './link.js';

const R = 192, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
const SIZE = [.80, .60, .44, .32, .19], LAST = 5.6;       // SIZE: how big the holes become at least, in picture halves. LAST: when everything is open, in seconds
export const VIEW = [268, 262, 131, 264, 283];           // how many metres into a round its picture is taken

export function soften(m, N) {                            // a map of G x G dots, drawn N x N with smooth edges
  let a = Float32Array.from(m); for (let k = 0; k < 2; k++) { const b = new Float32Array(G * G), at = (x, y) => a[clamp(y, 0, G - 1) * G + clamp(x, 0, G - 1)]; for (let y = 0; y < G; y++) for (let x = 0; x < G; x++) b[y * G + x] = (at(x, y) * 4 + (at(x - 1, y) + at(x + 1, y) + at(x, y - 1) + at(x, y + 1)) * 2 + at(x - 1, y - 1) + at(x + 1, y - 1) + at(x - 1, y + 1) + at(x + 1, y + 1)) / 16; a = b; }
  const o = new Uint8Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = clamp((x + .5) / N * G - .5, 0, G - 1.001), v = clamp((y + .5) / N * G - .5, 0, G - 1.001), i = u | 0, j = v | 0, f = u - i, g = v - j, k = j * G + i; o[y * N + x] = (a[k] * (1 - f) + a[k + 1] * f) * (1 - g) + (a[k + G] * (1 - f) + a[k + G + 1] * f) * g > .47 ? 1 : 0; } return o;
}
function away(o, from) {                                  // for every dot: how far to the nearest one that is not `from`, squared
  const d = new Float64Array(R * R), f = new Float64Array(R), v = new Int32Array(R), z = new Float64Array(R + 1); for (let i = 0; i < R * R; i++) d[i] = o[i] === from ? 1e9 : 0;
  const line = (at, step) => { for (let q = 0; q < R; q++) f[q] = d[at + q * step]; let k = 0; v[0] = 0; z[0] = -1e18; z[1] = 1e18; for (let q = 1; q < R; q++) { let s; while ((s = (f[q] + q * q - f[v[k]] - v[k] * v[k]) / (2 * (q - v[k]))) <= z[k]) k--; v[++k] = q; z[k] = s; z[k + 1] = 1e18; } k = 0; for (let q = 0; q < R; q++) { while (z[k + 1] < q) k++; d[at + q * step] = (q - v[k]) ** 2 + f[v[k]]; } };
  for (let i = 0; i < R; i++) line(i, R); for (let i = 0; i < R; i++) line(i * R, 1); return d;
}
const endFS = C => C + `vec3 unfilm(vec3 y){y=clamp(y,0.,.985);vec3 A=2.51-y*2.43,B=.03-y*.59,D=-y*.14;return (-B+sqrt(max(B*B-4.*A*D,0.)))/(2.*A);}
varying vec2 vQ;uniform sampler2D tHoles,tV0,tV1,tV2,tV3,tV4;uniform vec4 uHole[5];uniform vec4 uMid[5];uniform float uOpen[5];uniform vec2 uSway;      // uHole: middle, size, how wide inside. uMid: middle in its own picture, how far it reaches, is there a view
float sd(int i,vec2 Q){vec2 u=(uMid[i].xy+(Q-uHole[i].xy)/uHole[i].z)*.5+.5,c=clamp(u,.004,.996);return (texture2D(tHoles,vec2((c.x+float(i))/5.,c.y)).r-length(u-c)*2.)*uHole[i].z;}      // how far inside the hole
void sheet(inout vec3 c,inout float al,sampler2D t,int i,vec2 Q,float px,vec3 lo,vec3 hi){
  float id=float(i),big=uHole[i].z*uMid[i].z;vec2 g=(Q-uHole[i].xy)/big,uv=.5+vec2(.5,-.5)*g*.95+uSway*(.012+.009*id);vec3 v=texture2D(t,clamp(uv,.002,.998)).rgb;v=unfilm(min(pow(v,vec3(2.2)),vec3(.97)));v=mix(mix(lo,hi,uv.y),v,uMid[i].w);
  if(uOpen[i]<=0.)return;float w=(.030-.0025*id),d0=sd(i,Q),d=d0+(vn(Q*22.+id*9.)-.5)*.0055+(vn(Q*70.)-.5)*.0016-(1.-uOpen[i])*uHole[i].w*1.03;const vec2 L=vec2(-.66,-.75);
  vec2 n=vec2(sd(i,Q+vec2(.006,0.))-d0,sd(i,Q+vec2(0.,.006))-d0);n/=length(n)+1e-5;float lit=.5+.5*dot(n,L),f=d/w*3.,k=floor(f),e=fract(f),odd=mod(k,2.),gr=vn(odd>.5?Q*vec2(14.,170.):Q*vec2(170.,14.));
  vec3 ply=pow(mix(vec3(.86,.66,.42),vec3(.62,.42,.24),odd)*(.72+.42*gr),vec3(1.55))*1.25*(.22+1.05*lit)*(1.-.55*smoothstep(.22,.0,e));      // three sheets of wood, cut through at a slant
  float up=sd(i,Q+L*.050)-(1.-uOpen[i])*uHole[i].w*1.03,sh=smoothstep(-.012,.055,up)*.72+.28*smoothstep(w*.8,w+.07,d);v*=.16+.90*sh;
  vec3 o=mix(unfilm(min(ply,vec3(.95))),v,smoothstep(w-px,w+px,d));float a=smoothstep(-px,px,d);c=al<=0.?o:mix(c,o,a);al=max(al,a);}
void main(){vec3 c=vec3(0.);float a=0.,px=fwidth(vQ.y)*.8;
  sheet(c,a,tV0,0,vQ,px,vec3(.30,.10,.03),vec3(1.2,.62,.16));sheet(c,a,tV1,1,vQ,px,vec3(.10,.20,.34),vec3(.10,.75,.50));sheet(c,a,tV2,2,vQ,px,vec3(.02,.20,.26),vec3(.10,.70,.75));sheet(c,a,tV3,3,vQ,px,vec3(1.3,.25,.02),vec3(.12,.02,.01));sheet(c,a,tV4,4,vQ,px,vec3(.55,.08,.60),vec3(.03,.02,.12));
  if(a<=0.)discard;gl_FragColor=vec4(c,a);}`;

export function build({ mat, COMMON, HALF, phone }) {
  const data = new Uint16Array(R * 5 * R), tex = new THREE.DataTexture(data, R * 5, R, THREE.RedFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter;
  const Z = phone ? 768 : 1024, views = [0, 1, 2, 3, 4].map(() => null), v4 = () => new THREE.Vector4(), v = x => ({ value: x }), uni = { tHoles: v(tex), uHole: v([v4(), v4(), v4(), v4(), v4()]), uMid: v([v4(), v4(), v4(), v4(), v4()]), uOpen: v([0, 0, 0, 0, 0]), uSway: v(new THREE.Vector2()) }; for (let i = 0; i < 5; i++) uni['tV' + i] = v(null);
  const o = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat(`varying vec2 vQ;void main(){vQ=vec2(position.x,-position.y);gl_Position=projectionMatrix*viewMatrix*vec4(position.xy*${(4.5 * HALF).toFixed(5)},-4.5,1.);}`, endFS(COMMON), uni, { transparent: true, depthTest: false, depthWrite: false })); o.frustumCulled = false;
  const scene = new THREE.Scene(); scene.add(o); let went = 0;
  const me = {
    scene, views, uni, get done() { return went > LAST; }, at: [],
    // take the picture of round i. put(target): draws what is on the screen into the target
    snap(i, w, h, put) { const t = views[i] = views[i] || new THREE.WebGLRenderTarget(Z, Z, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), k = Z / Math.min(w, h); t.viewport.set((Z - w * k) / 2, (Z - h * k) / 2, w * k, h * k); put(t); uni['tV' + i].value = t.texture; },
    clear() { views.forEach((t, i) => { if (t) t.dispose(); views[i] = null; uni['tV' + i].value = null; }); },
    set(holes) {                                          // stack the holes: every next one sits in the widest spot of the one before
      let at = [0, 0], room = .80, k = 0;
      holes.forEach((m, i) => {
        const b = soften(m, R), a = away(b, 1), z = away(b, 0), f = new Float32Array(R * R); let sx = 0, sy = 0, n = 0, best = 0, far = 0, px = 0, py = 0; for (let q = 0; q < R * R; q++) { f[q] = (b[q] ? Math.sqrt(a[q]) - .5 : .5 - Math.sqrt(z[q])) * 2 / R; if (b[q]) { sx += q % R; sy += q / R | 0; n++; } if (f[q] > best) { best = f[q]; px = q % R; py = q / R | 0; } }
        const T = x => (x + .5) / R * 2 - 1, cx = T(sx / n), cy = T(sy / n); for (let q = 0; q < R * R; q++) if (b[q]) far = Math.max(far, Math.hypot(T(q % R) - cx, T(q / R | 0) - cy)); const s = clamp(room, SIZE[i], SIZE[i] * 1.08) / far;
        uni.uHole.value[i].set(at[0], at[1], s, best * s); uni.uMid.value[i].set(cx, cy, far, views[i] ? 1 : 0); me.at[i] = [at[0], at[1], far * s]; at = [at[0] + (T(px) - cx) * s, at[1] + (T(py) - cy) * s]; room = best * s * .92;
        for (const st of [1, R, 1, R]) { const g = f.slice(); for (let q = 0; q < R * R; q++) { let t = 0, n = 0; for (let l = -4; l <= 4; l++) { const k = q + l * st; if (st === 1 ? (k / R | 0) === (q / R | 0) && k >= 0 : k >= 0 && k < R * R) { t += g[k]; n++; } } f[q] = t / n; } }      // round off the corners of the dots
        for (let y = 0; y < R; y++) for (let x = 0; x < R; x++) data[y * R * 5 + i * R + x] = THREE.DataUtils.toHalfFloat(f[y * R + x]);
      }); tex.needsUpdate = true; went = 0;
    },
    // t: seconds since the last carving appeared. Gives the number of the hole that opens just now
    show(t, x = 0, y = 0) { let now = -1; const q = uni.uOpen.value; for (let i = 0; i < 5; i++) { const a = .9 + i * .85; if (went < a && t >= a && t < 90) now = i; const k = smooth(a, a + 1.25, t); q[i] = t < a ? 0 : Math.max(.001, k + .05 * Math.sin(k * 3.1416)); } uni.uSway.value.set(x, y); went = t; return now; }
  };
  return me;
}
