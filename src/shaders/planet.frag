uniform vec4 climate;
uniform vec3 zenith;
uniform vec3 keyLight;
uniform vec3 midSky;
uniform vec3 horizonColor;
uniform sampler2D noiseMap;
uniform vec3 sunDirection;
uniform vec3 glint;
uniform vec4 atmosphere;
uniform vec4 vista;
varying vec3 vLocal;
varying vec3 vSurface;
varying vec3 vView;
float noise2(vec2 p){return texture2D(noiseMap,p/256.).r;}

void main() {
  vec3 v=normalize(vView);
  vec3 n=normalize(vSurface);
  vec3 right=normalize(vec3(v.z,.0,-v.x));
  vec3 up=cross(v,right);
  bool gas=atmosphere.x==4.;
  bool dawn=atmosphere.x==1.;
  // The planet rises opposite the city. The luminous day side faces
  // the towers there, or the real sun in the dawn and sunset skies.
  float side=gas?-atmosphere.y:atmosphere.y;
  vec3 sun=normalize(right*side*.91-up*.39+v*(gas?.18:dawn?-.92:-.39));
  float rim=1.-clamp(dot(n,v),.0,1.);
  float light=dot(n,sun);
  vec3 p=normalize(vLocal);
  // A seam-free domain for moving cloud belts, polar storms and craters.
  vec2 uv=vec2(2.4*p.x+1.6*p.z,p.y*5.9)+vec2(climate.z,.3*climate.z);
  float n1=noise2(uv);
  float n2=noise2(uv*vec2(2.48,2.1)+1.4*n1);
  float n3=noise2(5.41*uv+2.3*n2);
  float polar=uv.y+.32*n1+.097*n2+.029*n3;
  float bands=noise2(vec2(2.,polar*8.46));
  float cloud=.37*n1+.17*n2+.1*n3+.36*bands;
  vec3 dark=zenith*.81+.108*midSky;
  vec3 glow=mix(keyLight,glint,.33);
  vec3 day=mix(glint,keyLight,.21+.53*cloud);
  if(gas){
    float storm=noise2(uv*vec2(1.37,3.8)+2.36*n1+2.*n2);
    cloud=.39*cloud+.23*storm+.38*bands;
    day=mix(vec3(.27,.302,.916),vec3(1.,.51,.713),smoothstep(.19,.79,cloud));
    day=mix(day,vec3(1.,.84,.706),smoothstep(.72,.93,bands)*.66);
    glow=vec3(.85,.41,1.);
    dark+=vec3(.061,.026,.13);
  }else{
    cloud=.26*n1+.39*n2+.35*n3;
    day=mix(vec3(.773,.59,.757),vec3(1.,.921,.711),cloud);
    glow=mix(glow,day,.52);
  }
  float lit=smoothstep(-.037,.61,light+.045*(n3-.5));
  vec3 c=dark*(.69+.66*cloud);
  c+=mix(midSky,glint,.44)*(.22*cloud+.04)*smoothstep(-.45,.54,light);
  c+=day*lit*(.35+.44*cloud+.29*light);
  c+=glow*(.17+.77*max(light,-.15))*pow(rim,2.3);
  c+=vec3(.42,.55,.97)*pow(rim,12.)*(.44+.48*light+.07*vista.z);
  // A little real atmospheric extinction keeps the limb in the sky.
  float haze=.61*exp(-max(.0,-v.y)*19.)+(dawn?.35:.039);
  c=mix(c,mix(midSky,horizonColor,.66),haze);
  gl_FragColor=vec4(c,1.);
}
