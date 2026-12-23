// The night world behind the stone ring: paper islands floating over a mirror lake, a ringed planet,
// lotus flowers that open as you come near, and jellyfish drifting up. Every round has one big moment here (see move):
// a giant lotus rises and opens, the whale you freed breaks through the ice, a pod passes in the deep, the dragon comes, and pillars shoot up out of a black lake.
// The carving hangs at the origin (z = -5.2) and the camera comes in from z = +120.
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';
import { LEAN } from './beasts.js';
import { TONE, GROUND } from './looks.js';

export const NIGHTW = -4.2;                             // height of the lake
const Y = NIGHTW.toFixed(2);
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
// island: shape, size, x, y, z, turn, colour. The spires of each shape are about .8 of its size tall.
const ISLES = [
  [0, 8.5, -15, 8.5, 84, .4, .1], [3, 6.5, 14.5, 7.5, 88, 2.1, .6], [2, 7, -13, 3.2, 63, 1.2, .8], [1, 11, 21, 9, 62, .3, .3], [3, 9, -29, 12, 42, 4, .45], [2, 6, 12.5, 2.6, 42, 5.1, .15],
  [0, 7, 15, 9, 24, 2.7, .7], [1, 8, -16, 6.5, 22, 5.5, .2], [0, 13, -32, 13, 2, 1.9, .55], [3, 12, 31, 19, -2, .9, .05], [2, 15, 27, 7, -34, 3.3, .35], [1, 24, -46, 20, -48, 2.2, .9],
  [0, 26, 58, 24, -84, 4.4, .5], [3, 22, -24, 38, -96, 1.1, .25], [2, 30, -84, 18, -112, .2, .75], [1, 34, 20, 52, -150, 3.9, .1], [0, 20, 44, 5, 40, 1.4, .65], [2, 12, -40, 4, 66, 2.9, .4], [3, 4, -14, 11.5, 73, 3.1, .3], [3, 3.2, 11.5, 7.2, 52, 1.7, .85]
];
const FALLS = [[0, .1], [1, -.3], [3, -.4], [3, .5], [4, .3], [6, -.2], [7, .35], [8, .2], [9, -.35], [11, .1], [12, -.2], [18, 0]];   // which island, and how far round its front

export const RIPPLES = `uniform vec4 uRip[8];
vec3 ripples(vec2 p){                                  // rings running out over the water: x, z, start time, strength
  vec3 g=vec3(0.);for(int i=0;i<8;i++){vec4 r=uRip[i];float t=uTime-r.z;if(r.w<=0.||t<=0.||t>9.)continue;vec2 d=p-r.xy;float l=max(length(d),.01),big=1.+r.w*.8,x=(l-t*(1.1+.9*r.w))/big;
    float a=min(r.w,1.6)*exp(-x*x*1.1)*exp(-t*(1.1/big))*smoothstep(0.,.25,t);g+=vec3(d/l*cos(x*5.5),max(cos(x*5.5),0.))*a;}
  return g;
}
`;
const NIGHT = `
uniform float uNight,uClip;`+TONE+`
vec3 far(vec3 c,vec3 p){
#if WORLD>0
  return fog(c,p);
#endif
  vec3 d=p-uCam;float l=length(d);return mix(c,airE(d/l),1.-exp(-pow(l*.0050,1.7)));}
vec3 lit(vec3 c,vec3 n,vec3 p,float ao,float up){
  vec3 v=normalize(uCam-p),q=vec3(0.,0.,-5.2)-p;float r2=dot(q,q);
  vec3 l=vec3(.060,.080,.145)*(.55+.45*n.y)*ao+vec3(.62,.70,.95)*max(dot(n,KEY),0.)*up*live(p+n*.1)+vec3(1.6,.75,.25)*max(dot(n,normalize(q)),0.)*24./(24.+r2);
  l+=(vec3(.62,.27,.21)*(.6+.4*n.y)*ao+vec3(1.9,.72,.30)*pow(max(dot(n,normalize(vec3(uSun.x,.25,uSun.z))),0.),2.)*up)*(1.-smoothstep(.30,1.,uDark));      // while the last sunlight is there
  return c*l+vec3(.30,.36,.55)*pow(1.-max(dot(n,v),0.),3.5)*.10*ao;
}`;

/* ---------- lake ---------- */
const lakeVS = `varying vec3 vP;varying vec4 vM;uniform mat4 uMir;void main(){vP=position;vM=uMir*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const lakeFS = C => C + NIGHT + RIPPLES + GROUND + `varying vec3 vP;varying vec4 vM;uniform sampler2D tMir;uniform vec3 uDeep;
void main(){
  if(vP.z>123.)discard;                                  // this side of the stone ring there is the river
  vec3 d=vP-uCam;float l=length(d);vec3 v=d/l;vec2 w=vP.xz;
#if WORLD>0
  vec3 g0=ground(vP,vM,tMir,-v,0.);float q0=length((w-uDeep.xy)*vec2(1.,.55));g0+=hue(vec3(.15,.6,1.05))*uDeep.z*(exp(-q0*q0*.022)*.7+exp(-q0*q0*.16));                        // something is coming up
  vec3 k=vec3(0.,0.,-5.2)-vP;g0+=vec3(1.5,.62,.18)*4./(10.+dot(k,k));g0=fog(g0,vP);
#if WORLD==2
  g0=mix(g0,dome(v),smoothstep(22.,85.,l));      // far off, the sand is lost in the water
#endif
  gl_FragColor=vec4(g0,1.);return;
#endif
  vec3 rip=ripples(w);vec2 s=lap2(w,uTime*1.1);s=s*(.55+.45*vn(w*.07+uTime*.02))/(1.+l*.022)+rip.xy*1.4;
  vec2 u=vM.xy/vM.w,o=vec2(s.x*.035,s.y*.090);float sm=.004+.010*smoothstep(4.,60.,l);vec3 r=texture2D(tMir,clamp(u+o,.002,.998)).rgb*.5+texture2D(tMir,clamp(u+o*1.3+vec2(0.,sm),.002,.998)).rgb*.25+texture2D(tMir,clamp(u+o*1.3-vec2(0.,sm),.002,.998)).rgb*.25;
  vec3 n=normalize(vec3(-s.x*.42,1.,-s.y*.42));float F=.05+.95*pow(1.-max(dot(n,-v),0.),3.6);
  vec3 c=mix(vec3(.0035,.0095,.018),vec3(.006,.022,.030),vn(w*.12))+r*F*.95;c+=vec3(1.1,1.05,.95)*pow(max(dot(n,normalize(KEY-v)),0.),180.)*.35;
  { vec2 q=w*2.1,id=floor(q),o2=fract(q)-.5-(vec2(hash(id),hash(id+7.))-.5)*.7;float tw=pow(.5+.5*sin(uTime*(.5+hash(id+3.))+hash(id+5.)*40.),8.);c+=vec3(.05,.42,.62)*step(.86,hash(id+1.))*tw*exp(-dot(o2,o2)*220.)*(1.-smoothstep(8.,26.,l))*.8; }      // plankton, glowing where the water is touched
  c+=vec3(.03,.26,.40)*max(rip.z,0.)*(.35+.65*vn(w*5.));{float q=length((w-uDeep.xy)*vec2(1.,.55));c+=vec3(.03,.24,.38)*uDeep.z*(exp(-q*q*.022)*.45+exp(-q*q*.16)*.5)*(.7+s.x);}
  c=far(c,vP);
gl_FragColor=vec4(c,1.);
}`;

/* ---------- islands, and stones that circle the carving ---------- */
// what the giant lotus lets out: lights that spiral up out of its heart
const seedVS = `attribute vec4 iS;varying vec2 vQ;varying vec3 vC,vP;uniform vec4 uBloom,uHeart;uniform float uTime,uNight;uniform vec3 uCam;
void main(){float T=15.,at=uBloom.z/T-iS.y*.8,a=fract(at),t=a*T,on=step(0.,at)*smoothstep(0.,.04,a)*smoothstep(1.,.72,a),an=iS.z*6.2832+t*(.22+.25*iS.w),r=.25+(.5+iS.w)*(.10*t+.016*t*t);
  vec3 c=vec3(uHeart.x,${Y}+uHeart.w*.16,uHeart.z)+vec3(cos(an)*r,t*(.85+.9*fract(iS.w*7.3))+.2*sin(uTime+iS.y*40.),sin(an)*r);float s=.10+.22*iS.w*iS.w;vec3 k=mix(vec3(1.9,1.05,.42),vec3(1.7,.62,.80),step(.6,fract(iS.z*9.1)))*(.65+.35*sin(uTime*(2.+3.*iS.w)+iS.y*60.));
  if(iS.x<3.5){c=vec3(uHeart.x,${Y}+uHeart.w*(.12+.05*iS.x),uHeart.z);s=uHeart.w*(.25+.35*iS.x);on=uBloom.y*uBloom.x;k=vec3(1.15,.52,.22)*(.55-.10*iS.x);}      // the glow in the heart itself
  vec3 vr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),vu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(vr*position.x+vu*position.y)*s;vQ=position.xy;float l=length(c-uCam);vC=k*1.5*on*uNight*exp(-l*.010)*smoothstep(.6,3.,l);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
// the round of light: black pillars that shoot up out of the lake, in a wave that starts at the carving. iM: x, z, height, how wide. iR: how far from the carving, a number of its own
const pillarVS = `attribute vec3 aK;attribute vec4 iM;attribute vec2 iR;varying vec3 vP,vN,vK;varying vec2 vI;uniform float uRise;void main(){float t=max(uRise-iR.x/24.,0.),k=1.-exp(-3.6*t)*cos(6.5*t),h=iM.z*k;vN=normal;vK=vec3(aK.x*iM.w,aK.y,0.);vI=vec2(iR.y,exp(-t*1.1)*step(.001,t));
  vP=vec3(iM.x+position.x*iM.w,${Y}-.4+(position.y>.5?h+.35:-1.),iM.y+position.z*iM.w);vK.z=position.y>.5?0.:h+1.35;gl_Position=t<=0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const pillarFS = C => C + NIGHT + `varying vec3 vP,vN,vK;varying vec2 vI;void main(){if(vP.y<max(uClip,${Y}))discard;
#if WORLD==4
  vec3 n=normalize(vN),V=normalize(uCam-vP);float l=length(vP-uCam),top=step(.5,n.y),e=top>.5?vK.x:min(vK.x,vK.z),px=max(fwidth(e),.002);vec3 a=tube(floor(vI.x*8.)),L=normalize(BIG);
  float beat=.45+.55*pow(.5+.5*sin(length(vP.xz-vec2(0.,-5.2))*.16-uTime*1.7),3.),w=.030+px*.8,ln=(1.-smoothstep(w*.5,w,e))*clamp(.09/px,0.,1.),fr=pow(1.-max(dot(n,V),0.),4.);
  float g=vn(vec2(vP.x*3.+vP.z*2.7,vP.y*.8))*.6+vn(vP.xz*4.+vP.y*3.)*.4;g*=.55+.9*vn(vec2(vP.x*11.+vP.z*9.,vP.y*2.6));vec3 c=vec3(.017,.019,.029)*(.35+1.3*g)*(.6+.8*max(n.y,0.))+neon(vP,n)*(.2+1.1*g)*.030+mood(reflect(-V,n))*fr*2.+vec3(.55,.60,.72)*spec(n,V,L,28.).x*(.25+.6*g);
  c+=a*(ln*(1.7*beat+4.*vI.y)+exp(-e*5.5)*(.10*beat+.9*vI.y)+.10*vI.y);gl_FragColor=vec4(fog(c,vP),1.);
#else
  discard;
#endif
}`;
// the lines you drew in the air, burning in the sky
const skyLineVS = `attribute vec3 aS;varying vec3 vS,vP;void main(){vS=aS;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const skyLineFS = C => C + `uniform float uDrawn;varying vec3 vS,vP;void main(){
#if WORLD==4
  float a=abs(vS.x),k=smoothstep(0.,2.5,uDrawn-vS.y),hd=exp(-pow((uDrawn-vS.y-1.)*.55,2.));if(k<=0.||vP.y<${Y})discard;vec3 t=tube(vS.z);gl_FragColor=vec4((t*(pow(1.-a,2.4)*.42+exp(-a*a*70.)*2.3)+vec3(1.)*exp(-a*a*260.)*1.4)*k*(.88+.12*sin(uTime*2.-vS.y*.35))*(1.+2.*hd),1.);
#else
  discard;
#endif
}`;
const BOB = `float bob(vec4 r,float s){return sin(uTime*.30+r.y*6.28)*.018*s+sin(uTime*.47+r.y*21.)*.008*s;}`;
const isleVS = `attribute vec3 aP,aN;attribute vec2 aL;attribute vec4 iM,iR;varying vec3 vP,vQ,vN;varying vec3 vL;uniform float uStep,uTime,uNight;${BOB}
void main(){float a=iR.x+sin(uTime*.05+iR.y*9.)*.05,s=iM.w;vec3 c=iM.xyz;
  if(iR.w>0.){float o=iR.y*6.2832+uTime*.07;c=vec3(cos(o)*iR.w,sin(o)*iR.w*.30+cos(o)*iR.w*.26+iM.y,-5.2+sin(o)*iR.w);a+=uTime*.12;s*=smoothstep(.86,1.,uNight);}else c.y+=bob(iR,s);
  mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vQ=aP*uStep;vP=c+m*vQ*s;vN=m*aN;vL=vec3(aL,iR.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const isleFS = C => C + NIGHT + `varying vec3 vP,vQ,vN,vL;
void main(){
  vec3 n=normalize(vN);float ao=.24+.76*vL.x*vL.x;vec3 c=coat(vP,n,0.,ao,.25+.75*vL.y),k=vec3(0.,0.,-5.2)-vP;
#if WORLD==0
  c+=vec3(.16,.085,.032)*max(dot(n,normalize(k)),0.)*24./(24.+dot(k,k))*ao;float tip=smoothstep(-.35,-1.05,vQ.y);c*=1.-.35*tip;gl_FragColor=vec4(far(c,vP),1.);
#else
  c+=vec3(.20,.09,.03)*max(dot(n,normalize(k)),0.)*16./(24.+dot(k,k));gl_FragColor=vec4(fog(c,vP),1.);
#endif
}`;
// trees in blossom
const treeVS = `attribute vec4 iM,iR;attribute vec3 iT;varying vec2 vUV;varying vec3 vP;varying vec2 vK;uniform float uTime;uniform vec3 uCam;${BOB}
void main(){vec3 c=iM.xyz;c.y+=bob(iR,iR.w);vec2 f=normalize(uCam.xz-c.xz+1e-4);vec3 r=vec3(f.y,0.,-f.x);vec2 q=position.xy;vP=c+(r*q.x*(iT.x>.5?1.:-1.)+vec3(0,1,0)*(q.y-.03))*iM.w;vP.x+=sin(uTime*.7+c.x*3.)*.02*q.y*q.y*iM.w;
  vUV=vec2((q.x+.5+1.)*.5,q.y*.5);vK=vec2(iT.y,q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const treeFS = C => C + NIGHT + `uniform sampler2D tT;varying vec2 vUV;varying vec3 vP;varying vec2 vK;
void main(){vec4 t=texture2D(tT,vUV);if(t.a<.42)discard;float g=dot(t.rgb,vec3(.3,.6,.1)),leaf=smoothstep(.36,.46,vK.y);
  vec3 li=vec3(.075,.095,.155)*(.4+.6*vK.y)+vec3(.62,.70,.95)*(.30+.55*smoothstep(.3,1.,vK.y));vec3 leafy=vK.x<.45?mix(t.rgb,vec3(g)*vec3(2.0,1.25,1.45),.75):t.rgb*vec3(1.05,1.10,.80);vec3 c=mix(t.rgb*.8,leafy*1.35,leaf)*li*1.5;      // some of them are in blossom
#if WORLD==4
  { vec3 q=vec3(0.);float y=level(vP),i=floor(y);for(int k=-1;k<2;k++){float d=(y-i-.5-float(k))*GAP;q+=tube(i+float(k))/(.3+d*d*2.);}c=t.rgb*(q*.9+vec3(.12,.14,.20)); }
#endif
  gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- lotus ---------- */
const lotusVS = giant => `attribute vec4 iM;attribute vec2 iR;attribute vec2 aK;attribute float iT;varying float vT;varying vec3 vP,vN;varying vec4 vK;uniform float uTime;uniform vec3 uCam;${giant ? 'uniform vec4 uBloom;' : ''}
vec3 petal(float u,float v,float ly,float o,float tilt,float t){float L=mix(1.,.66,ly),a=tilt+mix(-.55,.30,v)*mix(.5,1.,o),w=L*.34*sin(3.1416*pow(clamp(v,0.,1.),.68))*(1.-.35*v),r=.07+L*v*cos(a),y=L*v*sin(a)+u*u*w*.55;vec3 d=vec3(cos(t),0.,sin(t)),e=vec3(-d.z,0.,d.x);return d*(r-u*u*w*.15)+e*u*w+vec3(0,1,0)*y;}
void main(){float u=position.x,v=position.y,ly=aK.y,s=iM.z;vec3 c=vec3(iM.x,${Y}+.03*s+sin(uTime*.6+iM.w*20.)*.03,iM.y);
  float o=1.-smoothstep(9.+iM.w*5.,34.+iM.w*8.,uCam.z-iM.y);o=mix(.16,1.,o)+.03*sin(uTime*.7+iM.w*30.);float t0=max(uTime-iT,0.);vT=exp(-t0*.9)*step(iT,uTime);o=mix(o,1.12,min(1.,t0*3.)*exp(-t0*.35)*step(iT,uTime));s*=1.+.16*vT*sin(t0*8.);
  ${giant ? `o=uBloom.y+.02*sin(uTime*.6);vT=.25*uBloom.y*(1.-uBloom.y)*4.;c.y=${Y}-.035*s*uBloom.y-(1.-uBloom.x)*s*1.15+.10*sin(uTime*.5);` : ''}
  float tilt=mix(${giant ? '1.52,mix(.03,.44,ly)' : '1.45,mix(.20,1.02,ly)'},o),t=aK.x+iM.w*6.,v1=clamp(v,.06,.94);vP=c+petal(u,v,ly,o,tilt,t)*s;vN=normalize(cross(petal(u+.1,v1,ly,o,tilt,t)-petal(u-.1,v1,ly,o,tilt,t),petal(u,v1+.04,ly,o,tilt,t)-petal(u,v1-.04,ly,o,tilt,t)));vK=vec4(u,v,ly,iR.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lotusFS = (C, giant) => C + NIGHT + `${giant ? 'uniform vec4 uBloom;' : ''}varying float vT;varying vec3 vP,vN;varying vec4 vK;
void main(){vec3 n=normalize(vN);vec3 V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;float v=vK.y;
  vec3 a=vK.w<.55?vec3(.86,.30,.46):vK.w<.8?vec3(.80,.62,.78):vec3(.90,.84,.80),c=mix(vec3(.90,.86,.74),a,smoothstep(.25,1.05,v+.10*(vn(vec2(vK.x*5.,v*3.+vK.w*20.))-.5)));
  float ve=abs(fract(vK.x*(5.+2.*v)+.5)-.5)*2.;c*=.86+.14*smoothstep(.0,.45,ve)*smoothstep(.0,.25,v)+.10*(vn(vec2(vK.x*22.,v*7.))-.5);c=mix(c,c*vec3(1.,.78,.80),smoothstep(.86,1.,abs(vK.x))*.5);      // fine veins
  float thr=max(dot(-n,normalize(vec3(0.,.35,0.)+KEY)),0.);vec3 l=lit(c,n,vP,.35+.65*v,1.)+c*vec3(.42,.36,.40)*thr*.55+c*vec3(1.9,.95,.42)*exp(-v*4.2)*(.55+.45*vK.z);                                    // moonlight, light through the petals, a warm heart
  l+=vec3(.7,.75,.9)*spec(n,V,KEY,30.).x*.35;${giant ? 'l+=c*vec3(2.9,1.35,.55)*(exp(-v*2.6)*1.5+.12)*(.25+.75*uBloom.y);' : ''}c=l*(1.+1.1*vT)+c*vec3(1.3,.75,.45)*exp(-v*2.4)*vT;
  gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- whale ---------- */
const SWIM = `uniform mat4 uWhale;vec3 swim(vec3 q){float t=uTime*.8,k=smoothstep(-2.,5.8,q.z),x=max(abs(q.x)-1.35,0.);q.y+=sin(q.z*.42-t)*(.10+.75*k*k);q.y+=x*sin(t*.9+.6)*.34*(1.-smoothstep(1.,3.,q.z));q.x+=sin(q.z*.3-t*.5)*.10;return q;}`;
const whaleVS = `attribute vec4 aP;attribute vec3 aN;attribute vec2 aUV;varying vec3 vP,vQ,vN;varying vec2 vL;uniform float uStep,uTime;${SWIM}
void main(){vQ=aP.xyz*uStep;vec4 p=uWhale*vec4(swim(vQ),1.);vP=p.xyz;vN=mat3(uWhale)*aN;vL=aUV;gl_Position=projectionMatrix*viewMatrix*p;}`;
const whaleFS = C => C + NIGHT + LEAN + `uniform sampler2D tHide,tHideN;varying vec3 vP,vQ,vN;varying vec2 vL;
float specks(vec2 q,float g,float k){vec2 s=q*g,id=floor(s),f=fract(s)-.5-(vec2(hash(id+3.),hash(id+5.))-.5)*.6;float b=hash(id+4.);return step(k,hash(id))*exp(-dot(f,f)*mix(90.,22.,b*b*b))*(.4+1.8*b*b)*(.6+.4*sin(uTime*(1.+b*2.)+b*50.));}
uniform float uHit;void main(){vec3 n=normalize(vN),V=normalize(uCam-vP);float fr=pow(1.-abs(dot(n,V)),2.2);
  vec2 q=vec2(vQ.z,vQ.y*1.2+vQ.x*.45),sq=vec2(vQ.z,abs(vQ.x)>1.6?vQ.x:atan(vQ.x,-vQ.y)*1.25);float m=fbm(q*2.2),g=vn(q*vec2(9.,14.))*.6+vn(q*vec2(26.,34.))*.4,sh=live(vP+n*.12);
  vec3 bn=normalize(lean(n,vP,vL,(texture2D(tHideN,vL).xy*2.-1.)*2.6)+(vec3(vn(q*11.),vn(q*11.+5.),vn(q*11.+9.))-.5)*.16);
  vec3 sk=texture2D(tHide,vL).rgb;float pale=smoothstep(.10,.45,sk.g);sk=mix(sk*1.5+vec3(.008,.010,.014),sk*.52,pale);sk*=(.70+.36*g+.24*m)*mix(1.,.80+.35*vn(q*vec2(1.2,3.)),pale);         // dark back, pale grooved belly
#if WORLD==2
  { float under=smoothstep(.42,-.50,n.y+(m-.5)*.55),rough=vn(q*vec2(3.,5.))*.5+vn(q*vec2(17.,22.))*.3+vn(q*vec2(48.,61.))*.2,u=clamp((texture2D(tHide,vL).g+.02)/(texture2D(tHide,vL,3.).g+.02),.5,1.7);sk=mix(vec3(.040,.047,.055),vec3(.23,.25,.25)*(.80+.35*rough),under)*mix(1.,u,.9)*(1.-.26*under*smoothstep(-.5,-3.,vQ.z)*smoothstep(1.3,.9,abs(vQ.x))*smoothstep(.86,1.,abs(sin(sq.y*16.+.35*sin(vQ.z*1.3)+m*.8))))*(.62+.75*rough);      // the pale belly runs into the dark back without a line between
    sk=mix(sk,sk*1.5+.012,smoothstep(.60,.72,vn(q*vec2(1.7,2.9)+31.))*.5);bn=normalize(bn+(vec3(vn(q*31.),vn(q*31.+5.),vn(q*31.+9.))-.5)*.30*smoothstep(40.,10.,length(vP-uCam))); }
#endif
  { vec2 z=q*3.1,id=floor(z),f=fract(z)-.5-(vec2(hash(id),hash(id+7.))-.5)*.5;float r=length(f),h=hash(id+2.);sk=mix(sk,vec3(.30,.30,.27),step(.86,h)*smoothstep(.17,.10,r)*smoothstep(.02,.09,r)*.55*smoothstep(1.,-3.,vQ.z)); }                // old barnacle scars
  sk=mix(sk,vec3(.18,.19,.19),smoothstep(.035,.0,abs(vn(q*vec2(1.3,2.6)+20.)-.5))*.18);float t=uTime-uHit,w=exp(-max(t,0.)*.7)*step(0.,t);
#if WORLD==2
  vec3 c=sk*1.5*(vec3(.13,.36,.46)*(1.05+.45*bn.y)+vec3(.09,.17,.16)*max(-bn.y,0.)+vec3(1.2,1.6,1.5)*caustic(vP.xz*.35)*max(bn.y+.1,0.)*sh)*mix(vec3(1.),vec3(.36,.56,.88),uDark)+vec3(.02,.08,.11)*fr*.22*(.5+.5*bn.y);
#else
  vec3 am=WORLD==1?vec3(.10,.15,.22):WORLD==4?vec3(.075,.085,.13):vec3(.085,.110,.180),c=sk*(am*(.6+.4*bn.y)*2.+vec3(1.15,1.25,1.50)*max(dot(bn,KEY),0.)*sh+vec3(.7,.55,.45)*max(dot(bn,BIG),0.));
  c+=vec3(.75,.85,1.05)*(spec(bn,V,KEY,70.).x*.55+spec(bn,V,KEY,16.).x*.16)*sh*(.5+g)+vec3(.95,.80,.70)*spec(bn,V,BIG,40.).x*.35+am*fr*.9;                           // wet skin in the moonlight
#if WORLD==1
  c+=vec3(.05,.35,.17)*max(bn.y,0.)*.16;
#elif WORLD==4
  c+=tube(3.)*pow(max(-bn.y*.5+.5,0.),3.)*.10+tube(1.)*fr*.18;
#endif
  c+=vec3(.10,.62,.95)*(specks(sq,2.6,.72)*.55+specks(sq+7.,6.,.80)*.35)*(WORLD==1?.0:WORLD==4?1.6:.9);                        // a few glowing spots, like fish of the deep sea have
#endif
  c*=1.+.6*w;c+=vec3(.10,.55,.90)*w*exp(-pow((vQ.z+5.6-t*6.)*.9,2.))*.8;gl_FragColor=vec4(mix(c,far(c,vP),WORLD==2?.9:.75),1.);}`;

/* ---------- things made of light ---------- */
const fallVS = `attribute vec4 iM,iR;attribute vec2 iF;varying vec2 vF;varying vec3 vP;varying float vH;uniform float uTime;${BOB}
void main(){float u=position.x,v=position.y;vec3 c=iM.xyz,d=vec3(sin(iR.x),0.,cos(iR.x)),e=vec3(d.z,0.,-d.x);c.y+=bob(iR,iR.w);float h=iM.w;
  vP=c+e*(u*iF.x*(.8+1.9*v*sqrt(v))+iF.x*.5*sin(v*5.+iR.y*9.)*v)+d*(min(v*h,1.2)*.35+.02*h*sqrt(v))-vec3(0,1,0)*h*v*v*.35-vec3(0,1,0)*h*v*.65;vF=vec2(u,v);vH=h;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fallFS = C => C + NIGHT + `varying vec2 vF;varying vec3 vP;varying float vH;
void main(){if(vP.y<max(uClip,${Y}))discard;
  // laid out in the time it takes to fall, so it is drawn out as it speeds up. On the long way down it comes apart into bunches, and at last into drops
  float v=vF.y,d=vH*v*(.65+.35*v),t=(sqrt(d*.204+.02)-uTime)*1.5,x=vF.x*(.8+1.9*v*sqrt(v)),l=length(vP-uCam),nr=smoothstep(70.,15.,l),n1=vn(vec2(x*1.6+vH,t*1.2)),n2=vn(vec2(x*4.4+vH,t*2.3)),n3=vn(vec2(x*12.+vH,t*4.6)),n4=vn(vec2(x*30.+vH,t*10.)),n=n1*.34+n2*.34+mix(.5,n3,.4+.6*nr)*.20+mix(.5,n4,nr)*.12;
  float e=1.-smoothstep(.45,1.02,abs(vF.x)+(n2-.5)*.7+(n1-.5)*.4),a=e*(smoothstep(mix(.22,.40,v),mix(.60,.70,v),n)*mix(1.05,.72,v)+.10*(1.-v)+.22*v*n1*n2)*smoothstep(0.,.02,v)*(1.-smoothstep(.85,1.,v)*.5);
  a*=.80+.5*(vn(vec2(x*4.4+vH,t*2.3+.35))-n2);gl_FragColor=vec4(mix(vec3(.44,.53,.66),vec3(.34,.41,.54),v)*a*.62*uNight*exp(-l*.008)*smoothstep(1.,5.,l),1.);}`;
// where a fall meets the lake: a ring of white water, and spray going up from it. iR: when it starts (-1: the ring), two numbers of its own
const sprayVS = `attribute vec4 iM;attribute vec3 iR;varying vec2 vQ;varying vec3 vP;varying float vA,vK;uniform float uTime;uniform vec3 uCam;
void main(){vQ=position.xy;vec3 c=iM.xyz;float s=iM.w;if(iR.x<0.){vK=1.;vA=1.;vP=c+vec3(position.x*s,.05,position.y*s);}
  else{float t=fract(iR.x+uTime*.22);vK=0.;vA=smoothstep(0.,.18,t)*(1.-t)*(1.-t);c+=vec3((iR.y-.5)*s*(1.+t),s*t*1.3,(iR.z-.5)*s*(1.+t));vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vP=c+(r*position.x+vec3(0.,1.,0.)*position.y)*s*(.45+.75*t);}
  gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const sprayFS = C => C + NIGHT + `varying vec2 vQ;varying vec3 vP;varying float vA,vK;
void main(){if(vP.y<max(uClip,${Y}))discard;float r=length(vQ);if(r>1.)discard;float l=length(vP-uCam),a;
  if(vK>.5){float an=atan(vQ.y,vQ.x);r*=1.667;a=smoothstep(1.,.2,r)*(smoothstep(.45,.8,vn(vec2(an*3.,r*7.-uTime*1.6))*.5+vn(vP.xz*4.5+uTime*.3)*.5+.35*exp(-r*r*9.)))*1.3+pow(.5+.5*sin(r*21.-uTime*4.2+vn(vP.xz*1.3)*2.5),4.)*smoothstep(1.667,.7,r)*smoothstep(.15,.6,r)*(.10+.30*vn(vP.xz*2.6-uTime*.4));}
  else a=smoothstep(1.,0.,r)*vA*(.4+.8*vn(vP.xy*2.2+uTime*.3))*smoothstep(${Y},${(NIGHTW + .5).toFixed(2)},vP.y)*.8;
  gl_FragColor=vec4(vec3(.36,.43,.55)*a*.6*uNight*exp(-l*.010)*smoothstep(1.,5.,l),1.);}`;
const jellyVS = `attribute vec4 iM;attribute vec2 iR;attribute vec3 aK;attribute float iT;varying float vT;varying vec4 vK;varying vec3 vP;varying vec2 vR;varying float vF;uniform float uTime;uniform vec3 uCam;
void main(){float t=uTime*1.25+iR.x*40.,s=iM.w,pu=sin(t),t0=max(uTime-iT,0.);vT=exp(-t0*.8)*step(iT,uTime);pu=mix(pu,sin(t0*7.)*1.7,vT);vec3 c=iM.xyz;c.y+=1.9*(1.-exp(-t0*2.2))*exp(-t0*.30)*step(iT,uTime);c.y+=sin(uTime*.16+iR.x*20.)*1.4+pu*.05*s;c.x+=sin(uTime*.11+iR.x*33.)*.9;vec3 q;vec3 n=vec3(0,1,0);
  if(aK.x<.5){float ph=position.y*1.75,a=position.x*6.2832,r=sin(ph)*(1.+.13*pu*position.y)*(1.+.035*cos(a*8.)*position.y*position.y);q=vec3(cos(a)*r,cos(ph)*.86-.10*pu*position.y,sin(a)*r);n=normalize(vec3(cos(a)*sin(ph),cos(ph),sin(a)*sin(ph)));}
  else{float v=position.y,a=aK.y*6.2832,r=aK.x<1.5?.93*(1.+.13*pu):.22,L=aK.x<1.5?2.2+1.6*fract(aK.y*37.):2.3,w=aK.x<1.5?.022:.17*(1.-v)*(1.+.5*sin(v*26.+a));vec3 d=vec3(cos(a),0.,sin(a)),e=vec3(-d.z,0.,d.x);
    float wa=sin(v*5.-t+a*2.)*.26*v+sin(v*9.-t*1.3+a)*.07*v;q=d*(r*(1.-.35*v)+wa)+e*(position.x*w+cos(v*4.-t*.8+a*3.)*.20*v)-vec3(0,1,0)*(v*L+.12-.05*pu);}
  float tl=sin(iR.x*50.)*.22;q=vec3(q.x*cos(tl)-q.y*sin(tl),q.x*sin(tl)+q.y*cos(tl),q.z);vP=c+q*s;vF=pow(1.-abs(dot(n,normalize(uCam-vP))),1.6);vK=vec4(aK.x,position.xy,pu);vR=iR;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const jellyFS = C => C + NIGHT + `varying float vT;varying vec4 vK;varying vec3 vP;varying vec2 vR;varying float vF;
void main(){if(vP.y<max(uClip,${Y}))discard;vec3 a=vR.y<.4?vec3(.95,.55,.60):vR.y<.75?vec3(.42,.70,.98):vec3(.70,.62,.95),c;float l=length(vP-uCam);
  if(vK.x<.5){float rib=smoothstep(.6,1.,abs(cos(vK.y*50.27)));float ve=vn(vec2(vK.y*60.,vK.z*9.+vR.x*9.));c=a*(vF*.80+.045+.13*rib*vK.z+.08*ve*vK.z)+vec3(1.1,.72,.50)*(exp(-vK.z*vK.z*9.)*.18+.20*exp(-pow((vK.z-.32)*13.,2.))*smoothstep(.3,.9,abs(sin(vK.y*12.566))))+a*smoothstep(.90,1.,vK.z)*.42;}
  else c=a*(vK.x<1.5?.62:.20)*pow(1.-vK.z,1.3)*(.7+.5*sin(vK.z*18.-uTime*2.5));
  gl_FragColor=vec4(hue(c)*(.62+.12*vK.w+1.9*vT)*uNight*exp(-l*.012)*smoothstep(1.2,5.,l),1.);}`;
// soft round lights: the hearts of the flowers, fireflies, and the dust behind the whale
const glowVS = `attribute vec4 iM;attribute vec4 iC;varying vec2 vQ;varying vec3 vC;varying vec3 vP;uniform float uTime,uNight;uniform vec3 uCam;uniform vec4 uSplash;${TONE}${SWIM}
void main(){vec3 c=iM.xyz;float s=iM.w,k=1.,r=iC.w;
  if(r<-1.5){float t=uSplash.w-(-r-2.)*2.6,a=iM.x,big=step(1.,s);vec3 b=uSplash.xyz;c=b+vec3(cos(a),0.,sin(a)*1.25)*(1.6+iM.y*max(t,0.))+vec3(0.,iM.z*t-2.5*t*t,0.);k=step(0.,t)*smoothstep(${Y}-.1,${Y}+.3,c.y)*mix(.75+.5*sin(uTime*7.+a*40.),smoothstep(0.,.5,t)*exp(-t*.8),big);}
  else if(r>1.5){float a=fract(uTime*.045+r*7.31);c=(uWhale*vec4(swim(vec3(c.x*(.4+a*1.7),c.y*(.4+a*1.4)+.2,4.+a*13.)),1.)).xyz;k=smoothstep(0.,.1,a)*(1.-a)*(.5+.5*sin(uTime*3.+r*90.));}
  else if(r>0.){c+=vec3(sin(uTime*.23+r*40.),sin(uTime*.31+r*70.)*.8,sin(uTime*.19+r*90.))*1.1;k=pow(.5+.5*sin(uTime*(.5+r)+r*200.),2.);}
  else if(r<0.)k=(WORLD==2?.45:1.)*(.85+.15*sin(uTime*.7))*smoothstep(.80,1.,uNight);
  else k=(1.-.75*smoothstep(12.,42.,uCam.z-c.z))*(WORLD==0?1.:0.);
  vec3 vr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),vu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(vr*position.x+vu*position.y)*s;vQ=position.xy;float l=length(c-uCam);vC=(r<0.&&r>-1.5?iC.rgb:hue(iC.rgb))*k*uNight*exp(-l*.012)*smoothstep(1.,4.,l);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const burstVS = n => `attribute vec4 iS;varying vec2 vQ;varying vec3 vC,vP;uniform vec4 uB[${n}],uBC[${n}];uniform float uTime,uNight;uniform vec3 uCam;${TONE}
void main(){int i=int(iS.x+.5);vec4 b=uB[i],q=uBC[i];float t=uTime-b.w,on=step(0.,t)*step(t,3.4),a=iS.y*6.2832,h=iS.z*1.7-.55,g=sqrt(max(0.,1.-h*h*.7)),z=q.w;
  vec3 d=vec3(cos(a)*g,h,sin(a)*g)*(.45+.75*iS.w);vec3 c=b.xyz+d*z*1.9*(1.-exp(-t*2.1))+vec3(sin(t*1.7+iS.w*30.)*.25,.42*t,cos(t*1.3+iS.y*30.)*.25)*min(t,1.);
  float s=(.10+.20*iS.w*iS.w)*(.7+.5*z);vec3 vr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),vu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  if(iS.w<.022){c=b.xyz;s=z*2.6;}                        // a soft flash in the middle
  vP=c+(vr*position.x+vu*position.y)*s*on;vQ=position.xy;vC=hue(q.rgb)*uNight*on*(iS.w<.022?exp(-t*2.4)*.7:exp(-t*.9)*smoothstep(3.4,2.2,t)*(.65+.5*sin(uTime*9.+iS.y*60.))*1.5);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const weatherVS = `attribute vec4 iS;varying vec2 vQ;varying vec4 vC;varying float vB;uniform float uTime,uKind,uAmt,uDark;void main(){
  vec3 box=vec3(26.,18.,26.),e=cameraPosition,p=iS.xyz*box;float w=iS.w*6.2832,k=uKind,big=iS.w*iS.w*iS.w;bool sea=k>1.5&&k<2.5;vB=sea&&iS.w>.62?1.:0.;float z=(iS.w-.62)/.38;z*=z;
  if(vB>.5){                                              // bubbles rise in strings from a few places in the sand, small ones slowly, large ones fast and swaying
    float c=floor(iS.x*7.),y=iS.y*18.+uTime*(.55+1.1*z);vec2 at=fract(vec2(c*.618+.13,c*.414+.37));p=vec3(at.x*26.+(iS.z-.5)*1.1+sin(y*1.7+w)*(.06+.22*z),y,at.y*26.+(fract(iS.z*7.3)-.5)*1.1+cos(y*1.4+w)*(.06+.22*z));}
  else p+=k<1.5?vec3(uTime*(1.1+iS.w)+sin(uTime*.5+w)*.6,-uTime*(1.0+.8*iS.w),cos(uTime*.4+w)*.6+uTime*.5):sea?vec3(sin(uTime*.23+w)*.5+uTime*.05,sin(uTime*.31+w*3.)*.3-uTime*.03,cos(uTime*.27+w)*.5):vec3(sin(uTime*.7+w)*.9+uTime*.3,uTime*(.7+1.1*iS.w),cos(uTime*.6+w)*.9);
  p=e+mod(p-e,box)-box*.5;float l=length(p-e),s=(k<1.5?.018+.032*iS.w*iS.w:vB>.5?.010+.034*z:sea?.006+.012*iS.w:.012+.026*iS.w*iS.w)*step(fract(iS.w*71.3),uAmt);
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy;
  float f=smoothstep(.5,2.,l)*smoothstep(13.,8.,l);vC=k<1.5?vec4(mix(vec3(.98),vec3(.60,.72,.98),uDark),.9*f):vB>.5?vec4(vec3(.62,.98,1.)*mix(1.,.5,uDark),f):sea?vec4(vec3(.55,.85,.80)*mix(1.,.6,uDark),.42*f):vec4(iS.w<.35?vec3(.05,.045,.045):vec3(3.4,.90,.13)*(.5+.5*sin(uTime*5.+w*9.)),f);
  float q=vB>.5?.16*sin(uTime*7.+w*5.)*smoothstep(.1,.6,z)-.10*z:0.;gl_Position=projectionMatrix*viewMatrix*vec4(p+(r*position.x*(1.-q)+u*position.y*(1.+q))*s,1.);}`;
// a bubble is a mirror for the bright surface above: light on top, a thin rim, nearly nothing in the middle
const weatherFS = `precision highp float;varying vec2 vQ;varying vec4 vC;varying float vB;void main(){float r=length(vQ);float a=smoothstep(1.,.1,r);if(vB>.5){float in_=smoothstep(1.,.86,r);a=in_*(.05+.34*smoothstep(.62,.97,r)*(.45+.55*vQ.y)+.62*smoothstep(.34,.0,abs(r-.70))*smoothstep(.35,.95,vQ.y/max(r,.01))+.16*smoothstep(.22,.0,abs(r-.72))*smoothstep(-.5,-1.,vQ.y/max(r,.01)));}if(a*vC.a<.01)discard;gl_FragColor=vec4(vC.rgb,a*vC.a);}`;
const flyVS = n => `attribute vec4 iS;varying vec3 vP,vC,vN;uniform vec4 uF[${n}];uniform float uTime;
void main(){int i=int(iS.x+.5);vec4 b=uF[i];float t=uTime-b.w,on=step(0.,t)*step(t,6.),a=iS.y*6.2832,e=1.-exp(-t*1.4);
  float an=a+t*(.5+iS.w)*(iS.z>.5?1.:-1.);vec3 c=b.xyz+vec3(cos(a),0.,sin(a))*(.3+1.6*iS.w)*e+vec3(cos(an),0.,sin(an))*.7*e+vec3(0.,t*(.35+.5*iS.z)+.18*sin(t*5.+a*3.),0.);
  float f=sin(t*(11.+5.*iS.z)+a*7.)*1.0+.25,s=(.10+.09*iS.w)*smoothstep(0.,.35,t)*smoothstep(6.,4.6,t)*on,u=abs(position.x);
  vec3 p=vec3(sign(position.x)*u*cos(f),u*sin(f),position.z);float h=-an-(iS.z>.5?0.:3.1416);p=vec3(p.x*cos(h)+p.z*sin(h),p.y+p.z*-.35,-p.x*sin(h)+p.z*cos(h));vP=c+p*s;vN=normalize(vec3(-sin(f)*sign(position.x+1e-4),cos(f),0.));
  vC=iS.w<.35?vec3(.80,.70,.58):iS.w<.65?vec3(.85,.36,.10):iS.w<.85?vec3(.75,.55,.30):vec3(.16,.42,.44);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flyFS = C => C + `varying vec3 vP,vC,vN;void main(){gl_FragColor=vec4(air(vC*(.42+.35*abs(vN.y))+vC*vec3(1.,.6,.25)*.25,vP),1.);}`;
const glowFS = `precision highp float;uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<max(uClip,${Y}))discard;gl_FragColor=vec4(vC*(exp(-r*5.)*.35+exp(-r*60.)*1.6)*(1.-r)*(WORLD==2?smoothstep(${Y},${Y}+2.2,vP.y):1.),1.);}`;                  // under water it fades out toward the sand

export async function build(J, less, beast, gl, mat, cast, twin, U, COMMON, tTree, phone) {
  const buf = J.bin; await MeshoptDecoder.ready;
  const solid = new THREE.Scene(), glow = new THREE.Scene(), u = x => ({ value: x }), uMir = u(new THREE.Matrix4()), uWhale = u(new THREE.Matrix4()), uSplash = u(new THREE.Vector4()), uDeep = u(new THREE.Vector3()), uHit = u(-99);
  const falls = [], HOME = [0];                                      // the floating islands and the flowers belong to the first round
  let LA, LB, JA, JB, lotus, bells, jellyShape;
  const add = (scene, g, m, order = 0, on) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; if (on) { o.userData.on = on; o.layers.mask = 0; } scene.add(o); return o; };
  const inst = (g, n, sets) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k in sets) o.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(sets[k]), sets[k].length / n)); o.instanceCount = n; return o; };
  const slot = (g, from) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k of ['iM', 'iR', 'iT']) o.setAttribute(k, from.attributes[k]); o.instanceCount = from.instanceCount; return o; };   // other shapes in the same places
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

  // shapes
  const shape = J.parts.map((c, k) => {
    const v = new Uint8Array(c.nv * 16), ix = new Uint8Array(c.ni * 4); MeshoptDecoder.decodeGltfBuffer(v, c.nv, 16, buf.subarray(c.v[0], c.v[0] + c.v[1]), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(ix, c.ni, 4, buf.subarray(c.i[0], c.i[0] + c.i[1]), 'TRIANGLES');
    if (c.nv === 6460) { const a = new Int16Array(v.buffer), k = 1 / c.st; for (let i = 0; i < c.nv; i++) { const x = a[i * 8] * c.st, y = a[i * 8 + 1] * c.st, z = a[i * 8 + 2] * c.st; if (y > .515 && x > .08 && x < .24 && z > -.37 && z < -.245) { a[i * 8] = .165 * k; a[i * 8 + 1] = .50 * k; a[i * 8 + 2] = -.215 * k; } } }      // one stone tip only hung on by a corner: tuck it into the rock it leaned on
    const g = new THREE.BufferGeometry(), at = (B, w, n, o, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new B(v.buffer), w), n, o, norm);
    g.setAttribute('aP', at(Int16Array, 8, 3, 0, false)); g.setAttribute('aN', at(Int8Array, 16, 3, 8, true)); g.setAttribute('aL', at(Uint8Array, 16, 2, 12, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1));
    const [from, long, ni] = less.isles[k], few = new Uint8Array(ni * 4), thin = new THREE.BufferGeometry(); MeshoptDecoder.decodeGltfBuffer(few, ni, 4, less.bin.subarray(from, from + long), 'TRIANGLES'); for (const n in g.attributes) thin.setAttribute(n, g.attributes[n]); thin.setIndex(new THREE.BufferAttribute(new Uint32Array(few.buffer), 1)); return { ...c, g, thin };
  });
  // islands of one shape. The mirror and the shadows get a light version of them, and on a phone so do the ones behind the next carving, which you never come close to
  const isles = (k, A, B, on) => { const m = mat(isleVS, isleFS(COMMON), { uStep: u(shape[k].st) }); for (const far of phone ? [false, true] : [false]) {
    const a = [], b = []; for (let i = 0; i < A.length; i += 4) if (!phone || A[i + 2] < -20 === far) { a.push(...A.slice(i, i + 4)); b.push(...B.slice(i, i + 4)); } if (!a.length) continue;
    const thin = inst(shape[k].thin, a.length / 4, { iM: a, iR: b }), o = add(solid, far ? thin : inst(shape[k].g, a.length / 4, { iM: a, iR: b }), m, 0, on); if (!far) twin(o, thin, -1e4); cast(true, { geometry: thin, material: m, userData: o.userData, get visible() { return o.visible; } }); } };
  for (let k = 0; k < 4; k++) {
    const A = [], B = []; ISLES.map((I, i) => [I, i]).filter(([I]) => I[0] === k).sort(([a], [b]) => b[4] - a[4]).forEach(([I, i]) => { A.push(I[2], I[3], I[4], I[1]); B.push(I[5], rnd(i), I[6], 0); });      // nearest first: what they hide is not drawn
    isles(k, A, B, HOME);
  }
  { // small stones circling the carving
    const g = new THREE.IcosahedronGeometry(1, 2), P = g.attributes.position, n = P.count, a = new Float32Array(n * 3), l = new Float32Array(n * 2).fill(1), p = new THREE.Vector3();
    for (let i = 0; i < n; i++) { p.fromBufferAttribute(P, i).normalize(); const r = .62 + .22 * Math.sin(p.x * 5 + 1) * Math.sin(p.y * 4) + .16 * Math.sin(p.z * 7 + p.x * 3); p.multiplyScalar(r); p.y *= 1.25; p.toArray(a, i * 3); }
    const h = new THREE.BufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(a, 3)); h.computeVertexNormals(); const o = new THREE.BufferGeometry(); o.setAttribute('position', h.attributes.position); o.setAttribute('aP', h.attributes.position); o.setAttribute('aN', h.attributes.normal); o.setAttribute('aL', new THREE.BufferAttribute(l, 2));
    const A = [], B = [], N = 34; for (let i = 0; i < N; i++) { A.push(0, (rnd(i + 40) - .5) * .5, 0, .08 + .26 * rnd(i) ** 2); B.push(rnd(i + 9) * 6, (i + rnd(i + 70) * .8) / N, rnd(i + 5), 3.5 + 1.5 * rnd(i + 30)); }
    add(solid, inst(o, N, { iM: A, iR: B }), mat(isleVS, isleFS(COMMON), { uStep: u(1) })); }

  // trees and waterfalls on the islands
  const turn = (I, x, y, z) => { const c = Math.cos(I[5]), s = Math.sin(I[5]); return [I[2] + (x * c + z * s) * I[1], I[3] + y * I[1], I[4] + (-x * s + z * c) * I[1]]; };
  const quad = new THREE.BufferGeometry(); quad.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0]), 3)); quad.setIndex([0, 1, 2, 0, 2, 3]);
  { const A = [], B = [], C = []; ISLES.forEach((I, i) => { const t = shape[I[0]].top, n = Math.min(t.length / 3, 5 + 9 * rnd(i + 50) | 0); for (let j = 0; j < n; j++) { const q = turn(I, t[j * 3], t[j * 3 + 1], t[j * 3 + 2]); A.push(...q, I[1] * (.17 + .24 * rnd(i * 31 + j) ** 1.6)); B.push(0, rnd(i), 0, I[1]); C.push(rnd(i * 17 + j), (rnd(i + 80) + .35 * rnd(i * 7 + j)) % 1, 0); } });
    add(solid, inst(quad, A.length / 4, { iM: A, iR: B, iT: C }), mat(treeVS, treeFS(COMMON), { tT: u(tTree) }, { side: THREE.DoubleSide }), 0, HOME); }
  { const pos = [], ix = [], n = 26; for (let i = 0; i <= n; i++) for (let j = 0; j < 5; j++) { pos.push(j / 2 - 1, i / n, 0); if (i < n && j < 4) { const k = i * 5 + j; ix.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const A = [], B = [], C = []; for (const [i, off] of FALLS) { const I = ISLES[i], q = ((Math.round((off - I[5]) / (2 * Math.PI) * 24) % 24) + 24) % 24, a = q / 24 * 2 * Math.PI, r = shape[I[0]].rim, e = r[q * 2] * .96, p = turn(I, Math.sin(a) * e, r[q * 2 + 1] + .01, Math.cos(a) * e); A.push(...p, Math.min(p[1] - NIGHTW + 1, I[1] * 1.9)); B.push(a + I[5], rnd(i), 0, I[1]); C.push(I[1] * .055 + .12, 0); }
    for (let i = 0; i < A.length; i += 4) falls.push([A[i], A[i + 1] - A[i + 3] * .7, A[i + 2], C[i / 2] * (A[i + 1] - NIGHTW > B[i + 3] * 1.9 ? .5 : 1)]);      // for the sound: the ones that end in the air are softer
    add(glow, inst(g, A.length / 4, { iM: A, iR: B, iF: C }), mat(fallVS, fallFS(COMMON), {}, light), 0, HOME);
    const P = [], Q = []; for (let i = 0; i < A.length; i += 4) { if (A[i + 1] - NIGHTW > B[i + 3] * 1.9) continue; for (let j = 0; j < 9; j++) { const w = C[i / 2] * (1.8 + 1.4 * rnd(i + j)); P.push(A[i] + Math.sin(B[i]) * 1.35, NIGHTW, A[i + 2] + Math.cos(B[i]) * 1.35, j ? w * 1.5 : w * 7); Q.push(j ? (j - 1) / 8 : -1, rnd(i * 3 + j), rnd(i * 5 + j)); } }
    add(glow, inst(new THREE.PlaneGeometry(2, 2), P.length / 4, { iM: P, iR: Q }), mat(sprayVS, sprayFS(COMMON), {}, light), 0, HOME); }

  // lotus flowers, close to the way through
  const G = [], GC = [];
  const uBloom = u(new THREE.Vector4()), uHeart = u(new THREE.Vector4(path(LOTUSZ)[0], NIGHTW, LOTUSZ, 7.6)), uRise = u(-9), uDrawn = u(-9);
  const petals = (nu, nv) => { const pos = [], K = [], ix = []; let base = 0;
    [[9, 0], [8, .5], [6, 1]].forEach(([n, ly]) => { for (let q = 0; q < n; q++) { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(i / nu * 2 - 1, j / nv, 0); K.push((q + ly) / n * 6.2832, ly); if (i < nu && j < nv) { const k = base + j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } base += (nu + 1) * (nv + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(ix); return g; };
  { const g = phone ? petals(4, 9) : petals(6, 12), A = [], B = [], N = 52; for (let i = 0; i < N; i++) { const z = 8 + 104 * (i + rnd(i)) / N, x = (i % 2 ? 1 : -1) * (2.6 + 17 * rnd(i + 20) ** 1.8), s = (.55 + 1.9 * rnd(i + 60) ** 2.2) * (Math.hypot(x, z - LOTUSZ) < 11 ? .45 : 1), hue = rnd(i + 90), cx = path(z)[0]; A.push(x + cx, z, s, rnd(i + 7)); B.push(hue, 0);
      G.push(x + cx, NIGHTW + .30 * s, z, s * 1.7); GC.push(.80, .42, .20, 0); }
    LA = A; LB = B; lotus = inst(g, N, { iM: A, iR: B, iT: new Array(N).fill(-99) }); twin(add(solid, lotus, mat(lotusVS(false), lotusFS(COMMON), {}, { side: THREE.DoubleSide }), 0, HOME), slot(petals(3, 5), lotus), -1e4); }
  // the giant one in the middle of the lake
  { const h = uHeart.value; cast(true, add(solid, inst(petals(10, 26), 1, { iM: [h.x, h.z, h.w, .4], iR: [.3, 0], iT: [-99] }), mat(lotusVS(true), lotusFS(COMMON, true), { uBloom }, { side: THREE.DoubleSide }), 0, [0])); }
  // the pillars
  const uPillars = (() => { const pos = [], nor = [], K = [], c = i => [Math.cos(i / 3 * Math.PI) * .5, Math.sin(i / 3 * Math.PI) * .5], put = (x, y, z, n, e) => { pos.push(x, y, z); nor.push(...n); K.push(e, 0, 0); };
    for (let i = 0; i < 6; i++) { const [a, b] = c(i), [d, e] = c(i + 1), m = (i + .5) / 3 * Math.PI, n = [Math.cos(m), 0, Math.sin(m)], x = (a + d) / 2, z = (b + e) / 2, up = [0, 1, 0]; for (const [p, q, r2, s2] of [[a, b, x, z], [x, z, d, e]]) { const l = p === a && q === b ? 0 : .25, r = .25 - l; for (const [X, y, Z, k] of [[p, 0, q, l], [p, 1, q, l], [r2, 1, s2, r], [p, 0, q, l], [r2, 1, s2, r], [r2, 0, s2, r]]) put(X, y, Z, n, k); } put(0, 1, 0, up, .433); put(d, 1, e, up, 0); put(a, 1, b, up, 0); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex([...Array(pos.length / 3).keys()]);
    const A = [], B = [], A2 = [], B2 = []; for (let j = 0; j < 62; j++) for (let i = -17; i <= 17; i++) { const n = j * 41 + i + 60, z = 108 - j * 3.05, x = (i + (j & 1) * .5) * 3.5 + (z > 0 ? path(z)[0] : 0), off = Math.abs(x - (z > 0 ? path(z)[0] : 0)), far = Math.hypot(x, z + 5.2); if (off < 6.2 && z > -34 || far < 13 || rnd(n + 7000) < .30) continue; const clump = .5 + .5 * Math.sin(x * .23 + 2 * Math.sin(z * .09)) * Math.sin(z * .17 + x * .05), early = z > 46 && clump > .58 && rnd(n + 7400) < .62; (early ? A2 : A).push(x, z, (.7 + 1.1 * rnd(n + 7100)) + (.18 + .82 * clump ** 1.6) * (1.2 + .34 * Math.min(off, 34)) * (.55 + .75 * rnd(n + 7200)), 3.1); (early ? B2 : B).push(far, rnd(n + 7300)); }
    cast(true, add(solid, inst(g, A2.length / 4, { iM: A2, iR: B2 }), mat(pillarVS, pillarFS(COMMON), { uRise: u(999) }, { side: THREE.DoubleSide }), 0, [4]));      // a few groups stand there from the start, or the lake would be empty
    cast(true, add(solid, inst(g, A.length / 4, { iM: A, iR: B }), mat(pillarVS, pillarFS(COMMON), { uRise }, { side: THREE.DoubleSide }), 0, [4])); })();
  const skyLines = add(glow, new THREE.BufferGeometry(), mat(skyLineVS, skyLineFS(COMMON), { uDrawn }, light), 3, [4]); let lineLong = 0;

  // jellyfish
  { const pos = [], K = [], ix = []; let b = 0; const nu = 32, nv = 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(i / nu, j / nv, 0); K.push(0, 0, 0); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } b = (nu + 1) * (nv + 1);
    const arm = (type, a, n) => { for (let j = 0; j <= n; j++) for (const x of [-1, 1]) { pos.push(x, j / n, 0); K.push(type, a, 0); } for (let j = 0; j < n; j++) { const k = b + j * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } b += (n + 1) * 2; };
    for (let i = 0; i < 16; i++) arm(1, i / 16, 18); for (let i = 0; i < 5; i++) arm(2, i / 5 + .03, 20);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix);
    const A = [], B = [], N = 22; for (let i = 0; i < N; i++) { const z = 10 + 96 * (i + rnd(i + 3) * .8) / N, side = i % 2 ? 1 : -1; A.push(path(z)[0] + side * (4.2 + 10 * rnd(i + 13)), 1.2 + 9 * rnd(i + 33), z, .45 + 1.25 * rnd(i + 53) ** 1.7); B.push(rnd(i + 73), rnd(i + 93)); }
    JA = A; JB = B; jellyShape = g; bells = inst(g, N, { iM: A, iR: B, iT: new Array(N).fill(-99) }); add(glow, bells, mat(jellyVS, jellyFS(COMMON), {}, light), 0, [0, 2]); }

  // whale, and its trail of dust
  const oneMore = w => [beast.g, mat(whaleVS, whaleFS(COMMON), { uStep: u(beast.st), uWhale: w, uHit })];
  const whales = [uWhale, u(new THREE.Matrix4()), u(new THREE.Matrix4())].map(w => { const o = add(solid, ...oneMore(w)); cast(true, o); return { w, o }; });
  const POD = [[0, 0, 0, 0, 2.9], [3.0, 9.5, -1.5, 0, 1.45], [6.5, -8, -2, 0, 1.1], [0, 0, 0, 0, 3.2], [7, 6, -3.5, 0, 1.9], [13, -7, 1.5, 0, 2.4]];                     // each whale: how far behind, offset, size
  for (let i = 0; i < 320; i++) { G.push((rnd(i + 200) - .5) * 2.6, (rnd(i + 500) - .5) * 1.6, 0, .12 + .30 * rnd(i + 800) ** 3); const h = rnd(i + 900); GC.push(...(h < .5 ? [.40, .52, .72] : [.46, .50, .60]), 2 + rnd(i + 40)); }
  for (let i = 0; i < 420; i++) { const z = 4 + 112 * rnd(i + 1100), h = rnd(i + 1700); G.push(path(z)[0] + (rnd(i + 1300) - .5) * 38, NIGHTW + .5 + 15 * rnd(i + 1500) ** 1.6, z, .09 + .20 * rnd(i + 1900) ** 3); GC.push(...(h < .8 ? [1.35, .95, .42] : [.55, 1.0, .9]), .01 + .98 * rnd(i + 2100)); }
  G.push(0, 0, -6.4, 15, 0, 0, -6.3, 5.5); GC.push(1.5, .52, .16, -1, 2.4, 1.0, .40, -1);   // warm light around the carving
  for (let i = 0; i < 900; i++) { const h = rnd(i + 2500), v = rnd(i + 2600); G.push(rnd(i + 2700) * 6.2832, .5 + 4.2 * rnd(i + 2800), 5 + 11 * v, .20 + .55 * rnd(i + 2900) ** 2.5); GC.push(...(h < .6 ? [.62, .74, .92] : [.80, .86, .96]), -2.001 - rnd(i + 3100)); }   // the splash
  for (let i = 0; i < 26; i++) { G.push(rnd(i + 3200) * 6.2832, 1 + 1.6 * rnd(i + 3300), 3.5 + 5 * rnd(i + 3400), 4 + 5 * rnd(i + 3500)); GC.push(.34, .50, .78, -2.001 - .8 * rnd(i + 3600)); }
  const sq = new THREE.BufferGeometry(); sq.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); sq.setIndex([0, 1, 2, 0, 2, 3]);
  add(glow, inst(sq, G.length / 4, { iM: G, iC: GC }), mat(glowVS, glowFS, { uWhale, uSplash }, light));

  // lake
  const lg = new THREE.PlaneGeometry(1800, 1300); lg.rotateX(-Math.PI / 2); lg.translate(0, NIGHTW, -480); const tMir = u(null), lake = add(solid, lg, mat(lakeVS, lakeFS(COMMON), { uMir, tMir, uDeep }), 4);

  // little bursts of light, one for each touch
  const NB = 12, uB = u(Array.from({ length: NB }, () => new THREE.Vector4(0, 0, 0, -99))), uBC = u(Array.from({ length: NB }, () => new THREE.Vector4())); let nb = 0;
  const seeds = (n, per) => { const S = []; for (let i = 0; i < n; i++) for (let j = 0; j < per; j++) S.push(i, rnd(i * 91 + j + 3000), rnd(i * 57 + j + 4000), rnd(i * 23 + j + 5000)); return S; };
  const burst = inst(sq, NB * 46, { iS: seeds(NB, 46) }); add(glow, burst, mat(burstVS(NB), glowFS, { uB, uBC }, light));
  // by day: paper butterflies
  const NF = 6, uF = u(Array.from({ length: NF }, () => new THREE.Vector4(0, 0, 0, -99))); let nf = 0;
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.35, 1, 0, -.75, .82, 0, .05, 0, 0, -.35, .82, 0, .05, 0, 0, .12, 0, 0, .10, .82, 0, .05, .60, 0, .62, 0, 0, -.35, -.82, 0, .05, -1, 0, -.75, 0, 0, -.35, 0, 0, .12, -.82, 0, .05, 0, 0, .10, -.60, 0, .62, -.82, 0, .05], 3));
  const paper = new THREE.Mesh(inst(wing, NF * 16, { iS: seeds(NF, 16) }), mat(flyVS(NF), flyFS(COMMON), { uF }, { side: THREE.DoubleSide })); paper.frustumCulled = false; paper.visible = false;
  const spark = (x, y, z, t, col, size) => { uB.value[nb].set(x, y, z, t); uBC.value[nb].set(...col, size); nb = (nb + 1) % NB; };

  // snow, petals or sparks, always around the camera
  const fall = new THREE.Scene(), fallU = { uKind: u(0), uAmt: u(0), uDark: u(0) }, FS = []; for (let i = 0; i < 1500; i++) FS.push(rnd(i + 6000), rnd(i + 7000), rnd(i + 8000), rnd(i + 9000));
  add(fall, inst(sq, 1500, { iS: FS }), mat(weatherVS, weatherFS, fallU, { transparent: true, depthWrite: false }));
  // the first jellyfish and fireflies, already out by the stone ring at sunset
  const dusk = new THREE.Group(), DA = [], DB = [], DM = [], DC = []; [[-8, 4.5, -166, 1.0], [9, 7, -178, 1.25], [-6, 9.5, -192, .8], [7.5, 3.5, -200, .9], [-11, 6, -205, 1.3]].forEach((q, i) => { DA.push(...q); DB.push(rnd(i + 11), [.1, .6, .9, .2, .6][i]); });
  const early = inst(jellyShape, 5, { iM: DA, iR: DB, iT: new Array(5).fill(-99) }), jd = new THREE.Mesh(early, mat(jellyVS, jellyFS(COMMON), { uNight: U.uDusk }, light));
  for (let i = 0; i < 110; i++) { DM.push((rnd(i + 5100) - .5) * 40, -1.8 + 9 * rnd(i + 5200) ** 1.7, -118 - 98 * rnd(i + 5300), .10 + .16 * rnd(i + 5400) ** 2); DC.push(1.6, .95, .45, .01 + .98 * rnd(i + 5500)); }
  const jm = new THREE.Mesh(inst(sq, 110, { iM: DM, iC: DC }), mat(glowVS, glowFS, { uWhale, uSplash, uNight: U.uDusk }, light)); jd.frustumCulled = jm.frustumCulled = false; jd.renderOrder = jm.renderOrder = 8; dusk.add(jd, jm);
  add(glow, inst(sq, 420, { iS: seeds(1, 420).map((v, i) => i % 4 ? v : i / 4) }), mat(seedVS, glowFS, { uBloom, uHeart }, light), 2, [0]);
  const dayBurst = new THREE.Mesh(burst, mat(burstVS(NB), glowFS, { uB, uBC, uNight: u(1) }, light)); dayBurst.frustumCulled = false; dayBurst.renderOrder = 9;

  const pos = new THREE.Vector3(), ahead = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3(), q = new THREE.Vector3(), inv = new THREE.Matrix4();
  let ph = 200, before = 200, lastT = 0, place = 0, many = 0;
  const ringAt = (i, x, z, age, power) => { const v = U.uRip.value[i]; if (age > 0 && age < 9) v.set(x, z, U.uTime.value - age, power); else v.w = 0; };
  const jelly = (A, B, i, t, o) => o.set(A[i * 4] + Math.sin(t * .11 + B[i * 2] * 33) * .9, A[i * 4 + 1] + Math.sin(t * .16 + B[i * 2] * 20) * 1.4, A[i * 4 + 2]);
  const world = {
    falls, source: (name, v) => { const s = world.spine; return name === 'whale' ? v.setFromMatrixPosition(whales[0].w.value) : name === 'splash' ? v.set(uSplash.value.x, NIGHTW, uSplash.value.z) : (name === 'roar' || name === 'flame') && s ? v.copy(s[0]) : v.set(uHeart.value.x, NIGHTW + 3, uHeart.value.z); },      // where a sound of that name comes from
    solid, glow, lake, uMir, tMir, paper, dusk, fall, dayBurst, ph: () => ph,
    isles(w, k, A, B) { isles(k, A, B, [w]); },
    kit: { inst, shape, sq, LA, JA, light, uSplash, uHit, turn, path, whale: oneMore, slotA: g => slot(g, lotus), slotB: g => slot(g, bells) },
    round(r, w) { place = w; many = r.whales; world.hush = 0; world.free = false; ph = before = 200; fallU.uKind.value = r.fall; fall.visible = r.fall > 0; },
    weather(amount, dark) { fallU.uAmt.value = amount; fallU.uDark.value = dark; }, lift: 0, side: 0, show: 200, spine: null, event: null, spark, hush: 0, free: false,      // hush: how quiet it is just now. free: what you cut open in the canyon has come along
    get comes() { return place !== 1 && place !== 3 || world.free; },                      // no whale if it is still under the ice, no dragon if the lava is still in the rock
    flutter(at, t) { uF.value[nf].set(at.x, at.y, at.z, t); nf = (nf + 1) % NF; paper.visible = true; },
    // The lines drawn in the canyon, hung up in the sky. strokes: lists of points, as they were on the screen
    lines(strokes) {
      const all = strokes.flat(), P = [], S = [], ix = []; lineLong = 0; if (all.length > 1) { const x0 = Math.min(...all.map(q => q[0])), x1 = Math.max(...all.map(q => q[0])), y0 = Math.min(...all.map(q => q[1])), y1 = Math.max(...all.map(q => q[1])), k = Math.min(74 / Math.max(x1 - x0, .05), 31 / Math.max(y1 - y0, .05), 90), X = -10 - (x0 + x1) / 2 * k, Y0 = Math.max(27, 11 + (y1 - y0) * k / 2) - (y0 + y1) / 2 * k;
        strokes.forEach((L, n) => { const q = L.map(([x, y]) => [x * k + X, y * k + Y0]); q.forEach(([x, y], i) => { const a = q[Math.max(0, i - 1)], b = q[Math.min(q.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l; if (i) lineLong += Math.hypot(x - a[0], y - a[1]) * (i < q.length - 1 ? 1 : 1); const o = P.length / 3; for (const e of [-1, 1]) { P.push(x + nx * e * 1.15, y + ny * e * 1.15, -78); S.push(e, lineLong, n % 8); } if (i) ix.push(o - 2, o - 1, o, o - 1, o + 1, o); }); }); }
      skyLines.geometry.dispose(); const g = skyLines.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 3)); g.setIndex(ix); skyLines.visible = ix.length > 0;
    },
    // Each round's big moment. ph is how far it has come, in the same metres as d: first it gets quiet, at BREACH it begins.
    // Once it has begun it keeps going by itself, even if the visitor stops scrolling.
    move(d, time) {
      const gone = time - lastT, dt = Math.min(.1, Math.max(0, gone)); lastT = time; if (d > 118 || gone <= 0 || gone > .5) ph = d; else ph = Math.max(Math.min(ph, d), ph - dt * (world.hush > .2 ? 8 : 15));      // it may hurry to keep up with you, but never faster than a big animal can
      if (ph < (place === 2 || place === 3 ? 118 : 108) && ph > 14) ph -= dt * 4.2;
      if (place === 3) ph = world.show;                   // the dragon keeps its own time: see fly in worlds.js
      const come = world.comes, whale = place === 1 && come, [h0, h1, h2, h3] = QUIET[place]; world.hush = come ? sm(h0, h1, ph) * (1 - sm(h2, h3, ph)) : 0; whales.forEach(({ o }, i) => { o.visible = come && i < many; });
      whales.forEach(({ w, o }, i) => { if (!o.visible) return; const [late, x, y, z, k] = POD[place === 2 ? i + 3 : i], a = ph + late; whaleAt(a, pos, WAYS[place]); whaleAt(a - .6, ahead, WAYS[place]); up.set(Math.sin(a * .11 + i) * .20, 1, 0); m.lookAt(pos, ahead, up); w.value.copy(m).scale(up.set(k, k, k)).setPosition(pos.add(up.set(x + world.side * sm(50, 64, a), y, z))); });
      const t = whale ? (BREACH - ph) / 4.2 : -9, t1 = (BREACH - ph) / 4.2, sx = world.side - 10; uSplash.value.set(sx, NIGHTW, 27, t); ringAt(6, sx, 27, t, 3.2); ringAt(7, sx + 1, 30, t - 2.4, 2.6);
      if (place === 0) { const h = uHeart.value; uBloom.value.set(sm(92, 78, ph), Math.max(sm(82, 63, ph), sm(76, 56, d) * sm(90, 80, ph)), (74 - ph) / 4.2 + Math.max(0, ph < 14.1 ? time - (world.rest ??= time) : (world.rest = undefined, 0))); ringAt(6, h.x, h.z, (90 - ph) / 4.2, 1.7); ringAt(7, h.x, h.z, (85 - ph) / 4.2, 2.2); }
      if (place === 4) { uRise.value = t1; uDrawn.value = (t1 - 3.2) / 6 * Math.max(30, lineLong); }
      if (place === 0) uDeep.value.set(uHeart.value.x, uHeart.value.z, sm(103, 86, ph) * (1 - .75 * sm(82, 66, ph))); else uDeep.value.set(world.side - 11, 24, whale ? sm(99, 86, ph) * (1 - sm(BREACH, BREACH - 9, ph)) : 0); world.lift = come ? place === 0 ? .20 * bump(ph, 50, 9) : place === 4 ? .22 * bump(ph, 58, 12) : .44 * bump(ph, 67, 8) : 0;
      const cross = at => before > at && ph <= at && before - ph < 14; if (world.event && dt > 0 && come) {
        if (place === 0) { if (cross(90)) world.event('swell', 1); if (cross(79)) world.event('bloom', 1); } if (place === 4 && cross(BREACH)) world.event('rise', 1);
        if (place === 1) { if (cross(BREACH)) world.event('splash', 1); if (cross(82)) world.event('whale', 1); if (cross(32)) world.event('whale', .55); }
        if (place === 2) { if (cross(97)) world.event('whale', 1); if (cross(66)) world.event('whale', 1); if (cross(32)) world.event('whale', .55); } if (place === 3) { if (cross(80)) world.event('roar', .6); if (cross(72)) world.event('roar', 1); if (cross(75)) world.event('flame', 1); if (cross(32)) world.event('roar', .55); }
      } before = ph;
    },
    // What is under the finger? Lights it up, unless we are only looking.
    touch(eye, v, t, look, evening) {
      let best = null, far = 1e9; const test = (c, r, kind, i) => { q.copy(c).sub(eye); const a = q.dot(v); if (a < .5 || a > far) return; const off = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if (off < r + a * .022) { far = a; best = { kind, i, at: c.clone() }; } };
      if (evening) { for (let i = 0; i < 5; i++) test(jelly(DA, DB, i, t, pos), 1.15 * DA[i * 4 + 3], 'jelly', i); if (best) { early.attributes.iT.setX(best.i, t); early.attributes.iT.needsUpdate = true; best.note = best.i * 2; } return best; }
      if (place !== 4) for (let i = 0; i < LA.length / 4; i++) test(pos.set(LA[i * 4], NIGHTW + .35 * LA[i * 4 + 2], LA[i * 4 + 1]), .8 * LA[i * 4 + 2], 'flower', i);
      for (let i = 0; i < JA.length / 4; i++) test(jelly(JA, JB, i, t, pos), 1.15 * JA[i * 4 + 3], 'jelly', i);
      if (place === 0) test(pos.set(uHeart.value.x, NIGHTW + 1.6, uHeart.value.z), uBloom.value.x > .5 ? 3.4 : -9, 'lotus', 0); else if (place === 3) { if (world.spine && world.free) for (const i of [2, 9, 16, 24]) test(world.spine[i], 2.6, 'whale', 0); } else if (many && world.comes) for (const z of [-3.6, -1.4, .8, 3]) { pos.set(0, 0, z).applyMatrix4(uWhale.value); if (pos.y > NIGHTW) test(pos, 3.6, 'whale', 0); }
      test(pos.set(0, 0, -5.2), 2.4, 'carving', 0);
      if (!best || look) return best; const { kind, i, at } = best;
      if (kind === 'flower') { const h = LB[i * 2]; lotus.attributes.iT.setX(i, t); lotus.attributes.iT.needsUpdate = true; spark(at.x, at.y + .3, at.z, t, h < .55 ? [1.5, .6, .9] : h < .8 ? [1, .7, 1.6] : [.6, 1.3, 1.5], .8 + .5 * LA[i * 4 + 2]); best.note = 8 - Math.round(LA[i * 4 + 2] * 2.6) + i % 3; }
      if (kind === 'jelly') { const h = JB[i * 2 + 1]; bells.attributes.iT.setX(i, t); bells.attributes.iT.needsUpdate = true; spark(at.x, at.y, at.z, t, h < .4 ? [1.4, .5, 1] : h < .75 ? [.4, .9, 1.6] : [.9, .6, 1.6], 1.5); best.note = (i * 3) % 8; }
      if (kind === 'lotus') { best.kind = 'flower'; spark(at.x, at.y + 1, at.z, t, [1.8, .9, .7], 4); best.note = 0; }
      if (kind === 'whale') { uHit.value = t; spark(at.x, at.y, at.z, t, [.7, 1.1, 1.8], 4); best.note = 0; }
      if (kind === 'carving') { spark(at.x, at.y, at.z, t, [1.8, 1, .4], 3.2); best.note = 5; }
      return best;
    }
  };
  return world;
}
const BREACH = 85, LOTUSZ = 50;                          // BREACH: the big moment begins when ph gets here. LOTUSZ: where the giant lotus grows
const QUIET = [[108, 102, 90, 84], [108, 102, 88, 84], [119, 114, 100, 93], [112, 106, 83, 78], [108, 102, 87, 84]];      // when it gets quiet, and when that ends
// where the whale is: [ph, x, y, z]
const JUMP = [[125, -18, -34, -4], [100, -15, -30, 13], [90, -12.5, -19, 20], [83, -10, -5, 26], [76, -6.5, 8, 34], [69, -2, 15, 47], [62, 3, 17, 63], [54, 11, 16.5, 85], [46, 28, 16, 96], [38, 47, 17, 66], [29, 40, 20, 16], [20, 12, 25, -48], [9, -34, 31, -92], [0, -70, 34, -110]];
// the other rounds: under the sea a pod comes out of the blue and passes over you, in the fire the dragon leaves its circle above the stone ring, swoops down in front of you, turns, and flies over your head and back to its circle
const SEA = [[130, 26, 8, -90], [112, 20, 7, -46], [96, 11, 5, 4], [86, 4, 5, 28], [77, -3, 8, 44], [68, -4, 11, 62], [59, 3, 12, 82], [50, 16, 11, 100], [41, 38, 10, 78], [32, 40, 11, 30], [22, 20, 14, -24], [11, -16, 18, -66], [0, -44, 20, -96]];
const COIL = [[116, 40, 48, 44], [108, 42, 43, 20], [100, 32, 35, -10], [92, 14, 26, -26], [85, -4, 19, -16], [80, -5, 15, 8], [76, -2.6, 12.6, 28], [74, -1.4, 12, 36], [70, -1, 13, 42], [65, -1, 13.5, 51], [60, -2, 14, 66], [54, -6, 15.5, 86], [46, -28, 17, 98], [38, -44, 18, 70], [30, -34, 17, 32], [22, -8, 19, 4], [13, 24, 22, -34], [0, 60, 30, -90], [-12, 92, 42, -52], [-24, 86, 50, 6], [-48, 60, 52, 50]];
export const dragon = (ph, o) => whaleAt(ph, o, COIL);
function whaleAt(ph, o, WAY) {
  let i = 0; while (i < WAY.length - 2 && ph < WAY[i + 1][0]) i++; const a = WAY[i], b = WAY[i + 1], z = WAY[Math.max(0, i - 1)], c = WAY[Math.min(WAY.length - 1, i + 2)], h = b[0] - a[0], t = Math.min(1, Math.max(0, (ph - a[0]) / h)), t2 = t * t, t3 = t2 * t;
  const f = k => { const ma = (b[k] - z[k]) / (b[0] - z[0]), mb = (c[k] - a[k]) / (c[0] - a[0]); return (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * ma + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * mb; };
  return o.set(f(1), f(2), f(3));
}
const WAYS = [JUMP, JUMP, SEA, COIL, JUMP];
// the way through, d metres before the carving: [sideways, height]
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bump = (d, at, w) => Math.exp(-(((d - at) / w) ** 2));
export function path(d) { const on = sm(5, 40, d); return [Math.sin(d * .068 + .2) * 4.4 * on, on * (-1.5 - 1.3 * bump(d, 98, 13) + 6.4 * bump(d, 66, 15) - 1.35 * bump(d, 31, 11) + 8.5 * sm(86, 120, d))]; }
