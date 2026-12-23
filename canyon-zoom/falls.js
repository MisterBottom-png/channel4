// The waterfalls. Each is one unbroken sheet laid over the real rock: it clings where the stone comes forward, falls free below an edge,
// parts around bumps and turns white where it lands. A second, thinner sheet in front of it is the spray.
import * as THREE from 'three';
const WATER = -2.6, STEP = .2, HALF = 11, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, mix = (a, b, t) => a + (b - a) * t;
const rnd = i => { const x = Math.sin(i * 127.1 + 8.3) * 43758.5453; return x - Math.floor(x); }, wob = (x, s) => Math.sin(x * 1.1 + s) * .5 + Math.sin(x * 2.7 + s * 2.3) * .3 + Math.sin(x * 5.9 + s * 1.7) * .2;

// how far forward the rock comes, for every spot on the front of the cliff around x: solids are { geometry, position, scale }
function front(solids, x0, top, near = 1e4) {
  const W = Math.round(HALF * 2 / STEP) + 1, H = Math.ceil((top - WATER + 1) / STEP) + 1, Z = new Float32Array(W * H).fill(-1e4), X0 = x0 - HALF, Y0 = WATER - .4;
  for (const { geometry: g, position: o, scale: k } of solids) {
    const P = g.attributes.aP, I = g.index.array, n = Math.min(I.length, g.drawRange.count), v = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { v[i * 3] = (P.getX(i) * k.x + o.x - X0) / STEP; v[i * 3 + 1] = (P.getY(i) * k.y + o.y - Y0) / STEP; v[i * 3 + 2] = P.getZ(i) * k.z + o.z; }
    for (let i = 0; i < n; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ax = v[a], ay = v[a + 1], bx = v[b], by = v[b + 1], cx = v[c], cy = v[c + 1]; if (v[a + 2] > -190 || v[a + 2] < -232) continue;
      const l = Math.max(0, Math.ceil(Math.min(ax, bx, cx))), r = Math.min(W - 1, Math.floor(Math.max(ax, bx, cx))); if (l > r) continue; const d = Math.max(0, Math.ceil(Math.min(ay, by, cy))), u = Math.min(H - 1, Math.floor(Math.max(ay, by, cy)));
      const D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-9) continue;
      for (let y = d; y <= u; y++) for (let x = l; x <= r; x++) { const p = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / D, q = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / D; if (p < 0 || q < 0 || p + q > 1) continue; const z = v[a + 2] + p * (v[b + 2] - v[a + 2]) + q * (v[c + 2] - v[a + 2]), j = y * W + x; if (z > Z[j] && z < near) Z[j] = z; }
    }
  }
  return (x, y) => { const p = Math.min(W - 1.001, Math.max(0, (x - X0) / STEP)), q = Math.min(H - 1.001, Math.max(0, (y - Y0) / STEP)), i = p | 0, j = q | 0, f = p - i, g = q - j, k = j * W + i, z = [Z[k], Z[k + 1], Z[k + W], Z[k + W + 1]], m = Math.max(...z); for (let e = 0; e < 4; e++) if (z[e] < m - 6) z[e] = m; return mix(mix(z[0], z[1], f), mix(z[2], z[3], f), g); };
}
export function drape(falls, solids, near) {                       // near: rock closer than this is not drawn in this round, so nothing may run over it
  const p = [], k = [], w = [], ix = [], mist = [], feet = [], EYE = 138, N = 30;                    // EYE: from here on the river a fall should look upright
  falls.forEach((F, f) => {
    const top = F.y[0] + .25, rock = front(solids, F.x * .92, top, near), M = Math.round((top - WATER + .25) / STEP), x0 = F.x, far0 = -rock(x0, top - .8) - EYE;
    const soft = (x, y) => { let s = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) s += rock(x + i * .35, y + j * .4); return s / 15; };
    let x = x0, vx = 0, v = 2.2, tau = 0, len = 0, z = null, hot = new Float32Array(N + 1); const rows = [];
    for (let r = 0; r <= M; r++) {
      const y = top - r * STEP, d = r * STEP, want = x0 * (-soft(x, y) - EYE) / far0, gully = soft(x + .7, y) - soft(x - .7, y); vx = mix(vx, Math.max(-.5, Math.min(.5, -gully * .22 + (want - x) * .55)), .22); x += vx * STEP * 1.4;
      const half = F.w * mix(.62, 1, sm(.2, 3.5, d)) * (1 + .30 * wob(y * .55, f * 3 + 1)) * mix(1, 1.45, sm(0, top - WATER, d)), at = i => x + (i / N * 2 - 1) * half * (1.25 + .10 * wob(y * .8, f + (i < N / 2 ? 2 : 5))) , R = [], mean = soft(x, y);
      for (let i = 0; i <= N; i++) { const e = Math.max(.12, half * 1.3 / N); let m = -1e4; for (const q of [-e, 0, e]) for (const t of [-.2, 0, .2]) m = Math.max(m, rock(at(i) + q, y + t)); R.push(m + .14); } const S = R.map((q, i) => Math.max(q, (R[Math.max(0, i - 1)] + 2 * q + R[Math.min(N, i + 1)]) / 4));
      const old = z; z = S.map((q, i) => old ? Math.max(q, Math.min(old[i] + .012, q + 2.2)) : q); for (let e = 0; e < 2; e++) z = z.map((q, i) => Math.max(S[i], (z[Math.max(0, i - 1)] + 2 * q + z[Math.min(N, i + 1)]) / 4));
      let touch = 0; const hit = z.map((q, i) => { const on = 1 - sm(.05, .5, q - S[i]), rise = old ? q - old[i] : 0, h = on * sm(.10, .42, rise); touch += on / (N + 1); hot[i] = Math.max(h, hot[i] * .86); return hot[i]; });
      v = Math.min(11, Math.max(2.4, Math.sqrt(v * v + 2 * 9.8 * STEP * (1 - .93 * touch)) * (1 - .10 * hit.reduce((a, b) => a + b) / (N + 1)))); tau += STEP / v; len += STEP;
      rows.push({ x, y, half, z: z.slice() }); for (let i = 0; i <= N; i++) { const a = i / N * 2 - 1, bump = z[i] - mean; p.push(at(i), y, z[i]); k.push(a * 1.25, tau, 1 - .85 * sm(.25, 1.1, bump), hit[i]); w.push(at(i) - x, len, f, 1 - sm(.05, .8, z[i] - S[i])); }
      if (r % 5 === 2 && d > 1.5) { const m = Math.max(...hit); if (m > .55 && rnd(r + f * 50) < .75) { const i = hit.indexOf(m); mist.push(at(i), y + .1, z[i] + .35, 1 + rnd(r * 3 + f) * .999); } }
    }
    const first = p.length / 3 - (M + 1) * (N + 1); for (let r = 0; r < M; r++) for (let i = 0; i < N; i++) { const a = first + r * (N + 1) + i, b = a + N + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    // the spray: a wider, looser sheet a little in front
    const s0 = p.length / 3, NS = 10; rows.forEach((q, r) => { const d = r * STEP, o = first + r * (N + 1); for (let i = 0; i <= NS; i++) { const a = i / NS * 2 - 1, c = o + Math.round((a * .5 + .5) * N), g = .15 + .55 * sm(0, 9, d); p.push(q.x + a * q.half * (1.5 + .5 * sm(0, 12, d)), q.y, q.z[Math.round((a * .5 + .5) * N)] + g); k.push(a, k[c * 4 + 1], 1, k[c * 4 + 3]); w.push(a * q.half * 1.7, w[c * 4 + 1], f + 100, 0); } });
    for (let r = 0; r < M; r++) for (let i = 0; i < NS; i++) { const a = s0 + r * (NS + 1) + i, b = a + NS + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    const e = rows[M], ze = Math.max(...e.z); feet.push([e.x, ze + .2, Math.max(.8, e.half), e.x - x0]); for (let j = 0; j < 10; j++) mist.push(e.x + (rnd(f * 40 + j) - .5) * e.half * 2.6, WATER + .15, ze + .3 + rnd(f * 9 + j) * .8, (j + rnd(f + j)) / 10 * .999);
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 4)); g.setIndex(ix); return { g, mist, feet };
}
// The same falls, frozen: ice that grew down over the real rock in columns, hangs in curtains below every edge and breaks off there. Spare numbers: how deep in a fold, how far down, across, down.
// ends: where a curtain stops, so that icicles can hang from it: x, y, z, how much room there is below
export function freeze(falls, solids, NU = 84, DY = .17) {
  const p = [], k = [], ix = [], ends = [], EYE = 138, wave = (x, q) => { let a = 0; for (let i = 0; i < 3; i++) a += Math.sin(x * (1.7 + i * 1.3) + q * (2.1 + i) + 1.3 * Math.sin(x * (.6 + i * .4) + q)) / (i + 1); return a / 1.83; };
  falls.forEach((F, f) => {
    const top = F.y[0] + .25, rock = front(solids, F.x * .92, top), M = Math.round((top - WATER + .3) / DY), x0 = F.x, far0 = -rock(x0, top - .8) - EYE, soft = (x, y) => { let q = 0; for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) q += rock(x + i * .35, y + j * .4); return q / 15; }, first = p.length / 3;
    let x = x0, vx = 0, z = null; const hang = new Float32Array(NU + 1), lim = Array.from({ length: NU + 1 }, () => 0);
    for (let j = 0; j <= M; j++) {
      const y = top - j * DY, d = j * DY, want = x0 * (-soft(x, y) - EYE) / far0, gully = soft(x + .7, y) - soft(x - .7, y); vx = mix(vx, Math.max(-.5, Math.min(.5, -gully * .22 + (want - x) * .55)), .18); x += vx * DY * 1.4;
      const wide = F.w * (.30 + .75 * sm(0, 6, d) + .030 * d) * (1 + .12 * wave(y * .5, f * 3)), foot = .8 * sm(2.2, -2.6, y) * F.w, X = i => { const a = i / NU * 2 - 1; return x + a * (wide + foot) * (1 + .16 * wave(y * .9, a > 0 ? f + 3 : f + 8)); }, R = []; for (let i = 0; i <= NU; i++) { let m = -1e4; for (const e of [-.14, 0, .14]) m = Math.max(m, rock(X(i) + e, y), rock(X(i) + e, y + .2)); R.push(m); } const mid = Math.max(...R.filter((q, i) => Math.abs(i / NU - .5) < .2)), base = mid > -900 ? mid : z ? z[NU >> 1] : -190; for (let i = 0; i <= NU; i++) R[i] = Math.max(R[i], base - 2.2);
      const S = R.map((q, i) => (R[Math.max(0, i - 1)] + 2 * q + R[Math.min(NU, i + 1)]) / 4), old = z; z = S.map((q, i) => { let v = old ? Math.max(q, old[i] - .035) : q; if (v - q > .3) { if (!hang[i]) lim[i] = .5 + 3.2 * rnd(Math.round(X(i) * 3) + f * 31) ** 1.5 + .5 * wave(X(i) * 1.9, f); hang[i] += DY; if (hang[i] > lim[i] && y > -1.2) { if (i % 3 === 0 && Math.abs(i / NU * 2 - 1) < .92) ends.push([X(i), y + .25, v - .05, y - WATER]); v = q; hang[i] = 0; } } else hang[i] = 0; return v; });
      for (let i = 0; i <= NU; i++) { const a = i / NU * 2 - 1, u = X(i) - x + x0, lean = .35 * wave(y * .35, f + 2), pipe = Math.abs(Math.sin(u * 2.1 + lean + 1.4 * wave(u, f))) ** .6, fine = Math.abs(Math.sin(u * 6.7 + lean * 2 + 2.2 * wave(u * 2, f + 3) + .5 * wave(y * .8, i * .02))) ** .7, lump = wave(u * 1.1, y * .75 + f), edge = Math.sqrt(Math.max(0, 1 - Math.abs(a) ** 2.6));
        const th = (.16 + .36 * pipe + .13 * fine + .20 * lump + .10 * wave(u * 2.6, y * 1.9)) * (.75 + .25 * F.w) * sm(0, 1.6, d) + foot * .28 * (.7 + .3 * lump); p.push(X(i), y, z[i] + Math.max(.02, th) * edge - .55 * (1 - edge) + .06); k.push(1 - (.62 * pipe + .30 * fine), d / (top - WATER), u, y); }
    }
    for (let j = 0; j < M; j++) for (let i = 0; i < NU; i++) { const a = first + j * (NU + 1) + i, b = a + NU + 1; ix.push(a, b, a + 1, a + 1, b, b + 1); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals(); return { g, ends };
}
export const VS = `attribute vec4 aK,aW;varying vec4 vF,vW;varying vec3 vP;void main(){vF=aK;vW=aW;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
export const FS = C => C + `varying vec4 vF,vW;varying vec3 vP;uniform float uClip;void main(){
  if(vP.y<uClip||vP.y<-2.62)discard;float a=abs(vF.x),hit=vF.w,cl=vW.w,sd=mod(vW.z,100.)*13.7,l=length(vP-uCam),far_=smoothstep(12.,75.,l),t=(vF.y-uTime)*1.55,x=vW.x+(vn(vec2(t*.8,sd))-.5)*.22;
  // laid out in falling time, so it stretches by itself as it speeds up. n1 to n4: bunches, ropes, threads, drops
  float n1=vn(vec2(x*1.25+sd,t*1.3)),n2=vn(vec2(x*3.7+sd,t*2.6)),n3=vn(vec2(x*10.+sd,t*5.)),n4=vn(vec2(x*27.+sd,t*11.));
  vec3 V=normalize(vP-uCam);float back=pow(max(dot(V,uSun),0.),2.),al,lum;
  if(vW.z>99.){                                           // spray
    float e=1.-smoothstep(.15,1.,a+(n1-.5)*.5);al=e*(.05+.30*hit+.16*smoothstep(2.,14.,vW.y))*smoothstep(.25,.75,n1*.6+n2*.4)*smoothstep(0.,1.5,vW.y);al+=e*smoothstep(.80,.93,n4*.6+n3*.4)*.30*(1.-far_);lum=.85;
  }else{
    float e=1.-smoothstep(.62,1.06,a+(n2-.5)*.55+(n3-.5)*.25),d=n1*.30+n2*.34+mix(n3,.5,far_*.5)*.23+mix(n4,.5,far_)*.13,rope=smoothstep(.33,.66,d+.10*hit);
    float thick=vF.z*mix(1.,.62,a*a);al=e*clamp(thick*(.16+.86*rope)+.38*hit*n2,0.,1.)*smoothstep(0.,.35,vW.y);
    float relief=vn(vec2(x*3.7+sd,t*2.6+.35))-n2;                          // each bunch is bright on top and dark below
    lum=.44+.46*rope+.34*relief+(n4-.5)*.22*(1.-far_)+.30*hit*(.4+n3*.8)-.10*cl;
  }
  vec3 c=vec3(.50,.57,.68)*lum+vec3(.62,.40,.22)*back*(.25+.95*(1.-al))*lum;al*=1.-.55*smoothstep(-1.2,-2.6,vP.y);
  gl_FragColor=vec4(air(c,vP),clamp(al,0.,.95));}`;
// the same water at night, lit by the neon beside it and the moon behind it
export const NEON = C => FS(C).replace('if(vP.y<uClip||vP.y<-2.62)discard;', 'if(vP.y<uClip||vP.y<-2.62||spread(vP)<.5)discard;').replace(/vec3 c=vec3\(\.50.*?\*lum;/, `vec3 k=vec3(0.),ml=normalize(mix(uSun,BIG,uDark));float yy=level(vP),ii=floor(yy);for(int j=-1;j<2;j++){float z=(yy-ii-.5-float(j))*GAP;k+=tube(ii+float(j))*step(.52,hash(vec2(ii+float(j),3.)))/(.30+z*z*1.3);}
  vec3 c=lum*(vec3(.25,.30,.42)+k*.75+neon(vP,vec3(0.,0.,1.))*.30+vec3(.42,.46,.56)*pow(max(dot(V,ml),0.),2.)*(.3+.9*(1.-al)));`);
// the same sheet as lava: thick and slow, with a dark skin that tears where it runs fast
export const LAVA = C => C + `varying vec4 vF,vW;varying vec3 vP;uniform float uClip;void main(){
  if(vP.y<uClip||vP.y<-2.62||vW.z>99.||spread(vP)<.5)discard;float a=abs(vF.x),sd=vW.z*13.7,l=length(vP-uCam),nr=smoothstep(90.,25.,l),x=vW.x,run=vW.y*.42-uTime*mix(.30,.12,a*a),wr=(vn(vec2(run*1.1,x*1.3+sd))-.5);
  float n1=vn(vec2(x*1.3+wr*.6+sd,run*.8)),n2=vn(vec2(x*3.4+wr+sd,run*2.1)),n3=vn(vec2(x*8.+sd,run*5.)),e=a+(n1-.5)*.42+(n2-.5)*.24+(n3-.5)*.10;if(e>.80)discard;
  float hx=vn(vec2(x*3.4+.22+wr+sd,run*2.1))-n2,hy=vn(vec2(x*3.4+wr+sd,run*2.1+.22))-n2;                       // ropes of half cooled skin
  float skin=n1*.35+n2*.40+n3*.25,crust=smoothstep(.36,.56,skin+.36*smoothstep(.20,.80,e)-.14*vF.w-.10*smoothstep(4.,.0,vW.y)),seam=1.-smoothstep(.0,.07,abs(n2-.52)+.05*n3);
  vec3 N=normalize(vec3(-hx*2.6,-hy*2.6,1.));float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.3,uSun.z)));
  float h=clamp((1.-crust)*(.40+.45*(1.-a)+.35*vF.w)*(.45+1.1*n3)+seam*crust*.55*(1.-smoothstep(.6,.8,e)),0.,1.25);
  vec3 c=vec3(.045,.036,.034)*(.4+1.2*n3)*(vec3(1.,.5,.35)+vec3(2.6,1.0,.4)*fw*fw)*crust+vec3(.55,.045,.004)*(.35+.65*(1.-crust))+mix(vec3(1.7,.115,.004),vec3(4.6,1.35,.19),smoothstep(.40,1.15,h))*h;
  gl_FragColor=vec4(airP(c*(.94+.06*sin(uTime*1.7+vW.y))+front(spread(vP),vP),vP),smoothstep(.80,.74,e));}`;
