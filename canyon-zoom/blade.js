// The knife during the ride. Wherever you draw, it cuts what is there: a groove in stone, cracks in ice, glowing dust in the sea,
// a hot seam in lava rock, and in the round of light a line that stays in the air.
// Every round but the last also has one big thing to cut open: a cliff with water behind it, the ice over a whale, a giant clam, a rock full of lava.
import * as THREE from 'three';

const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); }, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const TAU = Math.PI * 2, WIDE = [.017, .040, .025, .024, .0085], MOST = 1600, BITS = 220, WATER = -2.6, FAR = 60;      // WIDE: how wide a cut looks, for each metre it is away
const VIEW = `vec3 vr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),vu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);`;

// aS: across the cut (-1 to 1), how far along it, when it was cut, a number of its own
const cutVS = `attribute vec4 aS;varying vec4 vS;varying vec3 vP;void main(){vS=aS;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const cutFS = `uniform float uClip,uSeam;varying vec4 vS;varying vec3 vP;
void main(){if(vP.y<uClip)discard;float e=vS.x,d=vS.y,t=max(uTime-vS.z,0.),id=vS.w,l=length(vP-uCam);vec4 o=vec4(0.);
  if(uSeam>=0.){                                          // the place that waits to be cut: a crack with light in it, and a spark that runs along it to show the way
    float w=e+(vn(vec2(d*4.+id,3.))-.5)*.8+(vn(vec2(d*15.,id))-.5)*.35,run=exp(-pow((fract(uTime*.35-d*.22)-.5)*5.,2.)),c=exp(-w*w*60.),g=exp(-w*w*5.)*(1.-abs(e));float done=vS.z;vec3 k=
#if WORLD==1
    vec3(.55,1.05,1.25);
#elif WORLD==2
    vec3(.45,1.25,1.05);
#elif WORLD==3
    vec3(1.9,.55,.07);
#else
    vec3(1.5,1.0,.42);
#endif
    float a=(.45+.25*sin(uTime*2.4)+1.6*run+2.6*done)*uSeam;o=vec4(k*(c*2.6+g*.95)*a,0.);
#if WORLD==1
    float al=uSeam*(smoothstep(1.,.45,abs(e))*.86);gl_FragColor=vec4(airless(vec3(.004,.05,.10)*al+k*exp(-w*w*22.)*2.6*a,l),al);return;          // on bright ice only a dark edge makes it stand out
#endif
    gl_FragColor=vec4(airless(o.rgb,l),0.);return;}
#if WORLD==0
  float r=abs(e)+(vn(vec2(d*9.+id,e*2.))-.5)*.55+(vn(vec2(d*31.,id))-.5)*.25;if(r>.72)discard;                    // a groove with a lit side and a dark side, cut in short strokes
  float ch=vn(vec2(d*14.+e*1.5,id))*.6+vn(vec2(d*50.,e*6.+id))*.4,lit=smoothstep(.18,.34,e+(ch-.5)*.5);vec3 c=mix(vec3(.016,.006,.003)*(.6+.8*ch),vec3(.50,.20,.070)*(.35+1.1*ch),lit)*mix(1.,.30,uDusk);o=vec4(c+vec3(1.5,.5,.10)*exp(-t*3.5)*(1.-r),smoothstep(.72,.55,r));
  gl_FragColor=vec4(air(o.rgb,vP),o.a);
#elif WORLD==1
  float w=e+(vn(vec2(d*4.+id,1.))-.5)*.7+(vn(vec2(d*15.,id))-.5)*.26,c=exp(-w*w*420.),k=floor(d*3.4),f=fract(d*3.4),s=hash(vec2(k,id))>.5?1.:-1.,rch=.35+.6*hash(vec2(k+3.,id)),b=e*s;                     // one main crack with side cracks, and frost around it
  float x=abs(f-.15-.62*b-(vn(vec2(b*7.,k))-.5)*.25);c+=(1.-smoothstep(.02,.07,x))*step(0.,b)*smoothstep(rch,rch*.6,b)*.75;float fr=exp(-abs(w)*5.)*(.25+.5*vn(vP.xz*22.+vP.y*17.))*(1.-abs(e));
  gl_FragColor=vec4(airless(vec3(.72,.95,1.08)*(c*1.2+fr*.45)*(.75+2.4*exp(-t*1.8)),l),clamp(c+fr*.5,0.,1.)*.95);
#elif WORLD==2
  vec2 q=vec2(d*13.,e*2.6+id),i=floor(q),f=fract(q)-.5;float h=hash(i),n=length(f-(vec2(hash(i+3.),hash(i+7.))-.5)*.6),tw=.55+.45*sin(uTime*(1.2+2.*h)+h*40.),k=(1.-abs(e)*abs(e))*step(.35,h);                       // tiny sea life that lights up where you touch it
  float core=exp(-pow(e+(vn(vec2(d*6.,id))-.5)*.8,2.)*9.),a=mix(.22,1.,exp(-t*.22));gl_FragColor=vec4(airless((vec3(.12,1.5,1.25)*smoothstep(.30,.04,n)*k*tw*1.5+vec3(.01,.22,.25)*core*(.55+1.5*exp(-t*1.6)))*a,l),0.);
#elif WORLD==3
  float w=abs(e+(vn(vec2(d*3.+id,2.))-.5)*.55+(vn(vec2(d*13.,id))-.5)*.16),hot=mix(.30,1.,exp(-t*.16)),c=smoothstep(.42*hot+.04,.0,w),sk=vn(vec2(d*18.-uTime*.25,e*5.+id));                                              // a hot seam that slowly gets its dark skin back
  float a=smoothstep(.95,.62,w);if(a<.01)discard;vec3 k=mix(vec3(1.7,.13,.008),vec3(6.5,2.6,.45),c*c*hot)*c*(.55+.75*sk);gl_FragColor=vec4(airless(vec3(.020,.012,.011)+k+vec3(.8,.12,.01)*exp(-w*4.)*hot*.45,l),a*.9);
#else
  float a=abs(e),c=exp(-a*a*46.),g=pow(max(1.-a,0.),2.2);vec3 k=tube(mod(id,8.));gl_FragColor=vec4((k*(g*.75+c*2.8)+vec3(1.25)*exp(-a*a*150.)*1.5)*(.86+.14*sin(uTime*3.-d*2.6))*(1.+1.6*exp(-t*2.))*smoothstep(.35,1.6,l),0.);
#endif
}`;
// what flies off: chips of stone, splinters of ice, bubbles, embers, sparks. aA: where from, and when. aV: how fast, and a number of its own
const bitVS = `attribute vec4 aA,aV;varying vec2 vQ;varying vec2 vI;varying vec3 vP;void main(){float t=uTime-aA.w,h=aV.w,life=.9+1.1*h;vec3 v=aV.xyz,c=aA.xyz;
#if WORLD==2
  life*=2.2;c+=v*(1.-exp(-t*2.5))*.4+vec3(sin(t*4.+h*30.)*.05,.75*t+.12*t*t,cos(t*3.+h*20.)*.05);float s=(.018+.05*h*h)*min(1.,t*6.);
#elif WORLD==4
  c+=v*(1.-exp(-t*2.))*.35;float s=.05*(1.-t/life);
#else
  c+=v*t-vec3(0.,${'4.9'}*t*t,0.);float s=(.022+.07*h*h);
#endif
  if(t<0.||t>life){gl_Position=vec4(2.,2.,2.,1.);return;}${VIEW}float a=(h*40.+t*(6.+9.*h)),k=.35+.65*abs(cos(a*1.3));vec2 q=position.xy*vec2(1.,k);q=vec2(q.x*cos(a)-q.y*sin(a),q.x*sin(a)+q.y*cos(a));
#if WORLD==2||WORLD==4
  q=position.xy;
#endif
  s*=clamp(length(c-cameraPosition)/5.,.5,3.);vP=c+(vr*q.x+vu*q.y)*s;vQ=position.xy;vI=vec2(t/life,h);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const bitFS = `uniform float uClip;varying vec2 vQ,vI;varying vec3 vP;void main(){if(vP.y<max(uClip,-2.7)&&uClip>-50.)discard;float t=vI.x,h=vI.y,r=length(vQ);vec2 a=abs(vQ);
#if WORLD==0
  if(a.x+a.y*.6>.95+.2*sin(vQ.y*9.+h*40.))discard;gl_FragColor=vec4(air(mix(vec3(.30,.10,.035),vec3(.95,.46,.18),step(0.,vQ.x*.6+vQ.y+h-.5))*(.6+.6*h)*mix(1.,.3,uDusk),vP),smoothstep(1.,.8,t));
#elif WORLD==1
  if(a.x*1.5+a.y>1.)discard;gl_FragColor=vec4(airless(mix(vec3(.18,.52,.70),vec3(1.1,1.25,1.3),step(0.,vQ.x+vQ.y*.4)*.8+.2*h),length(vP-uCam)),smoothstep(1.,.7,t)*.92);
#elif WORLD==2
  if(r>1.)discard;gl_FragColor=vec4(vec3(.45,.95,1.)*(smoothstep(.62,.95,r)*.7+smoothstep(.35,.0,length(vQ-vec2(-.35,.4)))*1.2)*smoothstep(1.,.8,t)*.7,0.);
#elif WORLD==3
  if(r>1.)discard;gl_FragColor=vec4(mix(vec3(6.,2.6,.5),vec3(1.8,.16,.01),t)*(exp(-r*r*7.)+.1*(1.-r))*(1.-t),0.);
#else
  if(r>1.)discard;gl_FragColor=vec4(tube(floor(h*8.))*(exp(-r*r*9.)*2.2)*(1.-t),0.);
#endif
}`;
const AIRLESS = `vec3 airless(vec3 c,float l){return c*exp(-l*.012);}\n`;                      // for things that shine by themselves
const holeVS = `varying vec3 vP;varying vec2 vQ;void main(){vQ=position.xz;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`;
const holeFS = `uniform float uOpen,uClip;varying vec3 vP;varying vec2 vQ;void main(){if(vP.y<uClip||uOpen<=0.)discard;float an=atan(vQ.y,vQ.x),r=length(vQ)/(.30+.70*smoothstep(0.,.5,uOpen)),rim=.80+.12*sin(an*3.+1.)+.09*sin(an*7.)+.05*sin(an*13.);if(r>rim+.12)discard;
  vec3 V=normalize(uCam-vP);float w=vn(vQ*5.+uTime*.7)*.6+vn(vQ*14.-uTime*1.1)*.4,F=.04+.55*pow(1.-max(V.y,0.),3.),e=r-rim;vec3 N=normalize(vec3(vn(vQ*vec2(3.,11.)+uTime*.6)-.5,7.,vn(vQ*vec2(4.,14.)+9.-uTime*.5)-.5)),L=mix(uSun,KEY,uDark);
  vec3 c=vec3(.003,.022,.036)+vec3(dot(mood(reflect(-V,N)),vec3(.33)))*vec3(.28,.42,.50)*F*(.10+.22*w);c+=vec3(1.,.8,.55)*mix(1.,.15,uDark)*pow(max(dot(reflect(-V,N),L),0.),260.)*.30;c*=1.-.75*smoothstep(-.34,-.02,e);      // black water, darkest in the shadow of the edge
  vec2 g=vQ*3.1+vec2(sin(uTime*.31),cos(uTime*.23))*.10,b=floor(g);float d1=9.,d2=9.,id=0.;for(int i=0;i<9;i++){vec2 k=b+vec2(i%3-1,i/3-1),q=k+.5+.38*sin(vec2(hash(k),hash(k+7.3))*6.28+uTime*.22);float d=length(g-q);if(d<d1){d2=d1;d1=d;id=hash(k+3.1);}else d2=min(d2,d);}
  float wide=.10+.34*smoothstep(.2,-.5,e)*(.5+id),fl=smoothstep(0.,.05,d2-d1-wide)*step(id,.30+.75*smoothstep(-.62,-.12,e));      // broken pieces, most of them near the edge
  vec3 am=mix(vec3(.40,.52,.62),vec3(.10,.17,.25),uDark),top=am*(.72+.35*vn(vQ*9.+id*40.))*(.75+.4*id);top=mix(top,vec3(.22,.55,.68)*am,.6*smoothstep(.16,.0,d2-d1-wide));c=mix(c,top,fl);
  float ed=smoothstep(-.065,-.045,e+.05*(vn(vQ*9.)-.5)),lip=smoothstep(-.015,.0,e);vec3 side=vec3(.30,.44,.50)*am*(.55+.9*vn(vec2(an*22.,r*9.)));c=mix(c,side,ed);c=mix(c,am*(.85+.6*vn(vQ*16.)),lip);      // the thickness of the ice, then its broken rim
  gl_FragColor=vec4(airP(c,vP),smoothstep(.10,.0,e+.10*(vn(vQ*12.)-.5)));}`;
// the giant clam. aK: from the hinge to the lip, around, inside (1) or outside (0), upper (1) or lower (0) shell
const clamVS = `attribute vec4 aK;varying vec4 vK;varying vec3 vP,vN,vQ;uniform float uGape;uniform vec4 uClam;void main(){vK=aK;vec3 q=position,n=normal;float a=(aK.w>.5?-uGape*.85:uGape*.10),s=sin(a),c=cos(a);q.yz=vec2(q.y*c-q.z*s,q.y*s+q.z*c);n.yz=vec2(n.y*c-n.z*s,n.y*s+n.z*c);vQ=position;q*=uClam.w;float t=.42,st=sin(t),ct=cos(t);q.xz=vec2(q.x*ct+q.z*st,-q.x*st+q.z*ct);n.xz=vec2(n.x*ct+n.z*st,-n.x*st+n.z*ct);vP=uClam.xyz+q;vN=n;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const clamFS = `uniform float uClip,uGape;uniform vec3 uPearl;varying vec4 vK;varying vec3 vP,vN,vQ;void main(){
#if WORLD==2
  vec3 n=normalize(vN),V=normalize(uCam-vP);if(!gl_FrontFacing)n=-n;grain(vP);vec3 w=triW(n);float v=vK.x,a=vK.y;vec3 r;float glow=0.;
  if(vK.z<.5){vec3 t=t3(tM1,vP,.9,w);float g=dot(t,vec3(.33)),b=vn(vec2(v*26.,a*2.))*.6+vn(vec2(v*70.,a*9.))*.4;r=mix(vec3(.62,.56,.46),vec3(.30,.24,.20),smoothstep(.35,.7,b))*(.45+2.2*g);r=mix(r,g*vec3(.75,1.5,.70),smoothstep(.45,.7,vn(vP.xz*4.+vP.y*3.))*.5);n=normalize(n+(t-.3)*.5);}
  else{float m=smoothstep(.42,.62,v)*smoothstep(1.02,.95,v);vec3 mantle=mix(vec3(.03,.10,.55),vec3(.02,.75,.70),vn(vec2(a*5.,v*8.)));vec2 q=vec2(a*17.,v*16.),i=floor(q),f=fract(q)-.5;float dots=smoothstep(.34,.12,length(f-(vec2(hash(i),hash(i+5.))-.5)*.4));mantle=mix(mantle,vec3(.75,1.,.35),dots*.75);r=mix(vec3(.80,.78,.76),mantle*.8,m);glow=m*(.35+.9*dots)*smoothstep(.1,.8,uGape);}
  vec3 c=r*sea(vP,n,.45+.5*n.y,.8)*1.5;vec3 d=uPearl-vP;float k=dot(d,d);c+=r*vec3(.75,1.0,.95)*(.35+.65*max(dot(n,normalize(d)),0.))*2.0*smoothstep(.15,.9,uGape)/(.35+k*1.3);c+=r*glow*vec3(.6,.9,1.);gl_FragColor=vec4(airP(c,vP),1.);
#else
  discard;
#endif
}`;
const pearlVS = `uniform vec3 uPearl;varying vec2 vQ;varying vec3 vP;void main(){${VIEW}vQ=position.xy;vP=uPearl+(vr*position.x+vu*position.y)*1.9;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const pearlFS = `uniform float uClip,uShine;varying vec2 vQ;varying vec3 vP;void main(){float r=length(vQ);if(r>1.||uShine<=0.)discard;float an=atan(vQ.y,vQ.x),R=.095,b=smoothstep(R,R*.86,r);vec3 n=vec3(vQ/R,sqrt(max(0.,1.-r*r/(R*R))));vec3 k=mix(vec3(.85,1.05,1.1),vec3(1.2,.85,1.0),.5+.5*sin(n.x*3.+n.y*4.+n.z*2.))*(.75+.6*max(dot(n,normalize(vec3(-.4,.7,.5))),0.));
  float ray=.6+.4*vn(vec2(an*5.,uTime*.4));gl_FragColor=vec4((k*b*1.6+vec3(.30,.95,.90)*(exp(-r*13.)*1.6+exp(-r*4.2)*.32*ray)*(1.-r)*(1.-b))*uShine,b*uShine);}`;

function clam() {
  const p = [], k = [], ix = [], NU = 72, NV = 22, S = 1.28;
  for (const up of [1, 0]) for (const inn of [0, 1]) {
    const o = p.length / 3; for (let j = 0; j <= NV; j++) for (let i = 0; i <= NU; i++) {
      const v = j / NV, a = (i / NU * 2 - 1), th = a * S * (1 - .25 * v * v + .25), rib = Math.cos(a * TAU * 2.5), lip = v ** 3, R = v * (1 + .10 * rib * v - .16 * a * a), x = Math.sin(th) * R * 1.05, z = Math.cos(th) * R * .82, h = .50 * Math.sin(Math.PI * Math.min(1, v * .97 + .03)) ** .75 * (1 - .55 * a * a) * (1 + .22 * rib * v), wave = .13 * rib * lip;
      p.push(x, (up ? 1 : -1) * Math.max(0, h - inn * (.05 + .06 * (1 - v))) * 1 + wave, z); k.push(v, a, inn, up);
    }
    for (let j = 0; j < NV; j++) for (let i = 0; i < NU; i++) { const a = o + j * (NU + 1) + i, b = a + 1, c = a + NU + 1, d = c + 1; (up ^ inn) ? ix.push(a, c, b, b, c, d) : ix.push(a, b, c, b, d, c); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(k, 4)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

export function build({ mat, gl, C, U, camera, RT, world, night, worlds, cuts, ways, center, fall, calm, phone, sound, ripple, splash, notes, shift, path, hear }) {
  const u = x => ({ value: x }), all = [0, 1, 2, 3, 4], add = (on, g, m, order) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.userData.on = on; o.layers.mask = 0; world.add(o); return o; };
  const line = (n, o = {}) => { const g = new THREE.BufferGeometry(), ix = [], P = new THREE.BufferAttribute(new Float32Array(n * 12), 3), S = new THREE.BufferAttribute(new Float32Array(n * 16), 4); for (let i = 0; i < n; i++) ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 1, i * 4 + 3, i * 4 + 2); P.setUsage(THREE.DynamicDrawUsage); S.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', P); g.setAttribute('aS', S); g.setIndex(ix); g.setDrawRange(0, 0); return { g, P, S, n, at: 0, used: 0, ...o }; };
  const glowing = { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, solid = { transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 };
  // two kinds of blending: what covers (grooves, cracks, crust) and what only adds light (alpha 0)
  const marks = line(MOST), seams = line(64), uSeam = u(0), FS = C + AIRLESS;
  add([0, 1, 3], marks.g, mat(cutVS, FS + cutFS, { uSeam: u(-1) }, solid), 6); add([2, 4], marks.g, mat(cutVS, FS + cutFS, { uSeam: u(-1) }, glowing), 6);
  add([0, 1, 2, 3], seams.g, mat(cutVS, FS + cutFS, { uSeam }, glowing), 7);
  const bits = (() => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const A = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 4).fill(-99), 4), V = new THREE.InstancedBufferAttribute(new Float32Array(BITS * 4), 4); A.setUsage(THREE.DynamicDrawUsage); V.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aA', A); g.setAttribute('aV', V); g.instanceCount = BITS; return { g, A, V, at: 0 }; })();
  const bitMat = o => mat(C.includes('uTime') ? 'uniform float uTime;' + bitVS : bitVS, FS + bitFS, {}, o); add([0, 1], bits.g, bitMat(solid), 7); add([2, 3, 4], bits.g, bitMat(glowing), 7);
  let which = 0, now = 0, line0 = 0, id = 0, pen = null, queue = [], reading = false, work = 0, shake = 0, drawn = 0, spent = 0, nextNote = 0, down = false, sOf = 0;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3();

  const at = P => { const q = P.clone(); return hear(v => v.copy(q)); }, somewhereFar = () => [-26, 6, -30];      // where a sound comes from
  /* ---- drawing ---- */
  const strokes = [], keep = P => { v4.copy(P).applyMatrix4(camera.matrixWorldInverse); const q = [v4.x / -v4.z, v4.y / -v4.z]; if (!pen || !strokes.length || pen.i < 0) strokes.push([q]); const L = strokes[strokes.length - 1], l = L[L.length - 1]; if (l !== q && Math.hypot(l[0] - q[0], l[1] - q[1]) > .012) L.push(q); };
  const put = (L, i, k, p, b, w, side, d, t, id) => { const q = (i * 4 + k); L.P.setXYZ(q, p.x + b.x * w * side, p.y + b.y * w * side, p.z + b.z * w * side); L.S.setXYZW(q, side, d, t, id); };
  function chips(p, n, k, up = 0) {                      // k: how fast they fly
    for (let i = 0; i < k; i++) { const j = bits.at++ % BITS, a = Math.random() * TAU, r = Math.sqrt(Math.random()) * n * .6; v4.set(Math.cos(a) * r, Math.sin(a) * r * .6 + up, Math.sin(a) * r * .5 + n * .5); bits.A.setXYZW(j, p.x, p.y, p.z, now + Math.random() * .06); bits.V.setXYZW(j, v4.x, v4.y, v4.z, Math.random()); } bits.A.needsUpdate = bits.V.needsUpdate = true; }
  function extend(P, N, dist) {                          // the cut goes on to P. N: which way the surface faces there
    const L = marks, w = WIDE[which] * Math.min(dist, 26) + .012, lift = which === 4 ? 0 : .010 + dist * .0012; P.addScaledVector(N, lift);
    if (!pen || pen.p.distanceTo(P) > (which === 4 ? 9 : .9 + dist * .22)) { pen = { p: P.clone(), n: N.clone(), b: null, d: Math.random() * 9, w, id: which === 4 ? Math.floor(Math.random() * 8) : ++id % 90, i: -1 }; return 0; }
    const step = pen.p.distanceTo(P); if (step < .012 * dist) return 0; v1.subVectors(P, pen.p).divideScalar(step); v2.crossVectors(v1, N).normalize(); if (!isFinite(v2.x)) return 0; if (v2.y < 0 && which === 0) v2.negate();
    const i = L.at % L.n, d1 = pen.d + step, b0 = pen.b ? v3.copy(pen.b).add(v2).normalize() : v3.copy(v2); L.at++; L.used = Math.min(L.n, L.used + 1); if (pen.b && pen.b.dot(v2) < -.2) b0.copy(v2);
    put(L, i, 0, pen.p, b0, pen.w, -1, pen.d, now, pen.id); put(L, i, 1, pen.p, b0, pen.w, 1, pen.d, now, pen.id); put(L, i, 2, P, v2, w, -1, d1, now, pen.id); put(L, i, 3, P, v2, w, 1, d1, now, pen.id);
    if (pen.i >= 0 && pen.b && pen.b.dot(v2) >= -.2) { put(L, pen.i, 2, pen.p, b0, pen.w, -1, pen.d, now, pen.id); put(L, pen.i, 3, pen.p, b0, pen.w, 1, pen.d, now, pen.id); }
    L.P.needsUpdate = L.S.needsUpdate = true; L.g.setDrawRange(0, L.used * 6); pen.i = i; pen.b = v2.clone(); pen.p.copy(P); pen.w = w; pen.d = d1; return step; }
  /* ---- where the pointer touches the world: read from the depth of the picture on the screen ---- */
  const N = 6, probe = new THREE.WebGLRenderTarget(N * 3, 1, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, colorSpace: THREE.NoColorSpace }), spots = Array.from({ length: N }, () => new THREE.Vector4()), got = new Uint8Array(N * 12);
  const probeMat = new THREE.ShaderMaterial({ vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `precision highp float;uniform highp sampler2D tZ;uniform vec4 uSpot[${N}];uniform vec2 uPx;void main(){int x=int(gl_FragCoord.x),i=x/3,j=x-i*3;vec2 p=uSpot[i].xy+uPx*(j==1?vec2(4.,0.):j==2?vec2(0.,4.):vec2(0.));float z=min(textureLod(tZ,clamp(p,.001,.999),0.).r,.99999994);vec3 k=fract(z*vec3(1.,255.,65025.));gl_FragColor=vec4(k-k.yzz*vec3(1./255.,1./255.,0.),1.);}`, uniforms: { tZ: u(null), uSpot: u(spots), uPx: u(new THREE.Vector2()) }, depthTest: false, depthWrite: false });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), probeMat), qScene = new THREE.Scene(); quad.frustumCulled = false; qScene.add(quad);
  const inv = new THREE.Matrix4(), from = new THREE.Vector3();
  const place = (o, x, y, out) => { const z = (got[o * 4] + got[o * 4 + 1] / 255 + got[o * 4 + 2] / 65025) / 255; return out.set(x * 2 - 1, y * 2 - 1, z * 2 - 1).applyMatrix4(inv); };
  async function read(part, w) {
    reading = true; const pw = 1 / RT.main.width, ph = 1 / RT.main.height, keep = gl.getRenderTarget(); probeMat.uniforms.tZ.value = RT.main.depthTexture; probeMat.uniforms.uPx.value.set(pw, ph); part.forEach((q, i) => spots[i].set(q.x, q.y, 0, 0)); inv.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); from.copy(camera.position); const eye = from.clone();
    gl.setRenderTarget(probe); gl.render(qScene, camera); gl.setRenderTarget(keep);
    try { await gl.readRenderTargetPixelsAsync(probe, 0, 0, N * 3, 1, got); } catch { reading = false; return; }
    reading = false; if (w !== which) return;
    part.forEach((q, i) => { const P = place(i * 3, q.x, q.y, new THREE.Vector3()), A = place(i * 3 + 1, q.x + 4 * pw, q.y, v1), B = place(i * 3 + 2, q.x, q.y + 4 * ph, v2), dist = P.distanceTo(eye); if (q.first) pen = null; if (!isFinite(dist) || dist > FAR) { pen = null; return; }
      const n = new THREE.Vector3().crossVectors(A.sub(P), B.sub(P)).normalize(), back = v3.copy(eye).sub(P).normalize(); if (!isFinite(n.x) || n.dot(back) < .12) n.copy(back); reach(P, eye, dist); if (w !== 1 && w !== 2 && P.y < WATER + .12) { pen = null; if (now - spent > .16) { spent = now; ripple(P.x, P.z, .45); } return; }
      const step = extend(P, n, dist); if (step) { work = Math.min(1, work + step / dist * 5); if (Math.random() < .55) chips(P, .7 + dist * .05, w === 2 ? 2 : 1 + (Math.random() < .4), w === 2 ? 0 : 1); if (w === 1 && Math.random() < .05) sound.crack(.25, 1, at(P)); } }); }

  /* ---- the big things ---- */
  const T = [null, null, null, null, null], uGape = u(0), uClam = u(new THREE.Vector4(0, 0, 0, 1)), uPearl = u(new THREE.Vector3()), uPearlN = u(new THREE.Vector3()), uShine = u(0), uHole = u(0), whaleAt = u(new THREE.Matrix4()), things = [], flood = [];
  const wayOf = (w, k, s) => { const a = ways[w][k], f = Math.min(Math.max((s + 10) / 2, 0), a.length - 1.001), i = f | 0; return a[i] + (a[i + 1] - a[i]) * (f - i); };
  for (const w of [0, 3]) {                              // a stream behind the rock
    const F = cuts[w], all = flood[w] = [];                   // the water and the lava themselves are put in here once their rock is there (stream in main.js)
    const rock = y => { const n = F.y.length; let i = 0; while (i < n - 2 && F.y[i + 1] > y) i++; const t = Math.min(1, Math.max(0, (F.y[i] - y) / (F.y[i] - F.y[i + 1]))); return F.s[i] + (F.s[i + 1] - F.s[i]) * t; }, pts = [], top = F.y[0], len = w ? 4.2 : 6.2;
    for (let i = 0; i <= 22; i++) { const y = top - .1 - len * i / 22; pts.push(new THREE.Vector3(F.x + .38 * Math.sin(i * .9) + .25 * Math.sin(i * 2.3), y, -Math.min(rock(y), rock(y - .3), rock(y + .3)) + .22)); }
    T[w] = { pts, n: new THREE.Vector3(0, .1, 1), range: w ? [38, 63] : [62, 89], say: w ? 'cut the glowing crack and let the lava out' : 'cut the glowing crack and let the water out', wide: w ? .30 : .42, open() { shake = 1; for (let i = 0; i < 16; i++) chips(pts[i % 22], 2.6, 5, 1.5); if (w) { sound.roar(.5, w, at(pts[8])); sound.snap(1, w, at(pts[8])); } else { sound.snap(1, w, at(pts[8])); sound.splash(.8, w, at(pts[20])); } }, pour: u(99), move(t) { this.pour.value = t <= 0 ? 99 : Math.max(-50, top - (w ? .5 * t + .42 * t * t : 1.2 * t + 3.1 * t * t)); for (const o of all) o.visible = t > (o.userData.late || 0); if (this.foot) this.foot.w = sm(w ? 2.6 : 1.1, w ? 6 : 2.2, t); if (t > .9 && t < 1.1) ripple(F.x, -F.s[F.s.length - 1], 1); } }; }
  {                                                       // the ice, with a whale under it
    const s0 = 106, x0 = wayOf(1, 'c', s0) - .6, R = 2.9, pts = []; for (let i = 0; i <= 40; i++) { const a = .6 + i / 40 * TAU, r = R * (1 + .07 * Math.sin(a * 3 + 1) + .05 * Math.sin(a * 7)); pts.push(new THREE.Vector3(x0 + Math.cos(a) * r, WATER + .03, -s0 + Math.sin(a) * r)); }
    const disc = new THREE.CircleGeometry(1.08, 72); disc.rotateX(-Math.PI / 2); const hole = add([1], disc, mat(holeVS, C + holeFS, { uOpen: uHole }, { ...solid, polygonOffsetFactor: -3 }), 3); hole.position.set(x0, WATER + .015, -s0); hole.scale.setScalar(R + .1); const [wg, wm] = night.kit.whale(whaleAt), wh = add([1], wg, wm, 0);
    const way = (a, o) => o.set(x0 + 3.2 * a * a * .30, WATER - 3.2 + 7.6 * Math.sin(Math.min(1.25, a) * Math.PI * .86) - (a > 1 ? (a - 1) * 9 : 0), -s0 + 1.4 - 9.5 * a);
    T[1] = { pts, n: new THREE.Vector3(0, 1, 0), range: [78, 97], say: 'cut along the ring and free the whale', wide: .80, trap: [x0, -s0], open() { shake = 1; for (let i = 0; i < 20; i++) chips(pts[i * 2], 2.6, 5, 3.2); sound.splash(1, 1, at(hole.position)); splash(x0, -s0, .22); }, move(t) {
      hole.visible = t > 0; uHole.value = t; const a = (t - .9) / 2.6; wh.visible = t > .9 && a < 1.5; if (!wh.visible) return; way(a, v1); way(a + .04, v2); v3.set(.25 * Math.sin(a * 2.5), 1, 0); whaleAt.value.lookAt(v1, v2, v3).scale(v4.set(.62, .62, .62)).setPosition(v1); if (!this.up && a > .12) { this.up = true; splash(x0, -s0 - 1, .3); for (let i = 0; i < 14; i++) chips(pts[i * 2], 2.2, 4, 3.6); sound.whale(1, 1, hear(v => v.setFromMatrixPosition(whaleAt.value))); } if (!this.dive && a > 1.02) { this.dive = true; way(1.02, v1); splash(v1.x, v1.z, .35); sound.splash(.7, 0, at(v1)); } } }; things.push([1, hole], [1, wh]); }
  {                                                       // the clam
    const s0 = 85.5, x0 = wayOf(2, 'c', s0) + 1.25, y0 = wayOf(2, 'f', s0) + .62, K = 1.75, g = clam(), o = add([2], g, mat(clamVS, C + clamFS, { uGape, uClam, uPearl }, { side: THREE.DoubleSide }), 0), q = add([2], new THREE.PlaneGeometry(2, 2), mat(pearlVS, C + pearlFS, { uPearl, uShine }, glowing), 7), q2 = new THREE.Mesh(q.geometry, mat(pearlVS, C + pearlFS, { uPearl: uPearlN, uShine }, glowing)); q2.frustumCulled = false; q2.renderOrder = 7; q2.userData.on = [2]; q2.layers.mask = 0; night.glow.add(q2); uClam.value.set(x0, y0, -s0, K);
    const pts = [], P = g.attributes.position, row = 72 + 1, first = 22 * row, ct = Math.cos(.42), st = Math.sin(.42); for (let i = 4; i <= 68; i += 2) { const x = P.getX(first + i) * K, y = P.getY(first + i) * K, z = P.getZ(first + i) * K; pts.push(new THREE.Vector3(x0 + x * ct + z * st + .02, y0 + y, -s0 - x * st + z * ct + .05)); }
    const home = new THREE.Vector3(x0 + .35, y0 + .12, -s0 + .75);
    T[2] = { pts, n: new THREE.Vector3(.35, .25, .9).normalize(), range: [56, 77], say: 'cut the clam open along its lip', wide: .20, open() { for (let i = 0; i < 24; i++) chips(pts[i], 1.4, 5, .6); sound.note('bubble', 330); sound.note('carving', 440); sound.whale(.5, 2, somewhereFar); }, move(t, s) {
      const k = sm(0, 2.2, t); uGape.value = k * (1 + .05 * Math.sin(now * .9)); uShine.value = k * (1 - sm(330, 339, s)); q.visible = q2.visible = k > 0 && uShine.value > 0; const go = sm(3.2, 7.5, t);                       // then the pearl floats up and lights your way, all through the dark, until it hangs over the next carving
      const a = Math.min(s + 7.5, 232), n = sm(196, 230, s), S = shift(); v1.set(wayOf(2, 'c', a) + 1.1 * Math.sin(now * .5), wayOf(2, 'h', a) + .5 + .35 * Math.sin(now * .8), -a); if (n > 0) { const d = 342 - s, w = Math.max(0, d - 8.5), [px, py] = path(w), h = sm(34, 13, d); v2.set(px + 1.5 * Math.sin(now * .5) - 1.2, py + 1.1 + .4 * Math.sin(now * .8), w).lerp(v3.set(0, 3.7, -5.4), h).sub(S); v1.lerp(v2, n); } uPearl.value.copy(home); uPearl.value.y += .25 * k; uPearl.value.lerp(v1, go); uPearlN.value.copy(uPearl.value).add(S); if (k > 0 && k < .9 && Math.random() < .5) chips(home, .8, 2, .4); o.visible = s > 40 && s < 125; } }; things.push([2, o], [2, q]); }
  const target = () => T[which], left = () => { const t = target(); return t && !t.t0; };
  function show(t) {                                      // lay the glowing crack
    seams.at = seams.used = 0; if (!t) { seams.g.setDrawRange(0, 0); return; } let d = 0; const N = t.pts.length, ring = t.pts[0].distanceTo(t.pts[N - 1]) < .3; for (let i = 0; i < N - 1; i++) { const a = t.pts[i], b = t.pts[i + 1], p = i ? t.pts[i - 1] : ring ? t.pts[N - 2] : a, n = i < N - 2 ? t.pts[i + 2] : ring ? t.pts[1] : b;      // a ring closes on itself
      v1.subVectors(b, p).normalize(); v2.crossVectors(v1, t.n).normalize(); v1.subVectors(n, a).normalize(); v3.crossVectors(v1, t.n).normalize(); const L = a.distanceTo(b), h0 = t.hit[i] ? 1 : 0, h1 = t.hit[i + 1] ? 1 : 0;
      for (const [k, q, v, e, h, z] of [[0, a, v2, -1, h0, d], [1, a, v2, 1, h0, d], [2, b, v3, -1, h1, d + L], [3, b, v3, 1, h1, d + L]]) put(seams, i, k, q, v, t.wide, e, z, h, 3); d += L; }
    seams.P.needsUpdate = seams.S.needsUpdate = true; seams.g.setDrawRange(0, (t.pts.length - 1) * 6); }
  function reach(P, eye, dist) {                          // does this cut touch the crack?
    const t = target(); if (!left()) return; let k = 0; t.pts.forEach((q, i) => { if (!t.hit[i]) { v1.subVectors(q, eye); const l = v1.length(); if (Math.abs(l - dist) < 3.5 + l * .12) { v2.subVectors(P, eye).normalize(); if (v1.divideScalar(l).angleTo(v2) < .034 + t.wide * .8 / l) { t.hit[i] = 1; k++; } } } }); if (!k) return; t.share = t.hit.reduce((a, b) => a + b, 0) / t.pts.length; show(t);
    if (t.share >= .72) { t.t0 = now; t.open(); show(null); down = false; } }

  const seen = new THREE.Vector3();
  return {
    get shake() { return shake; }, flood, get trap() { const t = T[1]; return which === 1 && !t.t0 && sOf > 74 ? t.trap : null; }, get opened() { return !!(target() && target().t0); }, T, strokes, pearl(dark, o) { const p = dark ? uPearlN.value : uPearl.value; return o.set(p.x, p.y, p.z, which === 2 ? uShine.value : 0); },      // strokes: the lines drawn in the air, as they were on the screen
    // is the crack under this spot of the screen (0 to 1)?
    near(x, y) { const t = target(); if (!left() || sOf < t.range[0] || sOf > t.range[1]) return false; const a = camera.aspect; return t.pts.some(q => { seen.copy(q).project(camera); return seen.z < 1 && Math.hypot((seen.x * .5 + .5 - x) * a, seen.y * .5 + .5 - y) < (phone ? .085 : .06); }); },
    ask(s) { const t = target(); if (which === 4) return s > 16 && s < 60 && drawn < 3 ? 'draw in the air, the line stays' : ''; return t && !t.t0 && s > t.range[0] && s < t.range[1] ? t.say : ''; },
    wear(w) { which = w; pen = null; strokes.length = 0; queue = []; marks.at = marks.used = 0; marks.g.setDrawRange(0, 0); drawn = 0; bits.A.array.fill(-99); bits.A.needsUpdate = true; T.forEach(t => { if (t) { t.t0 = 0; t.share = 0; t.hit = t.pts.map(() => 0); t.up = t.dive = false; } }); show(target()); shake = 0; },
    start(x, y) { down = true; queue.push({ x, y, first: true }); },
    move(x, y) {
      if (!down) return; if (which !== 4) { queue.push({ x, y }); if (queue.length > 40) queue.splice(1, 1); return; }
      v1.set(x * 2 - 1, y * 2 - 1, .5).unproject(camera).sub(camera.position).normalize(); const P = v1.clone().multiplyScalar(5.6).add(camera.position), n = v1.clone().negate(); if (queue.length) { queue = []; pen = null; } if (P.y < WATER + .08) P.y = WATER + .08; const step = extend(P, n, 5.6); if (step || pen.i < 0 && pen.p.distanceTo(P) < .1) keep(P); drawn += step; work = Math.min(1, work + step * .6); if (step && Math.random() < .35) chips(P, .5, 1);
      if (step && now > nextNote) { nextNote = now + .17; sound.note('star', notes[Math.max(0, Math.min(notes.length - 1, Math.round(y * (notes.length - 1))))], x * 2 - 1); } },
    end() { down = false; if (which === 4) queue = []; },
    get busy() { return down || work > .02; },
    seen() { if (which === 4 || !queue.length || reading) return; read(queue.splice(0, N), which); },                 // call this right after a picture has been drawn
    update(dt, t, s) {
      now = t; sOf = s; work *= Math.exp(-dt * 7); shake *= Math.exp(-dt * 2.2); if (shake < .004) shake = 0; uSeam.value = (which < 4 && left() ? 1 : 0) * (target() ? sm(target().range[0] - 14, target().range[0] - 3, s) * (1 - sm(target().range[1] + 2, target().range[1] + 7, s)) : 0);
      for (const [w, o] of things) if (w !== which) o.visible = false; const k = target(); if (k) { for (const [w, o] of things) if (w === which) o.visible = true; k.move(k.t0 ? Math.max(.001, t - k.t0) : 0, s); }
      return which === 4 ? 0 : work; }
  };
}
