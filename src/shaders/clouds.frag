uniform highp sampler3D density;
uniform vec3 sunDirection;
uniform vec3 keyLight;
uniform vec3 midSky;
uniform vec3 horizonColor;
uniform vec3 glint;
uniform vec3 zenith;
uniform float time;
uniform float skyDetail;
uniform float travel;
uniform vec4 atmosphere;
uniform vec4 climate;
uniform vec4 vista;
uniform vec4 coastalTone;
uniform float coastalMotion;
varying vec3 ray;

void main(){
  vec3 d=normalize(ray);
  float night=atmosphere.w;
  float cover=atmosphere.z;
  float dist=length(d-sunDirection);
  float forward=exp(-dist*5.2);
  float seed=climate.z;
  float clock=time*coastalMotion;
  float amount=coastalMotion*.84+.16;
  float x=travel*amount;
  vec3 sun=normalize(sunDirection+vec3(.0,.47,.0));
  vec3 warm=mix(keyLight,vec3(1.,.844,.69),.38);
  vec3 silver=mix(warm,mix(glint,vec3(.64,.94,1.),.49),night);
  float contrast=.91+.115*vista.w+.105*coastalTone.w+.17*vista.z;
  vec3 bright=mix(silver,horizonColor,.34)+silver*(.28+forward*.58);
  vec3 shade=mix(zenith,midSky,.31)+glint*.039;
  vec4 sum=vec4(0.);
  #ifdef MIST
    // Broken veils between the mountains and the landmark.
    if(d.y<-.073||d.y>.153)discard;
    int steps=skyDetail<.76?2:4;
    float start=559.,stepLength=248./float(steps);
    float top=43.;
    vec3 scale=vec3(.0017,.011,.0027);
    vec3 drift=vec3(x*.92+clock*3.1,-.28*clock,clock*.97);
    float threshold=.553-.104*cover;
    shade=mix(midSky,horizonColor,.73)*(.96-.22*night);
    bright=mix(bright,shade,.37);
  #else
    // A taller bank beyond the skyline. Different skies favour high
    // anvils, thin streaks or billowing, back-lit banks.
    if(d.y<-.044||d.y>.309)discard;
    int steps=skyDetail<.76?4:skyDetail<.96?6:8;
    float start=1615.,stepLength=712./float(steps);
    float top=138.+103.*cover;
    vec3 scale=vec3(.00089,.0041-.0023*cover,.0013);
    vec3 drift=vec3(x*.71+clock*(3.7+5.*climate.y),-.77*clock,clock*1.63);
    float threshold=.553-.143*cover;
    if(atmosphere.x==2.)shade*=.60;
  #endif
  vec3 q=(cameraPosition+d*(start+.5*stepLength)+drift)*scale+vec3(.67,.16,.29)*seed;
  vec3 delta=d*stepLength*scale;
  vec3 up=sun*vec3(.034,.068,.035);
  float y=cameraPosition.y+d.y*(start+.5*stepLength);
  for(int i=0;i<steps;i++){
    float alt=(y-top)/top;
    float coarse=texture(density,q).r;
    float body=coarse-threshold-alt*alt*.31;
    if(body>-.04){
      float detail=texture(density,q*3.73+vec3(.0,-clock*.012,.47)).r;
      float matter=body+.215*(detail-.5);
      float extinction=smoothstep(-.024,.24,matter);
      float shadow=texture(density,q+up).r;
      float face=clamp(.53+2.6*(coarse-shadow)+.36*alt+.22*(detail-.5),.0,1.);
      float rim=exp(-max(.0,matter)*15.);
      vec3 color=mix(shade,bright,face*.79+rim*.22);
      color+=silver*(.145+.46*forward)*rim;
      color*=contrast*(.79+.27*detail);
      float a=extinction*(1.-sum.a)*(.57+.41*(1.-skyDetail));
      sum+=vec4(color,1.)*a;
    }
    if(sum.a>.956)break;
    q+=delta;
    y+=stepLength*d.y;
  }
  float alpha=sum.a;
  #ifdef MIST
    alpha*=.34*(1.-smoothstep(.067,.144,d.y));
  #else
    alpha*=(.73+.19*cover)*(1.-smoothstep(.182,.307,d.y))*smoothstep(-.033,.035,d.y);
    alpha*=1.-.87*forward;
  #endif
  gl_FragColor=vec4(sum.rgb/max(sum.a,.0001),alpha);
}
