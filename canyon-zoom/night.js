// The night world behind the stone ring: paper islands floating over a mirror lake, a ringed planet,
// a whale full of stars, lotus flowers that open as you come near, and jellyfish drifting up.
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
vec3 airN(vec3 v){float up=max(v.y,0.),g=max(dot(normalize(vec3(v.x,0.,v.z)),vec3(.10,0.,-1.)),0.);vec3 c=mix(vec3(.050,.062,.105),vec3(.0045,.0085,.026),smoothstep(0.,.55,up));return c+(vec3(.62,.235,.085)*exp(-up*17.)+vec3(.20,.095,.105)*exp(-up*6.5))*(.08+.92*g*g*g*g)*.27;}      // deep blue, with the last of the sunset at the horizon
vec3 far(vec3 c,vec3 p){
#if WORLD>0
  return fog(c,p);
#endif
  vec3 d=p-uCam;float l=length(d);return mix(c,airN(d/l),1.-exp(-pow(l*.0050,1.7)));}
vec3 lit(vec3 c,vec3 n,vec3 p,float ao,float up){
  vec3 v=normalize(uCam-p),q=vec3(0.,0.,-5.2)-p;float r2=dot(q,q);
  vec3 l=vec3(.060,.080,.145)*(.55+.45*n.y)*ao+vec3(.62,.70,.95)*max(dot(n,KEY),0.)*up*live(p+n*.1)+vec3(1.6,.75,.25)*max(dot(n,normalize(q)),0.)*24./(24.+r2);
  return c*l+vec3(.30,.36,.55)*pow(1.-max(dot(n,v),0.),3.5)*.10*ao;
}`;

/* ---------- sky ---------- */
const skyVS = `varying vec3 vV;void main(){vV=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*900.+cameraPosition,1.);}`;
const skyFS = C => C + NIGHT + `varying vec3 vV;
void main(){
  vec3 v=normalize(vV);
#if WORLD>0
  gl_FragColor=vec4(dome(v),1.);return;
#endif
  vec3 c=airN(v)+night(v,.95);float y=max(v.y,0.);
  c=moon(c,v,normalize(vec3(-.50,.64,-1.)),.040,vec3(1.15,1.13,1.05),normalize(vec3(-.42,.30,.80)));
  // the planet: Jupiter's clouds, from space probe pictures, with rings of dust and ice around it
  float dc=dot(v,BIG),R=.235,q=sqrt(max(1.-dc*dc,0.)),aa=fwidth(q)+1e-5,b=(1.-smoothstep(R-aa,R+aa,q))*step(0.,dc),t1=dc-sqrt(max(R*R-q*q,0.));
  vec3 L=normalize(vec3(-.70,.42,.42)),n=(v*t1-BIG)/R,ax=normalize(vec3(.34,.90,.27)),e1=normalize(cross(ax,vec3(0.,0.,1.))),e2=cross(e1,ax);
  c+=vec3(.50,.42,.36)*exp(-max(q-R,0.)*13.)*(1.-b)*.10*step(0.,dc);
  if(b>0.){vec2 g=vec2(atan(dot(n,e1),dot(n,e2))/6.2832+.62+uTime*.0004,.5+asin(clamp(dot(n,ax),-1.,1.))/3.1416);vec3 t=texture2D(tJup,vec2(fract(g.x),g.y)).rgb;t=t*t*.75+t*.45;float nl=dot(n,L),li=smoothstep(-.10,.95,nl),mu=max(dot(n,-v),0.);
    vec3 pl=t*vec3(1.05,.95,.84)*li*(.35+.65*pow(mu,.55))*1.25+vec3(.10,.16,.30)*pow(1.-mu,3.)*smoothstep(-.35,.35,nl)*.8;
    float rn=dot(BIG,ax),k=dot(n,ax)/max(dot(L,ax),.05);vec3 sp=n-L*k;float rs=length(sp);if(k<0.)pl*=1.-.55*smoothstep(1.35,1.5,rs)*smoothstep(2.35,2.2,rs);      // the shadow of the rings
    c=mix(c,pl+airN(v)*.55,b);}
  { float dn=dot(v,ax),t2=dot(BIG,ax)/dn;vec3 p=v*t2-BIG;float r=length(p)/R,w=fwidth(r);if(t2>0.&&w<.5){
      float gap=vn(vec2(r*15.,1.))*.45+vn(vec2(r*47.,4.))*.30+vn(vec2(r*140.,7.))*.25,a=smoothstep(1.24,1.36,r)*(1.-smoothstep(2.26,2.36,r))*(.16+.95*smoothstep(.25,.7,gap))*mix(.45,1.,smoothstep(1.4,1.62,r))*(1.-.92*smoothstep(.034,.022,abs(r-1.98)));
      float front=(b>.5&&t2>t1)?1.-b:1.,bb=dot(p,L),s2=dot(p,p)-bb*bb,shade=bb<0.?smoothstep(R*R*.93,R*R*1.04,s2):1.;
      vec3 rc=mix(vec3(.60,.50,.39),vec3(.74,.68,.60),gap)*(.55+.55*gap)*(.035+.965*shade);a*=front;c=mix(c,rc*.92,a*.88);}}
  c=hills(c,v,vec3(.012,.013,.020),vec3(.055,.070,.105),airN(normalize(vec3(v.x,.03,v.z))),1.15);
  float t=uTime*.15,id=floor(t),f=fract(t)*4.;vec2 z=vec2(atan(v.x,-v.z),asin(clamp(v.y,-1.,1.)))-vec2(hash(vec2(id,1.))-.5,.62+.3*hash(vec2(id,2.))),dr=normalize(vec2(hash(vec2(id,3.))>.5?1.:-1.,-.42));z-=dr*f*.55;float a=dot(z,-dr),e=abs(dot(z,vec2(-dr.y,dr.x)));    // a falling star
  c+=vec3(1.1,1.1,1.2)*(1.-smoothstep(0.,.0022,e))*step(0.,a)*exp(-a*15.)*(1.-smoothstep(.5,1.,f))*1.5*smoothstep(.1,.3,y);
  gl_FragColor=vec4(c,1.);
}`;

/* ---------- lake ---------- */
const lakeVS = `varying vec3 vP;varying vec4 vM;uniform mat4 uMir;void main(){vP=position;vM=uMir*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const lakeFS = C => C + NIGHT + RIPPLES + GROUND + `varying vec3 vP;varying vec4 vM;uniform sampler2D tMir;uniform vec3 uDeep;
void main(){
  if(vP.z>123.)discard;                                  // this side of the stone ring there is the river
  vec3 d=vP-uCam;float l=length(d);vec3 v=d/l;vec2 w=vP.xz;
#if WORLD>0
  vec3 g0=ground(vP,vM,tMir,-v,0.);float q0=length((w-uDeep.xy)*vec2(1.,.55));g0+=hue(vec3(.15,.6,1.05))*uDeep.z*(exp(-q0*q0*.022)*.7+exp(-q0*q0*.16));                        // something is coming up
  vec3 k=vec3(0.,0.,-5.2)-vP;g0+=vec3(1.5,.62,.18)*4./(10.+dot(k,k));gl_FragColor=vec4(fog(g0,vP),1.);return;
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
const BOB = `float bob(vec4 r,float s){return sin(uTime*.30+r.y*6.28)*.018*s+sin(uTime*.47+r.y*21.)*.008*s;}`;
const isleVS = `attribute vec3 aP,aN;attribute vec2 aL;attribute vec4 iM,iR;varying vec3 vP,vQ,vN;varying vec3 vL;uniform float uStep,uTime,uNight;${BOB}
void main(){float a=iR.x+sin(uTime*.05+iR.y*9.)*.05,s=iM.w;vec3 c=iM.xyz;
  if(iR.w>0.){float o=iR.y*6.2832+uTime*.07;c=vec3(cos(o)*iR.w,sin(o)*iR.w*.30+cos(o)*iR.w*.26+iM.y,-5.2+sin(o)*iR.w);a+=uTime*.12;s*=smoothstep(.86,1.,uNight);}else c.y+=bob(iR,s);
  mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vQ=aP*uStep;vP=c+m*vQ*s;vN=m*aN;vL=vec3(aL,iR.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const isleFS = C => C + NIGHT + `varying vec3 vP,vQ,vN,vL;
void main(){
  if(vP.y<uClip)discard;vec3 n=normalize(vN);float ao=.24+.76*vL.x*vL.x;vec3 c=coat(vP,n,0.,ao,.25+.75*vL.y),k=vec3(0.,0.,-5.2)-vP;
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
void main(){if(vP.y<uClip)discard;vec4 t=texture2D(tT,vUV);if(t.a<.42)discard;float g=dot(t.rgb,vec3(.3,.6,.1)),leaf=smoothstep(.36,.46,vK.y);
  vec3 li=vec3(.075,.095,.155)*(.4+.6*vK.y)+vec3(.62,.70,.95)*(.30+.55*smoothstep(.3,1.,vK.y));vec3 leafy=vK.x<.45?mix(t.rgb,vec3(g)*vec3(2.0,1.25,1.45),.75):t.rgb*vec3(1.05,1.10,.80);vec3 c=mix(t.rgb*.8,leafy*1.35,leaf)*li*1.5;      // some of them are in blossom
#if WORLD==4
  { vec3 q=vec3(0.);float y=level(vP),i=floor(y);for(int k=-1;k<2;k++){float d=(y-i-.5-float(k))*GAP;q+=tube(i+float(k))/(.3+d*d*2.);}c=t.rgb*(q*.9+vec3(.12,.14,.20)); }
#endif
  gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- lotus ---------- */
const lotusVS = `attribute vec4 iM;attribute vec2 iR;attribute vec2 aK;attribute float iT;varying float vT;varying vec3 vP,vN;varying vec4 vK;uniform float uTime;uniform vec3 uCam;
vec3 petal(float u,float v,float ly,float o,float tilt,float t){float L=mix(1.,.66,ly),a=tilt+mix(-.55,.30,v)*mix(.5,1.,o),w=L*.34*sin(3.1416*pow(clamp(v,0.,1.),.68))*(1.-.35*v),r=.07+L*v*cos(a),y=L*v*sin(a)+u*u*w*.55;vec3 d=vec3(cos(t),0.,sin(t)),e=vec3(-d.z,0.,d.x);return d*(r-u*u*w*.15)+e*u*w+vec3(0,1,0)*y;}
void main(){float u=position.x,v=position.y,ly=aK.y,s=iM.z;vec3 c=vec3(iM.x,${Y}+.03*s+sin(uTime*.6+iM.w*20.)*.03,iM.y);
  float o=1.-smoothstep(9.+iM.w*5.,34.+iM.w*8.,uCam.z-iM.y);o=mix(.16,1.,o)+.03*sin(uTime*.7+iM.w*30.);float t0=max(uTime-iT,0.);vT=exp(-t0*.9)*step(iT,uTime);o=mix(o,1.12,min(1.,t0*3.)*exp(-t0*.35)*step(iT,uTime));s*=1.+.16*vT*sin(t0*8.);
  float tilt=mix(1.45,mix(.20,1.02,ly),o),t=aK.x+iM.w*6.,v1=clamp(v,.06,.94);vP=c+petal(u,v,ly,o,tilt,t)*s;vN=normalize(cross(petal(u+.1,v1,ly,o,tilt,t)-petal(u-.1,v1,ly,o,tilt,t),petal(u,v1+.04,ly,o,tilt,t)-petal(u,v1-.04,ly,o,tilt,t)));vK=vec4(u,v,ly,iR.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lotusFS = C => C + NIGHT + `varying float vT;varying vec3 vP,vN;varying vec4 vK;
void main(){if(vP.y<uClip)discard;vec3 n=normalize(vN);vec3 V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;float v=vK.y;
  vec3 a=vK.w<.55?vec3(.86,.30,.46):vK.w<.8?vec3(.80,.62,.78):vec3(.90,.84,.80),c=mix(vec3(.90,.86,.74),a,smoothstep(.25,1.05,v+.10*(vn(vec2(vK.x*5.,v*3.+vK.w*20.))-.5)));
  float ve=abs(fract(vK.x*(5.+2.*v)+.5)-.5)*2.;c*=.86+.14*smoothstep(.0,.45,ve)*smoothstep(.0,.25,v)+.10*(vn(vec2(vK.x*22.,v*7.))-.5);c=mix(c,c*vec3(1.,.78,.80),smoothstep(.86,1.,abs(vK.x))*.5);      // fine veins
  float thr=max(dot(-n,normalize(vec3(0.,.35,0.)+KEY)),0.);vec3 l=lit(c,n,vP,.35+.65*v,1.)+c*vec3(.42,.36,.40)*thr*.55+c*vec3(1.9,.95,.42)*exp(-v*4.2)*(.55+.45*vK.z);                                    // moonlight, light through the petals, a warm heart
  l+=vec3(.7,.75,.9)*spec(n,V,KEY,30.).x*.35;c=l*(1.+1.1*vT)+c*vec3(1.3,.75,.45)*exp(-v*2.4)*vT;
  gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- whale ---------- */
const SWIM = `uniform mat4 uWhale;vec3 swim(vec3 q){float t=uTime*.8,k=smoothstep(-2.,5.8,q.z),x=max(abs(q.x)-1.35,0.);q.y+=sin(q.z*.42-t)*(.10+.75*k*k);q.y+=x*sin(t*.9+.6)*.34*(1.-smoothstep(1.,3.,q.z));q.x+=sin(q.z*.3-t*.5)*.10;return q;}`;
const whaleVS = `attribute vec4 aP;attribute vec3 aN;attribute vec2 aUV;varying vec3 vP,vQ,vN;varying vec2 vL;uniform float uStep,uTime;${SWIM}
void main(){vQ=aP.xyz*uStep;vec4 p=uWhale*vec4(swim(vQ),1.);vP=p.xyz;vN=mat3(uWhale)*aN;vL=aUV;gl_Position=projectionMatrix*viewMatrix*p;}`;
const whaleFS = C => C + NIGHT + LEAN + `uniform sampler2D tHide,tHideN;varying vec3 vP,vQ,vN;varying vec2 vL;
float specks(vec2 q,float g,float k){vec2 s=q*g,id=floor(s),f=fract(s)-.5-(vec2(hash(id+3.),hash(id+5.))-.5)*.6;float b=hash(id+4.);return step(k,hash(id))*exp(-dot(f,f)*mix(90.,22.,b*b*b))*(.4+1.8*b*b)*(.6+.4*sin(uTime*(1.+b*2.)+b*50.));}
uniform float uHit;void main(){if(vP.y<uClip)discard;vec3 n=normalize(vN),V=normalize(uCam-vP);float fr=pow(1.-abs(dot(n,V)),2.2);
  vec2 q=vec2(vQ.z,vQ.y*1.2+vQ.x*.45),sq=vec2(vQ.z,abs(vQ.x)>1.6?vQ.x:atan(vQ.x,-vQ.y)*1.25);float m=fbm(q*2.2),g=vn(q*vec2(9.,14.))*.6+vn(q*vec2(26.,34.))*.4,sh=live(vP+n*.12);
  vec3 bn=normalize(lean(n,vP,vL,(texture2D(tHideN,vL).xy*2.-1.)*2.6)+(vec3(vn(q*11.),vn(q*11.+5.),vn(q*11.+9.))-.5)*.16);
  vec3 sk=texture2D(tHide,vL).rgb;float pale=smoothstep(.10,.45,sk.g);sk=mix(sk*1.5+vec3(.008,.010,.014),sk*.52,pale);sk*=(.70+.36*g+.24*m)*mix(1.,.80+.35*vn(q*vec2(1.2,3.)),pale);         // dark back, pale grooved belly
  { vec2 z=q*3.1,id=floor(z),f=fract(z)-.5-(vec2(hash(id),hash(id+7.))-.5)*.5;float r=length(f),h=hash(id+2.);sk=mix(sk,vec3(.30,.30,.27),step(.86,h)*smoothstep(.17,.10,r)*smoothstep(.02,.09,r)*.55*smoothstep(1.,-3.,vQ.z)); }                // old barnacle scars
  sk=mix(sk,vec3(.18,.19,.19),smoothstep(.035,.0,abs(vn(q*vec2(1.3,2.6)+20.)-.5))*.18);float t=uTime-uHit,w=exp(-max(t,0.)*.7)*step(0.,t);
#if WORLD==2
  vec3 c=sk*1.5*(vec3(.13,.36,.46)*(.85+.45*bn.y)+vec3(1.2,1.6,1.5)*caustic(vP.xz*.35)*max(bn.y+.1,0.)*sh)*mix(vec3(1.),vec3(.22,.32,.55),uDark)+vec3(.03,.12,.17)*fr*.6;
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
  vP=c+e*u*iF.x*(1.+.8*v)+d*(min(v*h,1.2)*.35+.02*h*sqrt(v))-vec3(0,1,0)*h*v*v*.35-vec3(0,1,0)*h*v*.65;vF=vec2(u,v);vH=h;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fallFS = C => C + NIGHT + `varying vec2 vF;varying vec3 vP;varying float vH;
void main(){if(vP.y<max(uClip,${Y}))discard;float y=vF.y*vH*(1.-.35*(1.-vF.y)),s=vn(vec2(vF.x*7.+vH,y*.55-uTime*1.5))*.6+vn(vec2(vF.x*17.,y*1.2-uTime*2.4))*.4;
  float a=smoothstep(.25,.85,s+.18)*(1.-smoothstep(.55,1.,abs(vF.x)+.25*s))*smoothstep(0.,.03,vF.y)*(1.-smoothstep(.45,1.,vF.y));
  float l=length(vP-uCam);gl_FragColor=vec4(mix(vec3(.42,.50,.62),vec3(.32,.38,.50),vF.y)*a*.55*uNight*exp(-l*.008)*smoothstep(1.,5.,l),1.);}`;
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
const weatherVS = `attribute vec4 iS;varying vec2 vQ;varying vec4 vC;uniform float uTime,uKind,uAmt,uDark;void main(){
  vec3 box=vec3(26.,18.,26.),e=cameraPosition,p=iS.xyz*box;float w=iS.w*6.2832,k=uKind,big=iS.w*iS.w*iS.w;
  p+=k<1.5?vec3(uTime*(1.1+iS.w)+sin(uTime*.5+w)*.6,-uTime*(1.0+.8*iS.w),cos(uTime*.4+w)*.6+uTime*.5):k<2.5?vec3(sin(uTime*1.3+w)*.25,uTime*(.18+1.3*big),cos(uTime*1.1+w)*.25):vec3(sin(uTime*.7+w)*.9+uTime*.3,uTime*(.7+1.1*iS.w),cos(uTime*.6+w)*.9);
  p=e+mod(p-e,box)-box*.5;float l=length(p-e),s=(k<1.5?.018+.032*iS.w*iS.w:k<2.5?.014+.075*big:.012+.026*iS.w*iS.w)*step(fract(iS.w*71.3),uAmt);
  vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vQ=position.xy;
  float f=smoothstep(.5,2.,l)*smoothstep(13.,8.,l);vC=k<1.5?vec4(mix(vec3(.98),vec3(.60,.72,.98),uDark),.9*f):k<2.5?vec4(vec3(.45,.95,1.)*mix(1.,.6,uDark),f*.8):vec4(iS.w<.35?vec3(.05,.045,.045):vec3(3.4,.90,.13)*(.5+.5*sin(uTime*5.+w*9.)),f);
  gl_Position=projectionMatrix*viewMatrix*vec4(p+(r*position.x+u*position.y)*s,1.);}`;
const weatherFS = `precision highp float;varying vec2 vQ;varying vec4 vC;uniform float uKind;void main(){float r=length(vQ);float a=uKind>1.5&&uKind<2.5?smoothstep(1.,.88,r)*(.10+.75*smoothstep(.55,.95,r)+smoothstep(.30,.15,length(vQ-vec2(-.35,.4)))):smoothstep(1.,.1,r);if(a*vC.a<.01)discard;gl_FragColor=vec4(vC.rgb,a*vC.a);}`;
const flyVS = n => `attribute vec4 iS;varying vec3 vP,vC,vN;uniform vec4 uF[${n}];uniform float uTime;
void main(){int i=int(iS.x+.5);vec4 b=uF[i];float t=uTime-b.w,on=step(0.,t)*step(t,6.),a=iS.y*6.2832,e=1.-exp(-t*1.4);
  float an=a+t*(.5+iS.w)*(iS.z>.5?1.:-1.);vec3 c=b.xyz+vec3(cos(a),0.,sin(a))*(.3+1.6*iS.w)*e+vec3(cos(an),0.,sin(an))*.7*e+vec3(0.,t*(.35+.5*iS.z)+.18*sin(t*5.+a*3.),0.);
  float f=sin(t*(11.+5.*iS.z)+a*7.)*1.0+.25,s=(.10+.09*iS.w)*smoothstep(0.,.35,t)*smoothstep(6.,4.6,t)*on,u=abs(position.x);
  vec3 p=vec3(sign(position.x)*u*cos(f),u*sin(f),position.z);float h=-an-(iS.z>.5?0.:3.1416);p=vec3(p.x*cos(h)+p.z*sin(h),p.y+p.z*-.35,-p.x*sin(h)+p.z*cos(h));vP=c+p*s;vN=normalize(vec3(-sin(f)*sign(position.x+1e-4),cos(f),0.));
  vC=iS.w<.35?vec3(.80,.70,.58):iS.w<.65?vec3(.85,.36,.10):iS.w<.85?vec3(.75,.55,.30):vec3(.16,.42,.44);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const flyFS = C => C + `varying vec3 vP,vC,vN;void main(){gl_FragColor=vec4(air(vC*(.42+.35*abs(vN.y))+vC*vec3(1.,.6,.25)*.25,vP),1.);}`;
const glowFS = `precision highp float;uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<max(uClip,${Y}))discard;gl_FragColor=vec4(vC*(exp(-r*5.)*.35+exp(-r*60.)*1.6)*(1.-r)*(WORLD==2?smoothstep(${Y},${Y}+2.2,vP.y):1.),1.);}`;                  // under water it fades out toward the sand

export async function build(J, beast, gl, mat, cast, U, COMMON, tTree) {
  const buf = J.bin; await MeshoptDecoder.ready;
  const solid = new THREE.Scene(), glow = new THREE.Scene(), u = x => ({ value: x }), uMir = u(new THREE.Matrix4()), uWhale = u(new THREE.Matrix4()), uSplash = u(new THREE.Vector4()), uDeep = u(new THREE.Vector3()), uHit = u(-99);
  const HOME = [0, 4];                                   // the floating islands and the flowers belong to the first and the last round
  let LA, LB, JA, JB, lotus, bells, jellyShape;
  const add = (scene, g, m, order = 0, on) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; if (on) { o.userData.on = on; o.layers.mask = 0; } scene.add(o); return o; };
  const inst = (g, n, sets) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k in sets) o.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(sets[k]), sets[k].length / n)); o.instanceCount = n; return o; };
  const slot = (g, from) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k of ['iM', 'iR', 'iT']) o.setAttribute(k, from.attributes[k]); o.instanceCount = from.instanceCount; return o; };   // other shapes in the same places
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

  // shapes
  const shape = J.parts.map(c => {
    const v = new Uint8Array(c.nv * 16), ix = new Uint8Array(c.ni * 4); MeshoptDecoder.decodeGltfBuffer(v, c.nv, 16, buf.subarray(c.v[0], c.v[0] + c.v[1]), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(ix, c.ni, 4, buf.subarray(c.i[0], c.i[0] + c.i[1]), 'TRIANGLES');
    const g = new THREE.BufferGeometry(), at = (B, w, n, o, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new B(v.buffer), w), n, o, norm);
    g.setAttribute('aP', at(Int16Array, 8, 3, 0, false)); g.setAttribute('aN', at(Int8Array, 16, 3, 8, true)); g.setAttribute('aL', at(Uint8Array, 16, 2, 12, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1)); return { ...c, g };
  });
  for (let k = 0; k < 4; k++) {
    const A = [], B = []; ISLES.map((I, i) => [I, i]).filter(([I]) => I[0] === k).sort(([a], [b]) => b[4] - a[4]).forEach(([I, i]) => { A.push(I[2], I[3], I[4], I[1]); B.push(I[5], rnd(i), I[6], 0); });      // nearest first: what they hide is not drawn
    cast(true, add(solid, inst(shape[k].g, A.length / 4, { iM: A, iR: B }), mat(isleVS, isleFS(COMMON), { uStep: u(shape[k].st) }), 0, HOME));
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
    add(glow, inst(g, A.length / 4, { iM: A, iR: B, iF: C }), mat(fallVS, fallFS(COMMON), {}, light), 0, HOME); }

  // lotus flowers, close to the way through
  const G = [], GC = [];
  { const pos = [], K = [], ix = [], nu = 6, nv = 12; let base = 0;
    [[9, 0], [8, .5], [6, 1]].forEach(([n, ly]) => { for (let q = 0; q < n; q++) { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(i / nu * 2 - 1, j / nv, 0); K.push((q + ly) / n * 6.2832, ly); if (i < nu && j < nv) { const k = base + j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } base += (nu + 1) * (nv + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(ix);
    const A = [], B = [], N = 52; for (let i = 0; i < N; i++) { const z = 8 + 104 * (i + rnd(i)) / N, x = (i % 2 ? 1 : -1) * (2.6 + 17 * rnd(i + 20) ** 1.8), s = .55 + 1.9 * rnd(i + 60) ** 2.2, hue = rnd(i + 90), cx = path(z)[0]; A.push(x + cx, z, s, rnd(i + 7)); B.push(hue, 0);
      G.push(x + cx, NIGHTW + .30 * s, z, s * 1.7); GC.push(.80, .42, .20, 0); }
    LA = A; LB = B; lotus = inst(g, N, { iM: A, iR: B, iT: new Array(N).fill(-99) }); add(solid, lotus, mat(lotusVS, lotusFS(COMMON), {}, { side: THREE.DoubleSide }), 0, HOME); }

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

  // sky and lake
  add(solid, new THREE.SphereGeometry(1, 48, 24), mat(skyVS, skyFS(COMMON), {}, { side: THREE.BackSide, depthWrite: false }), 5);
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
  const dayBurst = new THREE.Mesh(burst, mat(burstVS(NB), glowFS, { uB, uBC, uNight: u(1) }, light)); dayBurst.frustumCulled = false; dayBurst.renderOrder = 9;

  const pos = new THREE.Vector3(), ahead = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3(), q = new THREE.Vector3(), inv = new THREE.Matrix4();
  let ph = 200, before = 200, lastT = 0, place = 0;
  const ringAt = (i, x, z, age, power) => { const v = U.uRip.value[i]; if (age > 0 && age < 9) v.set(x, z, U.uTime.value - age, power); else v.w = 0; };
  const jelly = (A, B, i, t, o) => o.set(A[i * 4] + Math.sin(t * .11 + B[i * 2] * 33) * .9, A[i * 4 + 1] + Math.sin(t * .16 + B[i * 2] * 20) * 1.4, A[i * 4 + 2]);
  const world = {
    solid, glow, lake, uMir, tMir, paper, dusk, fall, dayBurst, ph: () => ph,
    isles(w, k, A, B) { cast(true, add(solid, inst(shape[k].g, A.length / 4, { iM: A, iR: B }), mat(isleVS, isleFS(COMMON), { uStep: u(shape[k].st) }), 0, [w])); },
    kit: { inst, shape, sq, LA, JA, light, uSplash, uHit, turn, path, whale: oneMore, slotA: g => slot(g, lotus), slotB: g => slot(g, bells) },
    round(r, w) { place = w; whales.forEach(({ o }, i) => { o.visible = i < r.whales; }); fallU.uKind.value = r.fall; fall.visible = r.fall > 0; },
    weather(amount, dark) { fallU.uAmt.value = amount; fallU.uDark.value = dark; }, lift: 0, side: 0, show: 200, spine: null, event: null, spark,
    flutter(at, t) { uF.value[nf].set(at.x, at.y, at.z, t); nf = (nf + 1) % NF; paper.visible = true; },
    // The whale waits under the lake, jumps, and swims over the visitor. ph is where it is on its way, in the same metres as d.
    // Once it has jumped it keeps going by itself, even if the visitor stops scrolling.
    move(d, time) {
      const gone = time - lastT, dt = Math.min(.1, Math.max(0, gone)); lastT = time; if (d > 118 || gone <= 0 || gone > .5) ph = d; else ph = Math.max(Math.min(ph, d), ph - dt * 15);      // it may hurry to keep up with you, but never faster than a big animal can
      if (ph < (place === 0 || place === 1 || place === 4 ? 90 : 118) && ph > 14) ph -= dt * 4.2;
      if (place === 3) ph = world.show;                   // the dragon keeps its own time: see fly in worlds.js
      whales.forEach(({ w, o }, i) => { if (!o.visible) return; const [late, x, y, z, k] = POD[place === 2 ? i + 3 : i], a = ph + late; whaleAt(a, pos, WAYS[place]); whaleAt(a - .6, ahead, WAYS[place]); up.set(Math.sin(a * .11 + i) * .20, 1, 0); m.lookAt(pos, ahead, up); w.value.copy(m).scale(up.set(k, k, k)).setPosition(pos.add(up.set(x + world.side * sm(50, 64, a), y, z))); });
      const t = place === 2 || place === 3 ? -9 : (BREACH - ph) / 4.2; const sx = world.side - 10; uSplash.value.set(sx, NIGHTW, 27, t); ringAt(6, sx, 27, t, 3.2); ringAt(7, sx + 1, 30, t - 2.4, 2.6);
      uDeep.value.set(world.side - 11, 24, (place === 2 || place === 3 ? 0 : sm(99, 86, ph)) * (1 - sm(BREACH, BREACH - 9, ph))); world.lift = .44 * bump(ph, 67, 8);
      const cross = at => before > at && ph <= at && before - ph < 14; if (world.event && dt > 0) { const song = place === 3 ? 'roar' : 'whale'; if (cross(92)) world.event(song, place === 3 ? .5 : 1); if (place === 2 ? cross(66) : place !== 3 && cross(BREACH)) world.event(place === 2 ? 'whale' : 'splash', 1); if (place === 3 && cross(72)) world.event('roar', 1); if (cross(32)) world.event(song, .55); } before = ph;
    },
    // What is under the finger? Lights it up, unless we are only looking.
    touch(eye, v, t, look, evening) {
      let best = null, far = 1e9; const test = (c, r, kind, i) => { q.copy(c).sub(eye); const a = q.dot(v); if (a < .5 || a > far) return; const off = Math.sqrt(Math.max(0, q.lengthSq() - a * a)); if (off < r + a * .022) { far = a; best = { kind, i, at: c.clone() }; } };
      if (evening) { for (let i = 0; i < 5; i++) test(jelly(DA, DB, i, t, pos), 1.15 * DA[i * 4 + 3], 'jelly', i); if (best) { early.attributes.iT.setX(best.i, t); early.attributes.iT.needsUpdate = true; best.note = best.i * 2; } return best; }
      for (let i = 0; i < LA.length / 4; i++) test(pos.set(LA[i * 4], NIGHTW + .35 * LA[i * 4 + 2], LA[i * 4 + 1]), .8 * LA[i * 4 + 2], 'flower', i);
      for (let i = 0; i < JA.length / 4; i++) test(jelly(JA, JB, i, t, pos), 1.15 * JA[i * 4 + 3], 'jelly', i);
      if (place === 3) { if (world.spine) for (const i of [2, 9, 16, 24]) test(world.spine[i], 2.6, 'whale', 0); } else for (const z of [-3.6, -1.4, .8, 3]) { pos.set(0, 0, z).applyMatrix4(uWhale.value); if (pos.y > NIGHTW) test(pos, 3.6, 'whale', 0); }
      test(pos.set(0, 0, -5.2), 2.4, 'carving', 0);
      if (!best || look) return best; const { kind, i, at } = best;
      if (kind === 'flower') { const h = LB[i * 2]; lotus.attributes.iT.setX(i, t); lotus.attributes.iT.needsUpdate = true; spark(at.x, at.y + .3, at.z, t, h < .55 ? [1.5, .6, .9] : h < .8 ? [1, .7, 1.6] : [.6, 1.3, 1.5], .8 + .5 * LA[i * 4 + 2]); best.note = 8 - Math.round(LA[i * 4 + 2] * 2.6) + i % 3; }
      if (kind === 'jelly') { const h = JB[i * 2 + 1]; bells.attributes.iT.setX(i, t); bells.attributes.iT.needsUpdate = true; spark(at.x, at.y, at.z, t, h < .4 ? [1.4, .5, 1] : h < .75 ? [.4, .9, 1.6] : [.9, .6, 1.6], 1.5); best.note = (i * 3) % 8; }
      if (kind === 'whale') { uHit.value = t; spark(at.x, at.y, at.z, t, [.7, 1.1, 1.8], 4); best.note = 0; }
      if (kind === 'carving') { spark(at.x, at.y, at.z, t, [1.8, 1, .4], 3.2); best.note = 5; }
      return best;
    }
  };
  return world;
}
const BREACH = 85;                                       // the whale breaks the surface when ph gets here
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
