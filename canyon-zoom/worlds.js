// What lives in the rounds after the first one. Each world has things by day (in the canyon) and by night (behind the ring).
//   1 frozen: icicles, snowy firs, ice spires, crystal flowers, snowflakes
//   2 under the sea: kelp, coral, shoals of fish, reefs, anemones
//   3 fire: lava fountains, basalt columns, flames, lanterns, and a dragon
//   4 light: rings that ring when you fly through them, and cubes of light
import * as THREE from 'three';
import { TONE } from './looks.js';

const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

/* ---------- shapes ---------- */
class Shape {                                            // collects triangles; k: up to four spare numbers for each corner
  constructor() { this.p = []; this.k = []; this.i = []; }
  get n() { return this.p.length / 3; }
  v(x, y, z, a = 0, b = 0, c = 0, d = 0) { this.p.push(x, y, z); this.k.push(a, b, c, d); return this.n - 1; }
  grid(nu, nv, f, flip) { const o = this.n; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) this.v(...f(i / nu, j / nv)); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = o + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; flip ? this.i.push(a, c, b, b, c, d) : this.i.push(a, b, c, b, d, c); } return this; }
  done(flat) { let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 4)); g.setIndex(this.i); if (flat) g = g.toNonIndexed(); g.computeVertexNormals(); return g; }
}
const TAU = Math.PI * 2;
function prism(sides, point, rough = 0) {                // a crystal (point > 0) or a column (point = 0), 1 tall, about 1 wide
  const S = new Shape(), R = i => .5 * (1 + rough * (rnd(i % sides + 3) - .5)), at = (i, y, k) => [Math.cos(i / sides * TAU) * R(i) * k, y, Math.sin(i / sides * TAU) * R(i) * k];
  for (let i = 0; i < sides; i++) { const top = 1 - point * (.75 + .5 * rnd(i % sides + 9)), t2 = 1 - point * (.75 + .5 * rnd((i + 1) % sides + 9)), a = S.v(...at(i, -.3, .82)), b = S.v(...at(i + 1, -.3, .82)), c = S.v(...at(i, top, 1)), d = S.v(...at(i + 1, t2, 1)), e = S.v(.08 * (point > 0), 1, .05 * (point > 0), 1); S.i.push(a, c, b, b, c, d, c, e, d); }
  return S.done(true);
}
function lump(seed) {                                    // a broken piece of rock or ice, about 1 wide
  const g = new THREE.IcosahedronGeometry(.5, 1), P = g.attributes.position, S = new Shape(); for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), r = .72 + .55 * rnd(Math.round(x * 90) * 7 + Math.round(y * 90) * 13 + Math.round(z * 90) * 31 + seed); S.i.push(S.v(x * r, y * r, z * r)); } return S.done(true); }
// a snowy fir: a picture of a scanned tree on a card that turns to you. Spare numbers: which corner
function card() { const S = new Shape(), a = S.v(-.31, -.045, 0, 0, 0), b = S.v(.31, -.045, 0, 1, 0), c = S.v(.31, .955, 0, 1, 1), d = S.v(-.31, .955, 0, 0, 1); S.i.push(a, b, c, a, c, d); return S.done(); }
function coral(seed) {                                   // a branching bush
  const S = new Shape(); let q = seed * 100; const branch = (p, d, r, len, deep) => { const e = p.clone().addScaledVector(d, len), a = new THREE.Vector3(d.y + .01, -d.x, .3).normalize(), b = new THREE.Vector3().crossVectors(d, a).normalize(), r2 = r * .74, o = p.clone();
    S.grid(6, 1, (u, v) => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU), w = v ? r2 : r; o.lerpVectors(p, e, v); return [o.x + (a.x * c + b.x * s) * w, o.y + (a.y * c + b.y * s) * w, o.z + (a.z * c + b.z * s) * w, o.y]; });
    if (deep > 4) { const t = S.v(e.x + d.x * r2, e.y + d.y * r2, e.z + d.z * r2, e.y), n = S.n - 8; for (let i = 0; i < 6; i++) S.i.push(n + i, n + i + 1, t); return; }
    const kids = deep < 1 ? 4 : 2; for (let i = 0; i < kids; i++) { const h = rnd(++q) * TAU, f = d.clone().multiplyScalar(.95).add(new THREE.Vector3(Math.cos(h) * .75, .28, Math.sin(h) * .75)).normalize(); branch(e, f, r2, len * (.70 + .25 * rnd(++q)), deep + 1); } };
  branch(new THREE.Vector3(0, -.08, 0), new THREE.Vector3(0, 1, 0), .075, .24, 0); return S.done();
}
function flower() { const S = new Shape(), g = prism(6, .35, .3), P = g.attributes.position, o = new THREE.Matrix4(), v = new THREE.Vector3(); [[0, 7, 1.02, .85], [1, 5, .55, 1.15], [2, 1, 0, 1.35]].forEach(([l, n, lean, h]) => { for (let i = 0; i < n; i++) { const a = (i + l * .5) / n * TAU, e = new THREE.Euler(0, a, -lean * (.85 + .3 * rnd(i + l * 9)), 'YXZ'); o.makeRotationFromEuler(e); for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j); const t = v.y; v.set(v.x * .22, v.y * h * (.8 + .4 * rnd(i + l * 5)), v.z * .22).applyMatrix4(o); S.i.push(S.v(v.x, v.y, v.z, t, l)); } } }); return S.done(true); }
// The dragon, laid out straight: x to the side, y up, z backwards. The nose is at z = -3.5, the tail ends at z = 36.
// First spare number, the part: 0 body, 1 skull, 2 wing skin, 3 eye, 4 horn, claw and tooth, 5 back spike, 6 leg and wing bone, 7 jaw, 8 fire in the throat.
// Last spare number: the z of the bone it hangs on, for parts that stay stiff when the back bends (wings and legs).
const BODY_R = [[0, .62], [2.5, .56], [5, .66], [7.5, 1.10], [9.4, 1.90], [11.2, 2.15], [13.8, 1.72], [16.4, 1.16], [18.4, 1.30], [20.5, .86], [24, .56], [29, .32], [33.5, .16], [36, .05]];
const WING = 10.4, HIP = 18.2;
function dragonShape() {
  const S = new Shape(), R = z => { let i = 0; while (i < BODY_R.length - 2 && z > BODY_R[i + 1][0]) i++; const [a, p] = BODY_R[i], [b, q] = BODY_R[i + 1]; return p + (q - p) * sm(a, b, z); };
  S.grid(20, 110, (u, v) => { const z = v * 36, a = u * TAU, r = R(z), c = Math.cos(a); return [Math.sin(a) * r * .90, -c * r * (c > 0 ? 1.22 : 1.02), z, 0, z, u]; }, true);
  const tube = (P, part, hang = 0, n = 8, sides = 8) => { // a round limb through the points [x, y, z, thickness]
    const m = P.length - 1, V = P.map(p => new THREE.Vector3(...p)), c = new THREE.CatmullRomCurve3(V), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), o = new THREE.Vector3();
    S.grid(sides, n * m, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, r = P[i][3] + (P[i + 1][3] - P[i][3]) * (x - i); c.getPoint(v, o); c.getTangent(v, t); a.set(.31, .87, .13).cross(t).normalize(); b.crossVectors(t, a); const h = u * TAU, p = Math.cos(h) * r, q = Math.sin(h) * r; return [o.x + a.x * p + b.x * q, o.y + a.y * p + b.y * q, o.z + a.z * p + b.z * q, part, v, u, hang]; });
  };
  for (let i = 0; i < 46; i++) {                          // spikes along the back, big on the neck and shoulders
    const z = .8 + i * .74, r = R(z), h = (.35 + .62 * Math.exp(-(((z - 7) / 6) ** 2))) * (1 - .55 * sm(18, 35, z)) * (i % 2 ? .72 : 1), y = r * .96, w = .07 + .06 * r, n = [S.v(0, y, z - .26, 5, z), S.v(w, y - .06, z + .1, 5, z), S.v(0, y, z + .42, 5, z), S.v(0, y + h, z + .42 + h * .85, 5, z, 1), S.v(-w, y - .06, z + .1, 5, z)];
    S.i.push(n[0], n[3], n[1], n[1], n[3], n[2], n[0], n[4], n[3], n[4], n[2], n[3]);
  }
  for (const f of [-1, 1]) { const n = [S.v(0, .02 * f, 33.4, 5, 33, .1), S.v(1.05, 0, 35.2, 5, 33, .5), S.v(0, 0, 38, 5, 33, 1), S.v(-1.05, 0, 35.2, 5, 33, .5)]; f > 0 ? S.i.push(n[0], n[2], n[1], n[0], n[3], n[2]) : S.i.push(n[0], n[1], n[2], n[0], n[2], n[3]); }  // the blade on the tail
  // the head
  const H = 1.22, loft = (K, part) => { const m = K.length - 1; S.grid(16, m * 4, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, f = sm(0, 1, x - i), a = K[i], b = K[i + 1], q = j => a[j] + (b[j] - a[j]) * f, t = u * TAU, c = -Math.cos(t), s = Math.sin(t), mid = (q(2) + q(3)) / 2, h = (q(2) - q(3)) / 2, sq = x => Math.sign(x) * Math.abs(x) ** .72; return [sq(s) * q(1) * H, (mid + sq(c) * h) * H, q(0) * H, part, q(0), u]; }); };
  loft([[.9, .46, .50, -.50], [.1, .84, .74, -.44], [-.5, .88, .80, -.32], [-1.0, .62, .64, -.26], [-1.7, .42, .35, -.24], [-2.5, .33, .23, -.24], [-3.1, .30, .26, -.25], [-3.4, .20, .16, -.24], [-3.52, .03, .0, -.12]], 1);
  loft([[.75, .44, -.15, -.50], [0, .62, -.28, -.70], [-.8, .50, -.34, -.66], [-1.8, .32, -.36, -.57], [-2.7, .24, -.36, -.54], [-3.15, .16, -.36, -.50], [-3.3, .03, -.40, -.44]], 7);
  const spike = (P, r, part = 4) => tube(P.map((p, i) => [p[0] * H, p[1] * H, p[2] * H, (r * (1 - i / (P.length - 1)) + .004) * H]), part, 0, 4, 6);
  for (const s of [-1, 1]) {
    spike([[s * .46, .60, -.3], [s * .74, .98, .7], [s * 1.04, 1.16, 2.1], [s * 1.20, 1.06, 3.5], [s * 1.08, 1.12, 4.8]], .23);            // horns
    spike([[s * .74, .34, 0], [s * 1.14, .46, .9], [s * 1.38, .38, 2.2]], .15); spike([[s * .70, -.05, .1], [s * 1.02, -.02, .75], [s * 1.10, -.10, 1.35]], .11); spike([[s * .50, -.62, -.2], [s * .68, -.92, .45], [s * .66, -1.0, 1.0]], .10, 7.5);
    tube([[s * .26, .34, -1.9, .04], [s * .52, .62, -1.25, .13], [s * .80, .80, -.55, .17], [s * .84, .78, .2, .06]].map(p => p.map(x => x * H)), 1, 0, 4, 6);                                  // brow
    spike([[s * .16, .20, -3.12], [s * .20, .36, -2.98], [s * .21, .42, -2.7]], .08, 1);
    for (let i = 0; i < 7; i++) { const z = -1.15 - i * .31, w = .50 - i * .036, h = i === 4 ? .34 : .17 + .07 * (i % 2); spike([[s * w, -.18, z], [s * (w + .02), -.2 - h * .5, z - .02], [s * (w - .02), -.2 - h, z + .03]], .055); spike([[s * (w - .08), -.42, z - .10], [s * (w - .07), -.42 + h * .4, z - .12], [s * (w - .08), -.42 + h * .85, z - .09]], .05, 7.5); }
    S.grid(8, 6, (u, v) => { const a = u * TAU, b = v * Math.PI; return [(s * .60 + Math.sin(b) * Math.cos(a) * .09) * H, (.42 + Math.cos(b) * .055 + Math.sin(a) * Math.sin(b) * .06) * H, (-1.02 + Math.sin(b) * Math.sin(a) * .20) * H, 3, 0, 0]; });
    // legs, drawn up under the body: thigh, shin, foot, claws
    const leg = (z, w, k, hang) => { const A = [[s * w, -.35, z, .62 * k], [s * (w + .75), -1.25 * k, z + 1.1 * k, .52 * k], [s * (w + .70), -2.15 * k, z + .35 * k, .27 * k], [s * (w + .75), -2.75 * k, z + 1.5 * k, .20 * k], [s * (w + .75), -3.15 * k, z + 1.35 * k, .22 * k]]; tube(A, 6, hang, 5, 8); const f = A[4]; for (let i = -1; i < 3; i++) { const a = i === 2 ? Math.PI : i * .5, dx = Math.sin(a), dz = -Math.cos(a), P = [[f[0], f[1], f[2], .15 * k], [f[0] + dx * .55 * k, f[1] - .06 * k, f[2] + dz * .55 * k, .11 * k], [f[0] + dx * .95 * k, f[1] - .30 * k, f[2] + dz * .95 * k, .09 * k]]; tube(P, 6, hang, 3, 6); tube([P[2], [f[0] + dx * 1.22 * k, f[1] - .52 * k, f[2] + dz * 1.20 * k, .06 * k], [f[0] + dx * 1.24 * k, f[1] - .88 * k, f[2] + dz * 1.22 * k, .004]], 4, hang, 3, 6); } };
    leg(10.2, 1.0, .82, WING); leg(HIP, .62, 1.12, HIP);
    // wings: an arm, four long fingers, and skin between them
    const J = (x, y, z) => new THREE.Vector3(s * x, y, z), sh = J(.8, .75, WING), el = J(4.1, .9, 11.9), wr = J(6.6, 1.0, 5.6), root = J(.45, .5, 19.4), tips = [J(17.4, .7, 5.4), J(17.0, .45, 12.4), J(13.2, .4, 18.0), J(7.6, .45, 21.2)], v3 = p => [p.x, p.y, p.z];
    tube([[...v3(sh), .62], [...v3(el), .34], [...v3(wr), .27]], 6, WING, 8, 8);
    const ray = tips.map((t, i) => { const mid = wr.clone().lerp(t, .48).add(J(i < 2 ? .5 : .9, .28, i < 2 ? -1.5 : -.9 + i * .1).setY(.28)); return new THREE.QuadraticBezierCurve3(wr, mid, t); });
    for (const r of ray) tube([0, .33, .66, 1].map(t => [...v3(r.getPoint(t)), .19 * (1 - t) + .035]), 6, WING, 5, 6);
    tube([[...v3(wr), .16], [wr.x + s * .15, wr.y + .25, wr.z - .8, .11], [wr.x - s * .15, wr.y + .1, wr.z - 1.5, .005]], 4, WING, 4, 6);
    const skin = (f, n) => S.grid(n, 14, (u, v) => { const p = f(u, v); return [p.x, p.y - .55 * Math.sin(Math.PI * u) * v, p.z, 2, u, v, WING]; }), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let i = 0; i < 3; i++) skin((u, v) => { const k = v * (1 - .20 * Math.sin(Math.PI * u) ** .8); ray[i].getPoint(k, a); ray[i + 1].getPoint(k, b); return a.lerp(b, u).clone(); }, 12);
    const arm = u => u < .5 ? sh.clone().lerp(el, u * 2) : el.clone().lerp(wr, u * 2 - 1);
    skin((u, v) => { const e = root.clone().lerp(tips[3], u), k = v * (1 - .22 * Math.sin(Math.PI * u) ** .8), q = arm(u); if (u > .5) { const r = ray[3].getPoint(k); return q.lerp(e, k).lerp(r, sm(.5, 1, u)); } return q.lerp(e, k); }, 16);
    skin((u, v) => { const q = arm(u), e = sh.clone().lerp(wr, u); e.z += .5 * Math.sin(Math.PI * u); e.y -= .1; return q.lerp(e, v); }, 10);
  }
  S.grid(8, 8, (u, v) => { const a = u * TAU, b = v * Math.PI; return [Math.sin(b) * Math.cos(a) * .26 * H, (-.36 + Math.cos(b) * .10) * H, (-.85 + Math.sin(b) * Math.sin(a) * 1.0) * H, 8, v, 0]; });
  return S.done();
}

/* ---------- shaders ---------- */
// things that stand on the rock or the ground. iM: place and size, iR: turn, stretch, a number of its own, lean
const propVS = grow => grow + TONE + `attribute vec4 aK,iM,iR;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uReach,uTime;
void main(){vec3 c=iM.xyz,q=position,n=normal;float s=iM.w;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}
  q.y*=iR.y;n.y/=iR.y;float a=iR.w,b=iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);n=vec3(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a),n.z);
  mat3 m=mat3(cos(b),0.,-sin(b),0.,1.,0.,sin(b),0.,cos(b));vQ=position;vP=c+m*q*s;vN=m*n;vI=vec4(aK.x,iR.z,aK.y,iR.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const firVS = grow => grow + `attribute vec4 aK,iM,iR;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uReach,uTime;
void main(){vec3 c=iM.xyz;float s=iM.w*1.12;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}vec2 f=normalize(cameraPosition.xz-c.xz+1e-4);vec3 r=vec3(f.y,0.,-f.x);float k=fract(iR.z*7.3)>.5?1.:0.,flip=fract(iR.z*13.7)>.5?1.:-1.;
  vP=c+(r*(position.x*flip+iR.w*position.y+sin(uTime*.8+c.x)*.006*position.y*position.y)+vec3(0.,position.y,0.))*s;vN=vec3(f.x,.3,f.y);vQ=position;vI=vec4((aK.x+k)*.5,aK.y,iR.z,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const DOOR = `if(vP.y<uClip)discard;`, HEAD = `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;`;
const ICE = `vec3 icy(vec3 p,vec3 n,vec3 q,float tip,float seed){vec3 V=normalize(uCam-p),w=triW(n);grain(p);if(dot(n,V)<0.)n=-n;vec3 r=refract(-V,n,.76);
  vec3 a=t3(tM1,vec3(p.x,p.y*.4,p.z)+seed*7.,.55,w),in_=texture2D(tM1,(p.xz+p.y*vec2(.4,.7))*.21+r.xz*.35+seed).rgb;vec4 m=n3(tM1N,vec3(p.x,p.y*.4,p.z)+seed*7.,.55,w);vec3 N=normalize(n+m.xyz*.45+(vec3(vn(p.zy*vec2(5.,1.2)),.5,vn(p.xy*vec2(5.,1.2)+7.))-.5)*.35);
  float fr=.04+.96*pow(1.-max(dot(N,V),0.),4.),thin=clamp(tip,0.,1.);vec3 am=mix(vec3(.58,.66,.78),vec3(.075,.12,.19),uDark),sunC=mix(vec3(2.6,1.8,1.1),vec3(.40,.50,.66),uDark),L=mix(uSun,KEY,uDark);
  float edge=1.-abs(dot(n,V)),str=smoothstep(.12,.42,dot(a,vec3(.33)));vec3 c=(mix(vec3(.030,.135,.185),vec3(.20,.46,.54),thin*thin*.8+.45*edge)+a*a*vec3(.95,1.15,1.20)*1.7+vec3(.30,.40,.42)*str*.55+in_*in_*vec3(.30,.75,.86)*1.2)*am*mix(1.25,1.75,uDark);            // white cracks near the skin, blue depth behind them
  c+=am*fr*mix(.8,1.25,clamp(N.y*.5+.5,0.,1.))+vec3(.35,.70,.78)*sunC*pow(max(dot(-V,L),0.),3.)*(.10+.25*thin)*(1.-uDark)+sunC*(spec(N,V,L,90.).x*1.3+spec(N,V,L,18.).x*.18);
  vec3 d=vec3(0.,0.,-5.2)-p;c+=vec3(1.1,.50,.16)*uDark*(.10+.35*max(dot(N,normalize(d)),0.))*14./(18.+dot(d,d));
  float sn=smoothstep(.52,.78,N.y+(vn(p.xz*6.)-.5)*.35);return mix(c,vec3(.80,.84,.90)*(mix(vec3(.55,.65,.82),vec3(.070,.105,.18),uDark)+sunC*max(dot(N,L),0.)*.5),sn*.9);}`;
const BODY = {
  ice: ICE + `void main(){${DOOR}gl_FragColor=vec4(airP(icy(vP,normalize(vN),vQ,vQ.y,vI.y),vP),1.);}`,
  fir: `uniform sampler2D tFir;void main(){${DOOR}vec4 t=texture2D(tFir,vI.xy);if(t.a<.40)discard;vec3 s=t.rgb;float lum=dot(s,vec3(.33)),up=vQ.y;vec3 V=normalize(vP-uCam);
    vec3 li=mix(vec3(.44,.53,.68),vec3(.072,.108,.180),uDark)*(.40+.60*up)*1.3+mix(vec3(1.55,1.05,.65),vec3(.25,.31,.42),uDark)*(.25+.75*smoothstep(.0,.7,up))*(.55+.45*smoothstep(.2,.6,lum))*mix(.40+.9*pow(max(dot(V,uSun),0.),4.),1.,uDark);
    s=mix(s*vec3(.80,.95,.90),vec3(.86,.90,.96)*(.75+.35*lum),smoothstep(.16,.42,lum));gl_FragColor=vec4(airP(s*li,vP),1.);}`,
  rock: `void main(){${DOOR}vec3 n=normalize(vN),d=vec3(0.,0.,-5.2)-vP;gl_FragColor=vec4(airP(coat(vP,n,0.,.35+.65*smoothstep(-4.4,1.,vP.y),.6)*(.50+.75*hash(vec2(vI.y,2.)))*mix(1.,.22+.78*smoothstep(.5,.36,abs(fract(atan(vQ.z,vQ.x)*.95493)-.5)),step(abs(n.y),.6))*(1.-.35*step(.0,vI.w-1.5)*step(abs(n.y),.6)*smoothstep(.93,1.,fract(vQ.y*vI.w*1.7+vI.y*9.)))+vec3(.10,.04,.014)*uDark*max(dot(n,normalize(d)),0.)*8./(20.+dot(d,d)),vP),1.);}`,
  coral: `void main(){${DOOR}vec3 n=normalize(vN),V=normalize(uCam-vP),q=vQ*vec3(1.,1.,1.);float h=vI.y,t=clamp(vI.x*1.3,0.,1.);vec3 w=triW(n);grain(vQ);vec4 m=n3(tM1N,vQ,2.3,w);vec3 tx=t3(tM1,vQ,2.3,w);
    vec2 g=(abs(n.y)>.6?vQ.xz:vec2(atan(vQ.x,vQ.z)*.5,vQ.y))*34.;vec2 f=fract(g+.5*vec2(mod(floor(g.y),2.),0.))-.5;float pol=smoothstep(.42,.12,length(f))*smoothstep(26.,5.,length(uCam-vP));n=normalize(n+m.xyz*.9);      // little cups, one polyp in each
    vec3 a=h<.25?vec3(.56,.20,.20):h<.45?vec3(.66,.40,.17):h<.62?vec3(.42,.27,.50):h<.8?vec3(.70,.44,.44):vec3(.40,.46,.24);a=mix(a*(.35+1.1*tx),vec3(.86,.80,.68),smoothstep(.62,1.,t)*.70);a*=.70+.55*pol;
    vec3 L=vec3(.14,.42,.48)*(.35+.65*smoothstep(0.,.5,t))*(.70+.42*n.y)*1.35+vec3(1.45,1.8,1.45)*caustic(vP.xz*.55+vP.y*.2)*(.25+.75*max(n.y,0.));vec3 c=a*L*mix(vec3(1.),vec3(.16,.24,.47),uDark)*1.1+a*vec3(.10,.30,.32)*pow(1.-abs(dot(n,V)),3.)*.6*mix(1.,.3,uDark);
    c+=mix(a,vec3(.10,.55,.48),.6)*pol*pow(t,3.)*uDark*.22;vec3 d=vec3(0.,0.,-5.2)-vP;c+=a*vec3(1.6,.75,.25)*uDark*9./(14.+dot(d,d));gl_FragColor=vec4(airP(c,vP),1.);}`
};
const kelpVS = grow => grow + `attribute vec4 aK,iM,iR;varying vec3 vP;varying vec4 vI;uniform float uTime,uReach;void main(){vec3 c=iM.xyz;float s=iM.w,v=aK.y,h=v*s;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;h*=smoothstep(1.,9.,uReach-length(c));' : ''}
  float a=iR.x+v*2.5+sin(uTime*.4+iR.z*20.)*.5,w=.075*(1.-v*.6)*(.55+.45*abs(sin(v*s*4.5)));vec3 sway=vec3(sin(uTime*.55+c.x*.3+v*3.2+iR.z*6.),0.,cos(uTime*.45+c.z*.3+v*2.6))*(.07*s*v*v+.12*v);
  vP=c+vec3(cos(a),0.,sin(a))*aK.x*w*(1.+s*.12)+vec3(0.,h,0.)+sway;vI=vec4(aK.xy,iR.z,s);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const kelpFS = `uniform float uClip;varying vec3 vP;varying vec4 vI;void main(){${DOOR}vec3 a=vI.z<.7?vec3(.26,.30,.07):vec3(.32,.20,.06);float v=vI.y,e=1.-abs(vI.x),x=vI.x,y=v*vI.w,ve=abs(fract(y*2.6+abs(x)*.8)-.5)*2.;a*=.62+.45*vn(vec2(x*3.,y*5.)+vI.z*40.)+.35*smoothstep(.75,1.,ve)+.5*smoothstep(.10,.0,abs(x));a=mix(a,vec3(.24,.20,.10),smoothstep(.70,.86,vn(vec2(x*2.,y*1.7)+vI.z*70.))*.6);
  if(length(vP-uCam)<1.+hash(gl_FragCoord.xy)*1.6)discard;vec3 V=normalize(vP-uCam);vec3 c=a*.72*(.30+.85*v)*(vec3(.24,.66,.64)*1.05+vec3(1.4,1.8,1.2)*caustic(vP.xz*.6+vP.y*.3)*.8+vec3(.55,.85,.40)*pow(max(dot(V,uSun),0.),3.))*mix(vec3(1.),vec3(.15,.24,.46),uDark);c*=.72+.28*smoothstep(0.,.25,e);gl_FragColor=vec4(airP(c,vP),1.);}`;
// iM: middle of the shoal, how wide it swims. iR: where in the shoal, and its size
const fishVS = `attribute vec4 iM,iR,aK;varying vec3 vP,vN;varying vec4 vI;uniform float uTime,uReach,uHome;void main(){float k=iR.x,R=iM.w*(.65+.6*iR.y),w=1.6/iM.w,t=uTime*w*(k>.5?1.:-1.)+iR.z*2.6+iM.x,dirn=k>.5?1.:-1.;
  vec3 c=iM.xyz+vec3(cos(t)*R,sin(t*2.+iR.y*5.)*.10*R+(iR.y-.5)*R*.55,sin(t)*R*1.25),f=normalize(vec3(-sin(t),.12*cos(t*2.+iR.y*5.),cos(t)*1.25)*dirn),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
  vec3 q=position;q.x+=sin(uTime*9.+iR.z*40.+q.z*4.)*.10*smoothstep(-.4,.8,q.z);q*=iR.w*uHome*smoothstep(0.,8.,uReach-length(c));vP=c+r*q.x+u*q.y-f*q.z;vN=r*normal.x+u*normal.y-f*normal.z;vI=vec4(aK.x,iM.w,iR.y,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fishFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;void main(){${DOOR}vec3 n=normalize(vN),V=normalize(uCam-vP);float h=fract(vI.y*7.31),z=vI.x,y=vI.w,l=length(uCam-vP),near=smoothstep(14.,3.,l);
  vec2 g=vec2(z*34.,y*34.);g.x+=.5*mod(floor(g.y),2.);vec2 f=fract(g)-.5;float sc=smoothstep(.25,.55,length(f*vec2(1.,.8)+vec2(.2,0.)))*near,fin=smoothstep(.94,1.,z);n=normalize(n+vec3(0.,f.y,f.x)*.35*near);
  vec3 a=h<.33?mix(vec3(.62,.66,.66),vec3(.085,.135,.155),smoothstep(-.02,.09,y)):h<.66?mix(vec3(.72,.34,.09),vec3(.80,.76,.68),smoothstep(.44,.5,abs(fract(z*2.6+.1)-.5))*.95):mix(vec3(.74,.60,.16),vec3(.10,.12,.17),smoothstep(.05,.12,y)*.8);a*=(1.-.30*sc)*(.85+.3*vn(vec2(z*9.,y*20.)));
  float eye=length(vec2(z-.13,(y-.04)*1.7));a=mix(a,vec3(.75,.70,.55),smoothstep(.040,.034,eye));a=mix(a,vec3(.01),smoothstep(.026,.020,eye));a=mix(a,a*.6,smoothstep(.012,.0,abs(z-.27-.5*y*y*9.))*.7);
  float sil=h<.33?1.:.35;vec3 c=a*(vec3(.16,.44,.50)*(.80+.40*n.y)*1.4+vec3(1.4,1.7,1.4)*caustic(vP.xz*.6)*max(n.y,0.))+vec3(.65,.90,.88)*(pow(max(dot(reflect(-V,n),normalize(vec3(uSun.x,.8,uSun.z))),0.),9.)*.9+.12*pow(max(dot(n,V),0.),6.))*sil*(1.-fin);c*=mix(vec3(1.),vec3(.18,.28,.54),uDark);gl_FragColor=vec4(airP(c,vP),1.);}`;
const anemVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float v=aK.x,a=aK.y+iM.w*6.,r0=aK.z,s=iM.z*.95;vec3 d=vec3(cos(a),0.,sin(a));
  float o=mix(.55+.5*r0,.08,clamp(vT*2.-.9,0.,1.)),L=(1.15-.35*r0)*(1.-.35*clamp(vT*2.-1.,0.,1.));vec3 q=d*(r0*.34+sin(v*1.5)*o*L)+vec3(0.,.12+L*v*cos(v*o),0.);q+=vec3(sin(uTime*.9+a*3.+v*3.+iM.x),0.,cos(uTime*.8+a*2.+v*3.))*.13*v*v;
  q+=position*(1.-.45*v+.55*smoothstep(.88,1.,v));vP=vec3(iM.x,-4.2,iM.y)+q*s;vN=normal;vI=vec4(v,iR.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const anemFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.4?vec3(.62,.36,.38):vI.y<.7?vec3(.42,.50,.34):vec3(.50,.42,.58),tc=vI.y<.4?vec3(.75,.22,.50):vI.y<.7?vec3(.45,.75,.40):vec3(.40,.36,.80),n=normalize(vN),V=normalize(uCam-vP);float t=smoothstep(.86,.97,vI.x),r=pow(1.-abs(dot(n,V)),2.);
  vec3 b=mix(a*(.55+.45*vI.x)*(.85+.3*vn(vec2(vI.x*40.,vI.y*90.))),tc,t),L=(vec3(.13,.40,.47)*(.7+.5*n.y)*1.3+vec3(1.45,1.8,1.45)*caustic(vP.xz*.55)*.6)*mix(vec3(1.),vec3(.22,.32,.55),uDark);vec3 c=b*L*(.35+.75*vI.x)+b*r*L*.8+tc*t*.16*uDark;c+=mix(a,tc,t)*vT*(.25+.9*t);gl_FragColor=vec4(airP(c,vP),1.);}`;
const flowerVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float a=iM.w*6.28,s=iM.z*(1.+.12*vT*sin(t0*14.));mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vP=vec3(iM.x,-4.25,iM.y)+m*position*s;vN=m*normal;vQ=position*2.;vI=vec4(aK.x,iR.x,aK.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flowerFS = ICE + `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.6?vec3(.85,.42,.16):vec3(.25,.52,.68);float r=length(vQ);vec3 c=icy(vP,normalize(vN),vQ,.4+vI.x*.6,vI.y)+a*exp(-r*2.3)*(.55+3.*vT)+a*vT*.35;gl_FragColor=vec4(airP(c,vP),1.);}`;
const flakeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec2 vQ;varying vec3 vP;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;
  float a=uTime*(.18+.2*iR.x)+iR.x*30.+4.*vT,b=sin(uTime*.23+iR.x*50.)*.9;vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*iM.w*.30;vP=c+vec3(p.x*cos(b),p.y,p.x*sin(b));vQ=position.xy;vI=vec3(iR,b);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flakeFS = `uniform float uClip;varying vec2 vQ;varying vec3 vP,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float r=length(vQ);if(r>1.)discard;float a=atan(vQ.y,vQ.x),k=1.0472;a=abs(mod(a,k)-k*.5);vec2 q=r*vec2(cos(a),sin(a));q=vec2(q.x*.866+q.y*.5,abs(q.y*.866-q.x*.5));q=r*vec2(cos(k*.5-a),sin(k*.5-a));float px=fwidth(r)+.004,h=vI.x,d=q.y-.022;
  for(int i=0;i<4;i++){float f=float(i),x=.24+.19*f+.05*sin(h*40.+f*3.),l=(.30-.045*f)*(.6+.6*hash(vec2(h,f)));vec2 z=q-vec2(x,0.);float u=clamp(dot(z,vec2(.5,.866)),0.,l);d=min(d,length(z-vec2(.5,.866)*u)-.017);}
  d=max(d,q.x-.97);d=min(d,abs(q.x*.93+q.y*.36-.20-.06*h)-.014);float on=smoothstep(px,-px,d),gl=exp(-max(d,0.)*16.)*.22;vec3 a2=vec3(.62,.70,.82);float l=length(vP-uCam);gl_FragColor=vec4(a2*(on*.60+gl*.35)*(1.-smoothstep(.85,1.,r))*(1.+2.8*vT)*exp(-l*.012)*smoothstep(1.,4.,l)*(.7+.4*pow(abs(sin(uTime*.7+h*30.)),8.)),1.);}`;
const flameVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec2 vQ;varying vec3 vP;varying vec3 vI;varying float vT;uniform float uTime;uniform vec3 uCam;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=vec3(iM.x,-4.35,iM.y);vec2 f=normalize(uCam.xz-c.xz+1e-4);vec2 q=vec2(position.x,position.y*.5+.5);vP=c+vec3(f.y,0.,-f.x)*q.x*iM.z*(1.+.3*vT)+vec3(0.,q.y*iM.z*2.6*(1.+.8*vT),0.);vQ=q;vI=vec3(iM.w,iR.x,iM.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flameFS = `uniform float uClip;varying vec2 vQ;varying vec3 vP,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float y=vQ.y,t=uTime*1.9+vI.x*20.,x=vQ.x+(vn(vec2(y*2.4+vI.x*9.,y*1.3-t*.7))-.5)*.75*y+(vn(vec2(y*7.+vI.x*5.,-t*1.9))-.5)*.22*y;vec2 q=vec2(x*2.6+vI.x*7.,y*2.1-t);float n1=vn(q+vec2(vn(q*1.7)*1.2,0.)),n2=vn(q*2.3+vec2(n1*1.6,-t*.7)),n3=vn(q*5.1+vec2(n2*2.,-t*1.3)),f=1.-abs(n1*.55+n2*.30+n3*.15-.5)*2.;
  float w=.95*pow(max(1.-y,0.),.75)*smoothstep(-.08,.16,y),d=1.-abs(x)/max(w,.02),h=clamp(d*1.25+f*1.35-1.05-y*1.15,0.,1.);
  vec3 c=mix(vec3(.85,.075,.004),vec3(2.5,.80,.12),smoothstep(.05,.55,h));c=mix(c,vec3(3.4,2.0,.70),smoothstep(.55,1.,h));float l=length(vP-uCam);gl_FragColor=vec4(c*h*(1.+1.5*vT)*smoothstep(1.,3.5,l)*exp(-l*.008)*.85,1.);}`;
const lampVS = `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=sin(uTime*.5+iR.x*30.)*.12+vT*sin(t0*8.)*.2;vec3 q=position;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vP=c+q*iM.w*.85;vN=normal;vI=vec4(aK.xy,iR);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lampFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float v=vI.y,sm=abs(fract(vI.x*4.)-.5),seam=smoothstep(.012,.0,sm),cr=vn(vec2(vI.x*34.,v*9.))*.6+vn(vec2(vI.x*90.,v*40.))*.4,hoop=smoothstep(.022,.010,abs(v-.018));vec3 n=normalize(vN),V=normalize(uCam-vP);     // rice paper around a small flame
  float fl=.86+.14*vn(vec2(uTime*5.+vI.z*50.,vI.z*9.)),d=length(vec2(v-.06,.30)),in_=.115/(d*d+.03)*fl;vec3 pa=vI.w<.5?vec3(1.0,.40,.105):vI.w<.8?vec3(1.0,.52,.20):vec3(.95,.22,.07);vec3 c=pa*in_*(.72+.45*cr)*(.55+.45*abs(dot(n,V)))*1.25+vec3(1.4,.75,.25)*exp(-d*d*90.)*0.;
  c*=1.-.45*seam;c=mix(c,vec3(.035,.018,.010),hoop);c+=pa*vec3(.05,.03,.03);if(!gl_FrontFacing)c=pa*in_*1.5+vec3(3.6,1.9,.65)*smoothstep(.16,.03,v)*fl;c*=1.+1.4*vT;gl_FragColor=vec4(airP(c,vP),1.);}`;
// sheets of ice, or lumps of rock, thrown up when something big breaks through. uSplash: place and time
const chunkVS = `attribute vec4 aK,iS;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uTime;uniform vec4 uSplash;void main(){float t=uSplash.w+.15-iS.w*.9,a=iS.x*6.2832,on=step(0.,t)*step(t,8.);vec3 c=uSplash.xyz+vec3(cos(a),0.,sin(a))*(1.4+(2.+5.*iS.y)*max(t,0.))+vec3(0.,(7.+9.*iS.z)*t-3.4*t*t,0.);float b=t*(1.+3.*iS.w)+a,d=t*(.7+2.*iS.y);
  vec3 q=position*vec3(1.,.28,1.)*(.35+1.5*iS.w*iS.w),n=normal;mat3 m=mat3(cos(b),sin(b),0.,-sin(b),cos(b),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(d),sin(d),0.,-sin(d),cos(d));vP=c+m*q*on;vN=m*n;vQ=position*2.;vI=vec4(0.,iS.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringVS = `attribute vec4 iM,iR;varying vec3 vP;varying vec4 vI;uniform float uTime,uAt,uReach;void main(){float d=iR.y-uAt,hit=exp(-max(-d,0.)*.35)*step(d,0.);vec3 q=position*(1.+.9*hit*(1.-exp(d*.3)))*iM.w;float a=uTime*.3+iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vec3 f=normalize(vec3(iR.z,iR.w,-1.)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);vP=iM.xyz+r*q.x+u*q.y-f*q.z;vI=vec4(iR.x,hit,smoothstep(0.,10.,uReach-length(iM.xyz)*step(iM.z,0.))*smoothstep(46.,18.,d)*smoothstep(-14.,-3.,d),atan(position.y,position.x));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringFS = `uniform float uClip;varying vec3 vP;varying vec4 vI;void main(){if(vP.y<uClip)discard;float dash=.80+.20*sin(uTime*60.+vI.x);vec3 a=tube(vI.x);gl_FragColor=vec4((a*1.5+vec3(.55)*dash)*vI.z*(.75+3.*vI.y),1.);}`;
const cubeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vQ;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=uTime*(.3+.4*iR.x)+iR.x*20.+vT*5.,b=uTime*.27+iR.y*9.;mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));vQ=position;vP=c+m*position*iM.w*.72;vI=vec3(iR,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const cubeFS = `uniform float uClip;varying vec3 vP,vQ,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;vec3 q=abs(vQ);float a=max(q.x,max(q.y,q.z)),c=min(q.x,min(q.y,q.z)),e=q.x+q.y+q.z-a-c,l=length(vP-uCam),w=.035+l*.0011;vec3 n=normalize(cross(dFdx(vP),dFdy(vP))),V=normalize(uCam-vP),t=tube(floor(vI.y*34.));float fr=pow(1.-abs(dot(n,V)),3.);
  vec3 r=reflect(-V,n);float y=level(vP+r*3.)*1.,s=smoothstep(.12,.02,abs(fract(y)-.5));gl_FragColor=vec4(((t*1.3+vec3(.5))*smoothstep(w,w*.4,1.-e)*.95+t*(exp(-(1.-e)*6.)*.13+.012)+fr*(vec3(.06,.07,.10)+tube(floor(y))*s*.25))*(1.+3.*vT)*exp(-l*.008)*smoothstep(1.,4.,l),1.);}`;
const spurtVS = `attribute vec4 iM,iS;varying vec2 vQ;varying vec3 vC,vP;uniform float uTime,uReach,uHome;void main(){float per=3.4+2.*fract(iM.x*7.1),cy=uTime/per+fract(iM.x*3.7+iM.z*1.3),t=(fract(cy)*per-iS.w*1.1),on=step(0.,t),a=iS.x*6.2832,pw=iM.w*(.6+.6*fract(floor(cy)*.37+iM.x));vec3 c=iM.xyz+vec3(cos(a),0.,sin(a))*iS.y*1.5*max(t,0.)*sqrt(pw)*.5+vec3(0.,(3.2+3.4*iS.z)*sqrt(pw)*t-3.2*t*t,0.);float s=(.05+.12*iS.y*iS.y)*(.6+.4*pw)*on*uHome*smoothstep(0.,6.,uReach-length(iM.xyz));
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(r*position.x+u*position.y)*s;vQ=position.xy;vC=mix(vec3(5.,2.2,.45),vec3(2.4,.30,.02),clamp(t*.7,0.,1.))*step(iM.y-.1,c.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const spurtFS = `uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<uClip||port(vP)<0.)discard;gl_FragColor=vec4(vC*(exp(-r*5.)*.22+exp(-r*26.)*1.5)*(1.-r),1.);}`;
const NS = 48, GAP = .8;                                 // the dragon's spine: so many points, so far apart
const dragonVS = `attribute vec4 aK;varying vec3 vP,vN,vQ;varying vec4 vI;uniform vec3 uSpine[${NS}],uUp[${NS}];uniform float uTime,uBig,uWing,uJaw;
void main(){vec3 q=position,n=normal;float at=aK.w>.5?aK.w:q.z,x=abs(q.x),s=sign(q.x);
  if(aK.w>10.&&aK.w<11.&&q.y>.0){float t=uTime*1.55,a1=mix(1.30,.16+.46*sin(t),uWing),a2=mix(-1.2,-.16+.62*sin(t-1.15),uWing),k=smoothstep(3.5,15.,x),a=a1+a2*.62*k,w=x*mix(.42,1.,uWing);vec2 d=vec2(cos(a),sin(a));q=vec3(s*(d.x*w-d.y*(q.y-.6)),.6+d.y*w+d.x*(q.y-.6),q.z);n=vec3(n.x*d.x-s*n.y*d.y,s*n.x*d.y+n.y*d.x,n.z);}
  if(aK.x>6.5&&aK.x<7.8){float a=uJaw;vec2 r=q.yz-vec2(-.42,.35);q.yz=vec2(-.42,.35)+vec2(r.x*cos(a)+r.y*sin(a),r.y*cos(a)-r.x*sin(a));}
  float f=clamp(at/${GAP},0.,${(NS - 2.01).toFixed(2)});int i=int(f);float k=fract(f);vec3 a=uSpine[i],b=uSpine[i+1],c=uSpine[min(i+2,${NS - 1})],o=uSpine[max(i-1,0)],p=mix(a,b,k);vec3 T=normalize(mix(o-b,a-c,k)),U=normalize(mix(uUp[i],uUp[i+1],k)),S=normalize(cross(T,U));U=cross(S,T);
  float dz=aK.w>.5?q.z-at:min(q.z,0.);vP=p+(S*q.x+U*q.y-T*dz)*uBig;vN=normalize(S*n.x+U*n.y-T*n.z);vQ=position;vI=aK;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const dragonFS = `uniform sampler2D tSkin;uniform float uClip,uHit,uFire;varying vec3 vP,vN,vQ;varying vec4 vI;void main(){if(vP.y<uClip)discard;float part=floor(vI.x+.01);
  vec3 V=normalize(uCam-vP),n=part==2.?normalize(cross(dFdx(vP),dFdy(vP))):normalize(vN);if(dot(n,V)<0.)n=-n;
  float fr=pow(1.-max(dot(n,V),0.),3.),fl=exp(-max(uTime-uHit,0.)*.7)*step(uHit,uTime),run=pow(.5+.5*sin(vI.y*.42+uTime*2.),5.);
  vec3 sky=vec3(.17,.10,.10)*(.55+.45*n.y),lava=vec3(.85,.17,.025)*max(-n.y*.8+.2,0.)*(.35+.9*exp(-(vP.y+4.2)*.10)),back=vec3(2.6,1.05,.36)*pow(max(dot(n,normalize(vec3(.15,.55,-1.))),0.),1.5),L=sky+lava+back,rim=vec3(2.3,.62,.13)*fr,c;
  if(part==0.||part==1.||part==6.||part==7.){
    bool body=part==0.;float along=body?vI.y*2.6:part==6.?vI.y*22.:vI.y*8.,round_=body?vI.z*26.:part==6.?vI.z*10.:vI.z*22.;                    // scales, laid like roof tiles
    vec2 g=vec2(round_+.5*mod(floor(along),2.),along),f=fract(g)-.5;float l=length(vP-uCam),fine=smoothstep(34.,12.,l),e=length(f*vec2(1.,.75)+vec2(0.,.22)),gap=smoothstep(.40,.62,e),h=hash(floor(g));
    vec3 bw=triW(normalize(vec3(vQ.x,vQ.y,.2)));grain(vQ);vec4 lk=n3(tSkin,vQ,.55,bw)*.65+n3(tSkin,vQ,1.7,bw)*.5;vec3 rk=t3(tM2,vQ,.42,bw);       // leather and stone, scanned
    n=normalize(n+(vec3(f.x,0.,f.y)*.8+.25*(h-.5))*fine*.5+lk.xyz*1.1);
    float under=body?smoothstep(.17,.09,min(vI.z,1.-vI.z)):0.,pl=fract(vI.y*1.25+.10*vn(vec2(vI.y*3.,vI.z*30.))),plate=smoothstep(.0,.10,pl)*smoothstep(1.,.90,pl);
    vec3 alb=mix(vec3(.050,.034,.036),vec3(.105,.060,.052),h*fine+(1.-fine)*.5);alb=mix(alb,vec3(.16,.080,.052)*(.45+.55*plate),under);alb*=.28+2.9*dot(rk,vec3(.33));
    c=alb*L*(1.-.55*gap*fine)*(part==7.?.45:1.05)+rim*(part==7.?.06:.20);vec3 hh=normalize(V+normalize(vec3(.15,.55,-1.)));c+=vec3(1.6,.75,.35)*pow(max(dot(n,hh),0.),22.)*(part==7.?.05:.30);
    float hot=body?smoothstep(15.5,8.,vI.y)*smoothstep(-1.,3.,vI.y):0.,crack=smoothstep(.12,.0,abs(vn(vec2(vI.y*.9,vI.z*9.))-.5));                       // the fire inside shows through the chest and the throat
    c+=vec3(3.4,.78,.09)*((1.-plate)*under*hot*vn(vec2(vI.y*2.1-uTime*.4,vI.z*24.))*(.18+.75*uFire+.45*run)+gap*fine*(1.-under)*hot*.10*(.3+run+2.*uFire)+crack*(body?1.:.0)*.10*(.25+run));c+=vec3(3.,.7,.1)*gap*fl*.6;
    if(part==1.||part==7.)c+=vec3(2.6,.55,.06)*uFire*(part==1.?smoothstep(-.1,-.36,vQ.y)*.14:smoothstep(-.50,-.42,vQ.y)*.16);}
  else if(part==2.){float u=vI.y,v=vI.z,m=vn(vec2(u*7.+vQ.x*.4,v*9.)),edge=.985-.05*smoothstep(.45,.8,vn(vQ.xz*2.3));if(v>edge)discard;                     // skin: dark, but light shines through it
    float fold=.5+.5*sin(u*6.2832*3.+v*2.),vein=smoothstep(.045,.0,abs(vn(vec2(u*5.+v*2.,v*6.)+floor(vQ.x*.2))-.5)),bone=smoothstep(.0,.16,min(u,1.-u)),thru=abs(dot(n,normalize(vec3(.15,.45,-1.))));
    grain(vQ);vec4 lk=n3(tSkin,vQ,.30,vec3(0.,1.,0.));n=normalize(n+lk.xzy*.8);m=clamp(m+lk.x*.9,0.,1.4);c=vec3(.060,.022,.020)*L*(.75+.5*m)+vec3(.62,.075,.012)*(.08+.42*thru)*(.35+.65*bone)*(.55+.55*m)*(.75+.25*fold)*(1.-.45*vein)*mix(1.,.55,smoothstep(.75,1.,v))+vec3(1.6,.36,.05)*smoothstep(edge-.035,edge,v)*.30+rim*.10;c+=vec3(2.2,.5,.07)*vein*fl*.5;}
  else if(part==3.)c=vec3(9.,4.2,.7)*(1.-.92*smoothstep(.05,.02,abs(vQ.z+1.25)));
  else if(part==8.){if(uFire<.02)discard;c=vec3(4.2,1.05,.10)*uFire*(.5+.8*vn(vQ.xz*6.+uTime*4.));}
  else if(part==5.)c=mix(vec3(.040,.026,.028),vec3(.16,.085,.06),vI.z)*L*1.3+rim*.10;
  else c=mix(vec3(.055,.040,.038),vec3(.34,.25,.19),vI.y)*L*1.5*(.8+.2*sin(vI.y*60.))+rim*.35;
  gl_FragColor=vec4(mix(c,fog(c,vP),.22),1.);}`;
// what comes out of its mouth: puffs that start small and white hot, and grow and cool as they fly
const breathVS = `attribute vec4 iS;varying vec2 vQ;varying vec3 vI,vP;uniform vec3 uMouth,uAim;uniform float uTime,uFire;void main(){float t=fract(iS.w+uTime*.85),far=pow(t,.72);vec3 a=normalize(cross(uAim,vec3(.1,1.,.2))),b=cross(uAim,a);float w=iS.x*6.2832+t*2.5,r=(.10+3.3*t*t+.7*t)*sqrt(iS.y);
  vec3 c=uMouth+uAim*far*19.+(a*cos(w)+b*sin(w))*r+vec3(0.,1.8*t*t,0.);float s=(.24+2.7*pow(t,.85))*(.6+.6*iS.z)*step(iS.y*.98,uFire);
  vec3 h=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy;vP=c+(h*position.x+u*position.y)*s;vI=vec3(t,iS.x*37.,iS.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const breathFS = `uniform float uClip,uFire;varying vec2 vQ;varying vec3 vI,vP;void main(){float r=length(vQ);if(r>1.||vP.y<uClip)discard;float t=vI.x,n=vn(vQ*2.2+vI.y+vec2(0.,-uTime*1.5))*.6+vn(vQ*5.+vI.y*1.7+uTime)*.4,q=1.-2.*abs(n-.5),a=smoothstep(1.,.3,r+(n-.5)*1.2)*smoothstep(1.,.45,t)*mix(1.,smoothstep(.45,.95,q)*1.5,smoothstep(.05,.35,t));if(a<.01)discard;
  gl_FragColor=vec4(mix(mix(vec3(3.2,1.35,.24),vec3(1.9,.33,.025),smoothstep(0.,.20,t)),vec3(.60,.05,.005),smoothstep(.25,.75,t+(.5-n)*.4))*a*uFire*mix(.60,.30,smoothstep(0.,.4,t)),1.);}`;

/* ---------- building ---------- */
export function build({ mat, U, COMMON, GROW, world, river, spots, night, height }) {
  const { inst, shape, sq, slotA, slotB, light, uSplash, uHit, turn, path } = night.kit, C = COMMON, u = x => ({ value: x }), sets = [];
  const put = (scene, w, g, m, order = 0) => { const o = new THREE.Mesh(g, m.in(w)); o.frustumCulled = false; o.renderOrder = order; o.userData.on = [w]; scene.add(o); return o; };
  const two = { side: THREE.DoubleSide }, clip = [], uAt = u(0), uHome = u(1);          // uHome: how much is left of what flies around, 0 back at the carving
  const props = (scene, w, g, body, A, B, grow) => A.length && put(scene, w, inst(g, A.length / 4, { iM: A, iR: B }), mat((body === 'fir' ? firVS : propVS)(grow ? GROW : ''), C + HEAD + BODY[body], {}, body === 'fir' ? two : {}));
  const S = night.solid, Gl = night.glow, xs = s => river(s);
  const strip = new Shape().grid(1, 18, (a, v) => [a * 2 - 1, v, 0, a * 2 - 1, v]).done();
  // everything that hangs from or stands on the canyon: spots.down and spots.up are points on the rock, [x, y, z, how flat]
  const pick = (list, n, ok) => { const r = list.filter(ok); for (let i = r.length - 1; i > 0; i--) { const j = rnd(i + 17) * (i + 1) | 0;[r[i], r[j]] = [r[j], r[i]]; } return r.slice(0, n); };

  /* 1: frozen */
  const crystal = prism(6, .28, .35), column = prism(6, 0, .15), tree = card();
  { const A = [], B = []; pick(spots.down, 950, q => q[1] > -1.2).forEach((q, i) => { const ring = q[2] < -206, h = (.35 + 1.5 * rnd(i) ** 3) * (ring ? 1.5 : 1); A.push(q[0], q[1] + .12, q[2], (ring ? .30 : .20) * (1 + h * .45)); B.push(rnd(i + 5) * 6, -h * (ring ? 3.6 : 4.6), rnd(i + 9), 0); }); props(world, 1, prism(5, .92, .5), 'ice', A, B, true); }
  { const A = [], B = []; pick(spots.up, 330, q => q[2] < -44 && q[1] > -2.2 && q[1] < 13).forEach((q, i) => { A.push(q[0], q[1] - .12, q[2], 1.0 + 1.9 * rnd(i + 2) ** 1.5); B.push(rnd(i) * 6, 1, rnd(i + 4), (rnd(i + 6) - .5) * .12); }); props(world, 1, tree, 'fir', A, B, true); }
  { const A = [], B = [], F = [], FB = [];                // spires, two leaning gates, and snowy islets with firs
    for (let i = 0; i < 40; i++) { const z = 114 - i * 4.9, side = i % 2 ? 1 : -1, far = rnd(i + 3), x = path(Math.max(z, 0))[0] + side * (8.5 + 30 * far ** 1.4 + (z < 0 ? 9 : 0)), h = 3 + 11 * far + 5 * rnd(i + 8); for (let j = 0; j < 8; j++) { const a = rnd(i * 9 + j) * 6.28, r = j ? .16 + .26 * rnd(i * 7 + j) : 0, k = j ? .25 + .5 * rnd(i * 5 + j) : 1; A.push(x + Math.cos(a) * h * r * .7, -4.5, z + Math.sin(a) * h * r * .7, h * .20 * (.5 + .7 * k)); B.push(-a, 5.2 * k * (.8 + .4 * rnd(i + j)), rnd(i * 3 + j), j ? -r * 1.15 : (rnd(i) - .5) * .2); } }
    for (const [z, w, h] of [[103, 8.5, 14], [38, 9, 12.5]]) for (const s of [-1, 1]) for (let j = 0; j < 4; j++) { A.push(path(z)[0] + s * (w + j * .9), -4.6, z + (j % 2 - .5) * 1.8, 2.1 - j * .3); B.push(0, (h * 1.30 - j * 2.6) / (2.1 - j * .3), rnd(j + z), s * (.60 - j * .09)); }
    props(S, 1, crystal, 'ice', A, B);
    [[0, 9, -19, 96, 1], [1, 11, 24, 82, 2], [2, 9, -21, 58, 4], [3, 10, 20, 47, 5], [0, 12, -24, 24, 3], [2, 12, 25, 12, 1], [1, 22, -44, -30, 2], [3, 26, 42, -46, 5], [0, 34, 4, -96, 4]].forEach(([k, s, x, z, t], i) => { const I = [k, s, x, -3.6 + s * .02, z, t, rnd(i)]; clip.push([1, I]); const p = shape[k].top; for (let j = 0; j < 26; j++) { const e = (rnd(i * 40 + j) * p.length / 3 | 0) * 3, q = turn(I, p[e], p[e + 1], p[e + 2]); F.push(...q, s * (.14 + .20 * rnd(i * 3 + j))); FB.push(rnd(j) * 6, 1, rnd(j + i), 0); } });
    for (let i = 0; i < 420; i++) { const z = 116 - 260 * rnd(i + 90), s = i % 2 ? 1 : -1, x = s * (30 + 48 * rnd(i + 190)); F.push(x, -4.3 + (Math.abs(x) - 30) * .10, z, 4 + 6 * rnd(i + 290)); FB.push(rnd(i) * 6, 1, rnd(i + 7), 0); }
    props(S, 1, tree, 'fir', F, FB); }
  put(S, 1, slotA(flower()), mat(flowerVS, C + flowerFS));
  put(Gl, 1, slotB(sq), mat(flakeVS, C + flakeFS, {}, light));
  const seeds = []; for (let i = 0; i < 90; i++) seeds.push(rnd(i + 1), rnd(i + 101), rnd(i + 201), rnd(i + 301));
  put(S, 1, inst(lump(1), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.ice, { uSplash }));

  /* 2: under the sea */
  const corals = [coral(1), coral(2), coral(3)], reef = (scene, A, B, grow) => corals.forEach((g, k) => props(scene, 2, g, 'coral', A.filter((_, i) => (i >> 2) % 3 === k), B.filter((_, i) => (i >> 2) % 3 === k), grow));
  { const A = [], B = [], K = [], KB = []; pick(spots.up, 330, q => q[1] < 5 && q[2] < -8).forEach((q, i) => { A.push(q[0], q[1], q[2], .5 + 1.5 * rnd(i) ** 2); B.push(rnd(i + 1) * 6, .7 + .6 * rnd(i + 2), rnd(i + 3), 0); }); reef(world, A, B, true);
    pick(spots.up, 420, q => q[1] < 1.6 && q[2] < -7).forEach((q, i) => { K.push(q[0], q[1] - .1, q[2], 1.6 + 5.5 * rnd(i + 5) ** 1.5); KB.push(rnd(i) * 6, 1, rnd(i + 8), 0); }); put(world, 2, inst(strip, K.length / 4, { iM: K, iR: KB }), mat(kelpVS(GROW), C + kelpFS, {}, two)); }
  { const f = new Shape(); f.grid(8, 8, (a, v) => { const t = v * 1.0, r = Math.sin(Math.PI * Math.min(1, t * .93 + .03)) ** .8, x = Math.sin(a * TAU) * r * .16, y = -Math.cos(a * TAU) * r * .34; return [x, y, t * 1.7 - .85, t, 0]; }, true); for (const s of [-1, 1]) { const a = f.v(0, 0, .74, 1), b = f.v(0, s * .40, 1.22, 1), c = f.v(0, 0, 1.04, 1); f.i.push(a, b, c, a, c, b); } const a = f.v(0, .28, -.2, .4), b = f.v(0, .56, .22, .5), c = f.v(0, .22, .45, .6); f.i.push(a, b, c, a, c, b); const fish = f.done();
    const shoal = (scene, list) => { const A = [], B = []; list.forEach(([x, y, z, r, n, s], k) => { for (let i = 0; i < n; i++) { A.push(x, y, z, r + k * .013); B.push(k % 2, rnd(k * 99 + i), rnd(k * 77 + i + 5), s * (.7 + .6 * rnd(i + k))); } }); put(scene, 2, inst(fish, A.length / 4, { iM: A, iR: B }), mat(fishVS, C + fishFS, { uHome }, two)); };
    shoal(world, [[18, 26], [34, 40], [52, 40], [72, 46], [92, 50], [112, 60], [134, 70], [156, 80], [178, 90]].map(([s, n], i) => [xs(s) + (i % 2 ? 1.4 : -1.2), height(s) + (i % 3 - .6) * 1.1, -s - 4, i < 5 ? 2.0 + i * .2 : 4 + i * .5, n, i < 3 ? .13 : i < 6 ? .22 : .34]));
    shoal(S, [[-6, 2, 92, 4, 70, .30], [8, 4, 74, 5, 90, .26], [-5, 7, 46, 5, 90, .34], [9, 1, 30, 4, 70, .24], [0, .4, -5.2, 5.2, 150, .26], [-26, 9, 10, 9, 60, .7], [28, 12, 50, 10, 60, .8]]); }
  { const A = [], B = [], K = [], KB = []; for (let i = 0; i < 260; i++) { const z = 116 - 190 * rnd(i + 11), s = i % 2 ? 1 : -1, x = path(Math.max(0, z))[0] + s * (3.4 + 24 * rnd(i + 31) ** 1.4); A.push(x, -4.25, z, .8 + 3.2 * rnd(i + 51) ** 2.2); B.push(rnd(i) * 6, .7 + .6 * rnd(i + 2), rnd(i + 3), 0); } reef(S, A, B);
    for (let i = 0; i < 520; i++) { const z = 116 - 210 * rnd(i + 311), s = i % 2 ? 1 : -1, c = Math.floor(rnd(i + 17) * 26), x = s * (9 + 24 * rnd(c + 40)) + (rnd(i + 5) - .5) * 7; K.push(x, -4.3, z, 5 + 13 * rnd(i + 331)); KB.push(rnd(i) * 6, 1, rnd(c + 8), 0); } put(S, 2, inst(strip, K.length / 4, { iM: K, iR: KB }), mat(kelpVS(''), C + kelpFS, {}, two));
    [[0, 9, -19, 1.5, 90, 1, .2], [1, 10, 22, 2.5, 76, 2, .5], [2, 8, -17, -.5, 62, 4, .8], [3, 12, 24, 4, 48, 5, .1], [0, 11, -23, 3, 28, 3, .4], [2, 12, 22, 2, 14, 1, .9], [1, 24, -44, 8, -26, 2, .3], [3, 26, 40, 9, -44, 5, .6], [2, 7, 13, -2.4, 101, 2, .7]].forEach(I => clip.push([2, I])); }
  { const T = new Shape(); for (let i = 0; i < 46; i++) { const l = i < 22 ? 1 : i < 36 ? .6 : .2, a = i * 2.39996; T.grid(4, 7, (h, v) => [Math.cos(h * TAU) * .055, 0, Math.sin(h * TAU) * .055, v, a, l], true); } const g = T.done(), n = g.attributes.normal, p = g.attributes.position; for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) * 18, .1, p.getZ(i) * 18); put(S, 2, slotA(g), mat(anemVS, C + anemFS, {}, two)); }

  const bigOne = { value: new THREE.Matrix4() }; put(world, 2, ...night.kit.whale(bigOne));         // by day a whale circles in front of the ring

  /* 3: fire */
  const spurts = (scene, list) => { const A = [], B = []; list.forEach(([x, y, z, p], k) => { for (let i = 0; i < 46; i++) { A.push(x, y, z, p); B.push(rnd(k * 50 + i), rnd(k * 51 + i + 9), rnd(k * 53 + i + 19), rnd(k * 57 + i + 29)); } }); put(scene, 3, inst(sq, A.length / 4, { iM: A, iS: B }), mat(spurtVS, C + spurtFS, { uHome }, light), 7); };
  spurts(world, [16, 27, 40, 55, 70, 88, 108, 124, 140, 158, 176, 192].map((s, i) => [xs(s) + (i % 2 ? 1 : -1) * (s < 100 ? 1.5 : 7), -2.6, -s, s < 100 ? .8 : 2.2]));
  spurts(Gl, [[-9, 99, 2], [10, 86, 3], [-13, 68, 4], [12, 50, 3], [-10, 34, 3], [11, 16, 2.4], [-24, -20, 8], [26, -36, 9], [4, -60, 12]].map(([x, z, p]) => [x, -4.2, z, p]));
  { const A = [], B = []; for (let k = 0; k < 34; k++) { const z = 114 - k * 5.4, side = k % 2 ? 1 : -1, far = rnd(k + 23), x0 = path(Math.max(z, 0))[0] + side * (9 + 26 * far ** 1.3 + (z < 0 ? 8 : 0)), h = 2.5 + 13 * far * rnd(k + 6) + 3 * rnd(k + 61), w = .62 + .45 * far; for (let i = -5; i <= 5; i++) for (let j = -5; j <= 5; j++) { const x = (i + (j & 1) * .5) * w * .98, y = j * w * .85, r = Math.hypot(x, y) / w; if (r > 5.1) continue; const q = r + 1.3 * rnd(k * 7 + (Math.atan2(y, x) * 2 | 0)), t = h * (q < 2.2 ? 1 : q < 3.4 ? .72 : q < 4.6 ? .38 : .13) * (.90 + .16 * rnd(k * 50 + i * 7 + j)); A.push(x0 + x, -4.6, z + y, w * 1.12); B.push(.5236, t / w, rnd(i * 9 + j + k), 0); } } props(S, 3, column, 'rock', A, B);
    [[1, 16, -30, -3.6, 60, 2, .3], [3, 15, 31, -3.4, 30, 1, .6], [0, 24, -42, -3, -34, 2, .3], [2, 26, 44, -3, -52, 5, .6]].forEach(I => clip.push([3, I])); }
  put(Gl, 3, slotA(sq), mat(flameVS, C + flameFS, {}, light));
  { const L = new Shape(); L.grid(18, 12, (a, v) => { const r = v < .98 ? .50 + .34 * Math.sin(Math.min(1, v * 1.25) * 1.75) - (v > .72 ? (v - .72) ** 2 * 9.5 : 0) : .02, h = a * TAU; return [Math.sin(h) * r, v * 1.7 - .8, Math.cos(h) * r, a, v]; }); put(S, 3, slotB(L.done()), mat(lampVS, C + lampFS, {}, two)); }
  put(S, 3, inst(lump(2), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.rock, { uSplash }));
  // the dragon: one body, two places
  const body = dragonShape(), dragon = (scene, big) => { const D = { big, uSpine: u(Array.from({ length: NS }, () => new THREE.Vector3())), uUp: u(Array.from({ length: NS }, () => new THREE.Vector3(0, 1, 0))), uWing: u(1), uJaw: u(0), uFire: u(0) }; D.o = put(scene, 3, body, mat(dragonVS, C + dragonFS, { uSpine: D.uSpine, uUp: D.uUp, uBig: u(big), uWing: D.uWing, uJaw: D.uJaw, uFire: D.uFire, uHit }, two)); return D; };
  const nightDragon = dragon(S, .96), dayDragon = dragon(world, .95), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3(), sky = new THREE.Vector3(0, 1, 0), uMouth = u(new THREE.Vector3()), uAim = u(new THREE.Vector3(0, 0, 1));
  { const F = []; for (let i = 0; i < 150; i++) F.push(rnd(i), rnd(i + 200), rnd(i + 400), (i + rnd(i + 600)) / 150); const o = put(Gl, 3, inst(sq, 150, { iS: F }), mat(breathVS, C + breathFS, { uMouth, uAim, uFire: nightDragon.uFire }, light), 9); nightDragon.breath = o; }
  function pose(D, way, at, step, time, up) {             // lay the spine along the way, starting at the head, then let the neck, the body and the tail move
    const P = D.uSpine.value, Q = D.uUp.value, gap = GAP * D.big; let a = at, run = 0; way(a, P[0]); t1.copy(P[0]);
    for (let i = 1; i < NS; i++) { let guard = 60; for (;;) { way(a + step, t2); const d = t1.distanceTo(t2); if (run + d < gap && guard--) { run += d; a += step; t1.copy(t2); continue; } const f = Math.min(1, (gap - run) / Math.max(d, 1e-4)); P[i].lerpVectors(t1, t2, f); a += step * f; t1.copy(P[i]); run = 0; break; } }
    t3.copy(up); for (let i = NS - 1; i >= 0; i--) { const A = P[Math.max(0, i - 1)], B = P[Math.min(NS - 1, i + 1)]; t2.subVectors(A, B).normalize(); t3.lerp(up, .10 * (1 - Math.abs(t2.y))); t3.addScaledVector(t2, -t3.dot(t2)); if (t3.lengthSq() < 1e-3) t3.set(0, 0, 1); t3.normalize(); Q[i].copy(t3); }
    for (let i = 0; i < NS; i++) { const z = i * GAP, neck = 1 - sm(0, 9.5, z), tail = sm(17, 36, z), A = P[Math.max(0, i - 1)], B = P[Math.min(NS - 1, i + 1)]; t2.subVectors(A, B).normalize(); t1.crossVectors(t2, Q[i]);
      D.off[i].copy(t1).multiplyScalar((neck * .75 * Math.sin(time * .8) + tail * 2.0 * Math.sin(time * 1.3 - z * .28)) * D.big).addScaledVector(Q[i], (1.25 * Math.sin(Math.PI * Math.min(1, z / 10)) - .38 * Math.sin(time * 1.55 - .5) * sm(3, 10, z) * (1 - tail) + tail * .9 * Math.sin(time * 1.55 - z * .22)) * D.big); }
    for (let i = 0; i < NS; i++) P[i].add(D.off[i]);
    t1.subVectors(P[5], P[7]).normalize(); t3.copy(t1).sub(Q[5]).setY(0).normalize(); t3.y = -.20 + .15 * t1.y; t3.normalize();       // the neck bends until the head looks ahead
    for (let i = 5; i >= 0; i--) { t2.copy(t1).lerp(t3, sm(-1, 6, 6 - i) * .92).normalize(); P[i].copy(P[i + 1]).addScaledVector(t2, gap); Q[i].addScaledVector(t2, -Q[i].dot(t2)).normalize(); }
  }
  for (const D of [nightDragon, dayDragon]) D.off = Array.from({ length: NS }, () => new THREE.Vector3());

  /* 4: light */
  const hoop = new THREE.TorusGeometry(1, .011, 8, 84), rings = [], RA = [], RB = [], NA = [], NB = [];
  for (let s = 13, i = 0; s < 210; s += 6.6, i++) { rings.push(s); RA.push(xs(s), height(s), -s, s < 110 ? 1.75 : 2.6); RB.push(i, s, (xs(s + 2) - xs(s - 2)) / 4, (height(s + 2) - height(s - 2)) / 4); }
  for (let d = 114, i = 0; d > 12; d -= 6.8, i++) { rings.push(342 - d); const p = path(d), a = path(d - 2), b = path(d + 2); NA.push(p[0], p[1], d, 2.7); NB.push(i, 342 - d, (a[0] - b[0]) / 4, (a[1] - b[1]) / 4); }
  put(world, 4, inst(hoop, RA.length / 4, { iM: RA, iR: RB }), mat(ringVS, C + ringFS, { uAt }, light), 8); put(Gl, 4, inst(hoop, NA.length / 4, { iM: NA, iR: NB }), mat(ringVS, C + ringFS, { uAt }, light));
  { const box = new THREE.BoxGeometry(2, 2, 2); put(Gl, 4, slotB(box), mat(cubeVS, C + cubeFS, {}, light)); }

  // islands standing in the ice, the sand and the lava
  for (let w = 1; w < 4; w++) for (let k = 0; k < 4; k++) { const A = [], B = []; clip.forEach(([v, I], i) => { if (v === w && I[0] === k) { A.push(I[2], I[3], I[4], I[1]); B.push(I[5], rnd(i), I[6], 0); } }); if (A.length) night.isles(w, k, A, B); }

  return {
    rings,
    move(w, s, ph, time, ways) {
      uAt.value = s; uHome.value = s < 222 ? 1 : U.uNight.value ** 2;
      if (w === 2 && s > 60 && s < 222) { const a = -time * .055 + 2.2, y = 4.5 + Math.sin(time * .1) * 1.5; t1.set(Math.cos(a) * 17, y, -176 + Math.sin(a) * 21); t2.set(Math.cos(a - .05) * 17, y, -176 + Math.sin(a - .05) * 21); t3.set(-.18 * Math.cos(a), 1, 0); bigOne.value.lookAt(t1, t2, t3).scale(t3.set(2.5, 2.5, 2.5)).setPosition(t1); }
      if (w === 3) {
        if (s > 150) {                                    // it comes out of the lava with its wings folded, opens them, breathes fire, and flies over you
          const D = nightDragon, fire = sm(75.5, 73, ph) * (1 - sm(66, 64, ph)); D.uWing.value = sm(86, 78, ph); pose(D, (a, o) => { ways.dragon(a, o); o.x += night.side * 1.5 * sm(52, 60, a); return o; }, ph, .14, time, sky); D.uFire.value = fire * (.86 + .14 * Math.sin(time * 9)); D.uJaw.value = .05 + .04 * Math.sin(time * .9) + .42 * Math.max(fire, sm(79, 76, ph) * (1 - sm(64, 60, ph)) * .7, sm(35, 33, ph) * (1 - sm(30, 28, ph)));
          const P = D.uSpine.value; uAim.value.subVectors(P[0], P[1]).normalize(); uMouth.value.copy(P[0]).addScaledVector(uAim.value, 1.7 * D.big).addScaledVector(D.uUp.value[0], -.62 * D.big); uAim.value.y -= .28; uAim.value.x += .42 + .25 * Math.sin(time * .7); uAim.value.normalize(); D.breath.visible = fire > .01;
        }
        const D = dayDragon; D.o.visible = s > 70 && s < 222; if (D.o.visible) { const c = time * .16; t3.set(-.55 * Math.cos(c), 1, -.55 * Math.sin(c)); pose(D, (a, o) => o.set(Math.cos(a) * 25, 25 + 2.5 * Math.sin(a * 2), -210 + Math.sin(a) * 20), -c, .012, time, D.lean = (D.lean || new THREE.Vector3()).copy(t3)); }
      }
    }
  };
}
