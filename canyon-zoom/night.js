// The night world behind the stone ring: paper islands floating over a mirror lake, a ringed planet,
// a whale full of stars, lotus flowers that open as you come near, and jellyfish drifting up.
// The carving hangs at the origin (z = -5.2) and the camera comes in from z = +120.
import * as THREE from 'three';
import { MeshoptDecoder } from 'meshopt';

export const NIGHTW = -4.2;                             // height of the lake
const Y = NIGHTW.toFixed(2);
const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
const LIGHT = 'normalize(vec3(-.55,.55,.62))';
// island: shape, size, x, y, z, turn, colour. The spires of each shape are about .8 of its size tall.
const ISLES = [
  [0, 8.5, -15, 8.5, 84, .4, .1], [3, 6.5, 14.5, 7.5, 88, 2.1, .6], [2, 7, -13, 3.2, 63, 1.2, .8], [1, 11, 21, 9, 62, .3, .3], [3, 9, -21, 13, 44, 4, .45], [2, 6, 12.5, 2.6, 42, 5.1, .15],
  [0, 7, 15, 9, 24, 2.7, .7], [1, 8, -16, 6.5, 22, 5.5, .2], [0, 13, -32, 13, 2, 1.9, .55], [3, 12, 31, 19, -2, .9, .05], [2, 15, 27, 7, -34, 3.3, .35], [1, 24, -46, 20, -48, 2.2, .9],
  [0, 26, 58, 24, -84, 4.4, .5], [3, 22, -24, 38, -96, 1.1, .25], [2, 30, -84, 18, -112, .2, .75], [1, 34, 20, 52, -150, 3.9, .1], [0, 20, 44, 5, 40, 1.4, .65], [2, 12, -40, 4, 66, 2.9, .4], [3, 4, -8.5, 10.5, 71, 3.1, .3], [3, 3.2, 8.5, 7.2, 54, 1.7, .85]
];
const FALLS = [[0, .1], [1, -.3], [3, -.4], [3, .5], [4, .3], [6, -.2], [7, .35], [8, .2], [9, -.35], [11, .1], [12, -.2], [18, 0]];   // which island, and how far round its front

const NIGHT = `
uniform float uNight,uClip;
vec3 airN(vec3 v){float up=clamp(v.y*2.4,0.,1.);return mix(vec3(.080,.034,.125),vec3(.018,.018,.075),up)+vec3(.20,.075,.075)*pow(max(dot(v,normalize(vec3(.16,.10,-1.))),0.),7.);}
vec3 far(vec3 c,vec3 p){vec3 d=p-uCam;float l=length(d);return mix(c,airN(d/l),1.-exp(-pow(l*.0072,1.5)));}
vec3 lit(vec3 c,vec3 n,vec3 p,float ao,float up){
  vec3 v=normalize(uCam-p),q=vec3(0.,0.,-5.2)-p;float r2=dot(q,q);
  vec3 l=mix(vec3(.020,.075,.150),vec3(.085,.075,.220),n.y*.5+.5)*ao+vec3(.52,.36,.50)*max(dot(n,${LIGHT}),0.)*up+vec3(1.6,.75,.25)*max(dot(n,normalize(q)),0.)*24./(24.+r2);
  return c*l+vec3(.55,.28,.75)*pow(1.-max(dot(n,v),0.),3.5)*.22*ao;
}`;

/* ---------- sky ---------- */
// The slow part of the sky (colour, star clouds, banks of cut-paper cloud) is painted once. Alpha: how much open sky is left.
const AZ = 3.9, EL0 = -.06, EL1 = 1.42;
const bakeFS = C => C + `varying vec2 vUV;
void main(){
  float az=(vUV.x-.5)*${AZ.toFixed(2)},el=mix(${EL0.toFixed(2)},${EL1.toFixed(2)},vUV.y),u=clamp(el/1.3,0.,1.);
  vec3 c=mix(vec3(.95,.40,.34),vec3(.46,.15,.36),smoothstep(0.,.20,u));c=mix(c,vec3(.125,.070,.29),smoothstep(.12,.42,u));c=mix(c,vec3(.016,.020,.085),smoothstep(.34,.95,u));
  c*=.72+.42*exp(-pow((az-.16)*1.1,2.));
  vec2 q=vec2(az*1.5+el*.7,el*1.9-az*.35);float w=fbm(q*1.3+3.),n=fbm(q*1.7+vec2(w*2.4,-w*1.7)),m=fbm(q*3.1+n*3.+9.);
  float band=exp(-pow((el-.74-az*.34)*2.3,2.));
  c+=(vec3(.42,.13,.52)*pow(n,2.2)*1.5+vec3(.06,.36,.52)*pow(m,3.)*2.2+vec3(1.,.52,.40)*pow(n*m*2.,4.)*.55)*(.22+band)*smoothstep(.10,.45,u);
  c*=1.-.55*band*smoothstep(.50,.72,fbm(q*2.3+20.));
  float open=1.;
  for(int k=0;k<7;k++){                                  // clouds, cut from paper, one sheet behind the other
    float f=float(k)/6.,g=mix(.085,.150,hash(vec2(f*7.,2.)))*mix(.8,1.35,f),base=mix(.205,-.010,f),d=(el-base+.05*(vn(vec2(az*1.1,f*9.))-.5)),x=az+f*3.7,id=floor(x/g);d=el-(base-.035+.17*vn(vec2(x/g*.31,f*13.+2.))*(1.-.45*f));
    for(int j=-2;j<=2;j++){float i=id+float(j),h=hash(vec2(i,f*31.+1.)),h2=hash(vec2(i,f*17.+5.)),hill=vn(vec2(i*.31,f*13.+2.));vec2 o=vec2((i+.5+(h-.5)*.8)*g,base-.03+.17*hill*(1.-.45*f));float r=g*(.30+.42*h2)*(.45+.75*hill);
      d=min(d,length(vec2(x,el)-o)-r);vec2 o2=o+vec2((h2-.5)*g*1.1,r*.45);d=min(d,length(vec2(x,el)-o2)-r*.62);}
    float e=1.-smoothstep(-.0012,.0012,d);
    c*=1.-.42*(1.-e)*exp(-max(d,0.)*34.)*step(.5,float(k)+.4);
    vec3 body=mix(vec3(.92,.44,.44),vec3(.40,.17,.42),smoothstep(0.,.5,f));body=mix(body,vec3(.040,.030,.135),smoothstep(.42,1.,f));
    float in_=max(-d,0.);vec3 s=body*(.30+.85*exp(-in_*22.))+vec3(1.,.55,.55)*exp(-in_*330.)*.42*(1.-.6*f);s*=.95+.10*vn(vec2(az*90.,el*420.));
    s*=.50+.65*exp(-pow((az-.16)*1.5,2.));c=mix(c,s,e);open*=1.-e;
  }
  c=mix(vec3(dot(c,vec3(.3,.5,.2))),c,1.25)*mix(.34,.62,smoothstep(.0,.75,open)*smoothstep(.2,.7,u));gl_FragColor=vec4(max(c,0.),open);
}`;
const skyVS = `varying vec3 vV;void main(){vV=position;gl_Position=projectionMatrix*viewMatrix*vec4(position*900.+cameraPosition,1.);}`;
const skyFS = C => C + `varying vec3 vV;uniform sampler2D tBake;
const vec3 PD=vec3(.1458,.3280,-.9333);
void main(){
  vec3 v=normalize(vV);float az=atan(v.x,-v.z),el=asin(clamp(v.y,-1.,1.));
  vec4 b=texture2D(tBake,vec2(az/${AZ.toFixed(2)}+.5,(max(el,0.)+${(-EL0).toFixed(2)})/${(EL1 - EL0).toFixed(2)}));vec3 c=b.rgb;float open=b.a,cover=0.;
  // the planet and its rings
  float dc=dot(v,PD),R=.235,q=sqrt(max(1.-dc*dc,0.)),aa=fwidth(q)+1e-5,ball=(1.-smoothstep(R-aa,R+aa,q))*step(0.,dc),t1=dc-sqrt(max(R*R-q*q,0.));
  vec3 L=normalize(vec3(-.62,.50,.60)),n=(v*t1-PD)/R,ax=normalize(vec3(.34,.90,.27));
  vec3 pl=vec3(0.);
  if(ball>0.){float la=dot(n,ax),wv=fbm(vec2(atan(n.x,-n.z)*2.+uTime*.01,la*5.)),x=la*5.2+wv*1.3,i=floor(x),f=x-i,h=hash(vec2(i,3.)),h2=hash(vec2(i+1.,3.));
    vec3 A=mix(vec3(.98,.70,.58),vec3(.72,.36,.52),smoothstep(.2,.8,h)),B=mix(vec3(.98,.70,.58),vec3(.72,.36,.52),smoothstep(.2,.8,h2));A=mix(A,vec3(.35,.58,.70),step(.80,h));
    pl=mix(A,B,smoothstep(.80,1.,f))*(1.-.30*smoothstep(.62,.80,f)*(1.-smoothstep(.80,.84,f)));                       // bands like stacked sheets
    float li=smoothstep(-.22,.95,dot(n,L));pl=pl*pl*(li*.98+.01)+vec3(.030,.020,.085)*(1.-li);
    float rim=pow(1.-max(dot(n,-v),0.),3.);pl+=vec3(1.1,.55,.62)*rim*(.12+li)*.55;}
  c+=vec3(.75,.32,.46)*exp(-max(q-R,0.)*9.)*(1.-ball)*.17*open*step(0.,dc);
  cover=ball;c=mix(c,pl,ball*open);
  { float dn=dot(v,ax),t2=dot(PD,ax)/dn;vec3 p=v*t2-PD;float r=length(p)/R,w=fwidth(r);if(t2>0.&&w<.5){
      float gap=vn(vec2(r*15.,1.))*.7+vn(vec2(r*47.,4.))*.3,a=smoothstep(1.30,1.38,r)*(1.-smoothstep(2.28,2.42,r))*(.22+.85*smoothstep(.25,.7,gap))*(1.-.85*smoothstep(.03,.0,abs(r-1.93)-.025));
      float front=(ball>.5&&t2>t1)?1.-ball:1.,bb=dot(p,L),s2=dot(p,p)-bb*bb,shade=(bb<0.&&s2<R*R)?.10:1.;
      vec3 rc=mix(vec3(1.15,.78,.66),vec3(.72,.55,.95),smoothstep(1.4,2.3,r))*(.32+.30*gap)*shade;a*=front*open;c=mix(c,rc,a*.88);cover=max(cover,a);}}
  // a small second moon
  { vec3 M=normalize(vec3(-.50,.64,-1.));float mc=dot(v,M),mq=sqrt(max(1.-mc*mc,0.)),mr=.040,maa=fwidth(mq)+1e-5,mb=(1.-smoothstep(mr-maa,mr+maa,mq))*step(0.,mc);vec3 mn=(v*(mc-sqrt(max(mr*mr-mq*mq,0.)))-M)/mr;
    c=mix(c,vec3(.75,.95,1.10)*(smoothstep(-.1,.8,dot(mn,L))*.85+.03)*(.8+.3*vn(mn.xy*4.+5.)),mb*open);c+=vec3(.30,.50,.75)*exp(-max(mq-mr,0.)*26.)*.20*open*(1.-mb)*step(0.,mc);cover=max(cover,mb); }
  float clear=open*(1.-cover);
  if(clear>.02){
    for(int i=0;i<2;i++){float g=i==0?26.:66.;vec2 s=vec2(az*cos(el*.8)*g,el*g),f=fract(s)-.5,id=floor(s);float h=hash(id+float(i)*7.),big=hash(id+4.),r=length(f-(vec2(hash(id+3.),hash(id+5.))-.5)*.6),px=fwidth(s.y)*1.1,rad=max(.03+.05*big*big*big,px);
      c+=mix(vec3(.80,.85,1.3),vec3(1.3,.85,.75),hash(id+9.))*(1.-smoothstep(0.,rad*1.5,r))*step(.80,h)*(.45+.55*(sin(uTime*(.6+2.*hash(id+2.))+h*60.)*.5+.5))*clear*(.45+2.2*big*big*big);
      if(i==0&&big>.90){vec2 e=abs(f-(vec2(hash(id+3.),hash(id+5.))-.5)*.6);c+=vec3(.9,.8,1.1)*clear*step(.80,h)*(exp(-e.x*90.-e.y*11.)+exp(-e.y*90.-e.x*11.))*.8;}}
    // veils of light
    for(int i=0;i<2;i++){float k=float(i),x=az*(1.2+.4*k)+k*2.7,hem=.40+.16*k+.10*sin(x*1.6+uTime*.09+k*2.)+.09*(vn(vec2(x*1.5-uTime*.05,k*4.))-.5)+.014*sin(x*11.+uTime*.4),d=el-hem;
      float cur=smoothstep(-.012,.03,d)*exp(-max(d,0.)*4.6)*(.45+.75*vn(vec2(x*24.+sin(x*8.+uTime*.3)*2.,uTime*.25+k*8.)))*smoothstep(.30,.75,vn(vec2(x*.9+uTime*.04,k*3.+1.7))+.12);
      c+=mix(vec3(.10,.95,.80),vec3(.85,.25,.95),smoothstep(.02,.34,d))*cur*.30*clear;}
    float t=uTime*.15,id=floor(t),f=fract(t)*4.;vec2 o=vec2(hash(vec2(id,1.))-.5,.62+.3*hash(vec2(id,2.))),dr=normalize(vec2(hash(vec2(id,3.))>.5?1.:-1.,-.42)),z=vec2(az,el)-o-dr*f*.55;float a=dot(z,-dr),e=abs(dot(z,vec2(-dr.y,dr.x)));
    c+=vec3(1.2,1.1,1.3)*(1.-smoothstep(0.,.0035,e))*step(0.,a)*exp(-a*13.)*(1.-smoothstep(.5,1.,f))*1.7*clear;
  }
  gl_FragColor=vec4(c,1.);
}`;

/* ---------- lake ---------- */
const lakeVS = `varying vec3 vP;varying vec4 vM;uniform mat4 uMir;void main(){vP=position;vM=uMir*vec4(position,1.);gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`;
const lakeFS = C => C + NIGHT + `varying vec3 vP;varying vec4 vM;uniform sampler2D tMir;
void main(){
  vec3 d=vP-uCam;float l=length(d);vec3 v=d/l;vec2 w=vP.xz;float f=1./(1.+l*.045);
  vec2 s=vec2(vn(w*vec2(.55,1.1)+uTime*vec2(.10,.22))-.5+.45*(vn(w*vec2(1.7,3.1)-uTime*.34)-.5),vn(w*vec2(.5,1.2)+7.-uTime*vec2(.09,.2))-.5+.45*(vn(w*vec2(1.5,3.4)+uTime*.38)-.5));
  vec2 u=vM.xy/vM.w+s*vec2(.022,.050)*(.25+.75*f);vec3 r=texture2D(tMir,clamp(u,vec2(.002),vec2(.998))).rgb;
  float F=.42+.58*pow(1.-max(-v.y,0.),3.);
  float deep=fbm(w*.10+3.+s*.3);vec3 c=mix(vec3(.004,.008,.034),vec3(.008,.050,.080),smoothstep(.35,.7,deep));
  // light living in the water: slow clouds of it, and sparks
  float g=pow(vn(w*vec2(.35,.5)+s*1.6+uTime*.06),3.)*vn(w*.13-uTime*.03)*.8;c+=(vec3(.02,.62,.62)*g+vec3(.34,.07,.55)*pow(vn(w*.24+40.+s),4.)*.55)*(1.-smoothstep(20.,75.,l));
  vec2 q=w*2.1,id=floor(q),o=fract(q)-.5-(vec2(hash(id),hash(id+7.))-.5)*.7;float tw=pow(.5+.5*sin(uTime*(.5+hash(id+3.))+hash(id+5.)*40.),6.);c+=vec3(.35,1.2,1.15)*step(.80,hash(id+1.))*tw*exp(-dot(o,o)*160.)*(1.-smoothstep(10.,34.,l))*1.6;
  c=mix(c,r,F);c+=vec3(.8,.55,1.)*smoothstep(.30,.42,s.y)*.025*f;
gl_FragColor=vec4(c,1.);
}`;

/* ---------- islands, and stones that circle the carving ---------- */
const BOB = `float bob(vec4 r,float s){return sin(uTime*.30+r.y*6.28)*.018*s+sin(uTime*.47+r.y*21.)*.008*s;}`;
const isleVS = `attribute vec3 aP,aN;attribute vec2 aL;attribute vec4 iM,iR;varying vec3 vP,vQ,vN;varying vec3 vL;uniform float uStep,uTime,uNight;${BOB}
void main(){float a=iR.x+sin(uTime*.05+iR.y*9.)*.05,s=iM.w;vec3 c=iM.xyz;
  if(iR.w>0.){float o=iR.y*6.2832+uTime*.07;c=vec3(cos(o)*iR.w,sin(o)*iR.w*.30+cos(o)*iR.w*.26+iM.y,-5.2+sin(o)*iR.w);a+=uTime*.12;s*=smoothstep(.86,1.,uNight);}else c.y+=bob(iR,s);
  mat3 m=mat3(cos(a),0.,-sin(a),0.,1.,0.,sin(a),0.,cos(a));vQ=aP*uStep;vP=c+m*vQ*s;vN=m*aN;vL=vec3(aL,iR.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const isleFS = C => C + NIGHT + `varying vec3 vP,vQ,vN,vL;
vec3 sheet(float i){float h=fract(sin(i*91.7+vL.z*13.)*437.5);vec3 c=h<.26?vec3(.86,.72,.66):h<.46?vec3(.56,.44,.78):h<.64?vec3(.88,.43,.40):h<.78?vec3(.30,.19,.50):h<.90?vec3(.93,.60,.56):vec3(.27,.52,.62);return c;}
void main(){
  if(vP.y<uClip)discard;vec3 n=normalize(vN);float b=vQ.y*13.+(vn(vQ.xz*3.+7.)-.5)*2.4+vn(vQ.xz*11.)*.35,i=floor(b),f=b-i,px=fwidth(b);
  vec3 c=mix(sheet(i),sheet(i+1.),smoothstep(1.-max(px,.03),1.,f));c*=.62+.38*smoothstep(0.,.35,f);c*=.93+.12*vn(vec2(vQ.x+vQ.z,vQ.y*3.)*60.);
  float top=smoothstep(.55,.85,n.y)*smoothstep(.2,.5,vL.y)*smoothstep(-.05,.03,vQ.y);c=mix(c,mix(vec3(.16,.50,.56),vec3(.50,.86,.74),vn(vQ.xz*9.)),top*.85);
  float ao=.24+.76*vL.x*vL.x;c=lit(c,n,vP,ao,vL.y*.75+.25*ao);
  float tip=smoothstep(-.28,-1.05,vQ.y);c+=vec3(.10,.85,1.0)*tip*tip*(.75+.25*sin(uTime*.8+vL.z*30.))*.9;                              // glowing roots
  c+=vec3(.25,1.,.85)*top*step(.93,hash(floor(vQ.xz*46.)))*.5;
  gl_FragColor=vec4(far(c,vP),1.);
}`;
// trees in blossom
const treeVS = `attribute vec4 iM,iR;attribute vec3 iT;varying vec2 vUV;varying vec3 vP;varying vec2 vK;uniform float uTime;uniform vec3 uCam;${BOB}
void main(){vec3 c=iM.xyz;c.y+=bob(iR,iR.w);vec2 f=normalize(uCam.xz-c.xz+1e-4);vec3 r=vec3(f.y,0.,-f.x);vec2 q=position.xy;vP=c+(r*q.x*(iT.x>.5?1.:-1.)+vec3(0,1,0)*(q.y-.03))*iM.w;vP.x+=sin(uTime*.7+c.x*3.)*.02*q.y*q.y*iM.w;
  vUV=vec2((q.x+.5+1.)*.5,q.y*.5);vK=vec2(iT.y,q.y);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const treeFS = C => C + NIGHT + `uniform sampler2D tT;varying vec2 vUV;varying vec3 vP;varying vec2 vK;
void main(){if(vP.y<uClip)discard;vec4 t=texture2D(tT,vUV);if(t.a<.42)discard;float g=dot(t.rgb,vec3(.3,.6,.1)),leaf=smoothstep(.36,.46,vK.y);
  vec3 a=vK.x<.62?vec3(1.25,.46,.72):vK.x<.84?vec3(.42,1.05,1.10):vec3(1.35,.86,.50);
  vec3 c=mix(vec3(.42,.30,.50)*(g*4.+.15),a*(g*7.5+.10)*(.55+.75*smoothstep(.4,1.,vK.y)),leaf);gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- lotus ---------- */
const lotusVS = `attribute vec4 iM;attribute vec2 iR;attribute vec2 aK;varying vec3 vP;varying vec4 vK;uniform float uTime;uniform vec3 uCam;
void main(){float u=position.x,v=position.y,ly=aK.y,s=iM.z;vec3 c=vec3(iM.x,${Y}+.03*s+sin(uTime*.6+iM.w*20.)*.03,iM.y);
  float o=1.-smoothstep(9.+iM.w*5.,34.+iM.w*8.,uCam.z-iM.y);o=mix(.16,1.,o)+.03*sin(uTime*.7+iM.w*30.);
  float L=mix(1.,.66,ly),tilt=mix(1.45,mix(.20,1.02,ly),o),a=tilt+mix(-.55,.30,v)*mix(.5,1.,o);
  float w=L*.34*sin(3.1416*pow(v,.68))*(1.-.35*v),r=.07+L*v*cos(a),y=L*v*sin(a)+u*u*w*.55;
  float t=aK.x+iM.w*6.;vec3 d=vec3(cos(t),0.,sin(t)),e=vec3(-d.z,0.,d.x);vP=c+(d*(r-u*u*w*.15)+e*u*w+vec3(0,1,0)*y)*s;vK=vec4(u,v,ly,iR.x);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const lotusFS = C => C + NIGHT + `varying vec3 vP;varying vec4 vK;
void main(){if(vP.y<uClip)discard;vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));vec3 V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;float v=vK.y;
  vec3 a=vK.w<.55?vec3(1.0,.38,.58):vK.w<.8?vec3(.60,.42,1.0):vec3(.38,.80,.98),c=mix(vec3(1.0,.88,.78),a,smoothstep(.12,.95,v));
  c*=.88+.14*sin(vK.x*20.)*(1.-v*.6);c=lit(c,n,vP,.9,.8)*.75+c*vec3(1.5,.85,.52)*exp(-v*3.1)*1.55+a*.17+vec3(1.,.8,.85)*smoothstep(.90,1.,abs(vK.x))*.22;
  gl_FragColor=vec4(far(c,vP),1.);}`;

/* ---------- whale ---------- */
const SWIM = `uniform mat4 uWhale;vec3 swim(vec3 q){float t=uTime*.8,k=smoothstep(-2.,5.8,q.z),x=max(abs(q.x)-.9,0.);q.y+=sin(q.z*.42-t)*(.10+.75*k*k);q.y+=x*sin(t*.9+.6)*.34*(1.-smoothstep(1.,3.,q.z));q.x+=sin(q.z*.3-t*.5)*.10;return q;}`;
const whaleVS = `attribute vec3 aP,aN;attribute vec2 aL;varying vec3 vP,vQ,vN;varying vec2 vL;uniform float uStep,uTime;${SWIM}
void main(){vQ=aP*uStep;vec4 p=uWhale*vec4(swim(vQ),1.);vP=p.xyz;vN=mat3(uWhale)*aN;vL=aL;gl_Position=projectionMatrix*viewMatrix*p;}`;
const whaleFS = C => C + NIGHT + `varying vec3 vP,vQ,vN;varying vec2 vL;
float specks(vec2 q,float g,float k){vec2 s=q*g,id=floor(s),f=fract(s)-.5-(vec2(hash(id+3.),hash(id+5.))-.5)*.6;float b=hash(id+4.);return step(k,hash(id))*exp(-dot(f,f)*mix(90.,22.,b*b*b))*(.4+1.8*b*b)*(.6+.4*sin(uTime*(1.+b*2.)+b*50.));}
void main(){if(vP.y<uClip)discard;vec3 n=normalize(vN),V=normalize(uCam-vP);float fr=pow(1.-abs(dot(n,V)),2.2);
  vec2 q=vec2(vQ.z,vQ.y*1.2+vQ.x*.45);float w=fbm(q*.55+uTime*.02),m=fbm(q*.8+vec2(w*3.,-w*2.)+4.);
  vec3 c=mix(vec3(.018,.022,.105),vec3(.075,.045,.24),w);c+=vec3(.62,.16,.62)*pow(m,3.)*2.6+vec3(.06,.50,.72)*pow(fbm(q*1.1+w*2.+30.),3.)*2.4+vec3(1.3,.72,.50)*pow(m*w*2.1,5.)*1.2;
  c+=vec3(1.1,1.1,1.5)*(specks(q,3.2,.55)+specks(q+7.,7.,.6)*.7);
  float belly=smoothstep(.05,-.6,vQ.y)*smoothstep(1.,-1.5,vQ.z);c+=vec3(.20,.62,.85)*belly*(.10+.35*smoothstep(.75,1.,vL.x*0.+abs(sin(atan(vQ.x,-vQ.y)*17.))));
  c+=vec3(.36,.60,1.35)*fr*1.15+vec3(1.1,.72,.75)*max(dot(n,${LIGHT}),0.)*.13;gl_FragColor=vec4(mix(c,far(c,vP),.45),1.);}`;

/* ---------- things made of light ---------- */
const fallVS = `attribute vec4 iM,iR;attribute vec2 iF;varying vec2 vF;varying vec3 vP;varying float vH;uniform float uTime;${BOB}
void main(){float u=position.x,v=position.y;vec3 c=iM.xyz,d=vec3(sin(iR.x),0.,cos(iR.x)),e=vec3(d.z,0.,-d.x);c.y+=bob(iR,iR.w);float h=iM.w;
  vP=c+e*u*iF.x*(1.+.8*v)+d*(min(v*h,1.2)*.35+.02*h*sqrt(v))-vec3(0,1,0)*h*v*v*.35-vec3(0,1,0)*h*v*.65;vF=vec2(u,v);vH=h;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const fallFS = C => C + NIGHT + `varying vec2 vF;varying vec3 vP;varying float vH;
void main(){if(vP.y<max(uClip,${Y}))discard;float y=vF.y*vH*(1.-.35*(1.-vF.y)),s=vn(vec2(vF.x*7.+vH,y*.55-uTime*1.5))*.6+vn(vec2(vF.x*17.,y*1.2-uTime*2.4))*.4;
  float a=smoothstep(.25,.85,s+.18)*(1.-smoothstep(.55,1.,abs(vF.x)+.25*s))*smoothstep(0.,.03,vF.y)*(1.-smoothstep(.45,1.,vF.y));
  float l=length(vP-uCam);gl_FragColor=vec4(mix(vec3(.55,.85,1.15),vec3(.85,.55,1.05),vF.y)*a*.62*uNight*exp(-l*.008)*smoothstep(1.,5.,l),1.);}`;
const jellyVS = `attribute vec4 iM;attribute vec2 iR;attribute vec3 aK;varying vec4 vK;varying vec3 vP;varying vec2 vR;varying float vF;uniform float uTime;uniform vec3 uCam;
void main(){float t=uTime*1.25+iR.x*40.,s=iM.w,pu=sin(t);vec3 c=iM.xyz;c.y+=sin(uTime*.16+iR.x*20.)*1.4+pu*.05*s;c.x+=sin(uTime*.11+iR.x*33.)*.9;vec3 q;vec3 n=vec3(0,1,0);
  if(aK.x<.5){float ph=position.y*1.75,a=position.x*6.2832,r=sin(ph)*(1.+.13*pu*position.y)*(1.+.035*cos(a*8.)*position.y*position.y);q=vec3(cos(a)*r,cos(ph)*.86-.10*pu*position.y,sin(a)*r);n=normalize(vec3(cos(a)*sin(ph),cos(ph),sin(a)*sin(ph)));}
  else{float v=position.y,a=aK.y*6.2832,r=aK.x<1.5?.93*(1.+.13*pu):.22,L=aK.x<1.5?2.2+1.6*fract(aK.y*37.):2.3,w=aK.x<1.5?.022:.17*(1.-v)*(1.+.5*sin(v*26.+a));vec3 d=vec3(cos(a),0.,sin(a)),e=vec3(-d.z,0.,d.x);
    float wa=sin(v*5.-t+a*2.)*.26*v+sin(v*9.-t*1.3+a)*.07*v;q=d*(r*(1.-.35*v)+wa)+e*(position.x*w+cos(v*4.-t*.8+a*3.)*.20*v)-vec3(0,1,0)*(v*L+.12-.05*pu);}
  float tl=sin(iR.x*50.)*.22;q=vec3(q.x*cos(tl)-q.y*sin(tl),q.x*sin(tl)+q.y*cos(tl),q.z);vP=c+q*s;vF=pow(1.-abs(dot(n,normalize(uCam-vP))),1.6);vK=vec4(aK.x,position.xy,pu);vR=iR;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const jellyFS = C => C + NIGHT + `varying vec4 vK;varying vec3 vP;varying vec2 vR;varying float vF;
void main(){if(vP.y<max(uClip,${Y}))discard;vec3 a=vR.y<.4?vec3(1.05,.40,.80):vR.y<.75?vec3(.30,.72,1.25):vec3(.68,.42,1.30),c;float l=length(vP-uCam);
  if(vK.x<.5){float rib=smoothstep(.6,1.,abs(cos(vK.y*50.27)));c=a*(vF*.95+.07+.16*rib*vK.z)+vec3(1.2,.85,.70)*exp(-vK.z*vK.z*9.)*.32+a*smoothstep(.90,1.,vK.z)*.75;}
  else c=a*(vK.x<1.5?.62:.20)*pow(1.-vK.z,1.3)*(.7+.5*sin(vK.z*18.-uTime*2.5));
  gl_FragColor=vec4(c*(.80+.22*vK.w)*uNight*exp(-l*.012)*smoothstep(1.2,5.,l),1.);}`;
// soft round lights: the hearts of the flowers, fireflies, and the dust behind the whale
const glowVS = `attribute vec4 iM;attribute vec4 iC;varying vec2 vQ;varying vec3 vC;varying vec3 vP;uniform float uTime,uNight;uniform vec3 uCam;${SWIM}
void main(){vec3 c=iM.xyz;float s=iM.w,k=1.,r=iC.w;
  if(r>1.5){float a=fract(uTime*.045+r*7.31);c=(uWhale*vec4(swim(vec3(c.x*(.4+a*1.7),c.y*(.4+a*1.4)+.2,4.+a*13.)),1.)).xyz;k=smoothstep(0.,.1,a)*(1.-a)*(.5+.5*sin(uTime*3.+r*90.));}
  else if(r>0.){c+=vec3(sin(uTime*.23+r*40.),sin(uTime*.31+r*70.)*.8,sin(uTime*.19+r*90.))*1.1;k=pow(.5+.5*sin(uTime*(.5+r)+r*200.),2.);}
  else if(r<0.)k=(.85+.15*sin(uTime*.7))*smoothstep(.80,1.,uNight);
  else k=1.-.75*smoothstep(12.,42.,uCam.z-c.z);
  vec3 vr=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),vu=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);vP=c+(vr*position.x+vu*position.y)*s;vQ=position.xy;float l=length(c-uCam);vC=iC.rgb*k*uNight*exp(-l*.012)*smoothstep(1.,4.,l);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`;
const glowFS = `precision highp float;uniform float uClip;varying vec2 vQ;varying vec3 vC,vP;void main(){float r=dot(vQ,vQ);if(r>1.||vP.y<max(uClip,${Y}))discard;gl_FragColor=vec4(vC*(exp(-r*5.)*.35+exp(-r*60.)*1.6)*(1.-r),1.);}`;

export async function build(json, gl, mat, U, COMMON, tTree) {
  const J = JSON.parse(json), buf = Uint8Array.from(atob(J.b64), c => c.charCodeAt(0)); await MeshoptDecoder.ready;
  const solid = new THREE.Scene(), glow = new THREE.Scene(), u = x => ({ value: x }), uMir = u(new THREE.Matrix4()), uWhale = u(new THREE.Matrix4());
  const add = (scene, g, m, order = 0) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; scene.add(o); return o; };
  const inst = (g, n, sets) => { const o = new THREE.InstancedBufferGeometry(); o.index = g.index; for (const k in g.attributes) o.setAttribute(k, g.attributes[k]); for (const k in sets) o.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(sets[k]), sets[k].length / n)); o.instanceCount = n; return o; };
  const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide };

  // shapes
  const shape = J.parts.map(c => {
    const v = new Uint8Array(c.nv * 16), ix = new Uint8Array(c.ni * 4); MeshoptDecoder.decodeGltfBuffer(v, c.nv, 16, buf.subarray(c.v[0], c.v[0] + c.v[1]), 'ATTRIBUTES'); MeshoptDecoder.decodeGltfBuffer(ix, c.ni, 4, buf.subarray(c.i[0], c.i[0] + c.i[1]), 'TRIANGLES');
    const g = new THREE.BufferGeometry(), at = (B, w, n, o, norm) => new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new B(v.buffer), w), n, o, norm);
    g.setAttribute('aP', at(Int16Array, 8, 3, 0, false)); g.setAttribute('aN', at(Int8Array, 16, 3, 8, true)); g.setAttribute('aL', at(Uint8Array, 16, 2, 12, true)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(ix.buffer), 1)); return { ...c, g };
  });
  for (let k = 0; k < 4; k++) {
    const A = [], B = []; ISLES.forEach((I, i) => { if (I[0] === k) { A.push(I[2], I[3], I[4], I[1]); B.push(I[5], rnd(i), I[6], 0); } });
    add(solid, inst(shape[k].g, A.length / 4, { iM: A, iR: B }), mat(isleVS, isleFS(COMMON), { uStep: u(shape[k].st) }));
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
    add(solid, inst(quad, A.length / 4, { iM: A, iR: B, iT: C }), mat(treeVS, treeFS(COMMON), { tT: u(tTree) }, { side: THREE.DoubleSide })); }
  { const pos = [], ix = [], n = 26; for (let i = 0; i <= n; i++) for (let j = 0; j < 5; j++) { pos.push(j / 2 - 1, i / n, 0); if (i < n && j < 4) { const k = i * 5 + j; ix.push(k, k + 5, k + 1, k + 1, k + 5, k + 6); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix);
    const A = [], B = [], C = []; for (const [i, off] of FALLS) { const I = ISLES[i], q = ((Math.round((off - I[5]) / (2 * Math.PI) * 24) % 24) + 24) % 24, a = q / 24 * 2 * Math.PI, r = shape[I[0]].rim, e = r[q * 2] * .96, p = turn(I, Math.sin(a) * e, r[q * 2 + 1] + .01, Math.cos(a) * e); A.push(...p, Math.min(p[1] - NIGHTW + 1, I[1] * 1.9)); B.push(a + I[5], rnd(i), 0, I[1]); C.push(I[1] * .055 + .12, 0); }
    add(glow, inst(g, A.length / 4, { iM: A, iR: B, iF: C }), mat(fallVS, fallFS(COMMON), {}, light)); }

  // lotus flowers, close to the way through
  const G = [], GC = [];
  { const pos = [], K = [], ix = [], nu = 4, nv = 8; let base = 0;
    [[9, 0], [8, .5], [6, 1]].forEach(([n, ly]) => { for (let q = 0; q < n; q++) { for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(i / nu * 2 - 1, j / nv, 0); K.push((q + ly) / n * 6.2832, ly); if (i < nu && j < nv) { const k = base + j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } base += (nu + 1) * (nv + 1); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(ix);
    const A = [], B = [], N = 52; for (let i = 0; i < N; i++) { const z = 8 + 104 * (i + rnd(i)) / N, x = (i % 2 ? 1 : -1) * (2.6 + 17 * rnd(i + 20) ** 1.8), s = .55 + 1.9 * rnd(i + 60) ** 2.2, hue = rnd(i + 90), cx = path(z)[0]; A.push(x + cx, z, s, rnd(i + 7)); B.push(hue, 0);
      G.push(x + cx, NIGHTW + .30 * s, z, s * 1.7); GC.push(1.5, .80, .42, 0); }
    add(solid, inst(g, N, { iM: A, iR: B }), mat(lotusVS, lotusFS(COMMON), {}, { side: THREE.DoubleSide })); }

  // jellyfish
  { const pos = [], K = [], ix = []; let b = 0; const nu = 32, nv = 10; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { pos.push(i / nu, j / nv, 0); K.push(0, 0, 0); if (i < nu && j < nv) { const k = j * (nu + 1) + i; ix.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); } } b = (nu + 1) * (nv + 1);
    const arm = (type, a, n) => { for (let j = 0; j <= n; j++) for (const x of [-1, 1]) { pos.push(x, j / n, 0); K.push(type, a, 0); } for (let j = 0; j < n; j++) { const k = b + j * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } b += (n + 1) * 2; };
    for (let i = 0; i < 16; i++) arm(1, i / 16, 18); for (let i = 0; i < 5; i++) arm(2, i / 5 + .03, 20);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(ix);
    const A = [], B = [], N = 22; for (let i = 0; i < N; i++) { const z = 10 + 96 * (i + rnd(i + 3) * .8) / N, side = i % 2 ? 1 : -1; A.push(path(z)[0] + side * (4.2 + 10 * rnd(i + 13)), 1.2 + 9 * rnd(i + 33), z, .45 + 1.25 * rnd(i + 53) ** 1.7); B.push(rnd(i + 73), rnd(i + 93)); }
    add(glow, inst(g, N, { iM: A, iR: B }), mat(jellyVS, jellyFS(COMMON), {}, light)); }

  // whale, and its trail of dust
  const W = shape[4], whale = add(solid, W.g, mat(whaleVS, whaleFS(COMMON), { uStep: u(W.st), uWhale }));
  for (let i = 0; i < 320; i++) { G.push((rnd(i + 200) - .5) * 2.6, (rnd(i + 500) - .5) * 1.6, 0, .12 + .30 * rnd(i + 800) ** 3); const h = rnd(i + 900); GC.push(...(h < .5 ? [.7, .9, 1.6] : [1.5, .8, 1.2]), 2 + rnd(i + 40)); }
  for (let i = 0; i < 420; i++) { const z = 4 + 112 * rnd(i + 1100), h = rnd(i + 1700); G.push(path(z)[0] + (rnd(i + 1300) - .5) * 38, NIGHTW + .5 + 15 * rnd(i + 1500) ** 1.6, z, .09 + .20 * rnd(i + 1900) ** 3); GC.push(...(h < .55 ? [1.6, 1.0, .5] : h < .8 ? [.5, 1.4, 1.4] : [1.5, .6, 1.1]), .01 + .98 * rnd(i + 2100)); }
  G.push(0, 0, -6.4, 15, 0, 0, -6.3, 5.5); GC.push(1.5, .52, .16, -1, 2.4, 1.0, .40, -1);   // warm light around the carving
  const sq = new THREE.BufferGeometry(); sq.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); sq.setIndex([0, 1, 2, 0, 2, 3]);
  add(glow, inst(sq, G.length / 4, { iM: G, iC: GC }), mat(glowVS, glowFS, { uWhale }, light));

  // sky and lake
  const bake = new THREE.WebGLRenderTarget(2048, 1024, { type: THREE.HalfFloatType, depthBuffer: false });
  { const s = new THREE.Scene(), m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat('varying vec2 vUV;void main(){vUV=uv;gl_Position=vec4(position.xy,0.,1.);}', bakeFS(COMMON), {}, { depthTest: false })); m.frustumCulled = false; s.add(m); gl.setRenderTarget(bake); gl.render(s, new THREE.Camera()); gl.setRenderTarget(null); m.material.dispose(); }
  add(solid, new THREE.SphereGeometry(1, 48, 24), mat(skyVS, skyFS(COMMON), { tBake: u(bake.texture) }, { side: THREE.BackSide, depthWrite: false }), 5);
  const lg = new THREE.PlaneGeometry(1800, 1300); lg.rotateX(-Math.PI / 2); lg.translate(0, NIGHTW, -480); const tMir = u(null), lake = add(solid, lg, mat(lakeVS, lakeFS(COMMON), { uMir, tMir }), 4);

  const pos = new THREE.Vector3(), ahead = new THREE.Vector3(), m = new THREE.Matrix4(), up = new THREE.Vector3();
  const swimAt = (k, o) => o.set(-44 + 84 * k, 9 + 9 * Math.sin(k * 2.9) + 5 * k, 44 - 74 * k + 12 * Math.sin(k * 3.1));
  return {
    solid, glow, lake, uMir, tMir,
    move(d, time) {                                     // the whale crosses in front of the planet as you come closer
      const k = Math.min(1.5, Math.max(-.2, (104 - d) / 74)) + .015 * Math.sin(time * .1); swimAt(k, pos); swimAt(k + .02, ahead); up.set(Math.sin(k * 5) * .22, 1, 0);
      m.lookAt(pos, ahead, up); uWhale.value.copy(m).scale(up.set(2.9, 2.9, 2.9)).setPosition(pos);
    }
  };
}
// the way through, d metres before the carving: [sideways, height]
const sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }, bump = (d, at, w) => Math.exp(-(((d - at) / w) ** 2));
export function path(d) { const on = sm(5, 40, d); return [Math.sin(d * .068 + .2) * 4.4 * on, on * (-1.5 - 1.3 * bump(d, 98, 13) + 6.4 * bump(d, 66, 15) - 1.35 * bump(d, 31, 11) + 1.6 * sm(104, 120, d))]; }
