// The dragon and the whale: real models, prepared in Blender (straightened, made lighter, the fine scales baked into a picture).
// Each file holds points of 20 bytes: place (3 x 16 bit), the z of the bone it hangs on, which way it faces, place in the picture, and [part, wing, jaw].
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';

export async function model(json) {
  const J = JSON.parse(json), buf = Uint8Array.from(atob(J.b64), c => c.charCodeAt(0)), v = new Uint8Array(J.nv * 20), ix = new Uint8Array(J.ni * 4); await MeshoptDecoder.ready;
  MeshoptDecoder.decodeGltfBuffer(v, J.nv, 20, buf.subarray(0, J.v), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(ix, J.ni, 4, buf.subarray(J.v), 'TRIANGLES');
  const g = new THREE.BufferGeometry(), at = (B, w, n, o, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new B(v.buffer), w), n, o, norm);
  g.setAttribute('aP', at(Int16Array, 10, 4, 0, false)); g.setAttribute('aN', at(Int8Array, 20, 3, 8, true)); g.setAttribute('aUV', at(Uint16Array, 10, 2, 6, true)); g.setAttribute('aK', at(Uint8Array, 20, 3, 16, true));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1)); return { g, st: J.st };
}

// n: which way the skin faces, uv: place in the picture, m: the little lean stored there
export const LEAN = `vec3 lean(vec3 n,vec3 p,vec2 uv,vec2 m){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,n),f=cross(n,a),T=e*c.x+f*d.x,B=e*c.y+f*d.y;float k=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return normalize(T*k*m.x+B*k*m.y+n*sqrt(max(1.-dot(m,m),.04)));}
`;

/* ---------- the dragon ---------- */
// It lies straight: x to the side, y up, z backwards. The skull meets the neck at z = 0, the nose is at -2.7, the wings join at 8.5, the tail ends at 30.5.
// Parts: 0 skin, 4 to 5 teeth (5 is the tip), 8 to 9 the inside of the mouth (8 is the throat).
export const NS = 48, GAP = .8;                          // its spine: so many points, so far apart
export const dragonVS = `attribute vec4 aP;attribute vec3 aN,aK;attribute vec2 aUV;varying vec3 vP,vN,vQ;varying vec2 vUV;varying vec4 vI;uniform vec3 uSpine[${NS}],uUp[${NS}];uniform float uStep,uTime,uBig,uWing,uJaw;
void main(){vec3 q=aP.xyz*uStep,n=aN;float at=aP.w/500.,w=aK.y,s=sign(q.x);vQ=q;vUV=aUV;vI=vec4(aK.x*25.5,at,w,aK.z);
  if(aK.z>0.){float a=uJaw*aK.z,c=cos(a),e=sin(a);vec2 r=q.yz-vec2(.279,-.522);q.yz=vec2(.279,-.522)+vec2(r.x*c+r.y*e,r.y*c-r.x*e);n.yz=vec2(n.y*c+n.z*e,n.z*c-n.y*e);}
  if(w>0.){vec3 r=vec3(abs(q.x)-1.2,q.y-1.,q.z-8.54),m=vec3(n.x*s,n.yz);float X=max(r.x,0.),h=(1.-uWing)*(.35+.95*smoothstep(1.5,12.,X)),c=cos(h),e=sin(h);        // folded: swept back along the body
    r.xz=vec2(r.x*c-r.z*e*.7,r.x*e+r.z*c);r.xz*=mix(.62,1.,uWing);m.xz=vec2(m.x*c-m.z*e,m.x*e+m.z*c);
    float t=uTime*1.55,k=smoothstep(2.5,15.,X),a=mix(.95,.14+.44*sin(t),uWing)+mix(-.9,-.16+.62*sin(t-1.15),uWing)*.62*k;c=cos(a);e=sin(a);r.xy=vec2(r.x*c-r.y*e,r.x*e+r.y*c);m.xy=vec2(m.x*c-m.y*e,m.x*e+m.y*c);
    q=mix(q,vec3(s*(r.x+1.2),r.y+1.,r.z+8.54),w);n=normalize(mix(n,vec3(m.x*s,m.yz),w));}
  float f=clamp(at/${GAP},0.,${(NS - 2.01).toFixed(2)});int i=int(f);float k=fract(f);vec3 a=uSpine[i],b=uSpine[i+1],c=uSpine[min(i+2,${NS - 1})],o=uSpine[max(i-1,0)],p=mix(a,b,k);vec3 T=normalize(mix(o-b,a-c,k)),U=normalize(mix(uUp[i],uUp[i+1],k)),S=normalize(cross(T,U));U=cross(S,T);
  vP=p+(S*q.x+U*q.y-T*(q.z-at))*uBig;vN=normalize(S*n.x+U*n.y-T*n.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
export const dragonFS = LEAN + `uniform sampler2D tSkin,tSkinN;uniform float uClip,uHit,uFire;varying vec3 vP,vN,vQ;varying vec2 vUV;varying vec4 vI;void main(){if(vP.y<uClip)discard;
  vec3 V=normalize(uCam-vP),n=normalize(vN),back=normalize(vec3(.15,.55,-1.)),a;if(!gl_FrontFacing)n=-n;float part=vI.x+.02,wing=vI.z,fl=exp(-max(uTime-uHit,0.)*.7)*step(uHit,uTime),run=pow(.5+.5*sin(vI.y*.42+uTime*2.),5.),sh=live(vP+n*.12),open=1.,gloss=.35;
  vec3 glow=vec3(0.);
  if(part<3.){vec4 m=texture2D(tSkinN,vUV);a=texture2D(tSkin,vUV).rgb;float fine=smoothstep(60.,14.,length(vP-uCam));n=lean(n,vP,vUV,(m.xy*2.-1.)*(gl_FrontFacing?1.35:-1.35));open=m.z*m.z;
    float pale=smoothstep(.30,.75,a.g/(a.r+.001)),under=pale*step(vQ.y,.3)*step(abs(vQ.x),1.6),hot=smoothstep(17.,9.,vI.y)*smoothstep(-.5,2.5,vI.y);a=mix(vec3(dot(a,vec3(.35,.5,.15))),a,1.12);a*=mix(vec3(.72,.60,.60),vec3(.80,.74,.66),pale);gloss=mix(.55,.35,wing);if(wing>.3){float mo=vn(vQ.xz*.9)*.5+vn(vQ.xz*3.1)*.3+vn(vQ.xz*9.)*.2;a=mix(a,a*mix(vec3(.30,.24,.26),vec3(.86,.80,.74),mo)*mix(.55,1.,smoothstep(2.,9.,abs(vQ.x))),wing);}
    float gap=1.-smoothstep(.35,.95,open),deep=clamp(gap+.7*max(0.,.55-m.y)*fine,0.,1.);
    glow+=vec3(3.4,.72,.08)*under*hot*(deep*(.30+2.2*uFire+.7*run)+.10*uFire);                                           // the fire inside shows between the plates of the throat and the chest
    glow+=vec3(3.,.62,.08)*gap*fl*.8;float eye=smoothstep(.34,.10,length(vec3(abs(vQ.x)-.62,vQ.y-.93,vQ.z+1.22)))*smoothstep(.35,.7,a.g/(a.r+.001))*smoothstep(.12,.3,a.r);glow+=vec3(5.,2.1,.25)*eye*(1.+fl);}
  else if(part<6.){a=mix(vec3(.42,.27,.14),vec3(.80,.72,.56),smoothstep(4.05,4.7,part));open=smoothstep(4.,4.5,part)*.7+.3;gloss=.9;}
  else{float d=(part-8.)/.9;a=vec3(.26,.045,.040)*(.75+.5*vn(vQ.xz*vec2(9.,5.)));open=.10+.75*d;gloss=1.1;glow+=vec3(5.,1.25,.12)*uFire*(1.-d)*(.5+.8*vn(vQ.xz*5.+uTime*4.));}
  float fr=pow(1.-max(dot(n,V),0.),3.),lit=max(dot(n,uLiveL),0.)*sh,thru=wing*pow(max(dot(-n,back),0.),1.2);
  vec3 L=vec3(.25,.155,.15)*(.55+.45*n.y)*(.25+.75*open)+vec3(.95,.20,.03)*max(-n.y*.8+.2,0.)*(.30+.9*exp(-(vP.y+4.2)*.10))*(.4+.6*open)+vec3(2.7,1.15,.42)*pow(max(dot(n,back),0.),1.5)*(.35+.65*open)+vec3(1.75,1.12,.86)*lit;
  vec3 c=a*L+a*a*vec3(5.6,3.2,1.7)*thru*(.30+.70*open)+vec3(2.1,.62,.15)*fr*(.05+.10*open);                             // light shines through the wings
  c+=(vec3(1.7,.82,.38)*pow(max(dot(n,normalize(V+back)),0.),26.)*.34+vec3(1.,.80,.68)*pow(max(dot(n,normalize(V+uLiveL)),0.),42.)*sh*.45)*open*gloss;
  gl_FragColor=vec4(mix(c+glow,fog(c+glow,vP),.22),1.);}`;
