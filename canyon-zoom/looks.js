// What each round is made of. Every shader is built once per round, with WORLD set to:
//   0 sunset, 1 frozen, 2 under the sea, 3 fire, 4 light
// MOOD: air and sky. COAT: rock, islands and other solid things. GROUND: what the river and the lake have become.

export const MOOD = `
#ifndef WORLD
#define WORLD 0
#endif
uniform float uReach,uTurn,uDark;uniform vec3 uRes;uniform vec4 uUnder;       // uReach: how far the change has spread. uTurn: how far the air has changed. uRes: picture size, and the waterline
float seam3(vec3 p,vec3 w){                              // thin winding lines over any surface
  vec3 a=vec3(vn(p.zy),vn(p.xz),vn(p.xy)),b=vec3(vn(p.zy*2.7+5.),vn(p.xz*2.7+5.),vn(p.xy*2.7+5.));
  return 1.-smoothstep(.0,.16,abs(dot(a*.72+b*.28,w)-.5)*2.);}
vec3 glare(float x){vec3 c=.5+.5*cos(6.2832*(x+vec3(.0,.36,.64)));return c*c*1.35+vec3(.04,.02,.10);}      // colours of the light world
vec2 cell(vec2 p){                                      // cracked plates: distance to the nearest seam, and a number for the plate
  vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float h=hash(i+g+7.3);vec2 o=vec2(hash(i+g),hash(i+g+31.7));float d=length(g+o-f);if(d<a){b=a;a=d;id=h;}else if(d<b)b=d;}
  return vec2(b-a,id);}
float caustic(vec2 p){float t=uTime*.45,a=vn(p*1.1+t)+.5*vn(p*2.3-t*1.3),b=vn(p*1.3-t*.8+7.)+.5*vn(p*2.1+t+3.);return pow(clamp(1.-abs(a-b)*1.7,0.,1.),6.)*.62+.06*(a+b);}
float turned(){                                         // has the air here changed?
#if WORLD==2
  if(uRes.z>1.1)return 1.;float x=gl_FragCoord.x/uRes.y,l=uRes.z+.035*sin(x*5.+uTime*2.1)+.018*sin(x*13.-uTime*3.3)+.02*(vn(vec2(x*9.,uTime*1.5))-.5);return smoothstep(.003,-.003,gl_FragCoord.y/uRes.y-l);
#else
  return uTurn;
#endif
}
float spread(vec3 p){                                    // has this spot changed? It starts at the picture and runs down the canyon
#if WORLD==0
  return 0.;
#elif WORLD==2
  return turned();
#else
  if(uReach>400.)return 1.;return clamp((uReach-length(p+vec3(0.,1.,0.))-3.4*vn(p.xz*.55+p.y*.5)-1.3*vn(p.xz*2.3-p.y*1.9))*.9,0.,1.);
#endif
}
vec3 front(float k){                                     // the bright edge of the change
  float e=k*(1.-k)*4.;
#if WORLD==1
  return vec3(.55,.80,1.)*e*.7;
#elif WORLD==3
  return vec3(5.,1.5,.22)*e;
#elif WORLD==4
  return vec3(.5,1.6,2.2)*e;
#else
  return vec3(0.);
#endif
}
#if WORLD>0
vec3 mood(vec3 v){                                       // colour of the air, seen along v
  float s=max(dot(v,uSun),0.),up=clamp(v.y,0.,1.);
#if WORLD==1
  return mix(mix(vec3(.50,.62,.78),vec3(.30,.46,.70),up)+vec3(.55,.42,.30)*pow(s,10.)*.6,mix(vec3(.022,.058,.135),vec3(.007,.018,.062),up),uDark);
#elif WORLD==2
  vec3 c=mix(vec3(.004,.105,.165),vec3(.030,.36,.42),smoothstep(-.15,.75,v.y));c=mix(c,vec3(.002,.030,.060),smoothstep(.05,-.6,v.y));c+=vec3(.05,.30,.30)*pow(s,5.);return c*mix(vec3(1.),vec3(.18,.30,.62),uDark);
#elif WORLD==3
  return mix(vec3(.026,.007,.007),vec3(.010,.005,.008),up)+vec3(.30,.050,.008)*exp(-abs(v.y+.02)*8.)*.50*(1.+.6*pow(s,4.));
#else
  return vec3(.004,.002,.014)+vec3(.16,.012,.20)*exp(-abs(v.y)*9.)*.5;
#endif
}
vec3 shafts(vec3 v){                                     // sunlight falling through the water
#if WORLD==2
  vec3 d=normalize(v-uSun*dot(v,uSun)+1e-4);float a=atan(d.x,d.y);return vec3(.10,.42,.42)*pow(vn(vec2(a*5.,uTime*.16))*vn(vec2(a*13.+4.,uTime*.27)),1.6)*1.5*exp(-acos(clamp(dot(v,uSun),-1.,1.))*1.25)*mix(1.,.30,uDark);
#else
  return vec3(0.);
#endif
}
vec3 fog(vec3 c,vec3 p){
  vec3 d=p-uCam;float l=length(d);vec3 v=d/max(l,1e-3);
#if WORLD==1
  return mix(c,mood(v),1.-exp(-pow(l*mix(.0058,.0068,uDark),1.7)));
#elif WORLD==2
  c*=exp(-l*vec3(.050,.010,.007));return mix(c,mood(v),1.-exp(-l*.0165))+shafts(v)*(1.-exp(-l*.05));
#elif WORLD==3
  return mix(c,mood(v),1.-exp(-pow(l*.0080,1.5)));
#else
  return mix(c,mood(v),1.-exp(-pow(l*.0062,1.8)));
#endif
}
float starry(float az,float el,float g,float cut){vec2 s=vec2(az*cos(el*.8)*g,el*g),f=fract(s)-.5,id=floor(s);float b=hash(id+4.),r=length(f-(vec2(hash(id+3.),hash(id+5.))-.5)*.6),px=fwidth(s.y)*1.1;return (1.-smoothstep(0.,max(.03+.05*b*b*b,px)*1.5,r))*step(cut,hash(id+g))*(.6+.4*sin(uTime*(.6+2.*b)+b*60.))*(.5+2.*b*b*b);}
const vec3 BIG=vec3(.1458,.3280,-.9333);                 // where the big thing in the night sky is
vec3 dome(vec3 v){                                       // the whole sky
  float az=atan(v.x,-v.z),el=asin(clamp(v.y,-1.,1.)),y=max(v.y,0.),a=acos(clamp(dot(v,uSun),-1.,1.));vec3 c=mood(v);
#if WORLD==1
  if(uDark<.999){                                        // a pale sun with an ice halo around it
    vec3 d=mix(vec3(.60,.70,.83),vec3(.16,.33,.62),smoothstep(0.,.75,y));float n=fbm(vec2(az*2.2+uTime*.01,el*7.));d=mix(d,vec3(.80,.85,.92),smoothstep(.42,.75,n)*.55*smoothstep(.0,.2,y));
    float r=abs(a-.36);d+=vec3(.55,.52,.48)*exp(-r*r*2600.)*.55+vec3(.5,.35,.2)*exp(-pow((a-.345)*55.,2.))*.25;d-=.05*smoothstep(.35,.30,a);
    float dog=exp(-pow((abs(az)-.37)*26.,2.)-pow((el-asin(uSun.y))*26.,2.));d+=vec3(1.6,1.25,.95)*dog;d+=vec3(1.4,1.2,1.)*exp(-a*7.)*.75+vec3(9.,7.5,6.)*smoothstep(.030,.024,a)+vec3(.35,.32,.30)*exp(-pow(az*30.,2.))*exp(-abs(el-asin(uSun.y))*4.);
    c=mix(d,c,uDark);}
  if(uDark>.05){                                         // northern lights, right across the sky
    vec3 q=vec3(0.);q+=vec3(.7,.85,1.2)*(starry(az,el,26.,.80)+.6*starry(az,el,66.,.80));
    for(int i=0;i<4;i++){float k=float(i),x=az*(1.1+.35*k)+k*1.7,hem=.16+.17*k+.10*sin(x*1.5+uTime*.10+k*2.)+.10*(vn(vec2(x*1.3-uTime*.07,k*4.))-.5)+.018*sin(x*10.+uTime*.5),d=el-hem;
      float cur=smoothstep(-.015,.04,d)*exp(-max(d,0.)*(3.6+k*.4))*(.35+.9*vn(vec2(x*22.+sin(x*7.+uTime*.35)*2.,uTime*.3+k*8.)))*smoothstep(.18,.62,vn(vec2(x*.8+uTime*.05,k*3.+1.7))+.10);q+=mix(vec3(.08,1.15,.52),vec3(.55,.18,.95),smoothstep(.03,.38,d))*cur*.62;}
    float m=acos(clamp(dot(v,BIG),-1.,1.)),R=.135;vec3 f=normalize(cross(BIG,vec3(0.,1.,0.)));vec2 u=vec2(dot(v,f),dot(v,cross(f,BIG)))/R;
    float disc=smoothstep(R+.0015,R-.0015,m);q=mix(q,vec3(.78,.88,1.05)*(.72+.42*fbm(u*2.2+4.))*(1.-.35*smoothstep(.45,.62,fbm(u*1.6+9.)))*sqrt(max(1.-dot(u,u)*.55,0.)),disc);q+=vec3(.20,.32,.50)*exp(-max(m-R,0.)*9.)*(1.-disc)*.6+vec3(.30,.38,.50)*exp(-pow((m-.33)*60.,2.))*.30;
    c+=q*smoothstep(.0,.09,y)*smoothstep(.05,1.,uDark);}
#elif WORLD==2
  if(v.y>.02){                                           // the waves, seen from below
    vec2 q=v.xz/(v.y+.05)*5.+uTime*vec2(.25,.5);float w=vn(q*.5)*.6+vn(q*1.3-uTime*.4)*.3+vn(q*3.1+uTime*.7)*.14,g=vn(q*.5+.35)*.6+vn(q*1.3+.35-uTime*.4)*.3+vn(q*3.1+.35+uTime*.7)*.14;
    float t=(w-g)*2.6,see=smoothstep(.10,.62,v.y);c=mix(c,mix(vec3(.010,.21,.28),vec3(.34,.95,.95),smoothstep(-.4,.8,t+see*.7-.30))*mix(vec3(1.),vec3(.12,.24,.55),uDark),see*.85);
    c+=vec3(1.5,1.7,1.4)*pow(max(1.-a*.55+t*.35,0.),9.)*.30*(1.-.75*uDark);}
  c+=shafts(v)*1.5;
#elif WORLD==3
  vec2 q=vec2(az*1.6+uTime*.012,el*3.2-uTime*.02);float n=fbm(q*1.4+3.),m=fbm(q*2.6+vec2(n*3.,-n*2.+uTime*.03));
  c=mix(vec3(.105,.019,.010),vec3(.012,.006,.010),smoothstep(0.,.50,y))*(.25+1.6*m);c+=vec3(1.2,.20,.025)*pow(n*m*1.9,3.)*exp(-y*3.6)*1.1+vec3(.42,.070,.010)*exp(-y*10.)*.55;
  { float t=floor(uTime*1.7),h=hash(vec2(t,3.)),on=step(.83,h)*exp(-fract(uTime*1.7)*5.)*(.6+.4*sin(uTime*70.));float x=(hash(vec2(t,5.))-.5)*2.2,z=az-x-(.16*(vn(vec2(el*9.,t))-.5)+.07*(vn(vec2(el*31.,t))-.5));
    c+=on*(vec3(.9,.75,1.2)*exp(-abs(az-x)*3.)*m*.8+vec3(2.6,2.2,3.)*smoothstep(.006,.0,abs(z))*smoothstep(.62,.30,el));}
  if(uDark<.999)c+=(vec3(2.6,.55,.06)*smoothstep(.052,.046,a)+vec3(1.,.22,.03)*exp(-a*7.)*.6)*(.5+.5*m)*(1.-uDark);
  if(uDark>.02){float r=acos(clamp(dot(v,BIG),-1.,1.)),R=.175;vec3 f=normalize(cross(BIG,vec3(0.,1.,0.)));float an=atan(dot(v,f),dot(v,cross(f,BIG)));    // a black sun
    float cor=exp(-max(r-R,0.)*(6.5+7.*vn(vec2(an*2.5,uTime*.13))+4.*vn(vec2(an*9.,-uTime*.2))));c=mix(c,c*.12+vec3(.008,.003,.004),smoothstep(R+.002,R-.002,r)*uDark);c+=(vec3(1.7,.40,.05)*cor*cor*.55+vec3(4.,2.,.6)*exp(-abs(r-R)*190.))*step(R-.004,r)*uDark*uDark;}
  for(int i=0;i<2;i++){float k=float(i),x=az*(1.2+.5*k)+k*2.3,cone=.21-abs(az-(k<.5?-.62:.95))*(k<.5?.52:.62),base=mix(.03+.10*vn(vec2(x*3.,k*7.))+.03*vn(vec2(x*14.,k)),0.,0.),top=max(base,min(cone,k<.5?.185:.15)+.012*vn(vec2(az*40.,2.)));   // volcanoes
    float in_=smoothstep(.002,-.002,el-top);vec3 s=vec3(.020,.008,.009)*(1.+k)+vec3(.30,.06,.01)*(1.-uDark*.4)*exp(-(top-el)*60.)*.25;float u=az-(k<.5?-.62:.95),st=abs(u*(1.+k)-(vn(vec2(el*28.,k*5.))-.5)*.09*(1.+(.2-el)*9.));s+=vec3(5.,1.3,.14)*smoothstep(.010,.0,st)*smoothstep(-.02,.05,el)*step(el,cone+.02)*(.6+.4*vn(vec2(el*50.+uTime*1.2,k)));
    c=mix(c,s,in_);float pl=exp(-pow(u*(14.-22.*min(max(el-top,0.),.35)),2.))*smoothstep(0.,.01,el-top)*exp(-max(el-top,0.)*8.);c+=vec3(2.6,.55,.07)*pl*(.4+vn(vec2(u*40.,el*30.-uTime*1.6)));}
#else
  c+=vec3(.75,.85,1.3)*(starry(az,el,30.,.82)+.6*starry(az,el,74.,.80))*smoothstep(.0,.12,y);
  { vec3 S=normalize(mix(uSun,BIG,uDark));float r=acos(clamp(dot(v,S),-1.,1.)),R=mix(.17,.26,uDark),px=fwidth(r)+1e-4,in_=smoothstep(R+px,R-px,r),h=(v.y-S.y)/R,g=fract(h*6.-uTime*.12),w=clamp(.5-h*.5,.0,.95);
    vec3 s=mix(vec3(2.1,1.5,.20),vec3(1.9,.10,.85),clamp(.5-h*.6,0.,1.))*smoothstep(0.,.10,abs(g-.5)*2.-w+.05);
    if(uDark>.5){vec3 f=normalize(cross(S,vec3(.25,1.,0.))),t=cross(f,S);float x=dot(v,f)/sin(R),z=dot(v,t)/sin(R),e=sqrt(max(1.-x*x-z*z,0.));float lat=z*8.,lon=(atan(x,e)+uTime*.05)*8./1.5708;float pa=fwidth(lat),po=fwidth(lon);
      float ln=max(1.-smoothstep(pa,pa*2.2,abs(fract(lat)-.5)),(1.-smoothstep(po,po*2.2,abs(fract(lon)-.5)))*step(po,.5));s=mix(s,vec3(.006,.004,.02)+glare(z*.35+.55)*(ln*1.5+pow(1.-e,4.)*1.2),smoothstep(.5,.9,uDark));}
    c=mix(c,s,in_);c+=mix(vec3(1.3,.18,.75),vec3(.25,.55,1.6),uDark)*exp(-max(r-R,0.)*7.)*(1.-in_)*.35;}
  { float k=26.,x=az*k,id=floor(x),h=hash(vec2(id,2.)),t=fract(uTime*.10*(.5+h)+h*9.),z=el-(1.35-1.5*t);c+=glare(h)*step(.80,h)*(1.-smoothstep(.05,.12,abs(fract(x)-.5)))*step(0.,z)*exp(-z*9.)*1.4*smoothstep(.02,.15,y);}   // falling light
#endif
  return c;
}
#endif
`;

export const COAT = `
#if WORLD>0
// alb: its own colour, sheet: 1 for cut paper, ao: 0 deep in a gap, sun: direct light
vec3 coat(vec3 alb,vec3 p,vec3 n,float sheet,float ao,float sun){
  vec3 V=normalize(uCam-p),w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;float lum=dot(alb,vec3(.3,.5,.2)),fr=pow(1.-abs(dot(n,V)),3.),l=length(uCam-p);
#if WORLD==1
  vec3 r=vec3(.20,.26,.34)*(.35+2.6*lum);float str=vn(vec2(p.x+p.z,p.y*.25)*vec2(5.,1.))*.6+vn(vec2(p.x-p.z,p.y*.5)*vec2(17.,2.))*.4;
  r=mix(r,vec3(.50,.66,.84),smoothstep(.50,.80,str)*.55);r=mix(r,mix(vec3(.055,.24,.40),vec3(.46,.74,.90),clamp(str*.8+fr,0.,1.)),max(sheet,smoothstep(1.6,-2.4,p.y)*.75));    // paper turns to blue ice, and ice climbs up the rock
  float sn=smoothstep(.22,.52,n.y+(vn(p.xz*1.1+p.y)-.5)*.42+(vn(p.xz*4.)-.5)*.16);r=mix(r,vec3(.90,.94,1.),sn);
  vec3 L=mix(vec3(.50,.64,.88),vec3(.034,.078,.19),uDark)*(.30+.70*ao)*(.68+.32*n.y)+mix(vec3(2.3,1.75,1.30),vec3(.08,.42,.34),uDark)*sun;
  vec3 c=r*L+vec3(.45,.65,.85)*fr*(1.-sn)*.35*mix(1.,.35,uDark)*ao;
  vec2 g=floor((p.xz+p.y*vec2(.7,.3))*42.);c+=vec3(1.2,1.3,1.5)*step(.988,hash(g))*pow(.5+.5*sin(hash(g+3.)*60.+dot(V.xz,vec2(31.,17.))*6.),14.)*sn*smoothstep(14.,3.,l)*(1.-.5*uDark);return c;
#elif WORLD==2
  float k=vn(p.xz*.7+p.y*.6),j=vn(p.xz*2.6-p.y*1.7+4.),h=hash(floor(vec2(k*7.,3.)));vec3 g=h<.3?vec3(.62,.10,.17):h<.55?vec3(.68,.28,.05):h<.8?vec3(.34,.09,.42):vec3(.06,.34,.26);
  vec3 r=mix(vec3(lum),alb,.4)*vec3(.75,.95,.90)*1.1;r=mix(r,g*(.45+.9*vn(p.xz*13.+p.y*9.)),smoothstep(.50,.62,j+.22*(vn(p.xz*6.+p.y*4.)-.5))*smoothstep(-.35,.25,n.y)*mix(.85,.55,sheet));
  vec3 L=vec3(.13,.42,.50)*(.30+.70*ao)*(.62+.38*n.y)*1.5+vec3(1.5,1.9,1.55)*caustic(p.xz*.55+p.y*vec2(.18,-.22))*smoothstep(-.35,.7,n.y)*(.35+.65*ao)*1.3+vec3(.6,.8,.6)*sun*.5;
  L*=mix(vec3(1.),vec3(.16,.24,.50),uDark);vec3 c=r*L;float d=hash(floor(p.xz*7.+p.y*3.));c+=vec3(.10,.9,.8)*step(.965,d)*smoothstep(.42,.60,j)*uDark*(.5+.5*sin(uTime*1.3+d*900.));return c;
#elif WORLD==3
  float hot=smoothstep(7.,-2.6,p.y),s1=seam3(p*.55,w),s2=seam3(p*1.7+9.,w);vec3 r=vec3(.026,.022,.024)*(.5+1.8*min(lum,.5));r=mix(r,vec3(.10,.092,.09),smoothstep(.55,.85,n.y)*.8*(1.-.6*hot));
  vec3 c=r*(vec3(.50,.30,.32)*(.3+.7*ao)+vec3(3.2,1.1,.45)*sun*(1.-uDark))+vec3(1.,.16,.018)*exp(-(p.y+3.)*.42)*(.75-.45*n.y)*(.15+.85*ao)*.17;
  float pulse=.65+.35*sin(uTime*.9+vn(p.xz*.4)*12.),e=(s1*s1*s1*(.20+hot)+s2*s2*s2*.40*hot*smoothstep(.2,.7,s1+.3))*smoothstep(.30,.62,vn(p.xz*.21+p.y*.13+3.))*1.15;c+=mix(vec3(.9,.05,.0),vec3(4.6,1.45,.20),e*pulse)*e*pulse*(.35+.65*ao);c+=vec3(.42,.10,.05)*fr*.22*ao;return c;
#else
  float y=p.y*2.6+.35*vn(p.xz*.5),px=fwidth(y),ln=mix(1.-smoothstep(px*.7,px*1.9,abs(fract(y)-.5)),.13,smoothstep(.25,.8,px)),q=-p.z*.030-uTime*.16+p.y*.02,run=pow(fract(q),7.),tick=exp(-abs(fract(uTime*.11-length(p-uCam)*.012)-.5)*30.);
  vec3 a=glare(p.y*.050-p.z*.0052+uTime*.020);return vec3(.003,.002,.010)+a*(ln*(.42+1.6*run+.9*tick)*(.45+.55*ao)+fr*.10);
#endif
}
#endif
`;

export const GROUND = `
#if WORLD>0
// P: a spot on the water, refl: what it mirrors, shore: 1 at the bank
vec3 ground(vec3 P,vec4 m,sampler2D mir,vec3 V,float shore){
  vec2 p=P.xz,uv=m.xy/m.w;float l=length(uCam-P);
#if WORLD==1
  vec2 par=V.xz/max(V.y,.16)*.30,q=p*.30+.16*vec2(vn(p*1.4),vn(p*1.4+9.));vec2 a=cell(q),b=cell((p-par)*.62+3.);float px=fwidth(q.y)*1.2,c1=(1.-smoothstep(.004+px*.3,.022+px,a.x))*mix(1.,.22,smoothstep(12.,48.,l)),c2=(1.-smoothstep(0.,.13,b.x))*.45,c3=1.-smoothstep(.0,.05,cell(p*1.9+20.).x);
  vec3 li=mix(vec3(.80,.90,1.),vec3(.12,.24,.44),uDark),deep=mix(vec3(.006,.050,.095),vec3(.045,.25,.35),smoothstep(.30,.75,fbm((p-par)*.22+4.)));
  vec3 c=deep*li*1.3;c+=vec3(.55,.80,.95)*li*(c2*.35+c1*.75+c3*.05*smoothstep(12.,2.,l));
  { vec2 z=(p-par*.7)*2.6,id=floor(z),f=fract(z)-.5-(vec2(hash(id),hash(id+7.))-.5)*.5;float r=.06+.22*hash(id+2.);c+=vec3(.55,.78,.90)*li*step(.72,hash(id+1.))*smoothstep(r,r*.6,length(f))*(.35+.5*smoothstep(r*.4,r,length(f)))*.6*smoothstep(22.,6.,l);}   // bubbles caught in the ice
  if(uUnder.w>.01){vec2 z=p-par*2.4-uUnder.xy;float g=uUnder.z;z=mat2(cos(g),-sin(g),sin(g),cos(g))*z;z.x+=.30*sin(z.y*.7-uTime*1.6)*smoothstep(-2.,5.,z.y);float t=(z.y+4.5)/9.,x=abs(z.x);        // the whale, swimming under the ice. uUnder: place, turn, how clear
    float b=smoothstep(.30,-.30,x-1.75*pow(max(t,0.),.5)*pow(max(1.-t,0.),.85))*step(0.,t)*step(t,1.),f=smoothstep(.22,-.22,abs(z.y-4.5-.30*x)-.42*(1.-x/2.1))*step(x,2.1),s=smoothstep(.22,-.22,abs(z.y+1.5-.60*(x-.7))-.40*(1.-(x-.7)/2.4))*step(.5,x)*step(x,3.1),w=max(b,max(f,s));
    c=mix(c,vec3(.10,.62,.86)*mix(1.,.65,uDark)*(.55+.45*vn(z*3.))+vec3(.6,1.1,1.3)*step(.93,hash(floor(z*5.)))*.6,w*.70*uUnder.w)+vec3(.02,.16,.24)*exp(-dot(z,z)*.03)*uUnder.w;}
  float F=.05+.95*pow(1.-max(V.y,0.),4.);vec2 o=(vec2(vn(p*7.),vn(p*7.+5.))-.5)*.006+(vec2(a.y,fract(a.y*7.))-.5)*.010;vec3 r=(texture2D(mir,clamp(uv+o,.002,.998)).rgb+texture2D(mir,clamp(uv+o*2.+vec2(0.,.006),.002,.998)).rgb)*.5;c=mix(c,r,F*.80*(1.-.7*c1));
  for(int i=0;i<8;i++){vec4 k=uRip[i];float t=uTime-k.z;if(k.w<=.35||t<=0.||t>9.)continue;vec2 d=p-k.xy;float e=length(d),R=(1.-exp(-t*5.))*(.7+3.3*k.w);if(e>R*1.6)continue;     // touch it and it cracks
    float n=9.+4.*k.w,an=atan(d.y,d.x)/6.2832*n+(vn(vec2(e*1.7,float(i)*3.))-.5)*1.1,id=floor(an),h=hash(vec2(id,k.z)),x=abs(fract(an)-.5)*e*6.2832/n,cr=(1.-smoothstep(.010+.004*l,.030+.010*l,x))*step(e,R*(.45+h)),rg=(1.-smoothstep(.01,.05+.004*l,abs(e-R*(.30+.25*vn(vec2(an*1.5,1.))))))*.6;
    c+=vec3(.75,1.05,1.3)*max(cr,rg)*(.55+2.2*exp(-t*2.5))*smoothstep(9.,6.,t)*mix(1.,.55,uDark);}
  float n=fbm(p*vec2(.15,.26)+7.),sn=smoothstep(.52,.60,n+.30*shore),st=smoothstep(.58,.86,vn(vec2(p.x*.45+uTime*1.5+vn(p*.3)*3.,p.y*3.6+uTime*.5)))*.34*smoothstep(1.5,6.,l);    // drifts, and snow blowing over the ice
  vec3 sc=vec3(.88,.93,1.)*mix(vec3(.72,.82,1.),vec3(.070,.135,.29),uDark)*(.80+.30*vn(p*vec2(1.3,4.)+n*4.));sc+=vec3(.9,.6,.35)*pow(max(dot(-V,uSun),0.),4.)*.40*(1.-uDark);
  return mix(c,sc,max(sn,st));
#elif WORLD==2
  float du=vn(p*.16)*2.,rq=p.y*3.1+p.x*.7+2.6*vn(p*.45)+.8*vn(p*1.7),rp=sin(rq*2.4),sm=smoothstep(26.,7.,l);vec3 n=normalize(vec3(cos(rq*2.4)*.20*sm,1.,cos(rq*2.4)*.55*sm));
  vec3 s=vec3(.52,.46,.33)*(.72+.18*rp*sm+.25*vn(p*31.)*sm+.22*du);vec3 L=vec3(.13,.42,.50)*(.75+.45*n.z)*1.2+vec3(1.5,1.9,1.55)*caustic(p*.55)*1.25;s*=L*mix(vec3(1.),vec3(.16,.24,.50),uDark);
  { vec2 z=p*1.3,id=floor(z),f=fract(z)-.5-(vec2(hash(id),hash(id+7.))-.5)*.5;float h=hash(id+1.),r=length(f),an=atan(f.y,f.x)+h*9.;s=mix(s,(h>.96?vec3(.85,.22,.08):vec3(.80,.72,.62))*L*mix(vec3(1.),vec3(.16,.24,.50),uDark),step(.91,h)*smoothstep(.02,.0,r-(h>.96?.10+.08*cos(an*5.):.07+.012*cos(an*14.)))*sm);}      // shells and starfish
  vec3 rip=ripples(p);s+=vec3(.25,.9,.85)*max(rip.z,0.)*.25;return s;
#elif WORLD==3
  float t=uTime*.10;vec2 q=p*.30+vec2(0.,t);float n=fbm(q+.9*vec2(vn(q*1.7-t*.6),vn(q*1.7+5.+t*.4)));vec2 e=cell(p*vec2(.62,.48)+vec2(0.,t*1.6)+n*1.5),e2=cell(p*1.9+vec2(0.,t*3.)+n*2.);
  float a=(1.-smoothstep(.0,.07+.20*smoothstep(.42,.72,n),e.x))*(.35+.9*smoothstep(.30,.62,n)),b=(1.-smoothstep(0.,.07,e2.x))*.32*smoothstep(16.,4.,l),h=clamp(a+b*.7+smoothstep(.62,.78,n)*.9+shore*.30,0.,1.25);h*=mix(1.,.70,smoothstep(14.,60.,l));
  vec3 c=vec3(.022,.013,.012)*(.5+1.1*vn(p*9.))+vec3(.24,.030,.004)*(1.-h)*.28;c+=mix(vec3(.75,.045,.0),vec3(5.4,2.0,.30),h*h)*h*(.80+.20*sin(uTime*1.1+e.y*30.));vec3 rip=ripples(p);return c+vec3(5.,1.7,.22)*max(rip.z,0.)*.9;
#else
  vec3 rip=ripples(p);vec2 w=vec2(vn(p*.3+uTime*.1),vn(p*.3+7.-uTime*.1))-.5;vec2 g=vec2(p.x+w.x*.7+rip.x*.8,p.y-uTime*.5+w.y*.7+rip.y*.8)*1.1,px=fwidth(g);vec2 ln=1.-smoothstep(px*.6,px*1.8,abs(fract(g)-.5));ln*=smoothstep(.55,.2,px);
  float run=pow(fract(p.y*.035+uTime*.22+w.x*.3),9.);vec3 a=glare(-p.y*.0052+.45+uTime*.02);vec3 r=texture2D(mir,clamp(uv+w*.012+rip.xy*.03,.002,.998)).rgb;float F=.30+.70*pow(1.-max(V.y,0.),3.);
  return vec3(.002,.002,.010)+r*F*.85+a*(ln.x*.16+ln.y*(.42+2.4*run))+glare(l*.05+uTime*.1)*max(rip.z,0.)*1.5;
#endif
}
#endif
`;
// the colour of loose lights: sparks, dust, spray
export const TONE = `
#ifndef WORLD
#define WORLD 0
#endif
vec3 hue(vec3 c){float l=dot(c,vec3(.35,.45,.20));
#if WORLD==1
  return mix(c,vec3(.55,.95,1.25)*l,.80);
#elif WORLD==2
  return mix(c,vec3(.25,1.1,1.0)*l,.55);
#elif WORLD==3
  return vec3(2.1,.62,.09)*l;
#elif WORLD==4
  return max(mix(vec3(l),c,1.6),0.)*1.15;
#else
  return c;
#endif
}`;
