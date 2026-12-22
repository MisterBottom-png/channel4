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
function fir() { const S = new Shape(); for (let k = 0; k < 5; k++) { const y = .10 + k * .175, r = .34 * (1 - k * .17), n = 9, tip = S.v(0, y + .34 - k * .02, 0, 1, k); const base = S.n; for (let i = 0; i <= n * 2; i++) { const a = i / (n * 2) * TAU + k, q = r * (i % 2 ? 1 : .74); S.v(Math.cos(a) * q, y - (i % 2 ? .035 : 0), Math.sin(a) * q, 0, k); } for (let i = 0; i < n * 2; i++) S.i.push(tip, base + i + 1, base + i); } S.grid(5, 1, (u, v) => [Math.cos(u * TAU) * .03, v * .16 - .1, -Math.sin(u * TAU) * .03, -1, 0]); return S.done(true); }
function coral(seed) {                                   // a branching bush
  const S = new Shape(); let q = seed * 100; const branch = (p, d, r, len, deep) => { const e = p.clone().addScaledVector(d, len), a = new THREE.Vector3(d.y + .01, -d.x, .3).normalize(), b = new THREE.Vector3().crossVectors(d, a).normalize(), r2 = r * .74, o = p.clone();
    S.grid(6, 1, (u, v) => { const c = Math.cos(u * TAU), s = Math.sin(u * TAU), w = v ? r2 : r; o.lerpVectors(p, e, v); return [o.x + (a.x * c + b.x * s) * w, o.y + (a.y * c + b.y * s) * w, o.z + (a.z * c + b.z * s) * w, o.y]; });
    if (deep > 4) { const t = S.v(e.x + d.x * r2, e.y + d.y * r2, e.z + d.z * r2, e.y), n = S.n - 8; for (let i = 0; i < 6; i++) S.i.push(n + i, n + i + 1, t); return; }
    const kids = deep < 1 ? 4 : 2; for (let i = 0; i < kids; i++) { const h = rnd(++q) * TAU, f = d.clone().multiplyScalar(.95).add(new THREE.Vector3(Math.cos(h) * .75, .28, Math.sin(h) * .75)).normalize(); branch(e, f, r2, len * (.70 + .25 * rnd(++q)), deep + 1); } };
  branch(new THREE.Vector3(0, -.08, 0), new THREE.Vector3(0, 1, 0), .075, .24, 0); return S.done();
}
function flower() { const S = new Shape(), g = prism(6, .35, .3), P = g.attributes.position, o = new THREE.Matrix4(), v = new THREE.Vector3(); [[0, 7, 1.02, .85], [1, 5, .55, 1.15], [2, 1, 0, 1.35]].forEach(([l, n, lean, h]) => { for (let i = 0; i < n; i++) { const a = (i + l * .5) / n * TAU, e = new THREE.Euler(0, a, -lean * (.85 + .3 * rnd(i + l * 9)), 'YXZ'); o.makeRotationFromEuler(e); for (let j = 0; j < P.count; j++) { v.fromBufferAttribute(P, j); const t = v.y; v.set(v.x * .22, v.y * h * (.8 + .4 * rnd(i + l * 5)), v.z * .22).applyMatrix4(o); S.i.push(S.v(v.x, v.y, v.z, t, l)); } } }); return S.done(true); }
function dragonShape() {                                 // laid out straight: the nose at z = -3.5, the tail at z = 34
  const S = new Shape(), R = z => (.52 + .72 * sm(0, 9, z)) * (1 - sm(11, 34.5, z)) ** .85 + .03;
  S.grid(16, 120, (u, v) => { const z = v * 34, a = u * TAU, r = R(z); return [Math.sin(a) * r, -Math.cos(a) * r * 1.08, z, 0, z, u]; }, true);
  for (let i = 0; i < 58; i++) { const z = .2 + i * .57, r = R(z), h = r * (.75 + .35 * Math.sin(i * 1.7)) + .12, a = [0, r * 1.02, z - .22], b = [0, r * 1.02, z + .34], t = [0, r + h, z + .62], w = .10 * r + .02; for (const s of [-1, 1]) { const n = [S.v(...a, 5, z), S.v(s * w, r * .98, z + .1, 5, z), S.v(...b, 5, z), S.v(...t, 5, z, 1)]; s > 0 ? S.i.push(n[0], n[3], n[1], n[1], n[3], n[2]) : S.i.push(n[0], n[1], n[3], n[1], n[2], n[3]); } }
  const loft = (K, part) => { const m = K.length - 1; S.grid(14, m * 4, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, f = sm(0, 1, x - i), a = K[i], b = K[i + 1], q = j => a[j] + (b[j] - a[j]) * f, t = u * TAU, c = -Math.cos(t), s = Math.sin(t), mid = (q(2) + q(3)) / 2, h = (q(2) - q(3)) / 2, sq = x => Math.sign(x) * Math.abs(x) ** .8; return [sq(s) * q(1), mid + sq(c) * h, q(0), part, q(0), u]; }); };
  loft([[.5, .56, .58, -.56], [-.5, .84, .84, -.36], [-1.2, .80, .74, -.20], [-1.9, .52, .44, -.12], [-2.7, .44, .36, -.12], [-3.25, .34, .30, -.10], [-3.5, .03, .10, .02]], 1);
  loft([[.4, .5, -.1, -.55], [-.9, .56, -.34, -.80], [-1.9, .38, -.62, -.98], [-2.6, .27, -.80, -1.06], [-2.95, .03, -.90, -.98]], 1);
  const cone = (P, r, part, n = 6) => { const m = P.length - 1; S.grid(6, n, (u, v) => { const x = Math.min(v * m, m - 1e-4), i = x | 0, f = x - i, q = P[i].map((a, j) => a + (P[i + 1][j] - a) * f), w = r * (1 - v) + .004, a = u * TAU; return [q[0] + Math.cos(a) * w, q[1] + Math.sin(a) * w, q[2] + (part === 4 ? Math.sin(a) * w * .4 : 0), part, v, u]; }); };
  for (const s of [-1, 1]) { cone([[s * .48, .66, -.6], [s * .80, 1.25, .25], [s * 1.0, 1.55, 1.3], [s * .92, 2.05, 2.3]], .17, 4, 12); cone([[s * .70, .25, -.3], [s * 1.10, .45, .5], [s * 1.30, .50, 1.2]], .11, 4, 6); for (let i = 0; i < 5; i++) cone([[s * (.46 - i * .02), -.08, -1.9 - i * .28], [s * (.44 - i * .02), -.40 - .1 * (i % 2), -1.95 - i * .28]], .06, 4, 2);
    S.grid(8, 6, (u, v) => { const a = u * TAU, b = v * Math.PI; return [s * .70 + Math.sin(b) * Math.cos(a) * .13, .40 + Math.cos(b) * .10, -1.42 + Math.sin(b) * Math.sin(a) * .20, 3, 0, 0]; });
    S.grid(26, 8, (u, v) => { const lead = 6.2 - 2.3 * Math.sin(Math.min(u * 1.6, 1.57)) + 3.4 * u * u, ch = 5.6 * (1 - u) ** .75 + .15 - .75 * Math.abs(Math.sin(u * Math.PI * 4)) * (1 - u * .7) * (u > .02 ? 1 : 0); return [s * u * 10.5, .45, lead + ch * v, 2, u, v]; }, s > 0); }
  return S.done();
}

/* ---------- shaders ---------- */
// things that stand on the rock or the ground. iM: place and size, iR: turn, stretch, a number of its own, lean
const propVS = grow => grow + TONE + `attribute vec4 aK,iM,iR;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uReach,uTime;
void main(){vec3 c=iM.xyz,q=position,n=normal;float s=iM.w;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;s*=smoothstep(1.,9.,uReach-length(c))*step(.5,up);' : ''}
  q.y*=iR.y;n.y/=iR.y;float a=iR.w,b=iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);n=vec3(n.x*cos(a)-n.y*sin(a),n.x*sin(a)+n.y*cos(a),n.z);
  mat3 m=mat3(cos(b),0.,-sin(b),0.,1.,0.,sin(b),0.,cos(b));vQ=position;vP=c+m*q*s;vN=m*n;vI=vec4(aK.x,iR.z,aK.y,iR.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const DOOR = `if(vP.y<uClip)discard;`, HEAD = `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;`;
const ICE = `vec3 icy(vec3 p,vec3 n,vec3 q,float tip,float seed){vec3 V=normalize(uCam-p);float fr=pow(1.-abs(dot(n,V)),2.),in_=vn(vec2(q.x*5.+q.z*4.+seed*9.,q.y*7.)),cr=1.-smoothstep(.0,.05,abs(vn(vec2(q.x*4.+V.x*2.,q.y*5.+seed*7.))-.5));
  vec3 li=mix(vec3(.80,.90,1.),vec3(.16,.34,.52),uDark),c=mix(vec3(.045,.24,.40),vec3(.42,.80,.96),clamp(fr+in_*.35+tip*.35,0.,1.))*li*(.55+.45*n.y+.35)+vec3(.8,.95,1.)*li*(cr*.18+pow(fr,3.)*.6);
  vec3 h=normalize(mix(uSun,normalize(vec3(-.55,.55,.62)),uDark)+V);c+=mix(vec3(1.9,1.5,1.2),vec3(.35,1.1,.75),uDark)*pow(max(dot(n,h),0.),26.)*.8;vec3 d=vec3(0.,0.,-5.2)-p;c+=vec3(1.7,.75,.22)*uDark*(.25+.75*max(dot(n,normalize(d)),0.))*18./(18.+dot(d,d));
  float sn=smoothstep(.45,.75,n.y);return mix(c,vec3(.88,.94,1.)*mix(vec3(.75,.85,1.),vec3(.10,.18,.36),uDark),sn*.75);}`;
const BODY = {
  ice: ICE + `void main(){${DOOR}gl_FragColor=vec4(airP(icy(vP,normalize(vN),vQ,vQ.y,vI.y),vP),1.);}`,
  fir: `void main(){${DOOR}vec3 n=normalize(vN);if(n.y<0.&&vI.x>=0.)n.y*=.3;float g=vn(vQ.xz*40.+vI.z*7.),sn=vI.x<0.?0.:smoothstep(.10,.34,vI.x+g*.30-.06);vec3 li=mix(vec3(.62,.74,.95),vec3(.07,.13,.27),uDark)*(.55+.45*n.y)+mix(vec3(1.5,1.1,.8),vec3(.05,.24,.18),uDark)*max(dot(n,mix(uSun,vec3(-.5,.6,.6),uDark)),0.);
    vec3 c=mix(vec3(.045,.085,.075),vec3(.90,.95,1.),sn)*li;gl_FragColor=vec4(airP(c,vP),1.);}`,
  rock: `void main(){${DOOR}vec3 n=normalize(vN);vec3 d=vec3(0.,0.,-5.2)-vP;gl_FragColor=vec4(airP(coat(vec3(.20,.18,.17)*(.7+.6*hash(vec2(vI.y,2.))),vP,n,0.,.35+.65*smoothstep(-4.4,1.,vP.y),max(dot(n,vec3(-.5,.5,.6)),0.)*.3)+vec3(1.5,.6,.2)*uDark*max(dot(n,normalize(d)),0.)*8./(20.+dot(d,d)),vP),1.);}`,
  coral: `void main(){${DOOR}vec3 n=normalize(vN);float h=vI.y,t=clamp(vI.x*1.3,0.,1.);vec3 a=h<.25?vec3(.95,.16,.22):h<.45?vec3(1.,.46,.08):h<.62?vec3(.62,.16,.80):h<.8?vec3(1.,.42,.58):vec3(.12,.72,.62);
    vec3 c=a*(.35+.65*t)*(vec3(.16,.46,.54)*(.75+.45*n.y)*1.3+vec3(1.5,1.9,1.55)*caustic(vP.xz*.55+vP.y*.2)*(.4+.6*max(n.y,0.)))*mix(vec3(1.),vec3(.20,.28,.50),uDark)+a*pow(t,4.)*(.10+.75*uDark);c+=a*pow(1.-abs(dot(n,normalize(uCam-vP))),3.)*.25;vec3 d=vec3(0.,0.,-5.2)-vP;c+=a*vec3(1.6,.75,.25)*uDark*12./(14.+dot(d,d));gl_FragColor=vec4(airP(c,vP),1.);}`
};
const kelpVS = grow => grow + `attribute vec4 aK,iM,iR;varying vec3 vP;varying vec4 vI;uniform float uTime,uReach;void main(){vec3 c=iM.xyz;float s=iM.w,v=aK.y,h=v*s;${grow ? 'float up=grow(-c.z,.5);c.y=-2.6+(c.y+2.6)*up;h*=smoothstep(1.,9.,uReach-length(c));' : ''}
  float a=iR.x+v*2.5+sin(uTime*.4+iR.z*20.)*.5,w=.16*(1.-v*.7)*(.55+.45*abs(sin(v*s*4.5)));vec3 sway=vec3(sin(uTime*.55+c.x*.3+v*3.2+iR.z*6.),0.,cos(uTime*.45+c.z*.3+v*2.6))*(.07*s*v*v+.12*v);
  vP=c+vec3(cos(a),0.,sin(a))*aK.x*w*(1.+s*.12)+vec3(0.,h,0.)+sway;vI=vec4(aK.xy,iR.z,s);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const kelpFS = `uniform float uClip;varying vec3 vP;varying vec4 vI;void main(){${DOOR}vec3 a=vI.z<.7?vec3(.20,.34,.06):vec3(.42,.20,.05);float v=vI.y,e=1.-abs(vI.x);vec3 c=a*(.4+.8*v)*(vec3(.30,.80,.75)*1.1+vec3(1.4,1.8,1.2)*caustic(vP.xz*.6+vP.y*.3)*.8)*mix(vec3(1.),vec3(.16,.28,.52),uDark);c*=.75+.25*smoothstep(0.,.25,e);c+=vec3(.15,.95,.75)*uDark*step(.90,hash(floor(vec2(v*vI.w*7.,vI.x*1.5+vI.z*50.))))*.7;gl_FragColor=vec4(airP(c,vP),1.);}`;
// iM: middle of the shoal, how wide it swims. iR: where in the shoal, and its size
const fishVS = `attribute vec4 iM,iR,aK;varying vec3 vP,vN;varying vec4 vI;uniform float uTime,uReach,uHome;void main(){float k=iR.x,R=iM.w*(.65+.6*iR.y),w=1.6/iM.w,t=uTime*w*(k>.5?1.:-1.)+iR.z*2.6+iM.x,dirn=k>.5?1.:-1.;
  vec3 c=iM.xyz+vec3(cos(t)*R,sin(t*2.+iR.y*5.)*.10*R+(iR.y-.5)*R*.55,sin(t)*R*1.25),f=normalize(vec3(-sin(t),.12*cos(t*2.+iR.y*5.),cos(t)*1.25)*dirn),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);
  vec3 q=position;q.x+=sin(uTime*9.+iR.z*40.+q.z*4.)*.10*smoothstep(-.4,.8,q.z);q*=iR.w*uHome*smoothstep(0.,8.,uReach-length(c));vP=c+r*q.x+u*q.y-f*q.z;vN=r*normal.x+u*normal.y-f*normal.z;vI=vec4(aK.x,iM.w,iR.y,position.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fishFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;void main(){${DOOR}vec3 n=normalize(vN),V=normalize(uCam-vP);float h=fract(vI.y*7.31);vec3 a=h<.33?vec3(.62,.72,.78):h<.66?vec3(1.,.55,.08):vec3(.95,.82,.18);a=mix(a,h<.33?vec3(.10,.22,.34):h<.66?vec3(.95,.95,.9)*step(.5,fract(vI.w*0.+vI.x*2.6)):vec3(.10,.20,.55),h<.33?smoothstep(-.05,.10,vI.w):.55);
  vec3 c=a*(vec3(.18,.50,.58)*(.8+.4*n.y)*1.4+vec3(1.4,1.7,1.4)*caustic(vP.xz*.6)*max(n.y,0.)+vec3(.9)*pow(max(dot(reflect(-V,n),uSun),0.),6.))*mix(vec3(1.),vec3(.22,.32,.60),uDark)+a*uDark*.10;gl_FragColor=vec4(airP(c,vP),1.);}`;
const anemVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float v=aK.x,a=aK.y+iM.w*6.,r0=aK.z,s=iM.z*.95;vec3 d=vec3(cos(a),0.,sin(a));
  float o=mix(.55+.5*r0,.08,clamp(vT*2.-.9,0.,1.)),L=(1.15-.35*r0)*(1.-.35*clamp(vT*2.-1.,0.,1.));vec3 q=d*(r0*.34+sin(v*1.5)*o*L)+vec3(0.,.12+L*v*cos(v*o),0.);q+=vec3(sin(uTime*.9+a*3.+v*3.+iM.x),0.,cos(uTime*.8+a*2.+v*3.))*.13*v*v;
  q+=position*(1.-.45*v+.55*smoothstep(.88,1.,v));vP=vec3(iM.x,-4.2,iM.y)+q*s;vN=normal;vI=vec4(v,iR.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const anemFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.4?vec3(1.,.22,.50):vI.y<.7?vec3(.25,.95,.75):vec3(.62,.36,1.);float t=smoothstep(.80,.98,vI.x),r=pow(1.-abs(dot(normalize(vN),normalize(uCam-vP))),2.);vec3 c=a*(.05+.20*vI.x)*(1.+r)+mix(a,vec3(1.,.95,.8),.45)*t*(.85+.25*sin(uTime*1.7+vI.y*30.));c*=1.+3.*vT;gl_FragColor=vec4(airP(c,vP),1.);}`;
const flowerVS = TONE + `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);float a=iM.w*6.28,s=iM.z*(1.+.12*vT*sin(t0*14.));mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vP=vec3(iM.x,-4.25,iM.y)+m*position*s;vN=m*normal;vQ=position*2.;vI=vec4(aK.x,iR.x,aK.y,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flowerFS = ICE + `uniform float uClip;varying vec3 vP,vN,vQ;varying vec4 vI;varying float vT;void main(){${DOOR}vec3 a=vI.y<.6?vec3(1.9,.85,.28):vI.y<.8?vec3(.45,1.2,1.7):vec3(1.2,.55,1.6);float r=length(vQ);vec3 c=icy(vP,normalize(vN),vQ,vI.x*.5,vI.y)*.62+a*exp(-r*1.9)*(2.3+.3*sin(uTime*1.3+vI.y*40.)+4.*vT)+a*vT*.5;gl_FragColor=vec4(airP(c,vP),1.);}`;
const flakeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec2 vQ;varying vec3 vP;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;
  float a=uTime*(.18+.2*iR.x)+iR.x*30.+4.*vT,b=sin(uTime*.23+iR.x*50.)*.9;vec2 p=mat2(cos(a),sin(a),-sin(a),cos(a))*position.xy*iM.w*1.25;vP=c+vec3(p.x*cos(b),p.y,p.x*sin(b));vQ=position.xy;vI=vec3(iR,b);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flakeFS = `uniform float uClip;varying vec2 vQ;varying vec3 vP,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float r=length(vQ);if(r>1.)discard;float a=atan(vQ.y,vQ.x),k=1.0472;a=abs(mod(a,k)-k*.5);vec2 q=r*vec2(cos(a),sin(a));q=vec2(q.x*.866+q.y*.5,abs(q.y*.866-q.x*.5));q=r*vec2(cos(k*.5-a),sin(k*.5-a));float px=fwidth(r)+.004,h=vI.x,d=q.y-.022;
  for(int i=0;i<4;i++){float f=float(i),x=.24+.19*f+.05*sin(h*40.+f*3.),l=(.30-.045*f)*(.6+.6*hash(vec2(h,f)));vec2 z=q-vec2(x,0.);float u=clamp(dot(z,vec2(.5,.866)),0.,l);d=min(d,length(z-vec2(.5,.866)*u)-.017);}
  d=max(d,q.x-.97);d=min(d,abs(q.x*.93+q.y*.36-.20-.06*h)-.014);float on=smoothstep(px,-px,d),gl=exp(-max(d,0.)*16.)*.22;vec3 a2=mix(vec3(.55,.85,1.25),vec3(1.1,1.2,1.35),on);float l=length(vP-uCam);gl_FragColor=vec4(a2*(on*.85+gl)*(1.-smoothstep(.85,1.,r))*(1.+2.8*vT)*exp(-l*.012)*smoothstep(1.,4.,l)*(.7+.4*pow(abs(sin(uTime*.7+h*30.)),8.)),1.);}`;
const flameVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec2 vQ;varying vec3 vP;varying vec3 vI;varying float vT;uniform float uTime;uniform vec3 uCam;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=vec3(iM.x,-4.35,iM.y);vec2 f=normalize(uCam.xz-c.xz+1e-4);vec2 q=vec2(position.x,position.y*.5+.5);vP=c+vec3(f.y,0.,-f.x)*q.x*iM.z*(1.+.3*vT)+vec3(0.,q.y*iM.z*2.6*(1.+.8*vT),0.);vQ=q;vI=vec3(iM.w,iR.x,iM.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flameFS = `uniform float uClip;varying vec2 vQ;varying vec3 vP,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float y=vQ.y,t=uTime*1.5+vI.x*20.,x=vQ.x+(vn(vec2(y*2.2+vI.x*9.,y*1.6-t))-.5)*1.1*y,f=vn(vec2(x*3.+vI.x*7.,y*2.4-t*1.3))*.65+vn(vec2(x*7.,y*5.-t*2.2))*.35,w=.62*pow(max(sin(3.1416*pow(y*.93+.035,.55)),0.),1.2),d=1.-abs(x)/max(w,.01),h=clamp(d*1.5+f*1.3-.85-y*.75,0.,1.);
  vec3 c=mix(vec3(1.3,.13,.01),vec3(2.6,1.0,.16),smoothstep(.10,.85,h));c=mix(c,vI.y<.75?c:vec3(.4,.7,2.6)*h*2.,vI.y<.75?0.:.75);float l=length(vP-uCam);gl_FragColor=vec4(c*h*(1.+1.5*vT)*smoothstep(1.,3.5,l)*exp(-l*.008)*.85,1.);}`;
const lampVS = `attribute vec4 aK,iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vN;varying vec4 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=sin(uTime*.5+iR.x*30.)*.12+vT*sin(t0*8.)*.2;vec3 q=position;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vP=c+q*iM.w*.85;vN=normal;vI=vec4(aK.xy,iR);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lampFS = `uniform float uClip;varying vec3 vP,vN;varying vec4 vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;float v=vI.y,rib=smoothstep(.10,.0,abs(fract(vI.x*8.)-.5))*.5+smoothstep(.012,.0,abs(v-.02))+smoothstep(.012,.0,abs(v-.98));vec3 a=vI.w<.5?vec3(2.2,.50,.06):vI.w<.8?vec3(2.4,.95,.16):vec3(1.7,.16,.10),c=a*(.30+1.0*exp(-v*2.6)+.12*vn(vec2(vI.x*40.,v*30.)))*(.85+.15*sin(uTime*7.+vI.z*50.)*vn(vec2(uTime*3.,vI.z*9.)))*(1.-.65*rib);c*=1.+1.6*vT;gl_FragColor=vec4(airP(c,vP),1.);}`;
// sheets of ice, or lumps of rock, thrown up when something big breaks through. uSplash: place and time
const chunkVS = `attribute vec4 aK,iS;varying vec3 vP,vN,vQ;varying vec4 vI;uniform float uTime;uniform vec4 uSplash;void main(){float t=uSplash.w+.15-iS.w*.9,a=iS.x*6.2832,on=step(0.,t)*step(t,8.);vec3 c=uSplash.xyz+vec3(cos(a),0.,sin(a))*(1.4+(2.+5.*iS.y)*max(t,0.))+vec3(0.,(7.+9.*iS.z)*t-3.4*t*t,0.);float b=t*(1.+3.*iS.w)+a,d=t*(.7+2.*iS.y);
  vec3 q=position*vec3(1.,.28,1.)*(.35+1.5*iS.w*iS.w),n=normal;mat3 m=mat3(cos(b),sin(b),0.,-sin(b),cos(b),0.,0.,0.,1.)*mat3(1.,0.,0.,0.,cos(d),sin(d),0.,-sin(d),cos(d));vP=c+m*q*on;vN=m*n;vQ=position*2.;vI=vec4(0.,iS.x,0.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringVS = `attribute vec4 iM,iR;varying vec3 vP;varying vec4 vI;uniform float uTime,uAt,uReach;void main(){float d=iR.y-uAt,hit=exp(-max(-d,0.)*.35)*step(d,0.);vec3 q=position*(1.+.9*hit*(1.-exp(d*.3)))*iM.w;float a=uTime*.3+iR.x;q=vec3(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a),q.z);vec3 f=normalize(vec3(iR.z,iR.w,-1.)),r=normalize(cross(f,vec3(0.,1.,0.))),u=cross(r,f);vP=iM.xyz+r*q.x+u*q.y-f*q.z;vI=vec4(iR.x,hit,smoothstep(0.,10.,uReach-length(iM.xyz)*step(iM.z,0.))*smoothstep(46.,18.,d)*smoothstep(-14.,-3.,d),atan(position.y,position.x));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const ringFS = `uniform float uClip;varying vec3 vP;varying vec4 vI;void main(){if(vP.y<uClip)discard;float dash=.35+.65*smoothstep(-.2,.6,sin(vI.w*6.));gl_FragColor=vec4(glare(vI.x*.13)*vI.z*dash*(.9+5.*vI.y),1.);}`;
const cubeVS = `attribute vec4 iM;attribute vec2 iR;attribute float iT;varying vec3 vP,vQ;varying vec3 vI;varying float vT;uniform float uTime;void main(){float t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4;c.x+=sin(uTime*.11+iR.x*33.)*.9;float a=uTime*(.3+.4*iR.x)+iR.x*20.+vT*5.,b=uTime*.27+iR.y*9.;mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a))*mat3(1.,0.,0.,0.,cos(b),sin(b),0.,-sin(b),cos(b));vQ=position;vP=c+m*position*iM.w*.72;vI=vec3(iR,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const cubeFS = `uniform float uClip;varying vec3 vP,vQ,vI;varying float vT;void main(){if(vP.y<max(uClip,-4.2))discard;vec3 q=abs(vQ);float a=max(q.x,max(q.y,q.z)),c=min(q.x,min(q.y,q.z)),e=q.x+q.y+q.z-a-c,l=length(vP-uCam),w=.03+l*.0011;gl_FragColor=vec4(glare(vI.y+uTime*.03)*(smoothstep(w,w*.3,1.-e)*.9+exp(-(1.-e)*7.)*.16+.03)*(1.+3.*vT)*exp(-l*.008)*smoothstep(1.,4.,l),1.);}`;
const spurtVS = `attribute vec4 iM,iS;varying vec2 vQ;varying vec3 vC,vP;uniform float uTime,uReach,uHome;void main(){float per=3.4+2.*fract(iM.x*7.1),cy=uTime/per+fract(iM.x*3.7+iM.z*1.3),t=(fract(cy)*per-iS.w*1.1),on=step(0.,t),a=iS.x*6.2832,pw=iM.w*(.6+.6*fract(floor(cy)*.37+iM.x));vec3 c=iM.xyz+vec3(cos(a),0.,sin(a))*iS.y*1.5*max(t,0.)*sqrt(pw)*.5+vec3(0.,(3.2+3.4*iS.z)*sqrt(pw)*t-3.2*t*t,0.);float s=(.07+.22*iS.y*iS.y)*(.6+.4*pw)*on*uHome*smoothstep(0.,6.,uReach-length(iM.xyz));
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(r*position.x+u*position.y)*s;vQ=position.xy;vC=mix(vec3(5.,2.2,.45),vec3(2.4,.30,.02),clamp(t*.7,0.,1.))*step(iM.y-.1,c.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const spurtFS = `uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<uClip||port(vP)<0.)discard;gl_FragColor=vec4(vC*(exp(-r*4.)*.45+exp(-r*30.)*1.4)*(1.-r),1.);}`;
const NS = 48, GAP = .8;                                 // the dragon's spine: so many points, so far apart
const dragonVS = `attribute vec4 aK;varying vec3 vP,vN,vQ;varying vec4 vI;uniform vec3 uSpine[${NS}],uUp[${NS}];uniform float uTime,uBig,uWing;
void main(){vec3 q=position,n=normal;float z=q.z;if(aK.x>1.5&&aK.x<2.5){float a=.30+.62*sin(uTime*2.1-aK.y*1.5)+(1.-uWing)*1.1,s=sign(q.x),x=abs(q.x)*uWing;q=vec3(s*cos(a)*x,q.y+sin(a)*x,mix(6.,z,uWing));z=q.z;n=vec3(-s*sin(a),cos(a),0.);}
  float f=clamp(z/${GAP},0.,${(NS - 2.01).toFixed(2)});int i=int(f);float k=fract(f);vec3 a=uSpine[i],b=uSpine[i+1],c=uSpine[min(i+2,${NS - 1})],o=uSpine[max(i-1,0)],p=mix(a,b,k);vec3 T=normalize(mix(o-b,a-c,k)),U=normalize(mix(uUp[i],uUp[i+1],k));vec3 S=normalize(cross(T,U));U=cross(S,T);
  vP=p+(S*q.x+U*q.y)*uBig-T*min(z,0.)*uBig;if(z<0.)vP=p+(S*q.x+U*q.y-T*z)*uBig;vN=normalize(S*n.x+U*n.y-T*n.z);vQ=position;vI=aK;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const dragonFS = `uniform float uClip,uHit,uWing;varying vec3 vP,vN,vQ;varying vec4 vI;void main(){if(vP.y<uClip)discard;vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;float fr=pow(1.-max(dot(n,V),0.),2.5),part=vI.x,fl=exp(-max(uTime-uHit,0.)*.7)*step(uHit,uTime),run=pow(.5+.5*sin(vI.y*.55-uTime*2.4),6.);vec3 c;
  vec3 L=vec3(.30,.16,.15)*(.6+.4*n.y)+vec3(1.5,.30,.04)*max(-n.y,0.)*.45+vec3(1.6,.75,.30)*max(dot(n,normalize(vec3(.2,.5,-1.))),0.)*.6;
  if(part<1.5||part>4.5){float u=vI.z*22.,z=vI.y*(part<.5?3.6:6.);vec2 s=vec2(u+.5*mod(floor(z),2.),z),g=fract(s)-.5;float e=length(g*vec2(1.,.8)+vec2(0.,.18)),gap=smoothstep(.36,.56,e),belly=part<.5?smoothstep(.20,.07,min(vI.z,1.-vI.z)):0.;if(part>4.5){gap=.15+.85*vI.z;belly=0.;}if(part>.5&&part<1.5){gap*=.55;}
    c=mix(vec3(.13,.030,.026),vec3(.30,.075,.035),1.-e)*L*2.2+vec3(3.4,.72,.07)*gap*(.07+.60*run+1.6*fl)+mix(vec3(1.9,.40,.04),vec3(3.6,1.5,.25),.5+.5*sin(vI.y*8.))*belly*(.20+.5*run+fl);
    if(part>.5&&part<1.5)c+=vec3(4.5,1.6,.2)*smoothstep(-.10,-.28,vQ.y)*smoothstep(-.70,-.35,vQ.y)*smoothstep(.2,-.9,vQ.z)*.75;}
  else if(part<2.5){float b=vI.y*4.,bone=smoothstep(.10,.02,abs(fract(b+.5)-.5)*(.5+vI.z))+smoothstep(.06,.0,vI.z),vein=1.-smoothstep(.0,.09,abs(vn(vec2(vI.y*26.,vI.z*9.))-.5));c=mix(vec3(.50,.075,.018),vec3(1.5,.36,.05),smoothstep(.1,1.,vI.z)*.7+.3*vI.y)*(.30+.5*abs(dot(n,vec3(.1,.4,-.9))))+vec3(1.9,.5,.06)*vein*(.20+.5*run+fl);c=mix(c,vec3(.05,.012,.010),clamp(bone,0.,1.)*.85);}
  else if(part<3.5)c=vec3(5.,3.2,.6)*(1.-.92*smoothstep(.05,.02,abs(vQ.z+1.42)));
  else c=mix(vec3(.16,.10,.08),vec3(.85,.62,.42),vI.y)*(L+.12);
  c+=vec3(2.6,.62,.10)*fr*.75;gl_FragColor=vec4(airP(c,vP),1.);}`;

/* ---------- building ---------- */
export function build({ mat, U, COMMON, GROW, world, river, spots, night, height }) {
  const { inst, shape, sq, slotA, slotB, light, uSplash, uHit, turn, path } = night.kit, C = COMMON, u = x => ({ value: x }), sets = [];
  const put = (scene, w, g, m, order = 0) => { const o = new THREE.Mesh(g, m.in(w)); o.frustumCulled = false; o.renderOrder = order; o.userData.on = [w]; scene.add(o); return o; };
  const two = { side: THREE.DoubleSide }, clip = [], uAt = u(0), uHome = u(1);          // uHome: how much is left of what flies around, 0 back at the carving
  const props = (scene, w, g, body, A, B, grow) => A.length && put(scene, w, inst(g, A.length / 4, { iM: A, iR: B }), mat(propVS(grow ? GROW : ''), C + HEAD + BODY[body], {}, body === 'fir' ? two : {}));
  const S = night.solid, Gl = night.glow, xs = s => river(s);
  const strip = new Shape().grid(1, 18, (a, v) => [a * 2 - 1, v, 0, a * 2 - 1, v]).done();
  // everything that hangs from or stands on the canyon: spots.down and spots.up are points on the rock, [x, y, z, how flat]
  const pick = (list, n, ok) => { const r = list.filter(ok); for (let i = r.length - 1; i > 0; i--) { const j = rnd(i + 17) * (i + 1) | 0;[r[i], r[j]] = [r[j], r[i]]; } return r.slice(0, n); };

  /* 1: frozen */
  const crystal = prism(6, .28, .35), column = prism(6, 0, .15), tree = fir();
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
  put(S, 1, inst(prism(5, 0, .7), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.ice, { uSplash }));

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
  { const A = [], B = []; for (let k = 0; k < 34; k++) { const z = 114 - k * 5.4, side = k % 2 ? 1 : -1, far = rnd(k + 23), x0 = path(Math.max(z, 0))[0] + side * (9 + 26 * far ** 1.3 + (z < 0 ? 8 : 0)), h = 2.5 + 13 * far * rnd(k + 6) + 3 * rnd(k + 61), w = 1.1 + .9 * far; for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const x = (i + (j & 1) * .5) * w * .98, y = j * w * .85, r = Math.hypot(x, y) / w; if (r > 3.1) continue; const t = h * Math.max(.06, 1 - r * .27) * (.75 + .5 * rnd(k * 50 + i * 7 + j)); A.push(x0 + x, -4.6, z + y, w * 1.12); B.push(.5236, t / w, rnd(i * 9 + j + k), 0); } } props(S, 3, column, 'rock', A, B);
    [[1, 16, -30, -3.6, 60, 2, .3], [3, 15, 31, -3.4, 30, 1, .6], [0, 24, -42, -3, -34, 2, .3], [2, 26, 44, -3, -52, 5, .6]].forEach(I => clip.push([3, I])); }
  put(Gl, 3, slotA(sq), mat(flameVS, C + flameFS, {}, light));
  { const L = new Shape(); L.grid(18, 12, (a, v) => { const r = v < .98 ? .50 + .34 * Math.sin(Math.min(1, v * 1.25) * 1.75) - (v > .72 ? (v - .72) ** 2 * 9.5 : 0) : .02, h = a * TAU; return [Math.sin(h) * r, v * 1.7 - .8, Math.cos(h) * r, a, v]; }); put(S, 3, slotB(L.done()), mat(lampVS, C + lampFS, {}, two)); }
  put(S, 3, inst(prism(5, .3, .7), 90, { iS: seeds }), mat(chunkVS, C + HEAD + BODY.rock, { uSplash }));
  // the dragon: one body, two places
  const body = dragonShape(), dragon = (scene, big, wing) => { const D = { uSpine: u(Array.from({ length: NS }, () => new THREE.Vector3())), uUp: u(Array.from({ length: NS }, () => new THREE.Vector3(0, 1, 0))), uBig: u(big), uWing: u(wing), uHit }; D.o = put(scene, 3, body, mat(dragonVS, C + dragonFS, { uSpine: D.uSpine, uUp: D.uUp, uBig: D.uBig, uWing: D.uWing, uHit }, two)); return D; };
  const nightDragon = dragon(S, 1.12, 1), dayDragon = dragon(world, 1.15, 0), t1 = new THREE.Vector3(), t2 = new THREE.Vector3(), t3 = new THREE.Vector3();
  function pose(D, way, at, step) {                       // lay the spine along the way, starting at the head
    const P = D.uSpine.value, Q = D.uUp.value, gap = GAP * D.uBig.value; let a = at, run = 0; way(a, P[0]); t1.copy(P[0]);
    for (let i = 1; i < NS; i++) { let guard = 60; for (;;) { way(a + step, t2); const d = t1.distanceTo(t2); if (run + d < gap && guard--) { run += d; a += step; t1.copy(t2); continue; } const f = Math.min(1, (gap - run) / Math.max(d, 1e-4)); P[i].lerpVectors(t1, t2, f); a += step * f; t1.copy(P[i]); run = 0; break; } }
    t3.set(0, 1, 0); for (let i = NS - 1; i >= 0; i--) { const A = P[Math.max(0, i - 1)], B = P[Math.min(NS - 1, i + 1)]; t2.subVectors(A, B).normalize(); t3.lerp(t1.set(0, 1, 0), .10 * (1 - Math.abs(t2.y))); t3.addScaledVector(t2, -t3.dot(t2)); if (t3.lengthSq() < 1e-3) t3.set(0, 0, 1); t3.normalize(); Q[i].copy(t3); }
  }

  /* 4: light */
  const hoop = new THREE.TorusGeometry(1, .012, 5, 72), rings = [], RA = [], RB = [], NA = [], NB = [];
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
      if (w === 3) { if (s > 150) pose(nightDragon, (a, o) => ways.dragon(a, o), ph, .14); if (s > 90 && s < 222) { const c = time * .115; pose(dayDragon, (a, o) => o.set(Math.cos(a) * 13.5, -3.7 + 4.6 * Math.sin(a * 3 + .6), -172 + Math.sin(a) * 17), -c, .012); } dayDragon.o.visible = s > 90 && s < 222; }
    }
  };
}
