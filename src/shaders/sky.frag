uniform vec4 atmosphere;
uniform vec4 vista;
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
uniform vec4 coastalScore;
uniform float bloom;
uniform float tint;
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

// Local illumination of the airless moons. Crater rims remain fixed to
// the disc as the sky changes around it.
float craters(vec2 p){
  vec2 cell=floor(p);
  vec2 uv=fract(p);
  float height=.0;
  for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){
    vec2 shift=vec2(float(i),float(j));
    vec2 grid=cell+shift+.5;
    float chance=noise2(grid-17.);
    vec2 delta=uv-shift-vec2(noise2(grid),noise2(grid+34.));
    float size=.07+.27*chance;
    float r=length(delta)/size;
    float ridge=exp(-abs(r-.87)*9.);
    height+=chance*(ridge*.23-.21*(1.-smoothstep(.48,1.,r)));
  }
  return height;
}

void main(){
  vec3 d=normalize(ray);
  float y=d.y;
  float h=max(.0,y);
  float az=atan(d.x,-d.z);
  float r=distance(d,sunDirection);
  float glare=exp(-r*4.85);
  float seed=climate.z;
  float world=atmosphere.x;
  float night=atmosphere.w;
  float clock=time*coastalMotion;
  float energy=coastalTone.w;
  float beat=coastalFront.w;
  float surge=vista.z;
  float hush=1.-smoothstep(.153,.303,h);
  float gather=occasion.x;
  vec3 focal=normalize(landmark-cameraPosition);
  float separation=length(d-focal);

  // The tint comes from the score. Different vertical scattering profiles
  // keep winter, dusk, dawn and a sky in eclipse distinct at every mix.
  vec3 horizon=horizonColor;
  vec3 dusk=midSky*(.67+.40*weather.y);
  vec3 top=zenith;
  if(world==0.){
    dusk=mix(dusk,vec3(.923,.179,.412),.51);
    horizon=mix(horizon,vec3(1.,.352,.301),.32);
  }else if(world==1.){
    dusk=mix(dusk,vec3(.852,.367,.593),.52);
    top=mix(zenith,vec3(.204,.15,.447),.56);
    horizon=mix(horizon,vec3(.978,.461,.349),.48);
  }else if(world==2.){
    dusk*=vec3(.76,.67,.67);
    horizon=mix(horizon,vec3(.99,.201,.052),.4);
  }else if(world==3.){
    horizon=mix(horizon,vec3(.087,.38,.636),.68);
    dusk=mix(dusk,vec3(.021,.056,.245),.66);
  }else if(world==4.){
    dusk=mix(dusk,vec3(.092,.04,.392),.57);
    horizon=mix(horizon,vec3(.955,.148,.64),.33);
  }else if(world==5.){
    dusk=mix(dusk,vec3(.032,.435,.657),.67);
    horizon=mix(horizon,vec3(.971,.48,.139),.49);
  }else{
    dusk=mix(dusk,vec3(.103,.061,.353),.77);
    horizon=mix(horizon,vec3(.113,.39,.69),.51);
  }
  float depth=.122+.044*weather.x+.013*vista.y-.043*night;
  vec3 c=mix(horizon,dusk,smoothstep(.0,depth,h));
  c=mix(c,top,smoothstep(.079,.247+.077*weather.y-.062*night,h));
  c=mix(c,top*.49,smoothstep(.227,.55,h));
  c+=mix(horizon,vec3(1.),.43)*((.266-.143*night)*exp(-h*31.)+.029*exp(-h*5.));
  c=mix(c,hue(c,tint),.54);
  if(world==1.||world==5.)c*=vec3(.961,.889,.874);

  // High cirrus is above the two lower, volumetric cloud layers.
  vec2 ground=(cameraPosition.xz+vec2(travel*(.2+.8*coastalMotion),0.))*.00053;
  vec2 shear=d.xz/max(.028,y+.052);
  vec2 p=shear*vec2(1.05,1.53)+ground+vec2(-clock*.018,.005*clock);
  p.y-=p.x*(.47+climate.y);
  p+=vec2(seed,.138*seed);
  p+=.82*vec2(noise2(p*.61),noise2(p*.41+4.19));
  vec2 curl=(d.xy-focal.xy)*(.69+1.37*separation);
  p+=gather*curl*vec2(1.48,-1.62);
  float shape=cirrus(p)+.094*gather-.062*occasion.y;
  float wave=noise2(p*.47+vec2(11.45,7.29));
  float horizonCloud=smoothstep(.017,.079,y);
  float humid=climate.x-.51+.29*(weather.x-.5);
  float opacity=smoothstep(.479,.695,shape+.041*wave+.19*humid)*horizonCloud*(.13+.87*hush);
  vec3 hot=mix(horizon,keyLight,.57);
  vec3 cold=mix(top,dusk,.44);
  vec3 cloud=mix(hot*.9,cold,smoothstep(.018,.218,h));
  float silver=exp(-abs(shape+.19*humid-.531)*31.);
  cloud+=hot*(.46+.76*glare)*(1.-smoothstep(.51,.68,shape));
  cloud+=glint*.14*wave;
  c=mix(c,cloud*(1.-.39*gather),(.73-.48*night)*opacity);
  c+=mix(hot,glint,.19)*silver*horizonCloud*(.069+.23*glare)*hush;
  vec2 low=d.xz/max(.016,y+.025)*vec2(.475,1.17)+ground*3.1-vec2(clock*.05,clock*.003);
  low+=seed*.547;
  float band=noise2(low)*.49+.32*noise2(low*2.7)+.19*noise2(low*6.37);
  float veil=smoothstep(.57,.74,band)*(1.-smoothstep(.011,.136,h))*smoothstep(-.007,.014,y);
  c=mix(c,horizon*.69+.25*hot,veil*(.62-.39*night));

  // Sample the music in world bearings. A change of camera aim reveals a
  // different part of a continuous ribbon rather than dragging the sky.
  float across=clamp(.5+(az-vista.x)*.91/max(.46,aspect),.0,.999);
  float qx=across*31.;
  int n=int(qx);
  float melody=mix(songLine[n],songLine[n+1],smoothstep(.0,1.,fract(qx)));
  float bandX=across*15.;
  int lane=int(bandX);
  float timbre=mix(coastalBands[lane],coastalBands[lane+1],fract(bandX));
  float voice=.68*melody+.32*melodic;
  float wind=clock*.127+seed;
  float fold=sin(5.*az+wind)+.47*sin(11.*az-wind*.69);
  float veilY=h-(world==3.?.147:.115)-.034*fold-.021*weather.x-(.049+.032*coastalScore.y)*intensity*voice;
  veilY+=.031*flight.x*cos(10.*az+clock*.87);
  float folds=noise2(vec2(az*13.4-wind*.46,h*2.7+seed));
  float thread=noise2(vec2(az*159.-h*77.+5.*folds+wind,6.52));
  float spine=veilY+.025*folds;
  float flare=.51+.19*lift*intensity+.24*anticipation*intensity+.16*barAccent+.35*flight.x;
  vec3 glow=mix(glint,surf,.61+.39*sin(az*8.+seed));
  vec3 ribbon=mix(glow,surf,.23+.21*voice);
  if(world==3.||flight.x>0.){
    float rays=.26+.53*folds+.27*thread;
    float aurora=exp(-abs(spine)*(spine>0.?12.:76.));
    aurora+=.57*exp(-abs(spine-.035*fold-.048)*44.);
    float amplitude=(world==3.?.56+.49*orbit.w:.0)+.49*flight.x;
    float crest=exp(-abs(spine)*204.)*.63+exp(-abs(spine)*56.)*.22;
    float filaments=smoothstep(.22,.91,thread+.27*folds)*smoothstep(-.009,.025,spine);
    vec3 silk=mix(vec3(.081,1.,.556),vec3(.484,.26,1.),smoothstep(-.02,.083,spine));
    silk=mix(silk,ribbon,.23+.28*flight.x);
    float lights=aurora*(rays+.43*filaments)+crest*(.21+.65*timbre);
    c+=silk*amplitude*flare*lights*smoothstep(.018,.087,h)*(.22+.78*hush);
  }
  if(world==6.||world==4.){
    // A cold ribbon of interstellar dust out past the reef.
    vec2 dust=vec2(az,h-.21*az)+.013*voice;
    float nebula=cirrus(dust*10.+seed+.003*clock);
    float grains=noise2(dust*272.);
    float rim=exp(-abs(spine+.091*cos(3.75*az-seed)+.035)*12.);
    vec3 gas=mix(vec3(.184,.78,1.),vec3(.944,.133,.62),smoothstep(.37,.59,nebula));
    float clump=smoothstep(.29,.83,nebula)*(.91+.76*grains);
    c+=gas*rim*clump*(world==6.?.93:.29)*(.64+.36*flare)*(.17+.83*hush);
  }else if(world!=3.){
    // Narrow, wind-sheared edges catch a little moving light even on
    // quiet music. The melody can colour a strand without lighting the HUD.
    float hair=exp(-abs(spine+.036*shape)*116.)+.6*exp(-abs(spine+.04*shape+.012)*103.);
    c+=mix(hot,ribbon,.28)*hair*(.027+.131*timbre+.052*surge)*folds*hush;
  }
  // Backlit cloud filaments follow sustained notes. The far edge catches
  // a broader glow when a different part comes forward. Leave the HUD quiet.
  float glide=coastalScore.y*(.42+.58*timbre);
  float sweep=spine+.036*fold+.041*glide-.054*coastalScore.w;
  float silkEdge=exp(-abs(sweep+.016*thread)*71.);
  float haloEdge=exp(-abs(sweep)*18.);
  c+=mix(glow,ribbon,.55)*(.28*glide+.24*coastalScore.w)*
      (.72*silkEdge+haloEdge*(.21+.53*folds))*hush*smoothstep(.017,.085,h);
  float skyward=smoothstep(.04,.31,h);
  c=mix(c,c*vec3(.57,.54,.88)+top*.23,flight.x*skyward);
  float stream=sin((12.+6.*climate.w)*az-2.46*h-.86*clock+6.9*voice);
  float spans=exp(-abs(spine-.035*stream-.037)*78.)+.61*exp(-abs(spine+.024+.038*stream)*136.);
  c+=mix(vec3(1.,.53,.168),surf,.5+.48*stream)*flight.x*spans*(.22+.28*timbre)*smoothstep(.025,.11,h)*hush;

  float size=orbit.x;
  vec3 right=normalize(vec3(-sunDirection.z,.0,sunDirection.x));
  vec3 up=cross(right,sunDirection);
  vec2 face=vec2(dot(d,right),dot(d,up))/size;
  float q=r/size;
  float ring=abs(q-1.);
  float aa=clamp(fwidth(q),.003,.094);
  float disc=1.-smoothstep(1.-aa,1.+aa,q);
  vec3 sunlight=keyLight;
  float strength=.24+.129*energy+.051*beat+.106*surge;
  if(world==3.||world==6.){
    // The polar moon sits through the vault and lights the far shore.
    sunlight=mix(vec3(.71,.96,1.),keyLight,.29);
    c+=sunlight*glare*strength*.48;
    c+=sunlight*(.26*exp(-q*1.07)+.127*exp(-ring*3.1));
    if(q<1.10){
      float z=sqrt(max(.0,1.-dot(face,face)));
      vec2 uv=face*2.7+vec2(.0,.29*z)+seed;
      float maria=cirrus(uv*1.92);
      float detail=craters(uv)*.8+craters(uv*2.67)*.57;
      float light=dot(vec3(face,z),normalize(vec3(.38,-.16,.41)));
      float facet=smoothstep(-.13,.53,light);
      vec3 surface=mix(vec3(.193,.191,.484),sunlight*.97+vec3(.183,.131,.094),facet);
      surface*=.72+.293*maria+.63*detail;
      surface+=sunlight*.17*(1.-z)+vec3(.16,.18,.23)*smoothstep(.41,.66,maria);
      c=mix(c,surface,disc);
    }
  }else if(world==4.){
    // No solar disc here. Neon reflected into the gas giant's haze.
    c+=mix(glint,horizonColor,.38)*glare*strength*(.63+.36*beat);
    c+=vec3(.337,.262,.826)*exp(-abs(y-.041)*31.)*.23;
  }else{
    c+=sunlight*glare*strength*(world==1.?.59:.84);
    c+=sunlight*(exp(-ring*2.79)*.243+.123*exp(-ring*5.1));
    float lens=exp(-abs(y-sunDirection.y)*192.)*glare;
    c+=lens*sunlight*(.22+beat*.16);
    float banding=smoothstep(.36,.8,band)*smoothstep(.0,.067,sunDirection.y+.035-y);
    vec3 star=mix(keyLight*1.18,vec3(1.13,1.08,.753),smoothstep(-.83,.77,face.y));
    c=mix(c,star*(1.-.19*veil-.13*banding),disc);
    c+=sunlight*(exp(-q*.88)*.32+.12*exp(-ring*4.))*(.86-.48*night);
    if(orbit.z>.5){
      vec3 second=normalize(sunDirection+size*(-atmosphere.y*1.73*right+up*1.04));
      float twin=length(d-second)/(.46*size);
      vec3 light=mix(surf,vec3(.991,1.,1.),.78);
      c+=light*(1.-smoothstep(.935,1.03,twin)+.43*exp(-twin*.66));
    }
    if(orbit.y>.5){
      float angle=atan(face.y,face.x+.00001);
      float ray1=noise2(vec2(sin(angle),cos(angle))*23.+.084*clock);
      float ray2=noise2(vec2(sin(angle),cos(angle))*81.+.153*clock);
      float rays=.49*ray1+.24*ray2+.27*thread;
      c+=vec3(1.,.51,.219)*exp(-ring*(4.8-3.1*rays))*(.71+.83*surge)*rays;
      c+=vec3(1.,.847,.32)*exp(-ring*23.)*(.48+.65*rays);
      vec2 offset=vec2(-.084+.173*tideProgress,.068);
      float occult=length(face-offset);
      vec3 shadow=top*.63+vec3(.068,.011,.04)*occult;
      shadow+=vec3(.89,.128,.077)*exp(-abs(occult-1.)*39.)*(.36+.79*rays);
      c=mix(c,shadow,1.-smoothstep(.975-aa,.975+aa,occult));
    }
  }
  c+=bloom*sunlight*(.033+.21*glare);
  float haloWave=abs(r-size-.014-.36*flight.z);
  c+=mix(sunlight,vec3(1.,.82,.31),.61)*flight.y*(.46*exp(-haloWave*91.)+.24*exp(-abs(haloWave-.037)*173.));
  c*=1.-.35*smoothstep(.183,.357,h);
  c*=1.-gather*(.117+.24*smoothstep(.03,.31,h));
  float radius=.063+occasion.z*(.58-.095*occasion.z);
  float edge=abs(separation-radius);
  float waveLight=.59*exp(-edge*132.)+.19*exp(-edge*24.);
  float halo=exp(-abs(separation-.089)*26.);
  c+=mix(glint,keyLight,.57)*(occasion.w*waveLight+occasion.y*halo*.43)*(.26+.74*hush);
  // A soft shoulder preserves the hue of bright clouds at a peak.
  vec3 excess=max(vec3(.0),c-.81);
  c=min(c,vec3(.81))+excess/(1.+5.26*excess);
  gl_FragColor=vec4(max(c,vec3(.0)),1.);
}
