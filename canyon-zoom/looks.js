export const MOOD = `
#ifndef WORLD
#define WORLD 0
#endif
// real materials, photographed or scanned. Each round has its own set of three: M1, M2, M3 (N: which way the surface leans in red and green, how open it is in blue)
//   0 mossy cliff, moss   1 ice, snow, dark rock   2 reef, sand   3 lava, dark rock   4 -, dark rock
uniform float uHush;                                     // 1 in the quiet moment before something big comes
uniform sampler2D tM1,tM1N,tM2,tM2N,tM3,tM3N,tPan,tStars,tMoon,tJup,tVol;
vec3 gX,gY;
vec3 triW(vec3 n){vec3 w=pow(abs(n),vec3(5.));w=max(w/(w.x+w.y+w.z)-.03,0.);return w/(w.x+w.y+w.z);}
void grain(vec3 p){gX=dFdx(p);gY=dFdy(p);}               // call this before t3 and n3, with the place in the world
vec3 t3(sampler2D t,vec3 p,float k,vec3 w){vec3 r=vec3(0.),q=p*k,x=gX*k,y=gY*k;if(w.x>0.)r+=textureGrad(t,q.zy,x.zy,y.zy).rgb*w.x;if(w.y>0.)r+=textureGrad(t,q.xz,x.xz,y.xz).rgb*w.y;if(w.z>0.)r+=textureGrad(t,q.xy,x.xy,y.xy).rgb*w.z;return r;}
vec4 n3(sampler2D t,vec3 p,float k,vec3 w){vec4 r=vec4(0.);vec3 q=p*k,x=gX*k,y=gY*k,a;
  if(w.x>0.){a=textureGrad(t,q.zy,x.zy,y.zy).xyz;r+=vec4(0.,a.y*2.-1.,a.x*2.-1.,a.z)*w.x;}if(w.y>0.){a=textureGrad(t,q.xz,x.xz,y.xz).xyz;r+=vec4(a.x*2.-1.,0.,a.y*2.-1.,a.z)*w.y;}if(w.z>0.){a=textureGrad(t,q.xy,x.xy,y.xy).xyz;r+=vec4(a.x*2.-1.,a.y*2.-1.,0.,a.z)*w.z;}return r;}
const vec3 BIG=vec3(.1458,.3280,-.9333);                 // where the big thing in the night sky is
const vec3 KEY=vec3(-.550,.550,.628);                    // moonlight from over your left shoulder
uniform float uReach,uTurn,uDark;uniform vec3 uRes;uniform vec4 uUnder;       // uReach: how far the change has spread. uTurn: how far the air has changed. uRes: picture size, and the waterline
float seam3(vec3 p,vec3 w){                              // thin winding lines over any surface
  vec3 a=vec3(vn(p.zy),vn(p.xz),vn(p.xy)),b=vec3(vn(p.zy*2.7+5.),vn(p.xz*2.7+5.),vn(p.xy*2.7+5.));
  return 1.-smoothstep(.0,.16,abs(dot(a*.72+b*.28,w)-.5)*2.);}
vec3 glare(float x){vec3 c=.5+.5*cos(6.2832*(x+vec3(.0,.36,.64)));return c*c*1.35+vec3(.04,.02,.10);}      // colours of the light world
vec2 cell(vec2 p){                                      // cracked plates: distance to the nearest seam, and a number for the plate
  vec2 i=floor(p),f=p-i;float a=9.,b=9.,id=0.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float h=hash(i+g+7.3);vec2 o=vec2(hash(i+g),hash(i+g+31.7));float d=length(g+o-f);if(d<a){b=a;a=d;id=h;}else if(d<b)b=d;}
  return vec2(b-a,id);}
float caustic(vec2 p){                                   // light bent by the waves into a bright net
  float t=uTime*.55+23.,c=1.;vec2 q=mod(p*1.885,6.28318)-250.,i=q;for(int k=0;k<4;k++){float s=t*(1.-3.5/float(k+1));i=q+vec2(cos(s-i.x)+sin(s+i.y),sin(s-i.y)+cos(s+i.x));c+=1./length(vec2(q.x/(sin(i.x+s)*200.),q.y/(cos(i.y+s)*200.)));}
  c=1.17-pow(c*.25,1.4);c=c*c;c=c*c;return min(c*c,1.6);}
float turned(){                                         // has the air here changed?
#if WORLD==2
  if(uRes.z>1.1)return 1.;float x=gl_FragCoord.x/uRes.y,l=uRes.z+.035*sin(x*5.+uTime*2.1)+.018*sin(x*13.-uTime*3.3)+.02*(vn(vec2(x*9.,uTime*1.5))-.5);return smoothstep(.003,-.003,gl_FragCoord.y/uRes.y-l);
#else
  return uTurn;
#endif
}
float spread(vec3 p){                                    // has this spot changed? It starts at the picture and runs down the canyon
#if WORLD==2
  return turned();
#else
  if(uReach>400.)return 1.;float d=uReach-length(p+vec3(0.,1.,0.));if(d>7.6)return 1.;if(d<=0.)return 0.;return clamp((d-3.4*vn(p.xz*.55+p.y*.5)-1.3*vn(p.xz*2.3-p.y*1.9))*.36,0.,1.);
#endif
}
vec3 front(float k,vec3 p){                               // the edge of the change: cracks run ahead of it, then the light breaks through
  if(k<=0.||k>=1.)return vec3(0.);float e=k*(1.-k)*4.,a=1.-abs(vn(p.xy*1.5+p.z*1.2)*2.-1.),b=1.-abs(vn(p.zy*3.4+p.x*2.7+7.)*2.-1.),n=max(pow(a,mix(26.,5.,k)),.8*pow(b,mix(22.,7.,k)))*smoothstep(0.,.10,k)*smoothstep(1.,.55,k),h=smoothstep(.35,.62,k)*smoothstep(1.,.62,k);
#if WORLD==0
  return vec3(5.2,2.0,.38)*n*1.5+vec3(1.5,.52,.07)*h*(.25+.9*vn(p.xy*6.+p.z*5.));
#elif WORLD==1
  return vec3(.75,1.25,1.6)*n+vec3(.30,.50,.65)*h*pow(vn(p.xy*vec2(9.,3.)+p.z*8.),2.)*1.6;
#elif WORLD==3
  return vec3(7.,1.7,.18)*n*1.6+vec3(2.4,.42,.03)*h*(.2+vn(p.xy*7.+p.z*5.+uTime*.7));
#elif WORLD==4
  float q=p.y*1.6+p.z*.6+.15*sin(p.x*2.+p.z*2.),g=smoothstep(.10,.0,abs(fract(q)-.5));return mix(vec3(.4,1.7,2.4),vec3(2.2,.3,1.9),step(.5,fract(floor(q)*.5)))*e*(g*1.8+.10)+vec3(.5,1.6,2.2)*n*.4;
#else
  return vec3(0.);
#endif
}
vec3 starry(float az,float el,float g){                  // stars: sharp points, a few bright, most of them faint
  vec2 s=vec2(az*cos(el*.8)*g,el*g),f=fract(s)-.5,id=floor(s);float b=hash(id+4.),h=hash(id+g),m=pow(b,9.),r=length(f-(vec2(hash(id+3.),hash(id+5.))-.5)*.7),px=length(fwidth(s))*.55,z=px*(.50+.85*m);
  return mix(vec3(1.,.80,.62),vec3(.70,.82,1.15),hash(id+9.))*exp(-r*r/(z*z))*step(.62,h)*(.05+.10*b+3.6*m)*(.80+.20*sin(uTime*(2.+3.*b)+b*60.));}
vec3 night(vec3 v,float band){                            // the Milky Way (NASA), with stars in front of it
  float az=atan(v.x,-v.z),el=asin(clamp(v.y,-1.,1.)),o=smoothstep(.0,.30,v.y);if(abs(az)>2.)az=sign(az)*4.-az;vec3 m=texture2D(tStars,vec2(az*.25+.5,clamp(el/1.5,.002,.998))).rgb;
  return max(m-.02,0.)*band*o*o*.75+(starry(az,el,15.)+starry(az,el,37.)*.55+starry(az,el,80.)*.32)*o;}
// Far from the middle of a wide picture round things are drawn out into eggs. For the big things in the sky, turn the view a little so that they stay round. at: where the middle of the thing is
vec3 rounded(vec3 v,vec3 at){vec3 c=mat3(viewMatrix)*at,q=mat3(viewMatrix)*v;if(c.z>-.12||q.z>-.02)return v;vec2 d=q.xy/-q.z+c.xy/c.z;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);r=normalize(r-at*dot(r,at));return normalize(at+r*d.x+cross(r,at)*d.y);}
vec4 ball(vec3 v,vec3 at,float R,out vec3 n){            // a ball in the sky: its face in xy (-1 to 1), how far from the rim, and is it here
  vec3 f=normalize(cross(at,vec3(0.,1.,0.))),g=cross(f,at);vec2 u=vec2(dot(v,f),dot(v,g))/sin(R);float r=length(u),px=fwidth(r)+1e-4,z=sqrt(max(1.-r*r,0.));n=f*u.x+g*u.y-at*z;return vec4(u,z,(1.-smoothstep(1.-px,1.+px*.5,r))*step(0.,dot(v,at)));}
vec3 moon(vec3 c,vec3 v,vec3 at,float R,vec3 tint,vec3 sun){ // the real moon (NASA)
  at=normalize(at);v=rounded(v,at);vec3 n;vec4 b=ball(v,at,R,n);float r=acos(clamp(dot(v,at),-1.,1.));c+=tint*(exp(-max(r-R,0.)*7.)*.045+exp(-max(r-R,0.)*30.)*.12)*(1.-b.w);
  if(b.w>0.){vec3 t=texture2D(tMoon,b.xy*.496+.5).rgb;t*=t*2.6+.35;c=mix(c,tint*t*(.02+2.0*smoothstep(-.12,.45,dot(n,sun))),b.w);}return c;}
float crest(float x,float s){float a=0.,k=.5;for(int i=0;i<5;i++){a+=k*abs(vn(vec2(x,s))*2.-1.);x=x*2.13+3.7;k*=.5;}return 1.-a;}
vec3 hills(vec3 c,vec3 v,vec3 rock,vec3 snow,vec3 air,float hi){ // mountains far away, one range behind the other
  float az=atan(v.x,-v.z),el=asin(clamp(v.y,-1.,1.));for(int i=0;i<3;i++){float k=float(i),x=az*(1.5+k*.9)+k*7.3,h=(crest(x,k*3.+1.)-.40)*(.27-.065*k)*hi*(.65+.55*smoothstep(.05,.8,abs(az+.1)))-.012*k,px=fwidth(el)+1e-4,in_=smoothstep(px,-px,el-h);if(in_<=0.)continue;
    float d=(h-el)/max(h+.03,.02),s=vn(vec2(az*70.+el*90.,el*160.))*.5+vn(vec2(az*170.-el*140.,el*300.))*.5,sl=crest(x+.02+el*1.7,k*3.+1.+el*2.5)-crest(x-.02+el*1.7,k*3.+1.+el*2.5),l=clamp(.5-sl*4.+(s-.5)*.7,0.,1.);
    vec3 m=mix(rock*(.5+l),snow*(.25+.95*l),smoothstep(.25,.62,1.-d*.9+(s-.5)*.7+(l-.5)*.4)*step(.001,dot(snow,vec3(1.))));m=mix(m,air,clamp((.80-.24*k)+.45*d*d,0.,.97));c=mix(c,m,in_);}return c;}
vec3 airN(vec3 v){float up=max(v.y,0.),g=max(dot(normalize(vec3(v.x,0.,v.z)),vec3(.10,0.,-1.)),0.);vec3 c=mix(vec3(.050,.062,.105),vec3(.0045,.0085,.026),smoothstep(0.,.55,up));return c+(vec3(.62,.235,.085)*exp(-up*17.)+vec3(.20,.095,.105)*exp(-up*6.5))*(.08+.92*g*g*g*g)*.27;}      // deep blue, with the last of the sunset at the horizon
#if WORLD==0
vec3 heaven(vec3 c,vec3 v,float k,float cover){           // what hangs in the sky of the first round, behind its clouds. k: how dark it is
  float y=max(v.y,0.);vec3 s=night(v,.95)*k*k;s=moon(s,v,normalize(vec3(-.50,.64,-1.)),.040,vec3(1.15,1.13,1.05),normalize(vec3(-.42,.30,.80)));
  // the planet: Jupiter's clouds, from space probe pictures, with rings of dust and ice around it
  vec3 v0=v;v=rounded(v,normalize(BIG));float dc=dot(v,BIG),R=.235,q=sqrt(max(1.-dc*dc,0.)),aa=fwidth(q)+1e-5,b=(1.-smoothstep(R-aa,R+aa,q))*step(0.,dc),t1=dc-sqrt(max(R*R-q*q,0.));
  vec3 L=normalize(vec3(-.70,.42,.42)),n=(v*t1-BIG)/R,ax=normalize(vec3(.34,.90,.27)),e1=normalize(cross(ax,vec3(0.,0.,1.))),e2=cross(e1,ax);
  s+=vec3(.50,.42,.36)*exp(-max(q-R,0.)*13.)*(1.-b)*.10*step(0.,dc);
  if(b>0.){vec2 g=vec2(atan(dot(n,e1),dot(n,e2))/6.2832+.62+uTime*.0004,.5+asin(clamp(dot(n,ax),-1.,1.))/3.1416);vec3 t=texture2D(tJup,vec2(fract(g.x),g.y)).rgb;t=t*t*.75+t*.45;float nl=dot(n,L),li=smoothstep(-.10,.95,nl),mu=max(dot(n,-v),0.);
    vec3 pl=t*vec3(1.05,.95,.84)*li*(.35+.65*pow(mu,.55))*1.25+vec3(.10,.16,.30)*pow(1.-mu,3.)*smoothstep(-.35,.35,nl)*.8;
    float rn=dot(BIG,ax),h=dot(n,ax)/max(dot(L,ax),.05);vec3 sp=n-L*h;float rs=length(sp);if(h<0.)pl*=1.-.55*smoothstep(1.35,1.5,rs)*smoothstep(2.35,2.2,rs);      // the shadow of the rings
    c*=1.-.80*b*smoothstep(.55,.95,k)*smoothstep(.02,.34,y);s=mix(s,pl,b);}
  { float dn=dot(v,ax),t2=dot(BIG,ax)/dn;vec3 p=v*t2-BIG;float r=length(p)/R,w=fwidth(r);if(t2>0.&&w<.5){
      float gap=vn(vec2(r*15.,1.))*.45+vn(vec2(r*47.,4.))*.30+vn(vec2(r*140.,7.))*.25,a=smoothstep(1.24,1.36,r)*(1.-smoothstep(2.26,2.36,r))*(.16+.95*smoothstep(.25,.7,gap))*mix(.45,1.,smoothstep(1.4,1.62,r))*(1.-.92*smoothstep(.034,.022,abs(r-1.98)));
      float front=(b>.5&&t2>t1)?1.-b:1.,bb=dot(p,L),s2=dot(p,p)-bb*bb,shade=bb<0.?smoothstep(R*R*.93,R*R*1.04,s2):1.;
      vec3 rc=mix(vec3(.60,.50,.39),vec3(.74,.68,.60),gap)*(.55+.55*gap)*(.035+.965*shade);a*=front;s=mix(s,rc*.92,a*.88);}}
  v=v0;if(k>.9){float t=uTime*.15,id=floor(t),f=fract(t)*4.;vec2 z=vec2(atan(v.x,-v.z),asin(clamp(v.y,-1.,1.)))-vec2(hash(vec2(id,1.))-.5,.62+.3*hash(vec2(id,2.))),dr=normalize(vec2(hash(vec2(id,3.))>.5?1.:-1.,-.42));z-=dr*f*.55;float a=dot(z,-dr),e=abs(dot(z,vec2(-dr.y,dr.x)));    // a falling star
    s+=vec3(1.1,1.1,1.2)*(1.-smoothstep(0.,.0022,e))*step(0.,a)*exp(-a*15.)*(1.-smoothstep(.5,1.,f))*1.5*smoothstep(.1,.3,y);}
  return c+s*smoothstep(.42,.86,k)*(1.-cover)*smoothstep(.0,.14,y+.10*k);
}
#endif
#if WORLD>0
#if WORLD==2
uniform sampler2D tWa,tWb;
#define SEA vec3(.33,.74,-.586)
uniform vec4 uGem;                                      // the pearl: where it is, and how bright
float dim(){return mix(1.,mix(.62,.88,uGem.w),uDark);}      // the deep is black at night, unless you brought the pearl
#endif
#if WORLD==2
vec3 deep(float y){return exp(min(y+3.4,0.)*vec3(.150,.086,.058));}      // the light that is left, y metres up
#endif
float cave(float s){return smoothstep(35.,43.,s)*smoothstep(95.,88.,s);}      // the ice cave in the frozen round
vec3 mood(vec3 v){                                       // colour of the air, seen along v
  float s=max(dot(v,uSun),0.),up=clamp(v.y,0.,1.);
#if WORLD==1
  float k=1.-(1.-uDark)*(1.-uDark),tw=4.*uDark*(1.-uDark);return mix(mix(vec3(.46,.57,.72),vec3(.27,.40,.62),up)+vec3(.60,.42,.26)*pow(s,10.)*.6,mix(vec3(.024,.046,.080),vec3(.007,.014,.034),up),k)+(vec3(.52,.21,.10)*pow(s,6.)*exp(-up*7.)+vec3(.020,.045,.120)*exp(-up*2.))*tw*.62;
#elif WORLD==2
  float y=v.y,b=max(dot(v,SEA),0.);vec3 c=mix(vec3(.0050,.105,.205),vec3(.016,.205,.330),smoothstep(-.05,.70,y));c=mix(c,vec3(.0020,.034,.078),smoothstep(.0,-.60,y));c*=.80+.45*b;c+=vec3(.040,.23,.24)*b*b*b*b;return c*mix(vec3(1.),vec3(.28,.52,.86),uDark)*dim();
#elif WORLD==3
  return mix(vec3(.026,.007,.007),vec3(.010,.005,.008),up)+vec3(.30,.050,.008)*exp(-abs(v.y+.02)*8.)*.50*(1.+.6*pow(s,4.));
#else
  return vec3(.004,.004,.010)+vec3(.055,.016,.060)*exp(-abs(v.y)*8.)*.6;
#endif
}
vec3 shafts(vec3 v){                                     // sunlight falling through the water
#if WORLD==2
  vec3 a=normalize(cross(SEA,vec3(1.,0.,0.))),b=cross(SEA,a);float an=dot(v,SEA);vec2 d=normalize(vec2(dot(v,a),dot(v,b))+1e-5);                    // beams of light, spreading from where the sun is
  float r=vn(d*4.+vec2(uTime*.06,3.))*.40+vn(d*11.-vec2(uTime*.11,0.))*.32+vn(d*27.+vec2(uTime*.17,7.))*.28,dn=smoothstep(-.10,.95,an);return vec3(.085,.30,.32)*(pow(r,2.6)*1.55*smoothstep(.999,.88,an)+.05)*dn*dn*mix(1.,.30,uDark);
#else
  return vec3(0.);
#endif
}
#if WORLD==2
vec3 roof(vec3 v,vec3 c){
  if(v.y>.015){                                          // the waves, seen from below: a mirror, except where you look steeply enough to see out
    vec2 q=v.xz/v.y*9.;float dist=9./v.y;vec2 w=(texture2D(tWa,q*.021+uTime*vec2(.006,.011)).xy+texture2D(tWb,q.yx*.047+uTime*vec2(-.012,.010)).xy+texture2D(tWa,q*.11-uTime*vec2(.014,.02)).xy*.6)*2.-2.6;
    float ro=.24+.46*exp(-dist*.025);vec3 n=normalize(vec3(w.x*ro,-1.,w.y*ro)),r=reflect(v,n);float co=dot(v,-n),win=smoothstep(.52,.90,co);vec3 t=refract(v,n,1.33);float s=max(dot(normalize(t+1e-4),normalize(vec3(.10,.62,-.78))),0.);
    vec3 up=vec3(.07,.34,.50)+vec3(.55,.80,.78)*pow(s,6.)+vec3(3.4,3.5,3.0)*pow(s,70.),k=mix(mood(r)*1.25+vec3(.015,.13,.18)*smoothstep(.20,.62,co)*mix(1.,.10,uDark),up*mix(vec3(1.),vec3(.05,.10,.20),uDark),win);c=mix(k,c,1.-exp(-dist*.0135));}
  return c;}
#endif
#if WORLD==2
vec3 halo(vec3 v,float l){                               // the water shining around the pearl, seen along v as far as l. The sky gets it too, or everything in front of it would stand out as a flat shape
  if(uGem.w<=0.)return vec3(0.);vec3 g=uGem.xyz-uCam;g-=v*clamp(dot(g,v),0.,l);float d=dot(g,g);return vec3(.05,.20,.19)*uGem.w*(exp(-d*.030)*.16+exp(-d*.25)*.55)*smoothstep(0.,6.,l);}
#endif
vec3 fog(vec3 c,vec3 p){
  vec3 d=p-uCam;float l=length(d);vec3 v=d/max(l,1e-3);
#if WORLD==1
  return mix(c,mood(v),1.-exp(-pow(l*mix(.0046,.0062,uDark),1.7)));
#elif WORLD==2
  c*=exp(-l*vec3(.034,.0062,.0042));vec3 dk=deep(uCam.y+v.y*min(l,30.)*.5);c=mix(c,mood(v)*dk,1.-exp(-pow(l*.0145,1.45)));c+=shafts(v)*1.1*(1.-exp(-l*.020))*dk*dim();return c+halo(v,l);
#elif WORLD==3
  return mix(c,mood(v),1.-exp(-pow(l*.0080,1.5)));
#else
  return mix(c,mood(v),1.-exp(-pow(l*.0062,1.8)));
#endif
}
#if WORLD==3
float puff(vec2 p){float a=0.,k=.55;for(int i=0;i<4;i++){a+=k*abs(vn(p)*2.-1.);p=mat2(1.55,1.25,-1.25,1.55)*p+7.3;k*=.5;}return a;}      // round billows with sharp folds between them
// A volcano. tVol holds a mountain worn down by rain: top half: light from the sky, light from the side, is it there. Bottom half: lava, how far the lava has run, its glow on the rock.
vec3 volcano(vec3 c,vec3 v,float az,float el,float at,float A,float side){
  float x=(az-at)/A;if(abs(x)>.62)return c;float tall=A*.3125,y=(el+.022)/tall,cx=.012*side,he=(y-.945)*tall;
  if(he>-.03*A&&he<.9){                                   // ash cloud: it starts narrow and hot, then swells and leans in the wind
    float h=max(he,0.)/A,wd=.030+.40*pow(h,.86),u=(x-cx-.55*h*h-.10*h)/wd,g=log(h+.035);vec2 q=vec2(u*1.15,g*2.1-uTime*.085+at*9.);float r=abs(u);
    if(r<1.9){q+=.35*(vec2(vn(q*1.3+uTime*.03),vn(q*1.3+9.))-.5);float n=puff(q),n2=puff(q+vec2(-.13,-.16)),a=smoothstep(1.12,.62,r+(.42-n)*1.05)*smoothstep(-.02,.012,he)*smoothstep(.80,.22,h);
      float lit=clamp(.45+(n-n2)*2.6+u*.28,0.,1.6);vec3 s=vec3(.020,.015,.016)+vec3(.120,.070,.052)*lit*(.35+.9*n)+vec3(3.2,.62,.07)*exp(-h*23.)*(.25+1.1*n)+vec3(.62,.115,.018)*exp(-h*6.5)*(.15+n*n*1.5);
      float t=floor(uTime*2.3),on=step(.80,hash(vec2(t,at+3.)))*exp(-fract(uTime*2.3)*4.5),z=u-(hash(vec2(t,8.))-.5)*.9-.35*(vn(vec2(h*24.,t))-.5)-.16*(vn(vec2(h*70.,t+4.))-.5),up=.10+.24*hash(vec2(t,6.));        // lightning inside the ash
      s+=on*(vec3(.55,.45,.80)*exp(-abs(z)*3.)*n*smoothstep(up+.10,up,h)+vec3(2.6,2.2,3.4)*smoothstep(.045,.0,abs(z))*smoothstep(up,up-.03,h)*smoothstep(.02,.06,h));c=mix(c,s,a*.97);}}
  vec2 uv=vec2(.5+x*side,y);if(uv.x>0.&&uv.x<1.&&y<1.){uv.y=clamp(y,.004,.996)*.5;vec3 k=texture2D(tVol,uv+vec2(0.,.5)).rgb;
    if(k.b>.01){vec3 e=texture2D(tVol,uv).rgb;float d=e.g*30.,cr=vn(vec2(uv.x*260.,uv.y*230.)),run=vn(vec2(d*3.-uTime*.55,uv.x*40.))*.6+vn(vec2(d*9.-uTime*1.3,uv.x*90.))*.4,hot=clamp(e.r*(1.25-.55*smoothstep(.35,.75,cr)*(1.-e.r*.5))*(.62+.75*run),0.,1.3);
      vec3 s=vec3(.016,.010,.010)*k.r*k.r*1.6+vec3(.105,.038,.016)*k.g*k.g*1.3+vec3(1.15,.17,.018)*e.b*e.b*(.8+.2*sin(uTime*1.3))+vec3(.060,.013,.005)*k.r*smoothstep(.7,.0,y);
      s=mix(s,vec3(0.),smoothstep(.05,.35,hot)*.8)+mix(vec3(1.7,.10,.004),vec3(6.2,2.1,.32),smoothstep(.25,.95,hot))*smoothstep(.06,.55,hot);
      s=mix(s,mood(vec3(v.x,.03,v.z)),.16+.55*smoothstep(.30,.0,y));c=mix(c,s,k.b*smoothstep(.5,.40,abs(x)+.10*(1.-y)));}}
  float fx=(x-cx)*A,fy=he+.012*A;if(abs(fx)<.13*A&&fy>-.02&&fy<.26*A){                                            // the lava fountain
    vec3 s=vec3(0.);for(int i=0;i<16;i++){float k=float(i),q=uTime*(.34+.10*hash(vec2(k,1.)))+hash(vec2(k,at)),n=floor(q),t=q-n,vx=(hash(vec2(k,n))-.5)*.15,vy=.36+.30*hash(vec2(k+9.,n));vec2 p=vec2(vx*t,vy*t-.62*t*t)*A,vel=normalize(vec2(vx,vy-1.24*t)),d=vec2(fx,fy)-p;float al=dot(d,vel),ac=dot(d,vec2(-vel.y,vel.x));s+=mix(vec3(5.,2.1,.45),vec3(2.2,.26,.02),t)*exp(-ac*ac*9e5/A-al*al*4.5e4/A)*(1.-t);}
    float j=vn(vec2(fx*90.,fy*42.-uTime*3.2))*.6+vn(vec2(fx*210.,fy*110.-uTime*6.))*.4,wj=(.010+fy*.13)*A*(.6+.8*j);s+=vec3(4.2,1.25,.14)*smoothstep(wj,wj*.15,abs(fx))*smoothstep(.115*A,.0,fy+(.5-j)*.05)*smoothstep(-.01,.006,fy)*(.4+j);c+=s;}
  return c+vec3(.85,.15,.018)*exp(-length(vec2(x-cx,(y-1.)*.33))*17.)*.42;}
#endif
vec3 dome(vec3 v){                                       // the whole sky
  float az=atan(v.x,-v.z),el=asin(clamp(v.y,-1.,1.)),y=max(v.y,0.),a=acos(clamp(dot(v,uSun),-1.,1.));vec3 c=mood(v);float pz=abs(az)>2.?sign(az)*4.-az:az;vec2 pu=vec2(pz*.25+.5,clamp(el/1.5,.002,.998));
#if WORLD==1
  vec3 q=c;
  if(uDark<.999){                                        // a winter sky (photo), with light catching the ice in the air
    vec3 d=texture2D(tPan,pu).rgb;d=d*d*1.15+d*.40;d*=mix(vec3(1.),vec3(.15,.21,.36)+vec3(.95,.42,.20)*exp(-y*5.5)*pow(max(dot(v,uSun),0.),5.),smoothstep(.05,.65,uDark));float r=abs(a-.36);d+=vec3(.50,.44,.36)*(1.-smoothstep(.25,.62,uDark))*(exp(-r*r*1800.)*.28+exp(-pow((a-.345)*48.,2.))*.14);
    float dog=exp(-pow((abs(az)-.37)*24.,2.)-pow((el-asin(uSun.y))*24.,2.));d+=vec3(1.3,.95,.65)*dog*.7+vec3(1.3,1.0,.70)*(exp(-a*6.)*.55+exp(-a*26.)*1.6)+vec3(14.,11.,8.)*smoothstep(.028,.020,acos(clamp(dot(rounded(v,uSun),uSun),-1.,1.)));
    c=mix(d,c,exp(-y*16.)*.55);}
  if(uDark>.05){                                         // northern lights
    vec3 au=vec3(0.);float hz=smoothstep(.0,.10,y);
    for(int i=0;i<3;i++){float k=float(i),x=az*(.9+.35*k)+k*1.9,hem=.17+.15*k+.09*sin(x*1.7+uTime*.07+k*2.)+.10*(vn(vec2(x*1.2-uTime*.05,k*4.))-.5)+.012*sin(x*9.+uTime*.3),e=el-hem;
      float ray=.12+1.15*pow(vn(vec2(x*13.+sin(x*5.+uTime*.2)*1.5,uTime*.18+k*8.)),1.6)*(.45+.9*vn(vec2(x*55.,uTime*.25))),cur=smoothstep(-.022,.035,e)*exp(-max(e,0.)*(5.2-k*.8))*ray*smoothstep(.22,.66,vn(vec2(x*.8+uTime*.04,k*3.+1.7))+.12);au+=(1.-.75*uHush)*mix(vec3(.10,.95,.42),vec3(.42,.10,.45),smoothstep(.06,.42,e))*cur*(.58-.12*k)*hz;}
    q+=au+night(v,.42)*(1.-.85*smoothstep(.03,.30,au.g+au.r));
    vec3 q1=moon(q,v,BIG,.060,vec3(1.10,1.12,1.10),normalize(vec3(-.5,.35,.75)));q=mix(q,q1,smoothstep(.62,.90,uDark));
    c=mix(c,q,smoothstep(.28,.95,uDark));}
  c=hills(c,v,mix(vec3(.20,.22,.27),vec3(.010,.016,.030),uDark),mix(vec3(.80,.84,.92),vec3(.075,.115,.18),uDark),mood(vec3(v.x,.02,v.z)),1.);
#elif WORLD==2
  c=roof(v,c);
  c+=shafts(v)*1.1;c*=deep(uCam.y+max(v.y,0.)*13.);c+=halo(v,99.);
#elif WORLD==3
  { float gone=smoothstep(.02,.46,uDark),R=mix(.045,.150,gone);vec3 at=normalize(mix(uSun,BIG,gone));                        // the sun climbs out from behind the stone ring, and there the moon covers it
    vec3 d=texture2D(tPan,pu).rgb;float l=dot(d,vec3(.3,.5,.2)),low=exp(-y*3.4);float th=smoothstep(.16,.95,l);                     // storm clouds (photo), lit from below by the fire
    vec3 sm=mix(vec3(.010,.007,.008),vec3(.125,.075,.062),th*th)*(.45+.9*low);sm+=vec3(.95,.20,.034)*pow(th,1.9)*low*.62+vec3(.42,.070,.011)*exp(-y*11.);
    vec3 n,w=rounded(v,at);vec4 b=ball(w,at,R,n);float r=acos(clamp(dot(w,at),-1.,1.)),px=fwidth(b.x)+fwidth(b.y)+1e-3;vec2 q=b.xy-vec2(.93,.37)*2.3*(1.-smoothstep(.24,.66,uDark));float over=1.-smoothstep(1.-px,1.+px,length(q));       // over: where the moon has slid in front of the sun
    if(uDark<.999){float mu=sqrt(max(1.-dot(b.xy,b.xy),0.)),gr=vn(b.xy*9.+uTime*.03)*.5+vn(b.xy*23.)*.3+vn(b.xy*51.)*.2,veil=smoothstep(.62,.18,th+.22*(vn(vec2(az*7.,el*26.)+3.)-.5)+.10);sm=mix(sm,mix(vec3(1.25,.20,.012),vec3(3.9,1.95,.52),pow(mu,.85))*(.84+.32*gr)*(1.-.62*veil),b.w*(1.-over));}      // darker and redder at the rim, with smoke drifting across
    if(uDark<.999)sm+=vec3(1.1,.27,.045)*exp(-max(r-R+.045,0.)*6.5)*(.15+1.1*th)*(1.-uDark)*(1.-.75*b.w);
    c=mix(c,sm,smoothstep(-.02,.05,el));c=mix(c,texture2D(tMoon,q*.496+.5).rgb*vec3(.016,.010,.010)+vec3(.020,.006,.003)*(1.-uDark),b.w*over);
    float t=floor(uTime*1.7),h=hash(vec2(t,3.)),on=step(.86,h)*exp(-fract(uTime*1.7)*5.)*(.6+.4*sin(uTime*70.)),x=(hash(vec2(t,5.))-.5)*2.2,z=az-x-(.16*(vn(vec2(el*9.,t))-.5)+.07*(vn(vec2(el*31.,t))-.5)+.02*(vn(vec2(el*90.,t))-.5));      // lightning
    c+=on*(vec3(.75,.70,1.0)*exp(-abs(az-x)*3.2)*l*.9+vec3(2.6,2.4,3.2)*smoothstep(.0035,.0,abs(z))*smoothstep(.62,.30,el));
    if(uDark>.45){float e=max(r-R,0.),an=atan(b.x,b.y),out_=step(R-.002,r);                                                                                                      // the glow around it, once it is covered
      float ray=.55+.45*vn(vec2(an*3.,1.))+.35*(vn(vec2(an*11.,4.))-.5)+.25*(vn(vec2(an*31.,9.))-.5),cor=exp(-e*13./ray)*.85+exp(-e*42.)*1.2;vec3 k=c*.5+(vec3(1.45,.88,.52)*cor+vec3(3.4,1.1,.35)*exp(-e*260.)*(.35+.65*vn(vec2(an*5.,2.))))*out_;
      c=mix(c,k,smoothstep(.50,.72,uDark)*smoothstep(1.3,.3,r)*(1.-b.w)*mix(1.,.55,smoothstep(.1,.5,d.r)*.5));}}
  c=hills(c,v,vec3(.013,.009,.009)*(1.+2.*(1.-uDark)),vec3(0.),mix(vec3(.10,.022,.008),vec3(.24,.060,.018),1.-uDark),.92);
  c=volcano(c,v,az,el,-.66,1.06,1.);c=volcano(c,v,az,el,.98,.34,-1.);      // one close by, and a small one far away on the other side
#else
  c=mix(c,vec3(.0035,.0045,.010),smoothstep(0.,.25,y))+night(v,1.0);c=moon(c,v,normalize(mix(uSun,BIG,uDark)),mix(.10,.155,uDark),vec3(1.35,1.32,1.24),normalize(vec3(-.42,.30,.80)));
  c=hills(c,v,vec3(.008,.008,.012),vec3(0.),vec3(.030,.012,.040),.8);
#endif
  return c;
}
#endif
`;

export const COAT = `
vec3 ember(float t){t=clamp(t,0.,1.15);float r=6.2*t*t*t;return r*vec3(1.,.025+.40*t*t*t,.085*pow(t,7.));}                          // what heat looks like: 0 is cold rock, .3 a dark red that just shows in the dark, .6 red, .8 orange, 1 yellow, as fresh out of the ground
float gGrit=1.,gScan=0.;vec3 gLean=vec3(0.),gFace=vec3(0.);   // gFace: which way the bare shape faces, where its stored lean is too smooth to lay a picture on without stretching it.
// what a scan or a photo of rock adds to the round's own look: how light the stone is here (1 on average), and how it leans. gScan: 1 on a scanned shape
float gHeat=0.,gThin=0.;vec2 gEdge=vec2(0.);                                  // gHeat: lava running over this spot (the volcano). gThin: how much light comes through the ice here. gEdge: for the black pillars, a number of its own and how far down from its top edge
vec3 spec(vec3 n,vec3 V,vec3 L,float g){float h=max(dot(n,normalize(V+L)),0.);return vec3(pow(h,g)*(g*.045+.12)*max(dot(n,L),0.));}
#if WORLD==4
const float GAP=2.7;
vec3 tube(float i){float h=fract(i*.6180);return h<.34?vec3(1.0,.10,.42):h<.62?vec3(.08,.55,1.25):h<.84?vec3(1.15,.42,.08):vec3(.42,.16,1.2);}   // four colours of neon
float level(vec3 p){return (p.y+.35+.45*(vn(p.xz*.20)-.5)+.10*(vn(p.xz*.9)-.5))/GAP;}
// the glow of all the neon round about, too far or too many to count one by one: it comes from both ends of the way, in another colour from each
vec3 hues(vec2 q){float a=smoothstep(.38,.62,vn(q)),b=smoothstep(.54,.70,vn(q+17.3));return mix(mix(vec3(1.,.13,.48),vec3(.10,.48,1.10),a),mix(vec3(1.05,.40,.10),vec3(.40,.17,1.05),a),b);}
vec3 neon(vec3 p,vec3 n){vec2 q=p.xz*.075+p.y*.045;float x=-clamp(p.x*.4,-1.,1.),a=max(dot(n,normalize(vec3(x,.25,.9)))*.85+.15,0.),b=max(dot(n,normalize(vec3(x,-.10,-.9)))*.85+.15,0.),lo=.55+.75*exp(-max(p.y+2.6,0.)*.16);float s1=smoothstep(.22,.74,vn(q*2.6+5.)),s2=smoothstep(.22,.74,vn(q*2.6+11.));return (hues(q+3.)*a*(.12+1.35*s1)+hues(q+9.)*b*(.12+1.35*s2))*lo*.95;}      // in pools, with darkness between them
#endif
#if WORLD==2
// the bright net the waves throw on everything. Far away it would shrink to stripes, so there it gives way to wide soft patches, drawn out along the view
float web(vec2 p,float k){                               // thin bright lines around dark patches, k: how thin
  p+=.60*(vec2(vn(p*.9+uTime*.21),vn(p*.9+7.-uTime*.17))-.5);vec2 i=floor(p),f=p-i;float a=9.,b=9.;
  for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(float(x),float(y));float h=hash(i+g),j=hash(i+g+31.7);vec2 o=g-f+.5+.42*sin(uTime*(.5+.5*h)+6.2832*vec2(h,j));float d=length(o);if(d<a){b=a;a=d;}else if(d<b)b=d;}
  return exp(-(b-a)*k);}
float net(vec3 p,float l){if(l>75.)return .20;vec2 q=p.xz-SEA.xz/SEA.y*p.y;q+=.42*vec2(vn(q*.55+uTime*.13),vn(q*.55+9.-uTime*.11));float a=smoothstep(12.,32.,l),k=0.;
  if(a<1.){float th=mix(15.,6.,smoothstep(3.,28.,l));k+=(web(q*vec2(1.25,1.),th)*.80+web(mat2(.80,.60,-.60,.80)*q*vec2(.66,.50)+.31,th)*.62)*(.10+1.35*vn(q*.31+uTime*.07))*(1.-a);}
  if(a>0.)k+=mix(caustic(vec2(q.x*.26,q.y*.085)+.17)*.45+.08+.16*vn(q*vec2(.16,.06)+uTime*.05),.20,smoothstep(38.,75.,l))*a;return k;}
// daylight on something under water. ao: 0 deep in a gap, sh: is it in the light
vec3 sea(vec3 p,vec3 n,float ao,float sh){float l=length(p-uCam),k=net(p,l);float lv=live(p+n*.1);sh*=lv;ao*=mix(.72,1.,lv);
  vec3 L=mix(vec3(.068,.160,.200),vec3(.18,.42,.52),n.y*.5+.5)*(.32+.68*ao)+vec3(1.95,2.02,1.72)*max(dot(n,SEA),0.)*(.30+2.1*k)*sh*(.35+.65*ao);L+=vec3(.05,.16,.20)*(.3+.7*ao)*max(n.z,0.);L*=mix(vec3(1.),vec3(.46,.74,1.08),uDark)*dim();L+=vec3(.016,.055,.095)*uDark*(.4+.6*ao)*(.5+.5*n.y);if(uGem.w>0.){vec3 g=uGem.xyz-p;float d=dot(g,g);L+=vec3(1.05,1.55,1.40)*uGem.w*(.14+.86*max(dot(n,g)/sqrt(d+.01),0.))*(.25+.75*ao)*(9./(5.+d*.55)+exp(-d*.0035)*.28)*smoothstep(.0,.5,uDark+.20);}return L*deep(p.y);}
#endif
#if WORLD==1
// snow in the light: soft, blue where only the sky reaches it, with fine grain and a glint here and there close by
vec3 snows(vec3 p,vec3 n,vec3 V,float ao,float sh){
  float l=length(uCam-p),nr=smoothstep(16.,3.,l);vec2 q=p.xz+p.y*vec2(.45,.35);vec3 t=texture2D(tM2N,q*.42).xyz*2.-1.,t2=texture2D(tM2N,q*1.7).xyz*2.-1.;vec2 u=q*.75;float w0=vn(u)+.4*vn(q*2.1);vec3 N=normalize(n+vec3(w0-vn(u+vec2(.25,0.))-.4*vn(q*2.1+vec2(.25,0.)),0.,w0-vn(u+vec2(0.,.25))-.4*vn(q*2.1+vec2(0.,.25)))*.95+vec3(t.x,0.,t.y)*.42+vec3(t2.x,0.,t2.y)*.30*smoothstep(22.,5.,l)+(vec3(vn(q*31.),.5,vn(q*31.+9.))-.5)*.30*nr);
  float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.15,uSun.z))),wr=max((dot(N,uSun)+.20)/1.20,0.),a=.90+.30*(texture2D(tM2,q*.42).r-.38)+(vn(q*83.)-.5)*.16*nr;
  vec3 D=(vec3(.43,.53,.71)*(.50+.50*N.y)+vec3(.62,.45,.30)*fw*fw)*(.28+.72*ao)+vec3(2.7,1.85,1.18)*wr*sh+vec3(.03,.07,.12)*(1.-ao),M=(vec3(.070,.105,.19)*(.55+.45*N.y)+vec3(.03,.12,.07)*max(N.y,0.))*(.25+.75*ao)+vec3(.30,.38,.52)*max(dot(N,KEY),0.)*(.3+.7*ao);
  vec3 c=vec3(.86,.89,.93)*a*mix(D,M,uDark);
  if(nr>0.){vec2 g=q*62.,i=floor(g),o=vec2(hash(i+1.),hash(i+5.));float h=hash(i+3.);c+=vec3(1.3,1.3,1.4)*step(.955,hash(i))*smoothstep(.30,.05,length(fract(g)-.2-o*.6))*pow(.5+.5*sin(h*60.+dot(V,vec3(29.,17.,23.))*2.5),12.)*nr*(1.-.6*uDark)*(.4+sh);}
  return c;}
vec3 heap(vec3 p,vec3 n,vec3 V,float sh){return snows(p,normalize(n+(vec3(vn(p.xz*2.3),.5,vn(p.xz*2.3+7.))-.5)*.35),V,1.,sh*live(p+n*.1));}
vec3 leafy(vec3 p,vec3 n,vec3 V,vec3 t,float in_,float sh){sh*=live(p+n*.05);float lum=dot(t,vec3(.33)),fr=smoothstep(.28,.80,.5+.5*n.y+(vn(p.xz*23.+p.y*31.)-.5)*.9);vec3 a=mix(t*vec3(.95,.78,.62)*1.25+.004,vec3(.72,.77,.82),fr*.62+.10);      // twigs under a thin layer of frost
  float fw=.5+.5*dot(n,normalize(vec3(uSun.x,.12,uSun.z)));return a*mix((vec3(.44,.54,.71)*(.6+.4*n.y)+vec3(.62,.45,.30)*fw*fw)*mix(.35,1.,in_)+vec3(2.7,1.85,1.18)*(max(dot(n,uSun),0.)+.35*max(-dot(n,uSun),0.))*sh,vec3(.070,.105,.19)+vec3(.30,.38,.52)*max(dot(n,KEY),0.),uDark);}
#endif
#if WORLD==2
vec3 heap(vec3 p,vec3 n,vec3 V,float sh){vec2 q=p.xz;float fd=smoothstep(24.,5.,length(uCam-p));vec3 t=texture2D(tM2N,q*.55).xyz*2.-1.,s=mix(texture2D(tM2,q*.13).rgb,texture2D(tM2,q*.55).rgb,.25+.75*fd);s=mix(vec3(dot(s,vec3(.33))),s,.7)*vec3(2.45,2.34,2.08)*(.66+.6*vn(q*.13+2.))*(1.+(vn(q*95.)-.5)*.32*fd);
  return s*sea(p,normalize(n+vec3(t.x,0.,t.y)*.6*fd),1.,.30+.70*sh)*1.05;}      // sand, piled up against the rock
vec3 leafy(vec3 p,vec3 n,vec3 V,vec3 t,float in_,float sh){float k=vn(p.xz*.35+7.),g=dot(t,vec3(.33));vec3 a=mix(k<.5?vec3(.20,.14,.045):vec3(.115,.125,.050),vec3(.30,.13,.12),smoothstep(.60,.72,vn(p.xz*.22+31.)))*(.45+min(g*11.,1.9));      // seaweed: brown, olive, and here and there red
  return a*(sea(p,n,mix(.45,1.,in_),sh)*1.15+vec3(.55,.62,.36)*pow(max(dot(-V,SEA),0.),2.)*(.3+.7*in_)*mix(1.,.25,uDark));}
#endif
#if WORLD==4
vec3 heap(vec3 p,vec3 n,vec3 V,float sh){return vec3(0.);}
vec3 leafy(vec3 p,vec3 n,vec3 V,vec3 t,float in_,float sh){vec3 q=vec3(0.),ml=normalize(mix(uSun,BIG,uDark));float y=level(p),i=floor(y),thru=pow(max(dot(-V,ml),0.),3.);for(int k=-1;k<2;k++){float d=(y-i-.5-float(k))*GAP;q+=tube(i+float(k))*step(.52,hash(vec2(i+float(k),3.)))/(.35+d*d*1.6);}
  return (t*vec3(.92,1.02,.86)+.004)*mix(.35,1.,in_)*(vec3(.17,.21,.32)*(.6+.4*n.y)+vec3(.75,.84,1.05)*(max(dot(n,ml),0.)+.45*max(-dot(n,ml),0.)+thru*.8)+neon(p,n)*2.0+q*1.1);}      // real leaves in the moonlight, tinted by whatever neon is nearest
#endif
#if WORLD==3
vec3 heap(vec3 p,vec3 n,vec3 V,float sh){return vec3(0.);}
vec3 leafy(vec3 p,vec3 n,vec3 V,vec3 t,float in_,float sh){vec2 e=vec2(p.x+p.z,p.y);float bare=vn(e*23.)*.5+vn(e*61.)*.5;if(in_>.35&&bare>.50)discard;      // burnt: most leaves are gone, and what is left still glows at the edges
  float em=smoothstep(.60,.76,vn(e*vec2(47.,41.))*.55+vn(e*13.+vec2(0.,-uTime*.25))*.45),ed=smoothstep(.40,.50,bare)*step(.35,in_),low=max(p.y+2.6,0.);vec3 a=t*vec3(.30,.26,.24)+.006;
  return a*(vec3(.50,.32,.27)*(.5+.5*n.y)+vec3(2.6,1.1,.48)*(max(dot(n,uSun),0.)+.3)*sh*(1.-.7*uDark)+vec3(2.6,.55,.09)*exp(-low*.34)*(.6-.4*n.y))+vec3(3.4,.62,.05)*em*in_*(.5+.5*sin(uTime*2.+bare*40.))*.8+vec3(.9,.14,.012)*ed*.5;}
#endif
// what solid things are made of. sheet: 1 for cut paper, ao: 0 deep in a gap, sh: is it in the light
vec3 coat(vec3 p,vec3 n,float sheet,float ao,float sh){
  vec3 V=normalize(uCam-p),w=triW(n+gFace);grain(p);float l=length(uCam-p);
#if WORLD!=2
  float lv=live(p+n*.1);sh*=lv;ao*=mix(.50,1.,lv);
#endif
#if WORLD==0
  w=max(w*w-.05,0.);w/=w.x+w.y+w.z;float nr=smoothstep(46.,30.,l);vec3 r=t3(tM1,p,.21,w);vec4 m=vec4(0.,0.,0.,.8);if(nr>0.)m=mix(m,n3(tM1N,p,.21,w),nr);vec3 N=normalize(n+m.xyz*1.1);float top=smoothstep(.45,.75,N.y*.6+n.y*.4+(vn(p.xz*1.7)-.5)*.3);
  if(top>.0){vec3 g=textureGrad(tM2,p.xz*.33,gX.xz*.33,gY.xz*.33).rgb;r=mix(r,g*vec3(.62,.85,.52),top);}r=mix(vec3(dot(r,vec3(.35,.5,.15))),r,.72);
  float fw=pow(1.-max(dot(N,V),0.),3.);vec3 L=vec3(.052,.070,.135)*(.45+.55*N.y)*ao*m.w+vec3(.62,.70,.95)*max(dot(N,KEY),0.)*sh*ao+vec3(.85,.58,.40)*pow(max(dot(N,normalize(vec3(.30,.35,-.9))),0.),1.5)*.45*ao+vec3(.18,.13,.11)*max(-N.y,0.)*.35;
  float wet=smoothstep(.62,.40,m.w)*.5+.15;return r*L*1.5+vec3(.30,.38,.60)*fw*.05*ao+vec3(.6,.7,.95)*spec(N,V,KEY,34.).x*wet*sh*.5;
#elif WORLD==1
  float ring=smoothstep(-199.,-206.,p.z)*step(p.z,-100.),gap=length(p.xy-vec2(0.,8.))-10.3,lo=smoothstep(-1.45,-2.35,p.y+(vn(p.xz*1.1)-.5)*1.7+(vn(p.xz*4.3+p.y)-.5)*.5),run=vn(vec2((p.x+p.z)*.62+.5*vn(p.xz*2.+p.y*.3),p.y*.05+7.)),ice=max(lo*.96,smoothstep(.735,.83,run)*smoothstep(.5,.1,abs(n.y))*smoothstep(6.,1.,p.y+3.*vn(p.xz*.5))*.9);vec3 r=vec3(0.),N=n;float o=1.;      // clear ice only along the river, and where water ran down the wall and froze
  ice=max(ice,ring*smoothstep(5.2,1.0,gap+(vn(p.xy*.55)-.5)*5.+(vn(p.xy*1.9+p.z)-.5)*1.6)*.96);                   // the arch is glazed with ice around its opening
  float cv=cave(-p.z)*smoothstep(10.5,8.5,p.y)*step(-100.,p.z);cv*=mix(1.,smoothstep(42.,47.,-p.z),smoothstep(-.05,.30,n.z));      // not on the outside of the mountain
 ice=max(ice,cv);
  if(ice<.99){vec4 m=n3(tM3N,p,.24,w);r=t3(tM3,p,.24,w);r=mix(vec3(dot(r,vec3(.33))),r,.55)*vec3(1.62,1.62,1.70)*mix(1.,.35,gScan)+gScan*vec3(.088,.084,.082);r*=clamp(gGrit,.25,2.2);N+=(m.xyz*mix(1.2,.5,gScan)+gLean)*(1.-ice);o=mix(m.w,1.,max(ice,gScan*.6));
    float rm=smoothstep(.42,.80,vn(p.xy*.8+p.z*.6)*.40+vn(p.zy*2.6+p.x*2.)*.25+vn(p.xy*9.+p.z*7.)*.20+.22*clamp(gGrit-.6,0.,1.));r=mix(r,vec3(.55,.61,.67),rm*(.16+.30*m.w)*smoothstep(-.5,.4,N.y));}      // rime, where the stone is rough
  float str=0.;if(ice>.01){vec3 q=vec3(p.x,p.y*.45,p.z);vec3 a=t3(tM1,q,.26,w);str=dot(a,vec3(.33));vec4 m=n3(tM1N,q,.26,w);N+=m.xyz*.35*ice+gLean*.5*ice*(1.-cv)+(vec3(vn(p.zy*vec2(3.,.7)),0.,vn(p.xy*vec2(3.,.7)+7.))-.5)*vec3(1.,0.,1.)*.45*ice;float mk=vn(p.xy*2.1+p.z*1.7)*.6+vn(p.zy*6.+p.x*3.)*.4;r=mix(r,mix(r*vec3(.42,.62,.66),vec3(.045,.095,.120),.40)*mix(.7,1.2,clamp(gGrit*.7,0.,1.4))+a*a*vec3(1.05,1.25,1.35)+vec3(.36,.41,.44)*smoothstep(.40,.72,mk+.25*(str-.3))*.95,ice);}      // the stone shows through, and there is milky ice in between
  N=normalize(N);
  float sn=smoothstep(.40,.56,N.y*.45+n.y*.55+(vn(p.xz*1.3+p.y)-.5)*.34+(vn(p.xz*5.+p.y*3.)-.5)*.16);if(l>50.){vec4 fm=n3(tM3N,p,.045,w);vec3 fN=normalize(n+fm.xyz*1.6);float far=smoothstep(50.,110.,l)*step(12.,abs(p.x));sn=mix(sn,smoothstep(.30,.52,fN.y*.75+(fm.w-.75)*.5+(vn(p.xz*.10+p.y*.13)-.5)*.35),far);N=normalize(mix(N,fN,far));}      // far mountains: ribs of rock between the snow
  sn*=1.-cv*smoothstep(.75,.35,ao)*.95;sn=max(sn,smoothstep(.58,.74,N.y*.6+vn(p.xz*7.+p.y*4.)*.5)*.75*smoothstep(-.1,.3,n.y)*(1.-cv));      // and a little in every hollow
  vec3 bed=n;
  float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.15,uSun.z))),fr=pow(1.-max(dot(N,V),0.),4.);
  vec3 D=vec3(2.9,1.95,1.20)*max(dot(N,uSun),0.)*sh+(vec3(.40,.50,.68)*(.55+.45*N.y)+vec3(.70,.50,.32)*fw*fw)*(.25+.75*ao)*o,M=(vec3(.070,.105,.19)*(.55+.45*N.y)+vec3(.03,.12,.07)*max(N.y,0.))*(.25+.75*ao)*o+vec3(.30,.38,.52)*max(dot(N,KEY),0.)*(.3+.7*ao);
  vec3 c=r*mix(D,M,uDark)*(1.-.45*sn*(1.-sn)*4.*.6),air=mix(vec3(.62,.66,.72),vec3(.055,.10,.13),uDark);c+=mix(vec3(.16,.50,.60),vec3(.035,.17,.22),uDark)*ring*ice*(1.-sn)*exp(-max(gap,0.)*.42)*(.45+.9*str);c+=air*min(fr,.35)*ice*(1.-sn)*(.25+.75*ao)*.6+vec3(.03,.13,.17)*pow(max(dot(-V,uSun),0.),2.)*ice*(1.-sn)*ao*(1.-uDark);
  c+=mix(vec3(3.2,2.3,1.5)*spec(N,V,uSun,70.).x*sh,vec3(.7,.85,1.1)*spec(N,V,KEY,60.).x*.16,uDark)*(1.-sn)*mix(.05,.75,ice);
  if(sn>.01)c=mix(c,snows(p,normalize(bed+vec3(0.,.35,0.)+(N-bed)*.35),V,mix(.35,1.,ao),sh),smoothstep(.0,.85,sn));
  if(cv>0.){float th=pow(gThin,.8);vec3 q=vec3(p.x*1.1,p.y*.5,p.z*.8),in_=t3(tM1,q+V*.5,.12,w);float vein=dot(in_,vec3(.33));                                  // inside the glacier: daylight comes through the ice, white where it is thin and deep blue where it is thick
    vec3 g=mix(vec3(.006,.075,.21),mix(vec3(.030,.36,.62),vec3(.46,.90,1.0),smoothstep(.42,.95,th)),smoothstep(.03,.48,th))*(.50+1.35*vein)*(.75+.35*dot(N,vec3(0.,.4,.5)));
    c=mix(c,c*.55+g*.80+vec3(.50,.85,1.0)*fr*.10+vec3(1.5,1.7,1.8)*spec(N,V,normalize(vec3(.1,.55,-.8)),44.).x*.18,cv*(1.-sn));}
  return c;
#elif WORLD==2
  vec3 r=t3(tM1,p,.34,w)*mix(1.,.55,gScan)+gScan*vec3(.165,.145,.115);vec4 m=n3(tM1N,p,.34,w);m.w=mix(m.w,1.,gScan*.5);r*=clamp(.42+.58*gGrit,.4,1.7);vec3 N=normalize(n+m.xyz*mix(1.2,.6,gScan)+gLean);float g=dot(r,vec3(.3,.5,.2)),j=vn(p.xz*1.3-p.y*1.1+4.)*.55+vn(p.xz*4.1+p.y*3.3)*.30+vn(p.zy*9.+p.x*7.)*.15,k=vn(p.xz*.45+p.y*.4+9.);r=mix(vec3(g),r,.75);
  r=mix(r,g*vec3(1.30,.72,.84),smoothstep(.50,.62,j)*smoothstep(.42,.60,k)*.85);r=mix(r,g*vec3(.88,.80,.45),smoothstep(.50,.36,j)*smoothstep(-.3,.5,n.y)*.6);r*=mix(.55,1.,smoothstep(.10,.55,m.w));                             // pink crusts and green turf on the reef
  { float f1=vn(p.xz*2.7+p.y*1.9)*.5+vn(p.zy*6.1+p.x*4.)*.3+vn(p.xy*15.+p.z*13.)*.2,tf=smoothstep(.46,.66,f1+.22*N.y)*smoothstep(-.35,.35,n.y),fz=vn(p.xy*vec2(47.,31.)+p.z*29.);r=mix(r,mix(vec3(.050,.052,.020),vec3(.120,.074,.030),vn(p.xz*.9+p.y))*(.45+1.3*fz),tf*.82);N=normalize(N+(fz-.5)*tf*vec3(.5,.2,.5)); }      // short weed on whatever faces up
  float sd=smoothstep(.74,.93,N.y+(vn(p.xz*2.)-.5)*.4);r=mix(r,texture2D(tM2,p.xz*.5).rgb*vec3(2.3,2.2,2.0),sd*.7);return r*sea(p,N,ao*m.w,.15+.85*sh)*1.75;
#elif WORLD==3
  float hot=smoothstep(6.5,-2.8,p.y);vec3 r=t3(tM2,p,.24,w);vec4 m=n3(tM2N,p,.24,w);vec3 N=normalize(n+m.xyz*mix(1.15,.5,gScan)+gLean);r=mix(vec3(dot(r,vec3(.33))),r,.35)*mix(1.,.35,gScan)*vec3(.92,.88,.86)+gScan*vec3(.050,.046,.045);r*=clamp(gGrit,.25,2.4);
  float ash=smoothstep(.62,.86,N.y*.75+n.y*.25+(vn(p.xz*1.9+p.y)-.5)*.30)*(1.-.55*hot);r=mix(r,vec3(.150,.143,.140)*(.75+.5*vn(p.xz*23.+p.y*9.)),ash*.75);m.w=mix(m.w,1.,gScan*.6);      // black rock with ash on it
  float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.1,uSun.z)));vec3 L=((vec3(.46,.33,.30)*(.55+.45*N.y)+vec3(1.15,.50,.24)*fw*fw*.80)*(1.-.45*uDark)+vec3(.10,.085,.095)*max(N.y,0.))*(.22+.78*ao)*m.w+vec3(4.2,1.85,.80)*max(dot(N,uSun),0.)*sh*(1.-uDark)+vec3(.50,.36,.32)*uDark*max(dot(N,KEY),0.)*sh;
  float low=max(p.y+2.6,0.);L+=(vec3(2.6,.62,.13)*exp(-low*.30)+vec3(3.4,.60,.075)*exp(-low*1.5))*(.62-.50*N.y)*(.12+.88*ao)*m.w*(.75+.5*vn(p.xz*.35+uTime*.13));                       // light from the lava below
  vec3 c=r*L;float v=smoothstep(.50,.74,vn(p.xz*.21+p.y*.17+3.)*.62+hot*.34);
  vec3 q=p*.42+.55*vec3(vn(p.yz*.9),vn(p.zx*.9+3.),vn(p.xy*.9+6.))+.10*vec3(vn(p.yz*5.),vn(p.zx*5.),vn(p.xy*5.));float f1=dot(vec3(vn(q.zy),vn(q.xz),vn(q.xy)),w)-.5,f2=dot(vec3(vn(q.zy*2.3+5.),vn(q.xz*2.3+5.),vn(q.xy*2.3+5.)),w)-.5,pw=length(gX)+length(gY)+1e-5;
  float d1=abs(f1)/max(length(vec2(dFdx(f1),dFdy(f1)))/pw*1.7,.10),d2=abs(f2)/max(length(vec2(dFdx(f2),dFdy(f2)))/pw*1.7,.25);      // how many metres to the nearest crack
  if(v>0.&&l<90.){float br=smoothstep(.40,.70,vn(p.xz*1.1+p.y*1.4+9.))*v,px=l*.0012,w1=.010+.034*br*vn(p.xy*3.+p.z*3.),cr=smoothstep(w1+px,w1*.2,d1)*w1/(w1+px*.6)+.7*smoothstep(w1*.6+px,w1*.1,d2)*smoothstep(.9,.1,d1),ha=exp(-d1*mix(11.,6.,br));cr*=br*(.45+.55*clamp(1.6-gGrit*.7,0.,1.))*(1.-smoothstep(40.,90.,l));float pu=.75+.25*sin(uTime*.7+vn(p.xz)*9.);      // cracks: thin winding lines, hot only where the rock is open, wide in one place and closed in the next
    c*=1.-.7*smoothstep(.06,.0,d1)*v;c+=mix(vec3(1.6,.12,.008),vec3(4.8,1.35,.19),smoothstep(.45,1.1,cr))*min(cr,1.1)*pu+r*vec3(9.,1.2,.09)*ha*br*pu*(.4+.6*m.w);}
  { vec3 A=vec3(-18.9,1.5,-100.),B=vec3(-18.4,.1,-94.4),q=B-A;float d=length(p-A-q*clamp(dot(p-A,q)/dot(q,q),0.,1.));gHeat=max(gHeat,smoothstep(1.7,.6,d+(vn(p.xz*2.+p.y)-.5)*.6)); }      // where the lava runs over the lip of a ledge
  if(gHeat>.01){float up=p.y*1.7,a=vn(vec2(p.y*1.9,p.x*1.4))*.6+vn(vec2(p.y*4.3,p.z*3.3))*.4,h=smoothstep(.12,.75,gHeat+(a-.5)*.45),mid=smoothstep(.45,.95,gHeat+(a-.5)*.25),fl=uTime*.55;                        // it runs in a bed it has built for itself: fast and bright in the middle, a cold dark rim on both sides
    float ac=gHeat*1.5+p.x*.22,n1=vn(vec2(ac*2.,p.y*.32+fl*.6)),n2=vn(vec2(ac*4.6,p.y*.80+fl*1.4)),n3=vn(vec2(ac*11.,p.y*1.9+fl*3.4)),raft=smoothstep(.46,.60,n1*.55+n2*.45),T=.64+.70*(n1*.3+n2*.4+n3*.3-.5)+.12*smoothstep(1.,14.,p.y);T=mix(T,.20+.30*n3,raft*.85);T=mix(.15+.38*smoothstep(.06,.0,abs(vn(p.xy*2.4+p.z)-.5))+.12*n3,T,mid);
    c=mix(c,vec3(.050,.040,.038)*(.4+1.3*n3)*(vec3(1.,.6,.5)+vec3(1.6,.7,.3)*fw*fw),smoothstep(.02,.25,h))+ember(T)*h;}
  return c+vec3(1.4,.5,.2)*spec(N,V,uSun,40.).x*sh*(1.-uDark)*.35;
#else
  vec3 r=t3(tM2,p,.24,w),r2=t3(tM2,p,1.1,w);vec4 m=n3(tM2N,p,.24,w),m2=n3(tM2N,p,1.1,w);float nr=smoothstep(30.,8.,l),wet=smoothstep(.30,.62,vn(p.xz*.8+p.y*.23)*.6+vn(p.xz*3.1+p.y*.7+4.)*.4);
  vec3 N=normalize(n+m.xyz*mix(1.15,.5,gScan)+m2.xyz*.55*nr+gLean);r=mix(r,sqrt(r*r2),.6*nr);r=mix(vec3(dot(r,vec3(.33))),r,.45)*clamp(gGrit,.3,2.2)*mix(1.55,1.05,wet)*(.75+.5*vn(p.xz*.5+p.y*.9));            // dark wet stone
  float y=level(p),i=floor(y),f=y-i-.5,wd=.026+l*.0007,px=fwidth(y)*GAP,far=smoothstep(.25,.9,px);vec3 c=vec3(0.);float gl=mix(40.,14.,smoothstep(5.,40.,l));
  for(int k=-1;k<2;k++){float id=i+float(k),d=(f-float(k))*GAP,on=step(.52,hash(vec2(id,3.)))*(.94+.06*sin(uTime*50.+id*9.)*step(.93,vn(vec2(uTime*3.,id))));vec3 a=tube(id)*on;vec3 q=n*.38+vec3(0.,-d,0.);float d2=dot(q,q);vec3 Ld=q/sqrt(d2);     // light from the tubes above and below
    c+=r*a*(max(dot(N,Ld),0.)*2.7+.35)/(.16+d2*1.1)*(.25+.75*ao)*m.w;c+=a*spec(N,V,Ld,gl).x*.55/(.4+d2)*(.2+.8*ao);
    if(k==0){float t=max(1.-smoothstep(wd,wd+max(px*1.3,.012),abs(d)),0.)*(1.-far);c=mix(c,a*3.2+on*vec3(1.1)*smoothstep(wd,wd*.2,abs(d)),t);c+=a*exp(-abs(d)*9.)*.20*(1.-far);}}
  vec3 ml=normalize(mix(uSun,BIG,uDark)),R=reflect(-V,N);float fw=.5+.5*dot(N,normalize(vec3(ml.x,.35,ml.z))),fr=pow(1.-max(dot(N,V),0.),4.),sk=.35+.65*ao;
  c+=r*(vec3(.085,.105,.17)*(.55+.45*N.y)*sk+vec3(.62,.70,.92)*fw*fw*fw*fw*sk+vec3(.95,1.02,1.2)*max(dot(N,KEY),0.)*(.3+.7*ao)*.8+neon(p,N)*(.25+.75*ao)*m.w);
  c+=vec3(.75,.82,1.)*spec(N,V,ml,mix(18.,70.,wet)).x*ao*(.35+.65*wet)*1.5;
  { float y2=level(p+R*2.2),i2=floor(y2),f2=abs(y2-i2-.5)*GAP;c+=(tube(i2)*step(.52,hash(vec2(i2,3.)))*exp(-f2*2.6)*.9+neon(p+R*2.,R)*.30+vec3(.035,.045,.075)*(.5+.5*R.y))*(.05+.95*fr)*(.25+.75*wet)*sk; }      // the wet skin mirrors the tubes across the way
  if(gEdge.x>0.){float e=gEdge.y*2.,q=max(fwidth(e),.002),k=gEdge.x*61.,ln=(1.-smoothstep(.012+q*.6,.03+q*1.6,e))*clamp(.05/q,0.,1.),on=step(.82,fract(k*7.3))*step(.0,24.-l*.2);vec3 a=tube(floor(k));                        // the pillars: the moon catches their edges, and some are lined with neon
    float beat=.55+.45*sin(uTime*1.3-p.z*.22+k);c+=vec3(.30,.34,.44)*(1.-smoothstep(.004+q*.5,.010+q*1.3,e))*clamp(.012/q,0.,1.)*(.1+2.2*pow(max(dot(n,normalize(mix(uSun,BIG,uDark))),0.),2.))*(.2+.8*ao)*.6+on*a*beat*(ln*3.4+exp(-e*7.)*.34*ao+r.g*exp(-e*1.1)*5.*(.3+.7*ao))+r*vec3(.55,.60,.75)*smoothstep(.6,.95,n.y)*ao*.35;}
  return c;
#endif
}
`;

export const GROUND = `
#if WORLD!=2
uniform sampler2D tWa,tWb;
#endif
vec2 lap2(vec2 p,float t){return (texture2D(tWa,p*.11+t*vec2(.010,.022)).xy+texture2D(tWa,p.yx*.063+t*vec2(-.012,.009)).xy+texture2D(tWb,p*.31+t*vec2(-.02,.035)).xy+texture2D(tWb,p.yx*.19-t*vec2(.022,.016)).xy)*.5-1.;}      // real ripples, four sheets sliding over each other
#if WORLD>0
vec3 gBank=vec2(9.,0.).xyy;
// P: a spot on the water, refl: what it mirrors, shore: 1 at the bank
vec3 ground(vec3 P,vec4 m,sampler2D mir,vec3 V,float shore){
  vec2 p=P.xz,uv=m.xy/m.w;float l=length(uCam-P);
#if WORLD==1
  float op=max(uDark,smoothstep(105.,150.,-p.y));vec2 pl=cell(p*.105+.35*vec2(vn(p*.35),vn(p*.35+9.))),pm=cell(p*.31+.3*vec2(vn(p*.9),vn(p*.9+9.))+4.);      // op: open ice, broken into plates
  vec2 par=V.xz/max(V.y,.16)*.30;vec3 a=texture2D(tM1,p*.16+.02*vec2(vn(p*.7),vn(p*.7+9.))).rgb,b=texture2D(tM1,(p-par)*.093+.37).rgb,d3=texture2D(tM1,(p-par*2.4).yx*.047+.11).rgb;vec2 nn=texture2D(tM1N,p*.16).xy*2.-1.;       // clear ice, with cracks at three depths
  vec3 li=mix(vec3(.86,.90,.96),vec3(.13,.21,.34),uDark);float up=dot(a,vec3(.33));
  vec3 c=vec3(.010,.055,.080)*li+(a*a*2.1+a*.12)*vec3(.80,.98,1.05)*li*.95+b*b*vec3(.40,.85,1.0)*li*.85+d3*d3*vec3(.12,.50,.62)*li*.55;
  if(uUnder.w>.01){vec2 z=p-par*2.4-uUnder.xy;float g=uUnder.z;z=mat2(cos(g),-sin(g),sin(g),cos(g))*z;z.x+=.30*sin(z.y*.7-uTime*1.6)*smoothstep(-2.,5.,z.y);float t=(z.y+4.5)/9.,x=abs(z.x);        // the whale, swimming under the ice. uUnder: place, turn, how clear
    float e=.55,w1=smoothstep(e,-e,x-1.75*pow(max(t,0.),.5)*pow(max(1.-t,0.),.85))*step(0.,t)*step(t,1.),f=smoothstep(e,-e,abs(z.y-4.5-.30*x)-.42*(1.-x/2.1))*step(x,2.1),s=smoothstep(e,-e,abs(z.y+1.5-.60*(x-.7))-.40*(1.-(x-.7)/2.4))*step(.5,x)*step(x,3.1),w=max(w1,max(f,s));
    c=mix(c,vec3(.012,.040,.055)*li+a*a*li*.7+vec3(.20,.42,.48)*li*smoothstep(.55,.0,abs(x-.9))*w1*.10*vn(z*5.),w*.82*uUnder.w);}
  for(int i=0;i<8;i++){vec4 k=uRip[i];float t=uTime-k.z;if(k.w<=.35||t<=0.||t>9.)continue;vec2 d=p-k.xy;float e=length(d),R=(1.-exp(-t*5.))*(.7+3.3*k.w);if(e>R*1.6)continue;     // touch it and it cracks
    float n=9.+4.*k.w,an=atan(d.y,d.x)/6.2832*n+(vn(vec2(e*1.7,float(i)*3.))-.5)*1.1+(vn(vec2(e*6.,float(i)*5.))-.5)*.3,id=floor(an),h=hash(vec2(id,k.z)),x=abs(fract(an)-.5)*e*6.2832/n,cr=(1.-smoothstep(.006+.003*l,.022+.008*l,x))*step(e,R*(.45+h)),rg=(1.-smoothstep(.01,.04+.004*l,abs(e-R*(.30+.25*vn(vec2(an*1.5,1.))))))*.6;
    c+=vec3(.70,.88,.95)*li*max(cr,rg)*(.8+1.2*exp(-t*2.5))*smoothstep(9.,6.,t);}
  float F=.045+.95*pow(1.-max(V.y,0.),4.5);vec2 o=nn*.012+(vec2(vn(p*3.),vn(p*3.+5.))-.5)*.010;o*=mix(1.,.55,op);float bl=mix(.010,.026,op);vec3 r=texture2D(mir,clamp(uv+o,.002,.998)).rgb*mix(.5,.28,op)+(texture2D(mir,clamp(uv+o*1.8+vec2(0.,bl),.002,.998)).rgb+texture2D(mir,clamp(uv+o*1.8-vec2(0.,bl),.002,.998)).rgb)*mix(.25,.22,op);if(op>.01)r+=(texture2D(mir,clamp(uv+o*2.2+vec2(.004,bl*2.),.002,.998)).rgb+texture2D(mir,clamp(uv+o*2.2-vec2(.004,bl*2.),.002,.998)).rgb)*.14*op;c=mix(c,r,clamp(F*.85,0.,mix(.8,.62,op))*(1.-.45*smoothstep(.10,.5,up)));
  { float a=pl.x*9.5,b=pm.x*3.2,px=.012*l*.12;c+=vec3(.55,.80,.92)*li*(smoothstep(.10+px,.02,a)*.55+smoothstep(.045+px,.008,b)*.30*smoothstep(60.,20.,l))*op;c*=1.+(pl.y-.5)*.45*op; }                     // cracks between the plates
  vec2 sq=p*.33;vec3 sN=texture2D(tM2N,sq).xyz;float n=fbm(p*mix(vec2(.15,.26),vec2(.12,.15),op)+7.)+(sN.z-.8)*.10+op*(.035+(pl.y-.5)*.16+.13*smoothstep(.13,.02,pl.x)*vn(p*.6)),sn=smoothstep(.49,.62,n+.42*shore),st=smoothstep(.55,.90,vn(vec2(p.x*.45+uTime*1.5+vn(p*.3)*3.,p.y*1.7+uTime*.5+2.*vn(p*.55)))*.6+.4*vn(p*vec2(1.3,2.9)+uTime*vec2(1.8,.3)))*.16*(1.-.6*op)*smoothstep(1.5,6.,l);    // drifts, and snow blowing over the ice
  float gn=vn(p*vec2(.6,2.2)+n*5.);vec3 N=normalize(vec3((vn(p*vec2(.6,2.2)+n*5.+vec2(.2,0.))-gn)*1.6,1.,(vn(p*vec2(.6,2.2)+n*5.+vec2(0.,.2))-gn)*1.6));
  float lv=live(P);vec3 sc=snows(P,N,V,1.,shade(P+vec3(0.,.05,0.))*lv);
  float cv=cave(p.y*-1.);sn*=1.-.75*cv;
  vec3 dim=mix(mix(vec3(.42,.50,.66),vec3(.24,.30,.46),uDark),vec3(mix(1.,1.18,uDark)),min(lv,mix(shade(P+vec3(0.,.05,0.)),1.,uDusk)));return mix(mix(c*dim,sc*mix(.55,1.,lv),max(sn,st*(1.-cv))),(c*vec3(.55,.80,1.)+vec3(.004,.030,.060))*dim,cv*.8);
#elif WORLD==2
  vec2 bn=vec2(vn(p*.23+2.),vn(p*.23+8.))-.5;float sm=smoothstep(17.,4.,l),rq=dot(p,vec2(3.1,5.6))+7.*bn.x+2.6*vn(p*.85)+1.1*vn(p*2.3),h=sin(rq),am=smoothstep(.38,.68,vn(p*.31+5.)),fd=smoothstep(24.,5.,l);vec2 t=texture2D(tM2N,p*.55).xy*2.-1.,t2=texture2D(tM2N,p.yx*.13).xy*2.-1.;
  vec3 n=normalize(vec3(-cos(rq)*.24*sm*am+t.x*.60*fd+t2.x*.42+bn.x*.35,1.,-cos(rq)*.42*sm*am+t.y*.60*fd+t2.y*.42+bn.y*.35)),s=mix(texture2D(tM2,p*.13).rgb,texture2D(tM2,p*.55).rgb,.25+.75*fd);s=mix(vec3(dot(s,vec3(.33))),s,.7)*vec3(2.45,2.34,2.08)*(.88+.12*h*sm*am)*(.66+.6*vn(p*.13+2.));
  s*=1.+(vn(p*95.)-.5)*.32*smoothstep(6.,1.5,l);float rb=smoothstep(.56,.66,fbm(p*.42+3.)+.30*shore);if(rb>0.){vec3 q=texture2D(tM1N,p*.40).xyz;s=mix(s,texture2D(tM1,p*.40).rgb*1.35*(.5+.5*q.z),rb);n=normalize(mix(n,vec3((q.x*2.-1.)*1.4,1.,(q.y*2.-1.)*1.4),rb));}       // rippled sand, with rubble from the reef
  s*=sea(P,n,1.,.30+.70*shade(P+vec3(0.,.05,0.)))*1.05;vec3 rip=ripples(p);s*=1.+max(rip.z,0.)*.8;return mix(s,mood(-V)*deep(P.y+2.)*1.25,smoothstep(16.,95.,l));       // far off the sand is lost in the blue
#elif WORLD==3
  // Lava is thick: the middle of the river moves as one piece, with a crust of cooled plates on its back. Along the banks it has set hard. In between it is torn, and there you look into the melt.
  // gBank: metres to the rock, 1 just down the river of a rock, 1 where a fall lands
  float ed=(vn(p*1.6)-.5)*.42+(vn(p*5.3)-.5)*.14,bk=gBank.x+ed,mv=step(.62,bk),tear=exp(-pow((bk-.62)/.13,2.))*(.35+.9*vn(vec2(p.x*.6,p.y*.5+uTime*.10))),fd=smoothstep(60.,14.,l);
  vec2 q=p+vec2(0.,uTime*.34)*mv,wp=vec2(vn(q*.45),vn(q*.45+7.))-.5,wj=vec2(vn(q*2.9),vn(q*2.9+5.))-.5;float open=smoothstep(.50,.76,fbm(q*.085+3.))*mv;open=clamp(open+.85*gBank.y*mv*smoothstep(.2,.9,vn(q*.8+4.)+gBank.y*.5),0.,1.);
  vec2 k1=cell(q*vec2(.27,.20)+wp*.9+wj*.16),k2=cell(q*vec2(.80,.64)+wp*1.5+wj*.30+k1.y*9.);float px=l*l*.00022/max(V.y,.08)*.35;
  vec3 A=texture2D(tM1,q*.17+wp*.1).rgb,NA=texture2D(tM1N,q*.17+wp*.1).xyz,NB=texture2D(tM1N,q.yx*.55).xyz;float ro=dot(A,vec3(.33)),still=1.-mv;
  float w1=.006+.080*open*open+.036*smoothstep(.45,.9,vn(q*.6))*mv,e1=k1.x-w1*(.4+1.2*vn(q*1.7)),e2=k2.x-(.003+.085*open*open+.028*smoothstep(.6,.8,vn(q*.33+4.))*mv),g1=smoothstep(.030+px,-.025-px,e1)*(w1+.03)/(w1+.03+px),g2=smoothstep(.040+px*2.,-.02-px,e2)*(.10+.90*open)*fd;
  float f1=vn(q*vec2(1.5,.55)+wp*4.),f2=vn(q*vec2(4.6,1.5)+wj*2.+wp*5.),f3=vn(q*vec2(12.,4.2)+wj*3.),fil=f1*.36+f2*.38+mix(.5,f3,fd)*.26;vec3 rip=ripples(p);                  // skin that has just formed, drawn out along the river
  // now and then a plate tips over and sinks: the melt lies open, and a new skin grows over it, quickly at first and then ever slower
  float cy=uTime/52.+k1.y*7.,ag=fract(cy)-.012*k1.x,sunk=step(.80,hash(vec2(k1.y*50.,floor(cy))))*mv*step(0.,ag)*max(0.,1.-pow(max(ag,0.)*3.6,.36));
  float melt=max(max(g1,g2)*mix(1.,.55,still),clamp(tear*1.25-.18,0.,1.)*smoothstep(.70,.40,fil-.35*tear)),land=smoothstep(.22,.62,gBank.z+(fil-.5)*.9);melt=max(melt,land);
  float T=.70+.62*(fil-.5)+.10*open+.14*smoothstep(.0,-.10,min(e1,e2))+.16*land-.16*still+max(rip.z,0.)*.25;                 // the melt itself
  float rim=.50*exp(-max(e1,0.)*mix(16.,8.,open))+.34*exp(-max(e2,0.)*18.)*(.15+.85*open)*fd;                       // plates are still hot at their edge
  float cold=max(rim*mix(1.,.8,still),sunk*(.55+.9*fil));
  // ropes: the soft skin of a plate is pushed together into folds, bowed the way the river runs
  float sm=smoothstep(.30,.55,hash(vec2(k1.y*31.,2.)))*(1.-smoothstep(.10,.35,sunk)),an=(k1.y-.5)*1.5;vec2 dv=vec2(sin(an),cos(an));float ph=dot(q,dv)*21.+11.*vn(q*.62+k1.y*9.)+4.*vn(q*1.9+3.),rw=1.-smoothstep(.5,1.4,fwidth(ph)),rp=abs(sin(ph*.5)),rs=cos(ph*.5)*sign(sin(ph*.5))*sm*rw;rp=mix(.7,rp,sm*rw);
  vec2 ti=(vec2(hash(vec2(k1.y,3.)),hash(vec2(k1.y,8.)))-.5)*.30+(vec2(hash(vec2(k2.y,3.)),hash(vec2(k2.y,8.)))-.5)*.22;float rg=1.-.65*sm;vec3 N=normalize(vec3((NA.x*2.-1.)*1.2*rg+(NB.x*2.-1.)*.7*fd*rg+ti.x+wj.x*.8*rg-dv.x*rs*.85,1.,(NA.y*2.-1.)*1.2*rg+(NB.y*2.-1.)*.7*fd*rg+ti.y+wj.y*.8*rg-dv.y*rs*.85));
  cold+=(1.-rp)*sm*rw*.30*exp(-max(e1,0.)*5.);
  float fw=.5+.5*dot(N,normalize(vec3(uSun.x,.25,uSun.z))),gl=pow(1.-max(V.y,0.),4.);vec3 al=mix(vec3(.040,.036,.036)*(.45+2.6*ro),vec3(.058,.056,.060)*(.7+.9*ro),sm)*(.75+.5*k2.y)*(.5+.5*NA.z)*(.45+.60*rp);
  vec3 cr=al*(vec3(.95,.62,.52)*(.4+.6*N.y)+vec3(2.4,1.0,.45)*fw*fw*(1.-.55*uDark)+vec3(3.,1.2,.5)*max(dot(N,uSun),0.)*(1.-uDark))+vec3(1.5,.68,.32)*pow(max(dot(N,normalize(uSun+V)),0.),mix(26.,46.,sm))*(1.-.7*uDark)*mix(.16,.46,sm*rw)+mood(reflect(-V,N))*gl*mix(.35,.75,sm);      // the folded skin is smooth and shines like glass, the rest is rough
  float lv=min(live(P),mix(shade(P+vec3(0.,.05,0.)),1.,uDusk));cr*=mix(.45,1.,lv)*(1.-smoothstep(.28,.62,cold)*.8);
  return cr*(1.-min(melt,1.)*.92)+ember(mix(cold,T,clamp(melt,0.,1.)))*(.95+.05*sin(uTime*.9+fil*30.))*mix(1.,.60,smoothstep(30.,110.,l));
#else
  vec3 rip=ripples(p);vec2 w=lap2(p,uTime*1.2)/(1.+l*.030)+rip.xy*1.3;vec2 o=vec2(w.x*.030,w.y*.075);vec3 r=texture2D(mir,clamp(uv+o,.002,.998)).rgb*.6+texture2D(mir,clamp(uv+o*1.7+vec2(0.,.012),.002,.998)).rgb*.4;
  float F=.16+.84*pow(1.-max(dot(normalize(vec3(-w.x*.3,1.,-w.y*.3)),V),0.),3.);return vec3(.0015,.0022,.0050)+r*F*.95+vec3(.10,.14,.22)*max(rip.z,0.)*.5;       // black water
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
