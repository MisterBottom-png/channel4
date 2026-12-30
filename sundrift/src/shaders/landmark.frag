uniform float time;
uniform sampler2D noiseMap;
uniform vec3 horizonColor;
uniform vec3 midSky;
uniform vec3 zenith;
uniform vec3 sunDirection;
uniform vec3 keyLight;
uniform vec3 glint;
uniform vec3 surf;
uniform vec4 vista; // sky bearing, verse colour, release envelope, light
uniform vec4 coastalFront;
uniform vec4 coastalTone;
uniform vec4 coastalScore;
uniform float coastalMotion;
uniform float night;
uniform vec4 atmosphere; // coast, sun side, cloud density, darkness
varying vec4 material;
varying vec3 local;
varying vec3 point;
varying vec3 surface;
varying vec2 energy;
float grain(vec2 p){return texture2D(noiseMap,p/256.).r;}
float band(float x,float width){
  float d=abs(fract(x)-.5);
  float aa=clamp(fwidth(x)*.68,.005,.32);
  return 1.-smoothstep(width-aa,width+aa,d);
}
void main(){
  float kind=floor(material.x+.5);
  float u=material.y,v=material.z,k=material.w;
  vec3 eye=normalize(cameraPosition-point);
  vec3 flatN=normalize(cross(dFdx(point),dFdy(point)));
  vec3 n=dot(surface,eye)<.0?-surface:surface;
  n=normalize(n+.73*flatN);
  float top=max(.0,n.y);
  float rim=1.-clamp(dot(n,eye),.0,1.);
  float sun=pow(max(.0,dot(-eye,sunDirection)),11.);
  vec3 along=normalize(vec3(-sunDirection.z,0.,sunDirection.x));
  vec3 key=normalize(sunDirection+along*atmosphere.y*.85+vec3(.0,.51,.0));
  float lit=smoothstep(-.25,.84,dot(n,key));
  float shine=pow(max(.0,dot(n,normalize(eye+key))),12.);
  float movement=coastalMotion;
  float t=time*movement;
  float accent=coastalFront.w;
  float release=vista.z;
  float strength=.3+.44*vista.w+.29*energy.y+.22*movement*energy.x;
  vec2 p=local.xy+local.z*vec2(.413,.71);
  float a=grain(p*.061);
  float b=grain(p*.219+a*1.27);
  float c=grain(p*.63+2.*b);
  float rough=.43*a+.34*b+.23*c;
  vec3 sunlight=mix(keyLight,vec3(1.,.945,.764),.46);
  vec3 ink=.54*zenith+.068*midSky+vec3(.04,.019,.076);
  vec3 air=mix(horizonColor,midSky,.36+.14*atmosphere.w);
  vec3 shade=mix(ink,air,.096+.062*rough);
  vec3 glow=mix(glint,surf,.21+.52*energy.x);
  float vein=smoothstep(.45,.87,b*.71+.47*c);
  float beam=exp(-abs(fract(.0031*local.x+.41*u-.136*t-.3*vista.y)-.5)*29.);
  float pulse=.31*movement*beam+.47*accent+.89*release+
    coastalScore.w*(.14+.66*beam)+coastalScore.y*.16*vein;
  vec3 light=vec3(0.);
  vec3 color=shade+sunlight*(.052+.12*lit+.14*top)*rough;
  if(kind==M_RANGE){
    float striation=grain(vec2(local.x,local.y*2.4)*.078+2.7*a);
    float haze=1.-k+.12*striation;
    color=mix(ink,air,.29+.57*haze);
    color+=mix(glint,sunlight,.63)*(.092+.31*lit)*top*(.43+.75*striation);
    light=glow*.23*smoothstep(.78,.89,rough+.17*c)*k;
  }else if(kind==M_STONE){
    vec2 strata=vec2(atan(local.x,local.z)*62.,local.y*.054);
    float rock=grain(strata)+.21*grain(strata*2.7+.44*a);
    float hot=exp(-length(local-vec3(0.,147.,0.))*.0128);
    float edgeLight=pow(rock,3.)*hot*hot;
    color=ink*vec3(1.47,.76,1.)*(.44+.66*rock)+.135*sunlight*top*lit;
    color+=vec3(.99,.31,.06)*hot*(.19+.23*rock+.17*top)*(1.+release);
    light+=vec3(1.,.25,.061)*edgeLight*(.72+.35*accent+.3*energy.x+.32*coastalScore.x);
  }else if(kind==M_METAL||kind==M_CABLE){
    float panels=grain(floor(p*vec2(.115,.24))+.51);
    float trim=band(u*7.+k,.056);
    color=mix(ink,midSky,.09+.17*panels)*(.7+.5*rough);
    color+=sunlight*(.137*rim+(.135+.179*panels)*lit+.43*shine+.073*trim);
    if(atmosphere.x==.0){
      color+=vec3(.69,.26,.087)*(.31*rough+.57*shine+.11*rim);
      light+=vec3(.96,.27,.078)*panels*(.11+.66*beam*movement+.21*release)*trim;
    }
    light+=glow*smoothstep(.58,.85,c)*(.18+.21*pulse);
  }else if(kind==M_LAMP){
    vec3 tint=mix(surf,mix(glint,sunlight,.48),smoothstep(.21,.89,k));
    if(atmosphere.x<.5)tint=mix(vec3(1.,.421,.168),sunlight,k);
    float travel=.5+.5*cos(21.*u+7.*k-t*2.5);
    color=ink;
    light+=tint*(.69+.45*travel+.73*pulse+.36*energy.x)*strength;
  }else if(kind==M_CITY){
    vec2 course=vec2((local.x+.47*local.z)*.244,local.y*.254);
    float rooms=grain(floor(course)+k*31.7);
    float pane=band(course.x,.29)*band(course.y,.27);
    float lines=band(v*6.,.034);
    float floorLight=smoothstep(.48,.79,rooms+.2*energy.x)*pane;
    float floorWave=exp(-abs(local.y-211.*fract(t*.123+.1*k))*.063);
    float gilded=step(.73,rooms);
    color=ink*.75+midSky*(.043+.16*rough)+glint*.072*rim;
    color+=sunlight*.14*shine;
    float neon=.92+.74*movement*floorWave+.45*accent+.77*release;
    light+=mix(glow,vec3(1.,.627,.242),gilded)*floorLight*neon;
    light+=mix(surf,glint,k)*neon*(.23*lines+.21*band(local.y*.079,.026)+.19*beam*movement);
  }else if(kind==M_CLOTH){
    float seams=band(u*11.,.035)+.36*band(v*6.,.036);
    float edge=smoothstep(.38,.51,abs(v-.5));
    float billow=.5+.5*sin(u*8.6+v*3.1+2.*k+.41*b);
    vec3 amber=mix(vec3(.64,.174,.11),vec3(1.,.598,.19),.16+(.72-.21*billow)*lit+.11*a);
    color=mix(ink,amber,.48+.41*top+.19*billow)+sunlight*.21*shine;
    float weave=sin(26.*v-2.8*u+3.4*k+.51*billow);
    color*=.79+.087*weave+.17*step(.5,k)+.18*lit;
    color+=sunlight*(.43+.58*rim+.37*release)*sun*.46;
    color=mix(color,ink,.31*seams+.17*edge);
    light+=sunlight*(.24*edge+.23*beam*movement+.17*accent+.19*release);
  }
  else if(kind==M_BARK||kind==M_LEAF||kind==M_CORAL){
    float fibre=grain(vec2(v*24.+3.*a,u*4.));
    color=ink*vec3(1.48,.78,1.1)+mix(glint,sunlight,.68)*(.15*rim+.25*lit)*fibre;
    if(kind==M_CORAL)color+=mix(glint,surf,k)*(.08+.27*u+.19*rough)*strength;
    if(kind==M_LEAF)color+=glint*(.27+.36*k+.41*accent);
    light+=mix(surf,glint,.47)*vein*(pulse+.27*energy.x)*fibre*.58;
  }else if(kind==M_CANOPY||kind==M_BLOOM){
    float leaf=.35*b+.25*c+.4*grain(p*1.35+.82*a);
    float dapple=smoothstep(.27,.83,.33*lit+.25*leaf+.36*top+.31*rough);
    float pink=clamp(.17+.71*k+.22*lit,.0,1.);
    vec3 petals=mix(vec3(.321,.026,.29),vec3(1.,.181,.397),pink);
    petals=mix(petals,vec3(1.,.876,.61),dapple*(.32+.51*leaf));
    color=mix(ink,petals,.28+.69*dapple+.14*k);
    if(kind==M_CANOPY)color=mix(color,vec3(.08,.27,.339),.36)*vec3(.71,.74,.98);
    light+=mix(glint,sunlight,.44)*(.17*rim+.19*lit+.29*shine)*(.44+.68*leaf);
    float blossom=smoothstep(.51,.89,.29*c+.69*leaf+.21*rim+.12*energy.x);
    light+=mix(sunlight,vec3(1.,.51,.624),k)*blossom*(.29+.21*accent+.57*release+.23*beam*movement);
  }else if(kind==M_MAGMA||kind==M_EMBER){
    float stream=grain(vec2(u*16.-2.4*t,k*237.));
    vec3 flame=mix(vec3(1.,.174,.02),vec3(1.,.826,.203),smoothstep(.15,.83,stream)*.78+.22*lit);
    color=ink;
    light=flame*(.56+.61*strength+.42*accent+.43*release);
    if(kind==M_EMBER)light*=movement;
  }else if(kind==M_ICE||kind==M_CRYSTAL){
    float plane=.6*lit+.32*top+.23*(.5+.5*flatN.x);
    float cut=band(local.y*.039+local.x*.027+.37*a,.034);
    vec3 blue=mix(vec3(.022,.126,.398),vec3(.093,.78,.927),.67*plane+.33*rough);
    color=mix(ink,blue,.56+.42*k)+vec3(.51,.81,1.)*(.29*plane+.31*shine+.22*rim);
    if(kind==M_ICE){
      float split=grain(vec2(local.x+.43*local.y,local.y*.31)*.17+.59*b);
      color*=vec3(.56,.71,.83)*(.52+.61*k+.41*split);
      light+=vec3(.021,.34,.631)*split*split*(.27+.82*release);
    }
    vec3 silver=vec3(.64,1.,1.);
    light+=silver*(.12*cut+.31*rim*rim+.28*shine)*(.36+.77*rough);
    light+=mix(surf,glint,.37)*(.24+.44*energy.x+.61*release)*(.13+.31*vein+.24*beam*movement);
  }else if(kind==M_SHELL){
    float rib=sin(257.61*u);
    float bands=.52+.34*rib+.14*rough;
    float growth=band(v*36.+1.81*b,.083);
    color=mix(ink,mix(surf,glint,bands),.093+.29*bands+.115*top+.052*growth);
    float spiral=clamp(.24+.63*bands+.26*sin(u*15.-1.4*t),.0,1.);
    light=mix(surf,glint,spiral)*(.26+.36*shine+.28*rim)*(.41+bands+pulse);
    light+=surf*growth*.21;
    light+=vec3(.92,.59,1.)*.37*pow(max(.0,1.-u),1.81)*strength;
  }else if(kind==M_PEARL){
    vec3 tint=mix(surf,glint,.26+.36*k);
    color=tint*.39+sunlight*.25*lit;
    light=mix(vec3(1.),tint,rim)*(.51+.32*pulse+.24*shine+.18*rough);
  }
  // Sunlight catches the outer edges. Fog builds up in the low passes,
  // translucently separating these shapes from their nearer foothills.
  float high=smoothstep(7.,132.,point.y);
  float nearSun=pow(sun,7.);
  float d=distance(point,cameraPosition);
  float fog=.083+.34*(1.-high)+.17*smoothstep(828.,1590.,d);
  vec3 mist=air+(.056+.29*nearSun)*sunlight;
  if(atmosphere.x==4.)mist*=.76;
  vec3 result=mix(color,mist,clamp(fog,.0,.82));
  result+=light*(.96-.82*fog);
  result+=sunlight*nearSun*(.046+.28*rim*rim);
  gl_FragColor=vec4(result,1.);
}
