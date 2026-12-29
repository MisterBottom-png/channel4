uniform sampler2D noiseMap;
uniform vec3 sunDirection;
uniform float time;
uniform float beat;
uniform float energy;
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
  vec3 d=normalize(ray);
  float y=d.y;
  float r=distance(d,sunDirection);
  float glare=exp(-r*4.85);
  float h=max(.0,y);
  vec3 zenith=mix(vec3(.025,.051,.23),vec3(.003,.012,.064),smoothstep(.2,.48,h));
  vec3 horizon=mix(vec3(.914,.24,.364),vec3(.34,.215,.64),night);
  vec3 c=mix(horizon,vec3(.178,.143,.48),smoothstep(.0,.187,h));
  c=mix(c,zenith,smoothstep(.056,.255,h));
  c+=vec3(.21,.19,.16)*exp(-h*31.)+vec3(.041,.024,.062)*exp(-h*5.);
  c=mix(c,vec3(.056,.136,.273)+.42*c,.7*night);
  c=mix(c,hue(c,tint),.77);
  // A pair of high, wind-sheared cloud layers intersected in world space.
  // Their angular extent and parallax vary with camera pitch and altitude.
  vec2 ground=(cameraPosition.xz+vec2(travel,0.))*.00093;
  vec2 shear=d.xz/max(.028,y+.052);
  vec2 p=shear*vec2(1.05,1.53)+ground+vec2(-time*.021,.004*time);
  p.y-=p.x*.58;
  float shape=cirrus(p);
  float wave=noise2(p*.47+vec2(11.45,7.29));
  float horizonCloud=smoothstep(.015,.083,y);
  float opacity=smoothstep(.55,.74,shape+.041*wave)*horizonCloud*(1.-smoothstep(.16,.47,y));
  vec3 hot=mix(vec3(1.,.345,.24),vec3(.4,.287,.74),night);
  vec3 cold=mix(vec3(.336,.12,.43),vec3(.102,.166,.419),night);
  vec3 cloud=mix(hot,cold,smoothstep(.024,.274,y));
  cloud+=hot*(.46+.76*glare)*(1.-smoothstep(.51,.68,shape));
  cloud+=vec3(.18,.024,.044)*wave;
  c=mix(c,cloud,.53*opacity);
  // Orange light on the undersides of thin, lower stratus streaks.
  vec2 low=d.xz/max(.016,y+.025)*vec2(.475,1.17)+ground*3.1-vec2(time*.061,time*.003);
  float band=noise2(low)*.49+.32*noise2(low*2.7)+.19*noise2(low*6.37);
  float veil=smoothstep(.57,.74,band)*(1.-smoothstep(.011,.136,h))*smoothstep(-.007,.014,y);
  c=mix(c,horizon*.69+.25*hot,veil*.62);
  vec3 sunlight=mix(vec3(1.,.443,.157),vec3(.51,.624,1.),night);
  c+=sunlight*glare*(.46+.15*intensity*energy+.088*beat);
  c+=sunlight*(exp(-abs(r-.094)*27.)*.41+.19*exp(-abs(r-.094)*45.));
  float lens=exp(-abs(y-sunDirection.y)*192.)*glare;
  c+=lens*sunlight*(.28+beat*.31);
  float orbit=exp(-abs(r-.096-.078*(1.-beat))*552.);
  c+=orbit*sunlight*.43*beat;
  float disc=1.-smoothstep(.088,.09,r);
  vec3 star=mix(vec3(1.21,.56,.136),vec3(1.19,1.12,.76),smoothstep(-.013,.129,y));
  star=mix(star,vec3(.72,.924,1.),.88*night);
  c=mix(c,star*(1.-.18*veil),disc);
  c+=sunlight*(exp(-r*9.39)*.63+.14*exp(-abs(r-.091)*28.))*(.82-.55*night);
  c+=bloom*sunlight*(.085+.28*glare);
  // Faint night aurora and a pair of occasional meteors.
  float veilY=h-.245+.027*sin(d.x*12.+time*.8);
  c+=surf*night*.135*exp(-abs(veilY)*21.)*noise2(vec2(35.*d.x-time*.35,5.*y));
  for(int i=0;i<2;i++){
    float index=float(i);
    float clock=time*.107+index*.47;
    float phase=fract(clock);
    vec2 spot=vec2(.93,.5)-phase*vec2(1.83,.56)+vec2(.0,.06)*sin(floor(clock)*1.78+index*14.);
    vec2 delta=d.xy-spot;
    delta.y-=.306*delta.x;
    float brightness=smoothstep(.1,.24,phase)*(1.-smoothstep(.48,.6,phase));
    float glow=exp(-abs(delta.y)*1520.)*exp(-abs(delta.x)*23.)*smoothstep(-.003,.0,delta.x);
    c+=vec3(.95,.74,1.)*brightness*glow*intensity;
  }
  c*=1.-.48*smoothstep(.192,.364,h);
  gl_FragColor=vec4(clamp(c,.0,1.),1.);
}
