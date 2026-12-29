uniform highp sampler3D density;
uniform vec4 atmosphere;
uniform vec3 zenith;
uniform vec4 vista;
uniform vec4 coastalTone;
uniform float coastalMotion;
uniform vec4 coastalFront;
uniform float time;
varying vec3 vLocal;
varying vec3 vEye;

void main(){
  vec3 d=normalize(vLocal-vEye);
  float side=atmosphere.y;
  float t=time*coastalMotion;
  float fire=.22+.51*coastalTone.x+.19*coastalTone.w+.57*vista.z;
  float ash=114.+33.*vista.w+26.*fire;
  float distanceToAxis=-dot(d.xz,vLocal.xz)/dot(d.xz,d.xz);
  vec3 p=vLocal+d*max(.0,distanceToAxis-122.);
  vec4 accum=vec4(0.);
  for(int i=0;i<16;i++){
    float h=max(.0,p.y)/ash;
    float flare=18.+32.*h+23.*h*h;
    vec2 shift=vec2(-side*(h*h*89.+h*9.*cos(1.63*h-t*.67)),.0);
    float dist=length(p.xz-shift)/flare;
    vec3 sampleAt=(p-vec3(shift.x,.0,.0))*.00382-vec3(-t*side*.029,t*.093,.0);
    float n=texture(density,sampleAt).r;
    float f=texture(density,sampleAt*3.89-vec3(.0,t*.176,.0)).r;
    float amount=1.-dist+.89*(n-.5)+.73*(f-.5);
    float mask=smoothstep(-8.,11.,p.y)*(1.-smoothstep(.36,1.,h));
    float a=smoothstep(-.23,.73,amount)*mask*.61;
    float heat=exp(-5.4*h)*(fire+.44*coastalFront.w);
    float firelight=heat*smoothstep(-.28,.73,amount+.53*f);
    vec3 color=mix(zenith*.46,vec3(.346,.073,.102),.58*n+.42*f);
    color+=vec3(1.,.391,.099)*firelight*(1.9+.43*f);
    color+=vec3(.8,.106,.019)*max(.0,f+.64*n-.83)*(.23+.91*fire);
    color+=vec3(.71,.254,.123)*max(.0,side*(p.x-shift.x)/flare)*f*.63;
    accum+=vec4(color,1.)*a*(1.-accum.a);
    p+=d*14.;
  }
  gl_FragColor=vec4(accum.rgb/max(.001,accum.a),accum.a*.99);
}
