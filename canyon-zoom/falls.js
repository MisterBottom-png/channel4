// The waterfalls. Each is one unbroken sheet laid over the real rock: it clings where the stone comes forward, falls free below an edge,
// parts around bumps and turns white where it lands. A second, thinner sheet in front of it is the spray.
import * as THREE from 'three';
import { rests } from './rest.js';
const WATER = -2.6, STEP = .2, HALF = 11, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const rnd = i => { const x = Math.sin(i * 127.1 + 8.3) * 43758.5453; return x - Math.floor(x); }, wob = (x, s) => Math.sin(x * 1.1 + s) * .5 + Math.sin(x * 2.7 + s * 2.3) * .3 + Math.sin(x * 5.9 + s * 1.7) * .2;

// how far forward the rock comes, for every spot on the front of the cliff around x: solids are { geometry, position, scale }
async function front(solids, x0, top, near = 1e4, zone = [-232, -190]) {      // zone: from where to where down the river to look
  const W = Math.round(HALF * 2 / STEP) + 1, H = Math.ceil((top - WATER + 1) / STEP) + 1, rest = rests(), Z = new Float32Array(W * H).fill(-1e4), X0 = x0 - HALF, Y0 = WATER - .4;
  for (const { geometry: g, position: o, scale: k } of solids) { await rest();
    const P = g.attributes.aP, I = g.index.array, n = Math.min(I.length, g.drawRange.count), v = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v[i * 3] = (P.getX(i) * k.x + o.x - X0) / STEP; v[i * 3 + 1] = (P.getY(i) * k.y + o.y - Y0) / STEP; v[i * 3 + 2] = P.getZ(i) * k.z + o.z; }
    for (let i = 0; i < n; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = v[a], ay = v[a + 1], bx = v[b], by = v[b + 1], cx = v[c], cy = v[c + 1]; if (v[a + 2] > zone[1] || v[a + 2] < zone[0]) continue;
      const l = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), r = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))); if (l > r) continue; const d = Math.max(0, Math.ceil(Math.min(ay, by, cy))), u = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
      const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue;
      for (let y = d; y <= u; y++) for (let x = l; x <= r; x++) { const p = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, q = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (p < 0 || q < 0 || p + q > 1) continue; const z = v[a + 2] + p * (v[b + 2] - v[a + 2]) + q * (v[c + 2] - v[a + 2]), j = y * W + x; if (z > Z[j] && z < near) Z[j] = z; }
    }
  }
  return (x, y) => { const p = Math.min(W - 1.001, Math.max(0, (x - X0) / STEP)), q = Math.min(H - 1.001, Math.max(0, (y - Y0) / STEP)), i = p | 0, j = q | 0, f = p - i, g = q - j, k = j * W + i, z = [Z[k], Z[k + 1], Z[k + W], Z[k + W + 1]], m = Math.max(...z); for (let e = 0; e < 4; e++) if (z[e] < m - 6) z[e] = m; return mix(mix(z[0], z[1], f), mix(z[2], z[3], f), g); };
}
// near: rock closer than this is not drawn in this round, so nothing may run over it. eye: from here on the river a fall should look upright (0: it falls straight).
// thick: lava. It creeps where it touches the rock and only gets fast where it falls free, and there it is drawn out thinner. drops: how many are thrown up by each fall
export async function drape(falls, solids, { near, zone, eye = 138, thick = false, drops = 60 } = {}) {
  const p = [], k = [], w = [], ix = [], mist = [], feet = [], spat = [], EYE = eye, N = 30, rest = rests();
  for (const [f, F] of falls.entries()) {
    const top = F.y[0] + .25, rock = await front(solids, F.x * (eye ? .92 : 1), top, near, zone), M = Math.round((top - WATER + .25) / STEP), x0 = F.x, far0 = -rock(x0, top - .8) - EYE;
    const soft = (x, y) => { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) s += rock(x + i * .35, y + j * .4); return s / 15; };
    const slow = thick ? .9 : 2.4, hits = []; let x = x0, vx = 0, v = thick ? 1 : 2.2, tau = 0, len = 0, z = null, hot = new Float32Array(N + 1); const rows = [];
    for (let r = 0; r <= M; r++) { await rest();
      const y = top - r * STEP, d = r * STEP, want = eye ? x0 * (-soft(x, y) - EYE) / far0 : x0, gully = soft(x + .7, y) - soft(x - .7, y); vx = mix(vx, Math.max(-.5, Math.min(.5, -gully * (eye ? .22 : 0) + (want - x) * (eye ? .55 : 1.6))), .22); x += vx * STEP * 1.4;
      const half = F.w * mix(.62, 1, sm(.2, 3.5, d)) * (1 + .30 * wob(y * .55, f * 3 + 1)) * (thick ? 1.25 * Math.max(.5, (1.4 / Math.max(1.4, v)) ** .4) : mix(1, 1.45, sm(0, top - WATER, d))), at = i => x + (i / N * 2 - 1) * half * (1.25 + .10 * wob(y * .8, f + (i < N / 2 ? 2 : 5))) , R = [], mean = soft(x, y);
      for (let i = 0; i <= N; i++) { const e = Math.max(.12, half * 1.3 / N); let m = -1e4; for (const q of [-e, 0, e]) for (const t of [-.2, 0, .2]) m = Math.max(m, rock(at(i) + q, y + t)); R.push(m + .14); } if (!eye) for (const e of [-1, 1]) for (let i = (N >> 1) + e, q = 1.1 * 2.5 * half / N; i >= 0 && i <= N; i += e) R[i] = Math.min(R[i - e] + q, Math.max(R[i - e] - q, R[i]));      // where the wall runs away along the river, the stream does not follow it
      const S = R.map((q, i) => Math.max(q, (R[Math.max(0, i - 1)] + 2 * q + R[Math.min(N, i + 1)]) / 4));
      const old = z; z = S.map((q, i) => old ? Math.max(q, Math.min(old[i] + .012, q + 2.2)) : q); for (let e = 0; e < 2; e++) z = z.map((q, i) => Math.max(S[i], (z[Math.max(0, i - 1)] + 2 * q + z[Math.min(N, i + 1)]) / 4));
      let touch = 0; const hit = z.map((q, i) => { const on = 1 - sm(.05, .5, q - S[i]), rise = old ? q - old[i] : 0, h = on * sm(.10, .42, rise); touch += on / (N + 1); hot[i] = Math.max(h, hot[i] * .86); return hot[i]; });
      v = Math.min(thick ? 7.5 : 11, Math.max(slow, Math.sqrt(v * v * (thick ? 1 - .5 * touch : 1) + 2 * 9.8 * STEP * (1 - (thick ? .985 : .93) * touch)) * (1 - .10 * hit.reduce((a, b) => a + b) / (N + 1)))); tau += STEP / v; len += STEP;
      rows.push({ x, y, half, z: z.slice() }); for (let i = 0; i <= N; i++) { const a = i / N * 2 - 1, bump = z[i] - mean; p.push(at(i), y, z[i]); k.push(a * 1.25, tau, 1 - .85 * sm(.25, 1.1, bump), hit[i]); w.push(at(i) - x, len, f, 1 - sm(.05, .8, z[i] - S[i])); }
      hit.forEach((h, i) => { if (h > .42 && d > .8) hits.push([at(i), y, z[i] + .06, .5 + .5 * h]); });
      if (r % 5 === 2 && d > 1.5) { const m = Math.max(...hit); if (m > .55 && rnd(r + f * 50) < .75) { const i = hit.indexOf(m); mist.push(at(i), y + .1, z[i] + .35, 1 + rnd(r * 3 + f) * .999); } }
    }
    const first = p.length / 3 - (M + 1) * (N + 1); for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const a = first + r * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    // the spray: a wider, looser sheet a little in front
    const s0 = p.length / 3, NS = 10; rows.forEach((q, r) => { const d = r * STEP, o = first + r * (N + 1); for (let i = 0; i <= NS; i++) { const a = i / NS * 2 - 1, c = o + Math.round((a * .5 + .5) * N), g = .15 + .55 * sm(0, 9, d); p.push(q.x + a * q.half * (1.5 + .5 * sm(0, 12, d)), q.y, q.z[Math.round((a * .5 + .5) * N)] + g); k.push(a, k[c * 4 + 1], 1, k[c * 4 + 3]); w.push(a * q.half * 1.7, w[c * 4 + 1], f + 100, 0); } });
    for (let r = 0; r < M; r++) for (let i = 0; i < NS; i++) { const a = s0 + r * (NS + 1) + i, b = a + NS + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    for (let j = 0; j < drops; j++) { const land = j < drops * .45 || !hits.length, q = land ? [rows[M].x + (rnd(f * 77 + j) - .5) * rows[M].half * 2.2, WATER + .02, Math.max(...rows[M].z) + .25 * rnd(j + f * 5), 1] : hits[Math.floor(rnd(f * 31 + j) * hits.length)]; spat.push(...q.slice(0, 3), Math.min(.99, q[3] - .01) + Math.floor(rnd(f * 13 + j * 3) * 512)); }
    const e = rows[M], ze = Math.max(...e.z); feet.push([e.x, ze + .2, Math.max(.8, e.half), e.x - x0]); for (let j = 0; j < 10; j++) mist.push(e.x + (rnd(f * 40 + j) - .5) * e.half * 2.6, WATER + .15, ze + .3 + rnd(f * 9 + j) * .8, (j + rnd(f + j)) / 10 * .999);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); return { g, mist, feet, drops: splash(spat) };
}
// The same falls, frozen: ice that grew down over the real rock in columns, hangs in curtains below every edge and breaks off there. Spare numbers: how deep in a fold, how far down, across, down.
// ends: where a curtain stops, so that icicles can hang from it: x, y, z, how much room there is below
export async function freeze(falls, solids, NU = 84, DY = .17) {
  const rest = rests(), p = [], k = [], ix = [], ends = [], EYE = 138, wave = (x, q) => { let a = 0; for (let i = 0; i < 3; i++) a += Math.sin(x * (1.7 + i * 1.3) + q * (2.1 + i) + 1.3 * Math.sin(x * (.6 + i * .4) + q)) / (i + 1); return a / 1.83; };
  for (const [f, F] of falls.entries()) {
    const top = F.y[0] + .25, rock = await front(solids, F.x * .92, top), M = Math.round((top - WATER + .3) / DY), x0 = F.x, far0 = -rock(x0, top - .8) - EYE, soft = (x, y) => { let q = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) q += rock(x + i * .35, y + j * .4); return q / 15; }, first = p.length / 3;
    let x = x0, vx = 0, z = null; const hang = new Float32Array(NU + 1), lim = Array.from({ length: NU + 1 }, () => 0);
    for (let j = 0; j <= M; j++) { await rest();
      const y = top - j * DY, d = j * DY, want = x0 * (-soft(x, y) - EYE) / far0, gully = soft(x + .7, y) - soft(x - .7, y); vx = mix(vx, Math.max(-.5, Math.min(.5, -gully * .22 + (want - x) * .55)), .18); x += vx * DY * 1.4;
      const wide = F.w * (.30 + .75 * sm(0, 6, d) + .030 * d) * (1 + .12 * wave(y * .5, f * 3)), foot = .8 * sm(2.2, -2.6, y) * F.w, X = i => { const a = i / NU * 2 - 1; return x + a * (wide + foot) * (1 + .16 * wave(y * .9, a > 0 ? f + 3 : f + 8)); }, R = []; for (let i = 0; i <= NU; i++) { let m = -1e4; for (const e of [-.14, 0, .14]) m = Math.max(m, rock(X(i) + e, y), rock(X(i) + e, y + .2)); R.push(m); } const mid = Math.max(...R.filter((q, i) => Math.abs(i / NU - .5) < .2)), base = mid > -900 ? mid : z ? z[NU >> 1] : -190; for (let i = 0; i <= NU; i++) R[i] = Math.max(R[i], base - 2.2);
      const S = R.map((q, i) => (R[Math.max(0, i - 1)] + 2 * q + R[Math.min(NU, i + 1)]) / 4), old = z; z = S.map((q, i) => { let v = old ? Math.max(q, old[i] - .035) : q; if (v - q > .3) { if (!hang[i]) lim[i] = .5 + 3.2 * rnd(Math.round(X(i) * 3) + f * 31) ** 1.5 + .5 * wave(X(i) * 1.9, f); hang[i] += DY; if (hang[i] > lim[i] && y > -1.2) { if (i % 3 === 0 && Math.abs(i / NU * 2 - 1) < .92) ends.push([X(i), y + .25, v - .05, y - WATER]); v = q; hang[i] = 0; } } else hang[i] = 0; return v; });
      for (let i = 0; i <= NU; i++) { const a = i / NU * 2 - 1, u = X(i) - x + x0, lean = .35 * wave(y * .35, f + 2), pipe = Math.abs(Math.sin(u * 2.1 + lean + 1.4 * wave(u, f))) ** .6, fine = Math.abs(Math.sin(u * 6.7 + lean * 2 + 2.2 * wave(u * 2, f + 3) + .5 * wave(y * .8, i * .02))) ** .7, lump = wave(u * 1.1, y * .75 + f), edge = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.6));
        const th = (.16 + .36 * pipe + .13 * fine + .20 * lump + .10 * wave(u * 2.6, y * 1.9)) * (.75 + .25 * F.w) * sm(0, 1.6, d) + foot * .28 * (.7 + .3 * lump); p.push(X(i), y, z[i] + Math.max(.02, th) * edge - .55 * (1 - edge) + .06); k.push(1 - (.62 * pipe + .30 * fine), d / (top - WATER), u, y); }
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < NU; i++) { const a = first + j * (NU + 1) + i, b = a + NU + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals(); return { g, ends };
}
// drops thrown up where a fall lands. iD: where, a number of its own (whole part) and how hard it lands there (the rest)
function splash(a) { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(a), 4)); g.instanceCount = a.length / 4; return g; }
export const DROPVS = `attribute vec4 iD;varying vec2 vQ;varying vec3 vP;varying float vA,vT;uniform float uTime,uPour;float h1(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){float n=floor(iD.w)+1.,k=fract(iD.w),T=.45+.75*h1(n),t=fract(uTime/T+h1(n+3.)),s=t*T;
#if WORLD==3
  float r=.022+.05*h1(n+5.)*h1(n+6.);vec3 v=vec3((h1(n+1.)-.5)*1.7,.7+2.1*h1(n+2.),.3+1.1*h1(n+4.))*(.4+.6*k);
#else
  float r=.007+.016*h1(n+5.)*h1(n+6.);vec3 v=vec3((h1(n+1.)-.5)*3.2,.6+2.6*h1(n+2.),.5+2.*h1(n+4.))*(.4+.6*k);
#endif
  vec3 c=iD.xyz+v*s-vec3(0.,4.9*s*s,0.),m=v-vec3(0.,9.8*s,0.),e=cameraPosition-c;float l=length(e),q=max(r,l*.0008);vec3 a=normalize(m),b=normalize(cross(a,e/l));      // drawn out along the way it flies
  vP=c+b*position.x*q+a*position.y*(q+length(m)*.012);vQ=position.xy;vT=t;vA=min(1.,r*r/(q*q)*1.6)*smoothstep(0.,.08,t)*smoothstep(1.,.75,t)*step(uPour,iD.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const DROPFS = C => C + `varying vec2 vQ;varying vec3 vP;varying float vA,vT;uniform float uClip;void main(){float r=dot(vQ,vQ);if(r>1.||vA<.01||vP.y<uClip||vP.y<-2.62)discard;
#if WORLD==3
  if(spread(vP)<.5)discard;gl_FragColor=vec4(airP(ember(mix(1.02,.62,vT)-.22*r),vP),vA*smoothstep(1.,.7,r));      // a clot of lava: yellow when it is torn off, red before it lands
#elif WORLD==4
  if(spread(vP)<.5)discard;gl_FragColor=vec4(airP(vec3(.45,.52,.70)+neon(vP,vec3(0.,0.,1.))*.5,vP),vA*(1.-r)*.8);
#else
  float b=pow(max(dot(normalize(vP-uCam),uSun),0.),3.);gl_FragColor=vec4(air(vec3(.62,.68,.78)+vec3(1.3,.85,.45)*b,vP),vA*(1.-r)*.85);
#endif
}`;
export const VS = `attribute vec4 aK,aW;varying vec4 vF,vW;varying vec3 vP;void main(){vF=aK;vW=aW;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
// uPour: how far down the water has come yet, for a fall you have just cut open
export const FS = C => C + `varying vec4 vF,vW;varying vec3 vP;uniform float uClip,uPour;void main(){
  if(vP.y<uClip||vP.y<-2.62||vP.y<uPour+.9*vn(vec2(vW.x*3.,uTime*2.)))discard;float a=abs(vF.x),hit=vF.w,cl=vW.w,sd=mod(floor(vW.z+.5),100.)*13.7,l=length(vP-uCam),far_=smoothstep(12.,75.,l),t=(vF.y-uTime)*1.55,x=vW.x+(vn(vec2(t*.8,sd))-.5)*.22;
  // laid out in falling time, so it stretches by itself as it speeds up. n1 to n4: bunches, ropes, threads, drops
  float n1=vn(vec2(x*1.25+sd,t*1.3)),n2=vn(vec2(x*3.7+sd,t*2.6)),n3=vn(vec2(x*10.+sd,t*5.)),n4=vn(vec2(x*27.+sd,t*11.));
  vec3 V=normalize(vP-uCam);float back=pow(max(dot(V,uSun),0.),2.),al,lum;
  if(vW.z>99.){                                           // spray
    float e=1.-smoothstep(.15,1.,a+(n1-.5)*.5);al=e*(.05+.30*hit+.16*smoothstep(2.,14.,vW.y))*smoothstep(.25,.75,n1*.6+n2*.4)*smoothstep(0.,1.5,vW.y);al+=e*smoothstep(.80,.93,n4*.6+n3*.4)*.30*(1.-far_);lum=.85;
  }else{
    float e=1.-smoothstep(.62,1.06,a+(n2-.5)*.55+(n3-.5)*.25),d=n1*.30+n2*.34+mix(n3,.5,far_*.5)*.23+mix(n4,.5,far_)*.13,nr=smoothstep(60.,14.,l),rope=smoothstep(mix(.33,.38,nr),mix(.66,.58,nr),d+.10*hit);
    float thick=vF.z*mix(1.,.62,a*a);al=e*clamp(thick*(.16+.86*rope)+.38*hit*n2,0.,1.)*smoothstep(0.,.35,vW.y);
    float relief=vn(vec2(x*3.7+sd,t*2.6+.35))-n2;                          // each bunch is bright on top and dark below
    lum=.44+.46*rope+.34*relief+(n4-.5)*.22*(1.-far_)+.30*hit*(.4+n3*.8)-.10*cl;
  }
  vec3 c=vec3(.50,.57,.68)*lum+vec3(.62,.40,.22)*back*(.25+.95*(1.-al))*lum;al*=1.-.55*smoothstep(-1.2,-2.6,vP.y);
  gl_FragColor=vec4(air(c,vP),clamp(al,0.,.95));}`;
// the same water at night, lit by the neon beside it and the moon behind it
export const NEON = C => FS(C).replace('if(vP.y<uClip', 'if(spread(vP)<.5||vP.y<uClip').replace(/vec3 c=vec3\(\.50.*?\*lum;/, `vec3 k=vec3(0.),ml=normalize(mix(uSun,BIG,uDark));float yy=level(vP),ii=floor(yy);for(int j=-1;j<2;j++){float z=(yy-ii-.5-float(j))*GAP;k+=tube(ii+float(j))*step(.52,hash(vec2(ii+float(j),3.)))/(.30+z*z*1.3);}
  vec3 c=lum*(vec3(.25,.30,.42)+k*.75+neon(vP,vec3(0.,0.,1.))*.30+vec3(.42,.46,.56)*pow(max(dot(V,ml),0.),2.)*(.3+.9*(1.-al)));`);
// the same sheet as lava. It is laid out in the time it takes to run down, so it piles up in folds where it creeps over a ledge and is drawn out into strands where it falls free.
// How hot a spot is decides its colour (ember in looks.js): the skin cools in a moment, so it is only bright where it has just been torn open, and the edges, which hardly move, are nearly rock
export const LAVA = C => C + `varying vec4 vF,vW;varying vec3 vP;uniform float uClip,uPour;void main(){
  if(vP.y<uClip||vP.y<-2.62||vW.z>99.||spread(vP)<.5)discard;float a=abs(vF.x),sd=floor(vW.z+.5)*13.7,l=length(vP-uCam),nr=smoothstep(80.,20.,l),ks=uPour<-90.?1.:3.,x=vW.x,cl=vW.w,run=(vF.y-uTime)*ks,wr=vn(vec2(run*.45,x*1.3+sd))-.5,toe=vP.y-uPour-.35*sin(x*2.+1.)-.5*vn(vec2(x*2.4,sd));if(toe<0.)discard;
  float n1=vn(vec2(x*1.4+wr*.7+sd,run*.34)),n2=vn(vec2(x*4.2+wr+sd,run*.80)),n3=vn(vec2(x*11.+wr*2.+sd,run*1.9)),st=vn(vec2(vP.y*1.3+sd,vF.x>0.?3.:8.)),e=a+(st-.5)*.36+(vn(vec2(vP.y*4.,vF.x>0.?5.:1.))-.5)*.12+(n1-.5)*.12;if(e>.84)discard;
  float side=smoothstep(.56,.72,e),old=smoothstep(0.,16.,vW.y),fil=n1*.34+n2*.38+n3*.28;                       // side: the cooled rim it has built for itself
  float raft=smoothstep(.50-.035*(ks-1.),.61-.030*(ks-1.),n1*.55+n2*.45+.07*cl-.12*(1.-cl)-.16*vF.w+.05*old),fold=abs(sin(vW.y*7.+3.*vn(vec2(x*1.4,run*1.3))-uTime*1.1+a*a*4.))*cl*cl*nr;
  float T=.76-.03*(ks-1.)+(.62+.14*(ks-1.))*(fil-.5)+.13*(1.-cl)+.13*vF.w-.14*old-.10*fold+.22*smoothstep(1.1,.1,toe)-.16*smoothstep(.3,.6,e),crack=smoothstep(.055,.0,abs(vn(vP.xy*vec2(2.6,1.9)+sd)-.5)+.05*n3);
  T=mix(T,.20+.24*n3+.20*(1.-raft*.6)*smoothstep(.62,.47,n2),raft*.88);T=mix(T,.16+.46*crack*(1.-smoothstep(.70,.84,e)),side);
  float hx=vn(vec2(x*4.2+.22+wr+sd,run*.80))-n2,hy=vn(vec2(x*4.2+wr+sd,run*.80+.22))-n2;vec3 N=normalize(vec3(-hx*2.8+vF.x*.7,-hy*2.4+.25*fold,1.));float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.3,uSun.z))),skin=max(raft,side);
  vec3 c=vec3(.050,.041,.040)*(.4+1.2*n3)*(vec3(1.,.55,.42)+vec3(2.4,1.0,.42)*fw*fw)*skin+ember(T*mix(1.,.95+.05*sin(uTime*2.+x*3.),nr));
  gl_FragColor=vec4(airP(c+front(spread(vP),vP),vP),smoothstep(.84,.78,e)*smoothstep(0.,.12,toe));}`;
