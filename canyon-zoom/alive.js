// The picture, come to life. Under the wood lies the same picture again, spot for spot: the same cliffs, river and sun,
// only now they are rock, water and light, in the way of this round. Later it gives way to the big world behind it.
// data/alive.webp says what is what. red: water, green: sky, blue: bushes
export const ALIVE = `
uniform sampler2D tMask;uniform float uGone;       // uGone: how far you have flown in, in metres
vec3 rockTex(sampler2D t,vec2 p,float S){float d=S*.0011;return textureGrad(t,p,vec2(d,0.),vec2(0.,d)).rgb;}
vec3 onRock(sampler2D t,vec2 I,float S){float a=log2(S),i=floor(a);vec2 q=(I/800.-1.)*.19*exp2(i);return mix(rockTex(t,q,S*.7),rockTex(t,q*2.+.37,S*1.4),smoothstep(.3,.7,a-i));}      // the farther away, the finer the grain
float gNear=0.;vec3 gWay=vec3(0.);                         // gNear: 1 when you are among the sheets. gWay: which way this spot faces
vec3 stony(sampler2D t,vec2 I,float S,vec3 P){vec3 r=vec3(0.);if(gNear<1.)r=onRock(t,I,S);if(gNear>0.)r=mix(r,(t3(t,P,.33,gWay)+t3(t,P,.95,gWay))*.5,gNear);return r;}      // seen from the side the picture's own grain would be drawn out into streaks: from close by the rock gets a grain of its own
// c: the colour in the picture (light, not film), I: the spot in the picture, S: how far away this sheet stands, P: the place in the world, sky: this is the last sheet
vec3 live(vec3 c,vec2 I,float S,vec3 P,float sky,float w_){
  vec4 m=texture2D(tMask,vec2(I.x,1600.-I.y)/1600.);float wat=smoothstep(.35,.65,m.r)*(1.-sky),sk=max(sky,smoothstep(.35,.65,m.g)),bush=m.b*(1.-sk)*(1.-wat)*step(S,45.)*(1.-gNear);
  float l=dot(c,vec3(.3,.55,.15)),warm=smoothstep(.05,.5,(c.r-c.b)/(l+.05)),e=pow(clamp(l,0.,1.6),.72);e=mix(e,e*(.70+.60*vn(P.xy*2.1+P.z*1.7)),gNear);
  float leaf=0.;if(bush>0.)leaf=smoothstep(.25,.75,vn(I*.16)*.45+vn(I*.37+3.)*.55)*.75+.45*e;bool rock=wat<1.&&sk<1.;vec3 tn=rock?rockTex(tM1N,(I/800.-1.)*.27*exp2(floor(log2(S)+.5)),S)*2.-1.:vec3(0.);                   // the grain of real rock, laid over the shapes of the picture
  float dy=1./max(I.y-812.,14.),dep=dy*1000.;vec2 R=vec2((I.x-800.)*dy*5.,dep);                                                    // the river lies flat: across and far
  vec2 Q=vec2((I.x-800.)*dy*4.,log(dep)*9.);float f1=0.,f2=0.,f3=0.;if(wat>0.){f1=vn(vec2(Q.x*1.3+uTime*.10,Q.y*1.6+uTime*.32));f2=vn(vec2(Q.x*3.1-uTime*.16,Q.y*4.3+uTime*.75)+f1*1.5);f3=vn(vec2(Q.x*8.,Q.y*11.+uTime*1.5));}float rip=f1*.34+f2*.38+f3*.28;
  float glint=smoothstep(.54,.76,rip),sunx=exp(-pow((I.x-(805.+35.*sin(R.y*1.2)))/(120.+.12*I.y),2.));float r=length((I-vec2(800.,430.))/1000.),haze=smoothstep(9.,46.,S)*(1.-sk);
  vec3 o;
  if(w_<.5){                                               // sunset
    vec3 k=rock?stony(tM1,I,S,P):vec3(0.);k=mix(vec3(dot(k,vec3(.33))),k,.6)/.20;vec3 rk=mix(vec3(.52,.235,.105),vec3(.80,.36,.12),warm)*k*(e*1.05+.02)*(1.+tn.x*.45+tn.y*.35);rk+=vec3(1.,.42,.10)*pow(max(l-.45,0.),1.4)*.30;
    rk=mix(rk,mix(vec3(.030,.050,.016),vec3(.36,.36,.075),leaf*e*1.25),bush*.92);rk=mix(rk,vec3(1.25,.58,.17)*(.45+.6*e),haze*.42);
    vec3 wt=mix(vec3(.035,.120,.120),vec3(.70,.40,.17),clamp(l*1.1*warm*(1.-.4*f1)+.05,0.,1.))*(.65+.7*rip)+vec3(2.6,1.35,.48)*glint*(sunx*.75+.05);
    vec3 s=c*(1.12+.10*sin(uTime*.6+I.x*.004))+vec3(1.5,.62,.13)*exp(-r*r*16.)*.5;o=mix(mix(rk,wt,wat),s,sk);
  }else if(w_<1.5){                                        // frozen
    float k=(rock?dot(stony(tM1,I,S,P),vec3(.33)):0.)/.25,sn=smoothstep(.34,.62,e+(vn(I*.02)-.5)*.25+tn.y*.12);vec3 rk=mix(vec3(.050,.215,.335),vec3(.27,.58,.72),e)*(.45+.55*k)*(.62+.85*e)*(1.+tn.x*.6+tn.y*.4);rk=mix(rk,mix(vec3(.40,.53,.72),vec3(.90,.95,1.02),e)*(.35+.85*e),sn*.88);
    rk=mix(rk,mix(vec3(.16,.30,.44),vec3(.90,.96,1.04),leaf*(.35+.8*e)),bush*.9);rk=mix(rk,vec3(.72,.80,.90),haze*.40);
    vec2 q=R*vec2(1.6,1.1);vec2 a=vec2(vn(q*2.),vn(q*2.+9.));float cr=smoothstep(.055,.0,abs(vn(q*1.7+a*1.4)-.5))+.6*smoothstep(.05,.0,abs(vn(q*4.3+a)-.5)),dr=smoothstep(.50,.68,vn(q*.9+3.)*.7+f3*.0+vn(q*3.+1.)*.3);
    vec3 wt=mix(vec3(.030,.135,.20),vec3(.30,.50,.62),clamp(l*.8,0.,1.))+vec3(.35,.50,.58)*cr*.55+vec3(1.,.93,.80)*sunx*.30;wt=mix(wt,vec3(.78,.86,.95),dr*.85);
    float g=dot(c,vec3(.45,.45,.10));vec3 s=mix(vec3(.42,.56,.72),vec3(1.05,1.02,.96),smoothstep(.15,.9,g))+vec3(1.2,1.08,.85)*exp(-r*r*26.)*.9;o=mix(mix(rk,wt,wat),s,sk);
  }else if(w_<2.5){                                        // under the sea
    vec3 k=rock?stony(tM1,I,S,P)/.22:vec3(0.);float ca=rock?caustic(P.xy*vec2(.55,.35)+P.z*.3)*smoothstep(1500.,500.,I.y):0.;vec3 rk=mix(vec3(dot(k,vec3(.33))),k,.7)*mix(vec3(.018,.105,.115),vec3(.19,.42,.36),e)*(.22+.95*e)*(1.+tn.x*.5+tn.y*.4)*(1.+ca*.9);
    vec3 co=mix(vec3(.75,.16,.24),mix(vec3(.85,.45,.12),vec3(.38,.18,.62),step(.5,fract(floor(I.x*.006)*.37))),step(.4,fract(floor(I.y*.0075+I.x*.003)*.61)));rk=mix(rk,co*(.04+leaf*(.15+1.1*e)),bush*.9);
    vec3 sd=rockTex(tM2,R*vec2(.5,.6),S);vec3 wt=vec3(.27,.46,.38)*(.55+.55*vn(vec2(Q.x*2.,Q.y*5.+sin(Q.x*2.))))*(.6+.6*l)*(sd*1.6+.35)+vec3(.35,.6,.5)*(wat>0.?caustic(R*vec2(.9,.7)):0.)*.8;
    float an=atan(I.x-800.,I.y-150.),ry=smoothstep(.42,.9,vn(vec2(an*9.,uTime*.12)))*.6+smoothstep(.5,.9,vn(vec2(an*23.,uTime*.2+5.)))*.4;vec3 s=mix(vec3(.014,.25,.42),vec3(.012,.17,.33),smoothstep(200.,720.,I.y))*(.86+.22*dot(c,vec3(.4,.4,.2)))+vec3(.45,.90,.92)*exp(-r*r*34.)*.75+vec3(.06,.22,.25)*ry;
    o=mix(mix(rk,wt,wat),s,sk);o=mix(o,vec3(.016,.19,.33),(1.-exp(-max(S-4.,0.)*.040))*.80*(1.-sk));o+=vec3(.05,.17,.18)*ry*(1.-sk)*smoothstep(1100.,500.,I.y)*smoothstep(300.,520.,I.y);
  }else if(w_<3.5){                                        // fire
    float k=(rock?dot(stony(tM2,I,S,P),vec3(.33)):0.)/.16;vec3 rk=vec3(.060,.046,.042)*k*(.08+1.0*e)*(1.+tn.x*.7+tn.y*.5);float low=smoothstep(500.,1250.,I.y);rk+=vec3(1.2,.22,.025)*e*e*.13*(.35+low)+vec3(1.0,.19,.025)*warm*e*.22;
    float cr=smoothstep(.030,.0,abs(vn(I*vec2(.022,.013)+vn(I*.045)*.9)-.5))*smoothstep(.50,.75,vn(I*.007+4.));rk+=vec3(2.4,.42,.04)*cr*cr*(.5+.5*vn(I*.02+uTime*.3))*(.3+low);rk=mix(rk,vec3(3.0,.62,.07)*pow(leaf,2.)*(.15+e)*(.4+.9*vn(I*.11+vec2(0.,uTime*1.4))),bush*.85);
    rk=mix(rk,vec3(.50,.12,.025)*(.5+.5*e),haze*.55);
    float cl=vn(vec2(Q.x*1.6,Q.y*1.3+uTime*.12))*.55+vn(vec2(Q.x*4.,Q.y*3.7+uTime*.2))*.45,crust=smoothstep(.22,.40,cl);vec3 wt=mix(vec3(3.0,.55,.05)*(.5+.6*(1.-cl)),vec3(.16,.030,.012)*(.6+.9*f3),crust*.94)+vec3(2.4,.36,.03)*smoothstep(.06,.0,abs(cl-.56))*.6+vec3(1.6,.30,.04)*sunx*glint*.6;
    float g=dot(c,vec3(.45,.45,.10));vec3 s=mix(vec3(.085,.018,.008),vec3(.98,.28,.055),smoothstep(.12,.85,g))*(.8+.35*fbm(I*.006+uTime*.02))+vec3(3.,1.1,.25)*exp(-r*r*34.);o=mix(mix(rk,wt,wat),s,sk);
  }else{                                                   // light
    float k=(rock?dot(stony(tM2,I,S,P),vec3(.33)):0.)/.16;vec3 rk=mix(vec3(.040,.022,.10),vec3(.24,.16,.46),e)*(.55+.45*min(k,1.6))*(.16+1.25*e)*(1.+tn.x*.6+tn.y*.4);float h=I.y*.011+vn(I*.006)*3.+vn(I*.02)*.7+S*.35,q=fract(h),ln=min(q,1.-q)/max(fwidth(h),1e-4),on=step(.45,hash(vec2(floor(h+.5),3.)));
    vec3 tint=mix(vec3(.25,1.35,2.1),vec3(2.1,.25,1.6),step(.5,hash(vec2(floor(h+.5),8.))));rk+=tint*(smoothstep(1.6,.4,ln)*1.1+exp(-min(q,1.-q)*13.)*.18)*on*(.10+1.1*e);rk=mix(rk,mix(vec3(.3,1.5,1.9),vec3(1.9,.4,1.6),vn(I*.01))*leaf*leaf*(.15+e)*1.3,bush*.8);rk=mix(rk,vec3(.30,.10,.42)*(.5+.6*e),haze*.45);
    vec3 wt=mix(vec3(.020,.018,.055),vec3(.40,.16,.52),clamp(l*.8,0.,1.))*(.6+.8*rip)+mix(vec3(.35,1.5,2.2),vec3(2.2,.5,1.7),smoothstep(700.,900.,I.x+80.*sin(R.y*2.)))*glint*(.25+sunx);
    float g=dot(c,vec3(.45,.45,.10));vec3 s=mix(vec3(.045,.022,.13),vec3(.95,.34,.80),smoothstep(.10,.95,g)*smoothstep(150.,680.,I.y+g*160.))+vec3(1.3,1.0,1.7)*exp(-r*r*42.)*1.5+vec3(1.3)*step(.9965,hash(floor(I*.33)))*(.3+.7*hash(floor(I*.33)+3.))*(1.-smoothstep(.1,.5,g));o=mix(mix(rk,wt,wat),s,sk);
  }
  return max(o,0.);
}
// the sheets of cut sky are not needed once the sky is real
float noSky(vec2 I,float S){if(S>17.&&I.y<425.||S>5.7&&I.y<455.&&I.x>450.&&I.x<1095.)return 0.;return S<9.?1.:1.-smoothstep(.45,.75,texture2D(tMask,vec2(I.x,1600.-I.y)/1600.).g);}
// the far sheets give way to the big world first, then the near ones, while you fly through them
float giveWay(vec2 I,float S){
  if(uGone<=.9)return 1.;float r=length(I/800.-1.),t=S>17.?smoothstep(1.0,2.7,uGone+smoothstep(.45,.85,r)*1.3):S>9.95?smoothstep(1.6,3.3,uGone+smoothstep(.55,.90,r)*1.3):S>5.69?smoothstep(2.0,3.3,uGone+smoothstep(.55,.90,r)*1.5):smoothstep(2.2,3.6,uGone);if(t<=0.)return 1.;
  float n=vn(I*.007)*.55+vn(I*.023+5.)*.30+vn(I*.08)*.15;return 1.-smoothstep(-.16,.16,t*1.5-.25-n*.85-.12*(1.-r));}
`;
// The wood shows another picture before every round: the same canyon, still cut out of sheets, but in the colours of the world behind it,
// with something carved into it that lives there. data/shapes.webp holds a whale, a dragon and a shoal of fish: brighter than the middle is inside
export const FACE = `
uniform sampler2D tShapes;uniform float uFace;     // uFace: which round's picture hangs here
float shape(float k,vec2 u){if(u.x<=0.||u.x>=1.||u.y<=0.||u.y>=1.)return -1.;return (texture2D(tShapes,vec2((clamp(u.x,.004,.996)+k)/3.,1.-u.y)).r-.5)*2.;}
vec3 sheets(vec3 c,vec3 in_,float d,float up,float w){float k=smoothstep(-w,w,d);vec3 o=mix(c,in_*(.42+.58*smoothstep(.02,.22,up)),k);return o+vec3(.9)*c*smoothstep(w*2.6,0.,abs(d+w*1.6))*(1.-k)*.5;}      // a shape cut out of the top sheet: the sheet below lies in its shadow, and the edge catches the light
vec3 ramp(vec3 a,vec3 b,float x){return mix(a,b,x)*(.55+.45*smoothstep(0.,.25,x));}
vec3 face(vec3 c,vec2 I,float S,float sky){
  if(uFace<.5)return c;vec4 m=texture2D(tMask,vec2(I.x,1600.-I.y)/1600.);float wat=smoothstep(.35,.65,m.r)*(1.-sky),sk=max(sky,smoothstep(.35,.65,m.g));
  float l=dot(c,vec3(.3,.55,.15)),bush=smoothstep(.30,.62,m.b+(vn(I*.13)-.5)*.45)*smoothstep(.02,.16,c.r-c.b)*(1.-sk)*(1.-wat)*step(S,45.),e=clamp(pow(max(l,0.),.62),0.,1.25),warm=smoothstep(.10,.65,(c.r-c.b)/(l+.05)),r=length(I-vec2(800.,400.));vec2 o2=vec2(-.020,-.026);vec3 o;
  if(uFace<1.5){                                           // ice: a snow star around the sun, and a dark whale under the frozen river
    float k=e*e*.55+e*.42;o=mix(ramp(vec3(.012,.040,.095),vec3(.60,.76,.92),k),ramp(vec3(.006,.085,.21),vec3(.26,.66,.92),k),warm);o=mix(o,ramp(vec3(.22,.38,.56),vec3(1.05,1.08,1.10),e),bush);
    o=mix(o,ramp(vec3(.014,.13,.24),vec3(.50,.84,.96),k),wat);o=mix(o,mix(vec3(.030,.15,.38),vec3(.80,.92,1.),smoothstep(.25,1.12,e)*.9),sk);o=mix(o,vec3(1.1,1.12,1.12),sk*smoothstep(1.5,-1.5,r-104.));
    if(sk>0.){float a=atan(I.x-800.,I.y-400.),q=abs(mod(a+.5236,1.0472)-.5236);vec2 h=r*vec2(sin(q),cos(q));float d=3.6-h.x;for(int i=0;i<3;i++){float y=78.+42.*float(i),n=34.-7.*float(i);d=max(d,h.x<n?3.-abs(h.y-y-h.x*.62)*.85:-9.);}d=min(d,196.-h.y);o=mix(o,mix(vec3(1.10,1.14,1.18),vec3(.05,.28,.58),smoothstep(106.,103.,r)),smoothstep(-1.2,1.2,d)*sk*.85);}
    if(wat>0.){vec2 u=(I-vec2(585.,1010.))/390.;float w=.012;o=mix(o,sheets(o,vec3(.004,.045,.085),shape(0.,u),shape(0.,u+o2),w),wat);}
  }else if(uFace<2.5){                                     // the sea: coral, sand where the river was, and a shoal in front of the sun
    o=mix(ramp(vec3(.008,.045,.060),vec3(.30,.60,.56),e),ramp(vec3(.0,.11,.18),vec3(.07,.58,.62),e),warm);o=mix(o,ramp(vec3(.30,.030,.060),vec3(1.10,.38,.26),e),bush);
    o=mix(o,ramp(vec3(.14,.17,.11),vec3(.92,.80,.52),e),wat);float an=atan(I.x-800.,I.y-60.),ry=smoothstep(.45,.80,vn(vec2(an*11.,2.)));o=mix(o,mix(vec3(.0,.13,.27),vec3(.50,1.0,.92),smoothstep(.30,1.15,e))+vec3(.05,.16,.15)*ry*smoothstep(1.,.2,e),sk);
    if(sk>0.){vec2 u=(I-vec2(505.,205.))/590.;float w=.016,d=shape(2.,u);vec3 f=u.x>.46&&u.y>.30&&u.y<.60?vec3(.02,.10,.20):u.x<.55&&u.y>.28&&u.y<.75?vec3(.90,.22,.16):vec3(.95,.42,.10);o=mix(o,sheets(o,f,d,shape(2.,u+o2*.6)+.10,w),sk);}
  }else if(uFace<3.5){                                     // fire: burnt sheets, a river of lava, and the dragon in front of the sun
    o=mix(ramp(vec3(.006,.005,.005),vec3(.24,.175,.150),e),ramp(vec3(.050,.007,.004),vec3(.80,.17,.030),e),warm);o=mix(o,ramp(vec3(.16,.012,.0),vec3(1.5,.46,.05),e),bush);
    o=mix(o,ramp(vec3(.42,.030,.002),vec3(2.0,.80,.12),e),wat);o=mix(o,mix(vec3(.055,.007,.006),vec3(1.35,.40,.050),smoothstep(.22,1.10,e)),sk);
    if(sk>0.){vec2 u=(I-vec2(565.,190.))/470.;o=mix(o,sheets(o,vec3(.020,.007,.006),shape(1.,u),shape(1.,u+o2),.013),sk);}
  }else{                                                   // light: black sheets with bright cuts, and pillars in front of a moon
    float h=I.y*.011+vn(I*.006)*3.+S*.35,q=fract(h),ln=smoothstep(1.5,.4,min(q,1.-q)/max(fwidth(h),1e-4))*step(.55,hash(vec2(floor(h+.5),3.)));vec3 tint=mix(vec3(.10,.95,1.5),vec3(1.5,.16,1.05),step(.5,hash(vec2(floor(h+.5),8.))));
    o=mix(ramp(vec3(.007,.006,.020),vec3(.20,.165,.40),e),ramp(vec3(.040,.008,.10),vec3(.56,.10,.56),e),warm);o+=tint*ln*(.10+.75*e);o=mix(o,ramp(vec3(.0,.08,.14),vec3(.16,.90,1.1),e),bush);
    o=mix(o,ramp(vec3(.008,.014,.055),vec3(.14,.66,1.0),e),wat);
    if(sk>0.){vec3 s=mix(vec3(.012,.008,.050),vec3(.46,.12,.52),smoothstep(.25,1.05,e)*.65);s=mix(s,vec3(1.05,1.03,1.1)*(.82+.25*vn(I*.035)),smoothstep(1.5,-1.5,r-104.));float g=max(abs(I.x-800.)*.866+abs(I.y-400.)*.5,abs(I.y-400.));s+=vec3(.10,1.1,1.6)*smoothstep(3.6,1.2,abs(g-136.))+vec3(1.6,.16,1.1)*smoothstep(3.,1.,abs(g-166.));
      for(int i=0;i<2;i++){float w=i<1?44.:62.,x=(I.x+float(i)*23.)/w,n=floor(x),f=abs(fract(x)-.5)*w,z=hash(vec2(n,float(i)*7.+2.)),t=(i<1?500.:585.)-150.*z*z,hx=w*.5-3.5-max(0.,t+9.-I.y)*1.2,in_=min(hx-f,I.y-t);s=mix(s,vec3(.016,.012,.035)*(1.+1.5*float(i))+vec3(.03,.02,.07)*step(0.,fract(x)-.5),smoothstep(-1.,1.,in_));s+=(z>.5?vec3(.10,1.,1.5):vec3(1.5,.18,1.05))*smoothstep(3.,.8,abs(in_-1.))*step(.35,z);}
      o=mix(o,s,sk);}
  }
  return o;
}
`;
