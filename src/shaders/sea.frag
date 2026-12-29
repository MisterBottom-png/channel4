uniform vec3 horizonColor;
uniform vec3 keyLight;
uniform float wind;
uniform sampler2D noiseMap;
uniform sampler2D reflection;
uniform sampler2D refraction;
uniform vec2 screen;
uniform float riderHeight;
uniform float boost;
uniform float horizon;
uniform float frequencies[16];
uniform vec3 deep;
uniform vec3 surf;
uniform vec3 glint;
uniform vec3 sunDirection;
uniform float travel;
uniform float time;
uniform vec4 occasion;
uniform vec4 ramp;
uniform vec4 flight;
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform float coastalPhrase;
uniform vec3 landmark;
uniform float night;
uniform float beat;
uniform float energy;
uniform float treble;
uniform float intensity;
varying vec3 vSurface;
varying vec4 vMirror;
varying vec3 vNormal;
varying float vBreaking;
varying float vHeight;
varying float vRoll;
varying vec2 vLip;
varying float vImpact;

float wave(vec2 p){return texture2D(noiseMap,p/256.).r;}
void main() {
  vec3 eye=normalize(cameraPosition-vSurface);
  vec2 world=vSurface.xz+vec2(travel,0.);
  float distanceToSea=-vSurface.z;
  vec4 shore=shoreAt(vSurface.xz);
  // Discard the interior of solids. This still leaves the entire archway,
  // inlets and channels between rock stacks open to the swell.
  if(shore.x<-.39)discard;
  float swell=vBreaking;
  float farSea=smoothstep(80.,547.,distanceToSea);
  vec2 p=world*vec2(.88,2.4)+vec2(-.61,.62)*time;
  float n1=wave(p);
  float n2=wave(2.42*p+vec2(.43*time,-1.7*n1));
  float n3=wave(6.45*p+n2*1.41-.56*time);
  float glitter=.59*n1+.27*n2+.14*n3;
  // Beyond the dense part of the grid, resolve the little ripples directly
  // per fragment so widely spaced vertices never stretch the sun glint.
  float fadeSwells=1.-smoothstep(8.,51.,distanceToSea);
  vec2 tiny=world*vec2(.65,1.51);
  float caustic=.48*sin(dot(tiny,vec2(.29,1.83))+.83*time+n1*1.41)
          +.31*sin(dot(tiny,vec2(-1.177,2.25))+.67*time)
          +.21*sin(dot(tiny,vec2(1.71,4.27))-.84*time);
  vec3 normal=vNormal;
  float glitterFall=1.-smoothstep(88.,326.,distanceToSea);
  normal.x+=((n1-.5)*.069+.033*caustic)*glitterFall;
  normal.z+=((n2-.5)*.20+.075*caustic)*glitterFall;
  vec3 N=normalize(normal+vec3(n1-.5,0.,n2-.5)*(.082+.214*swell)*fadeSwells);
  float facing=clamp(dot(N,eye),.0,1.);
  float fresnel=.14+.86*pow(1.-facing,3.);
  vec3 reflectionRay=reflect(-eye,N);
  float sunRay=max(.0,dot(reflectionRay,sunDirection));
  float sunZone=pow(max(.0,dot(normalize(-eye.xz),normalize(sunDirection.xz))),18.);
  float shimmer=pow(sunRay,211.)*.57+pow(sunRay,713.);
  shimmer*=.58+.42*step(.17,caustic)+.16*treble;
  vec2 reflected=vMirror.xy/max(.01,vMirror.w)*.5+.5;
  float ripple=(.71+.29*glitter)*(1.-.94*farSea);
  vec2 shift=vec2(.027*N.x+.009*(n3-.5),.091*N.z+.024*(n1-.5)+.011*(n3-.5));
  shift.y+=.018*caustic*glitterFall;
  vec2 uv=clamp(reflected+shift*ripple,vec2(.003,.0),vec2(.996,.994));
  vec3 mirror=texture2D(reflection,uv).rgb;
  vec3 body=mix(deep*1.19,mix(vec3(.187,.136,.401),deep,.37),.29+.48*glitter);
  body+=mix(glint,surf,.22+.71*swell)*(.067+.21*glitter)*(.62+.42*energy);
  vec3 sea=mix(body,mirror,.22+.476*fresnel);
  vec3 sunlight=keyLight;
  float scattering=pow(max(.0,1.-facing),3.)*glitter;
  sea+=sunlight*sunZone*(.067+.36*glitter)*(.88+.21*beat)*scattering;
  sea+=sunlight*shimmer*(.41+.72*n3);
  sea+=sunlight*sunZone*.57*pow(glitter,5.);
  float crest=smoothstep(.17,.62,vHeight)*glitter;
  sea+=mix(glint,surf,.27)*crest*.42;
  sea+=mix(surf,glint,.43)*smoothstep(.56,.8,glitter)*(.123+.22*treble);
  sea=mix(sea,horizonColor*.86,.87*farSea);
  float gap=smoothstep(13.,118.,distanceToSea);
  // A veil of salt spray softens the transition from ocean to the distant shelf.
  vec3 haze=horizonColor*.85+.18*sunZone*sunlight;
  float seaMist=bank(noiseMap,world,vSurface.y,time*intensity);
  sea=mix(sea,haze,.17*smoothstep(37.,228.,distanceToSea)+.91*seaMist);
  sea+=pow(sunZone,3.8)*(.15+.34*max(0.,caustic))*sunlight*gap;
  sea*=mix(.96,1.02,glitter);
  // Backlit spray and refraction on the same long ridges the player rides.
  float roller=smoothstep(.51,1.,vLip.x);
  float cap=smoothstep(.81,.985,vLip.x);
  float disk=smoothstep(-1.,2.,distanceToSea)*(1.-smoothstep(27.,146.,distanceToSea));
  float edge=pow(1.-clamp(facing,.0,1.),2.);
  float sideLight=smoothstep(-.4,.51,vLip.y);
  vec3 lipColor=mix(surf,mix(glint,sunlight,.51),.18+.41*sideLight+.31*sunZone);
  vec3 shade=mix(deep*1.35,vec3(.122,.061,.274),.47);
  vec3 reflectedSwell=mix(shade,sea,.57+.31*sideLight);
  reflectedSwell+=lipColor*(.127+.22*glitter)*roller;
  reflectedSwell+=surf*(.065+.18*glitter)*roller*edge;
  float foamNoise=wave(vec2(world.x*3.1+time*.27,world.y*4.8-time*.34)+vec2(n1,n2)*2.71);
  float foamLace=wave(vec2(world.x*7.7,world.y*9.3)+n2*3.13-vec2(time*.31,time*1.72));
  float whitecap=smoothstep(.39,.91,foamNoise*.51+glitter*.42+min(.64,vHeight)*.15+.12);
  whitecap*=.27+.68*smoothstep(.22,.74,foamLace+.27*n2);
  // Long shallow ridges collect strands of aerated foam on the lee side.
  float lipWash=cap*whitecap*step(.19,distanceToSea);
  reflectedSwell+=mix(lipColor,vec3(1.,.94,1.),.43)*cap*whitecap*(.43+.22*beat+.25*treble);
  reflectedSwell*=.76+.18*roller+.21*sideLight+.23*edge;
  float shadow=penumbra(vSurface,.00091);
  reflectedSwell+=vec3(.27,.29,.34)*pow(whitecap,3.)*cap*disk;
  reflectedSwell+=sunlight*sunZone*pow(max(.0,dot(N,normalize(eye+sunDirection))),28.)*.56;
  reflectedSwell+=vec3(.09,.127,.148)*lipWash;
  reflectedSwell=reflectedSwell/(1.+.21*max(vec3(0.),reflectedSwell-.88));
  sea=mix(sea,reflectedSwell,disk);
  sea=mix(sea,sea*.46+deep*.27,disk*shadow*.76);
  sea=mix(sea,horizonColor*.82,.46*smoothstep(61.,209.,distanceToSea));
  if(shore.x<7.2){
    float rock=max(.0,shore.x);
    float size=1.+smoothstep(46.,189.,distanceToSea);
    float breaker=rock/size;
    float wavelet=wave(world*vec2(4.2,6.3)+n2*1.72-time*shore.yz*2.43);
    float froth=wavelet*.39+glitter*.42+foamNoise*.19;
    float pulse=sin(3.21*rock-4.25*time+2.13*froth);
    float reach=.37+1.33*vImpact+.32*beat;
    float wash=1.-smoothstep(.0,reach+froth,breaker);
    float brim=1.-smoothstep(.08,.54+reach*.17,breaker);
    float backwash=pow(max(.0,.48+.51*pulse),3.)*exp(-breaker*.64);
    float bubbles=smoothstep(.22,.71,froth+.1*vImpact);
    float foam=clamp(.57*brim+wash*bubbles+.77*backwash*(.19+.89*bubbles),.0,.95);
    vec3 white=mix(vec3(.69,.893,1.),vec3(1.,.87,.825),sunZone);
    white=mix(white,mix(surf,glint,.33),.24*night);
    float interior=mix(.89,.64,shadow)*(1.-smoothstep(.0,4.2,breaker));
    sea=mix(sea,sea*.61+deep*.26,interior);
    sea+=surf*wash*(.071+.18*wavelet);
    sea=mix(sea,white*(.72+.48*froth+.12*lift),foam*(1.-.53*farSea));
  }
  // The crest is a shallow sheet catching the sky behind the board. The
  // shoulder rolls down toward us and becomes a translucent wall of water.
  float z=vSurface.z;
  float reach=smoothstep(-3.,.0,z);
  if(reach>0.){
    float depth=max(.0,z);
    float absorb=exp(-.39*depth);
    float slopeLight=smoothstep(-.73,.63,-vNormal.x);
    float curl=vRoll*(.52+.48*cap);
    float sheet=sin(.91*world.x-2.19*time+z*.87);
    vec2 lap=vec2(world.x*.69-time*1.28,z*3.59-time*2.83);
    lap+=vec2(.37*sheet,.36*curl+.45*sheet);
    lap.y+=(n1-.5)*1.44+.36*caustic;
    float ripple0=wave(lap);
    float ripple1=wave(lap*2.35+vec2(.4*time,1.56*ripple0));
    float ripple2=wave(lap*5.79+vec2(-.21*time,1.77*ripple1));
    float ripples=.48*ripple0+.35*ripple1+.17*ripple2;
    float light=glitter*.45+.36*ripples+.13*caustic;
    // On the steep face, low grazing rays pick up the horizon rather than the
    // zenith. Sample the same moving reflection as the surrounding swell.
    float angle=gl_FragCoord.x/screen.x;
    vec2 at=vec2(angle+.052*N.x+.061*(n1-.5)+.013*caustic,
        1.-horizon+.063+.29*(ripples-.5)+.04*caustic+.041*N.x+.016*depth);
    vec3 gleam=texture2D(reflection,clamp(at,vec2(.0),vec2(1.))).rgb;
    float ray=clamp(.24+.27*slopeLight+.44*sunZone,.0,.93);
    vec3 cyan=mix(surf,vec3(.113,.693,.934),.24);
    vec3 top=mix(cyan,glint,.19+.48*ray);
    vec3 base=mix(deep,vec3(.049,.041,.164),.29);
    vec3 water=base*(.71+.61*absorb)+cyan*(.081+.23*absorb)*(.23+.73*light);
    water+=top*pow(n1,3.)*absorb*.23;
    water+=mix(glint,sunlight,.57)*sunZone*(.093+.15*light)*absorb;
    float bright=smoothstep(.35,.76,ripples+.11*caustic);
    float fractal=wave(vec2(.84*world.x+time*.37,2.1*z-time*1.21)+vec2(n2,n1)*.92);
    float focus=1.-smoothstep(.0,.051,abs(fractal+.13*caustic-.52));
    water+=cyan*focus*(.054+.11*light)*(.21+.74*absorb)*bright;
    water=mix(water,.87*gleam+.21*sea,(.084+.44*absorb+.078*fresnel)*(.63+.65*bright));
    water+=mix(gleam,glint,.33)*bright*absorb*.21;
    float glaze=(1.-smoothstep(.0,.063,abs(ripple0+.18*ripple1-.78)))*ripple1;
    water+=mix(top,sunlight,sunZone*.69)*glaze*(.11+.22*n1)*(.37+.85*absorb);
    float edgeLight=exp(-depth*.68);
    water+=top*edgeLight*pow(glitter,2.)*.52;
    water+=.104*beat*surf*edgeLight;
    water+=sunlight*sunZone*pow(smoothstep(.43,.88,ripples),2.)*absorb*.44;
    // Capillary streamers stretch with surface velocity. World space
    // provides near-field flow even at very high BPM on long swells.
    float floss=wave(vec2(world.x*.245-time*.67,z*18.7+1.16*ripple0));
    water+=top*wind*smoothstep(.76,.958,floss)*(.12+.26*n3)*(.5+absorb);
    // Broad ribbons of bioluminescence travel under the cap. The swell
    // remains legible over a bass hit. Upper partials break the light into foam.
    float vein=depth+.33*sheet+.55*sin(.28*world.x-time*1.41+coastalPhrase)+.33*fractal;
    float bassFlow=coastalTone.x+.37*coastalFront.x;
    float arc=abs(vein-(1.26+1.11*bassFlow));
    float glow=exp(-arc*1.07)*(.29+.43*ripple0+.35*light);
    float threads=exp(-abs(fract(.71*vein+light*.37)-.5)*22.)*glow;
    vec3 current=mix(cyan,glint,.45+.37*coastalPhrase);
    water+=current*(glow*.21+threads*.43)*(.23+.88*bassFlow)*intensity;
    float race=exp(-abs(vein-.19-2.85*(1.-coastalFront.x))*.8);
    water+=cyan*race*coastalFront.x*(.08+.21*bright)*intensity;
    water*=.83+.28*light;
    // Gentle refraction displaces the lanternfish and the columns of bubbles.
    vec2 bend=(vec2(n2,n1)-.5)*.0032+vec2(.0008,.0018)*caustic;
    vec3 life=texture2D(refraction,gl_FragCoord.xy/screen+bend).rgb;
    water+=life*(.56+.21*absorb)*smoothstep(.28,1.48,depth);
    sea=mix(sea,water,reach);
    float spray=wave(world*vec2(12.,17.)+vec2(-time,time*3.1));
    // Falling streaks from the aerated cap disperse into bubbles.
    vec2 streak=vec2(world.x*1.9-time*3.31-z*.73,z*1.54-time*2.72);
    float lace=wave(streak+.72*vec2(sheet,n2));
    float foamBody=wave(streak*vec2(1.84,2.65)+vec2(.71*lace,ripples));
    float strands=1.-smoothstep(.0,.076,abs(lace+.18*foamBody-.68));
    float aeration=smoothstep(.34,.86,.54*lace+.18*n3+.28*foamBody);
    float spill=exp(-abs(z)*(.47+.75*n1))*cap*(.27+.94*curl)*(.54+.3*beat+.34*treble);
    sea+=mix(top,vec3(.81,.89,1.),.65)*spill*(.31*aeration+.32*strands+.18*spray);
    float trail=exp(-abs(z)*(2.35-1.23*n1-.43*curl));
    float foam=smoothstep(.42,.89,spray)*trail*(.3+.7*n3);
    vec3 tip=mix(mix(cyan,glint,.36*slopeLight),sunlight,sunZone*.51);
    float band=frequencies[int(mod(floor(world.x*.61),16.))];
    sea+=tip*trail*(.32+.091*beat+.17*band+.28*n2);
    sea+=vec3(.79,.85,.94)*foam*(.92+.43*treble);
    float rim=1.-smoothstep(.034,.15+.17*spray,abs(z));
    sea=mix(sea,mix(vec3(.87,.968,1.),vec3(1.,.945,.84),sunZone),rim*.96);
    // Gold lives on the actual upslope only. The live crest's current
    // position is shared with the marker, even when the ride speeds up.
    if(ramp.z>.0){
      float a=vSurface.x-ramp.x;
      float section=smoothstep(-ramp.y-1.,-ramp.y*.68,a)*(1.-smoothstep(-.23,1.78+1.28*depth,a+depth*.41*(.5+n2)));
      float beacon=exp(-abs(a)*.56);
      float veinLight=exp(-abs(z)*.86);
      float fleck=smoothstep(.54,.84,foamBody*.46+ripples*.54+.24*strands);
      float stripe=section*ramp.z*mix(.68,1.,ramp.w);
      vec3 amber=mix(vec3(1.,.386,.047),vec3(1.,.854,.233),fleck*.55+.41*beacon);
      sea=mix(sea,amber,clamp(stripe*(.82*veinLight+.45*absorb*fleck+.22*beacon),.0,.95));
      sea+=vec3(.99,.74,.34)*stripe*(.47*rim+.41*fleck*veinLight+.18*beacon*absorb);
    }
    float deck=exp(-riderHeight*.77-abs(vSurface.x)*1.12-abs(z)*2.1);
    sea*=1.-deck*.48;
    sea+=deck*glint*(.27+.54*boost);
  }
  // A crest eruption and the separate ring of whitewater on a clean
  // return propagate along the water surface instead of a screen overlay.
  if(flight.y>.001||flight.w<1.38){
    float age=flight.w<1.38?flight.w:flight.z;
    float power=flight.w<1.38?1.-smoothstep(.12,1.38,age):flight.y;
    float radius=length(vec2(vSurface.x+age*18.,vSurface.z))-.77-29.*age;
    float rim=exp(-abs(radius+.46*n1)*.92)+.24*exp(-abs(radius+2.6)*1.72);
    vec3 fire=mix(vec3(1.,.697,.147),surf,step(flight.w,1.38));
    sea+=fire*power*(.53+.68*whitecap+.27*n2)*rim;
  }
  float offshore=smoothstep(.0,24.,distanceToSea);
  sea*=1.-.19*occasion.x*offshore;
  if(occasion.w>.0){
    // Expanding light is projected onto the actual waves. Never displace
    // the collision curve, even for the strongest musical event.
    float ring=abs(length(vSurface.xz-landmark.xz)-occasion.z*83.-3.2);
    float lightRing=exp(-ring*.35)*(.44+.56*n1)+.57*exp(-abs(ring-4.1)*.86);
    sea+=mix(surf,keyLight,.46)*lightRing*occasion.w*offshore*.82;
  }
  gl_FragColor=vec4(sea,1.);
}
