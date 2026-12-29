uniform vec3 zenith;
uniform vec3 landmark;
uniform vec4 occasion;
uniform vec4 flight;
uniform float songLine[32];
uniform float coastalBands[16];
uniform float coastalMotion;
uniform float aspect;
uniform vec3 horizonColor;
uniform vec3 midSky;
uniform vec3 keyLight;
uniform vec3 glint;
uniform vec4 climate;
uniform vec4 weather;
uniform vec4 orbit;
uniform float barAccent;
uniform float melodic;
uniform float tideProgress;
uniform float anticipation;
uniform float lift;
uniform sampler2D noiseMap;
uniform vec3 sunDirection;
uniform float time;
uniform vec4 coastalFront;
uniform vec4 coastalTone;
uniform float treble;
uniform float bloom;
uniform float tint;
uniform float night;
uniform float travel;
uniform float intensity;
uniform vec3 surf;
varying vec3 ray;

vec3 hue(vec3 color,float angle) {
  vec3 axis=vec3(.57735027);
  return color*cos(angle)+cross(axis,color)*sin(angle)+axis*dot(axis,color)*(1.-cos(angle));
}
float noise2(vec2 p) { return texture2D(noiseMap,p/256.).r; }
float cirrus(vec2 p) {
  mat2 r=mat2(1.72,-1.34,1.34,1.72);
  p.y+=1.17*noise2(p*.51);
  float cloud=noise2(p)*.49;
  p=r*p;
  cloud+=noise2(p)*.27;
  p=r*p;
  cloud+=noise2(p)*.129;
  p=r*p;
  cloud+=noise2(p)*.071;
  return cloud+.04*noise2(r*p);
}
void main() {
  float energy=coastalTone.w;
  float beat=coastalFront.z;
  vec3 d=normalize(ray);
  float y=d.y;
  float r=distance(d,sunDirection);
  float glare=exp(-r*4.85);
  float h=max(.0,y);
  float az=atan(d.x,-d.z);
  float seed=climate.z;
  vec3 horizon=horizonColor;
  vec3 dusk=midSky*(.69+.38*weather.y);
  vec3 c=mix(horizon,dusk,smoothstep(.0,.143+.078*weather.x,h));
  c=mix(c,zenith,smoothstep(.065,.245+.094*weather.y,h));
  c=mix(c,zenith*.39,smoothstep(.23,.55,h));
  c+=mix(horizon,vec3(1.),.55)*(.28*exp(-h*31.)+.029*exp(-h*5.));
  c=mix(c,hue(c,tint),.63);
  // A pair of high, wind-sheared cloud layers intersected in world space.
  // Their angular extent and parallax vary with camera pitch and altitude.
  vec2 ground=(cameraPosition.xz+vec2(travel,0.))*.00093;
  vec2 shear=d.xz/max(.028,y+.052);
  vec2 p=shear*vec2(1.05,1.53)+ground+vec2(-time*.021,.004*time);
  p.y-=p.x*(.47+climate.y);
  p+=vec2(seed,.138*seed);
  p+=.82*vec2(noise2(p*.61),noise2(p*.41+4.19));
  // Clouds gather toward the landmark before the arrival. This uses a
  // world direction in the sky dome, shared with the mirror camera.
  vec3 focal=normalize(landmark-cameraPosition);
  float separation=length(d-focal);
  float gather=occasion.x;
  vec2 curl=(d.xy-focal.xy)*(.69+1.37*separation);
  p+=gather*curl*vec2(1.48,-1.62);
  float shape=cirrus(p)+.176*gather-.096*occasion.y;
  float wave=noise2(p*.47+vec2(11.45,7.29));
  float horizonCloud=smoothstep(.015,.083,y);
  float humid=climate.x-.51+.29*(weather.x-.5);
  float opacity=smoothstep(.505,.708,shape+.041*wave+.19*humid)*horizonCloud*(1.-smoothstep(.21,.5,y));
  vec3 hot=mix(horizon,keyLight,.63);
  vec3 cold=mix(zenith,midSky,.38);
  vec3 cloud=mix(hot*.81,cold,smoothstep(.015,.245,y));
  float silver=exp(-abs(shape+.19*humid-.531)*31.);
  cloud+=hot*(.46+.76*glare)*(1.-smoothstep(.51,.68,shape));
  cloud+=glint*.14*wave;
  c=mix(c,cloud*(1.-.39*gather),.86*opacity);
  c+=mix(hot,glint,.19)*silver*horizonCloud*(.09+.37*glare);
  // Orange light on the undersides of thin, lower stratus streaks.
  vec2 low=d.xz/max(.016,y+.025)*vec2(.475,1.17)+ground*3.1-vec2(time*.061,time*.003);
  low+=seed*.547;
  float band=noise2(low)*.49+.32*noise2(low*2.7)+.19*noise2(low*6.37);
  float veil=smoothstep(.57,.74,band)*(1.-smoothstep(.011,.136,h))*smoothstep(-.007,.014,y);
  c=mix(c,horizon*.69+.25*hot,veil*.62);
  // A luminous, folded curtain. Its top follows the melody while lower
  // voices broaden the ribbons. The band is anchored to the sky sphere.
  float wind=time*.089*intensity+seed;
  float fold=sin(5.*az+wind)+.47*sin(11.*az-wind*.69);
  float pan=.343-.138*(1.-smoothstep(.59,1.3,aspect));
  float across=clamp(.5+(az-pan)*.78/max(.52,aspect),.0,.999);
  float qx=across*31.;
  int n=int(qx);
  float melody=mix(songLine[n],songLine[n+1],smoothstep(.0,1.,fract(qx)));
  float bandX=across*15.;
  int lane=int(bandX);
  float timbre=mix(coastalBands[lane],coastalBands[lane+1],fract(bandX));
  float voice=.68*melody+.32*melodic;
  float veilY=h-.147-.033*fold-.061*weather.x-.076*intensity*voice;
  veilY+=.044*flight.x*cos(10.*az+time*.87);
  float folds=noise2(vec2(az*13.4-wind*.46,h*2.7+seed));
  float thread=noise2(vec2(az*159.-h*77.+5.*folds+wind,6.52));
  float rays=.31+.44*folds+.26*thread;
  vec3 glow=mix(glint,surf,.61+.39*sin(az*8.+seed));
  float aurora=exp(-abs(veilY+.025*folds)*(veilY>0.?14.:52.));
  aurora+=.57*exp(-abs(veilY-.043*fold-.04)*49.);
  float amplitude=.14+.65*orbit.w+.32*intensity*timbre+.23*flight.x;
  float spine=veilY+.025*folds;
  float crest=exp(-abs(spine)*204.)*.63+exp(-abs(spine)*56.)*.22;
  float filaments=smoothstep(.29,.92,thread+.27*folds)*smoothstep(-.009,.025,spine);
  float flare=.51+.19*lift*intensity+.24*anticipation*intensity+.16*barAccent+.35*flight.x;
  vec3 ribbon=mix(glow,surf,.23+.21*voice);
  c+=ribbon*amplitude*flare*(aurora*(rays+.43*filaments)+crest*(.21+.65*timbre))*smoothstep(.018,.087,h);
  // Opening the sky is earned by the player. A sustained, darker upper sky
  // silhouettes the launch and exposes the aurora through its whole arc.
  float skyward=smoothstep(.04,.31,h);
  c=mix(c,c*vec3(.57,.54,.88)+zenith*.23,flight.x*skyward);
  float stream=sin((12.+6.*climate.w)*az-2.46*h-.86*time+6.9*voice);
  float spans=exp(-abs(spine-.035*stream-.037)*78.)+.61*exp(-abs(spine+.024+.038*stream)*136.);
  c+=mix(vec3(1.,.53,.168),surf,.5+.48*stream)*flight.x*spans*(.22+.28*timbre)*smoothstep(.025,.11,h);
  float size=orbit.x;
  vec3 sunlight=keyLight;
  c+=sunlight*glare*(.29+.17*intensity*energy+.065*beat);
  float q=r/size;
  float ring=abs(q-1.);
  c+=sunlight*(exp(-ring*2.79)*.31+.183*exp(-ring*5.1));
  float lens=exp(-abs(y-sunDirection.y)*192.)*glare;
  c+=lens*sunlight*(.28+beat*.31);
  float wavefront=exp(-abs(r-size-.009-.078*(1.-beat))*552.);
  c+=wavefront*sunlight*.43*beat;
  float disc=1.-smoothstep(.981,1.012,q);
  float banding=smoothstep(.36,.8,band)*smoothstep(.0,.067,sunDirection.y+.035-y);
  vec3 star=mix(keyLight*1.14,vec3(1.13,1.08,.73),smoothstep(-.83,.77,(y-sunDirection.y)/size));
  c=mix(c,star*(1.-.19*veil-.13*banding),disc);
  c+=sunlight*(exp(-q*.88)*.32+.12*exp(-ring*4.))*(.86-.48*night);
  if(orbit.z>.5){
    float twin=length(d-sunDirection+vec3(.132,-.068,.088))/.034;
    c+=mix(surf,vec3(1.),.66)*(1.-smoothstep(.93,1.,twin)+.39*exp(-twin*.66));
  }
  if(orbit.y>.5){
    vec3 other=normalize(sunDirection+size*vec3(-.15+.216*tideProgress,.077,.05));
    float occult=length(d-other)/size;
    c+=keyLight*(.72+.55*thread)*exp(-abs(q-1.)*7.);
    c=mix(c,zenith*.73+vec3(.09,.011,.04)*occult,1.-smoothstep(.938,.973,occult));
    c+=glint*.18*pow(occult,3.)*step(occult,1.);
  }
  c+=bloom*sunlight*(.085+.28*glare);
  float haloWave=abs(r-size-.014-.36*flight.z);
  c+=mix(sunlight,vec3(1.,.82,.31),.61)*flight.y*(.46*exp(-haloWave*91.)+.24*exp(-abs(haloWave-.037)*173.));
  for(int i=0;i<2;i++){
    float index=float(i);
    float clock=time*.107+index*.47+fract(seed);
    float phase=fract(clock);
    vec2 spot=vec2(.93,.5)-phase*vec2(1.83,.56)+vec2(.0,.06)*sin(floor(clock)*1.78+index*14.);
    vec2 delta=d.xy-spot;
    delta.y-=.306*delta.x;
    float brightness=smoothstep(.1,.24,phase)*(1.-smoothstep(.48,.6,phase));
    float glow=exp(-abs(delta.y)*1520.)*exp(-abs(delta.x)*23.)*smoothstep(-.003,.0,delta.x);
    c+=vec3(.95,.74,1.)*brightness*glow*intensity;
  }
  c*=1.-.37*smoothstep(.192,.364,h);
  c*=1.-gather*(.117+.24*smoothstep(.03,.31,h));
  float radius=.063+occasion.z*(.58-.095*occasion.z);
  float edge=abs(separation-radius);
  float waveLight=.59*exp(-edge*132.)+.19*exp(-edge*24.);
  float halo=exp(-abs(separation-.089)*26.);
  c+=mix(glint,keyLight,.57)*(occasion.w*waveLight+occasion.y*halo*.43);
  gl_FragColor=vec4(clamp(c,.0,1.),1.);
}
