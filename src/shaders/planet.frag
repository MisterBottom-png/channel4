uniform sampler2D noiseMap;
uniform vec3 sunDirection;
uniform vec3 surf;
uniform vec3 glint;
uniform float time;
uniform float night;
uniform float beat;
varying vec3 vLocal;
varying vec3 vSurface;
varying vec3 vView;
float noise2(vec2 p){return texture2D(noiseMap,p/256.).r;}
void main() {
  vec3 v=normalize(vView);
  vec3 n=normalize(vSurface);
  vec3 sun=normalize(vec3(.78,-.44,-.68));
  float rim=1.-clamp(dot(n,v),.0,1.);
  float light=dot(n,sun);
  vec3 p=normalize(vLocal);
  vec2 uv=vec2(atan(p.z,p.x)*2.1+time*.033,p.y*5.7);
  float n1=noise2(uv);
  float n2=noise2(uv*vec2(2.48,2.1)+1.4*n1);
  float n3=noise2(5.41*uv+2.3*n2);
  float bands=noise2(vec2(2.,uv.y*8.+1.68*n1+.56*n2));
  float cloud=.37*n1+.17*n2+.1*n3+.36*bands;
  vec3 dark=mix(vec3(.079,.047,.236),vec3(.015,.042,.148),night);
  vec3 atmosphere=mix(vec3(.962,.464,.466),surf,night*.78);
  vec3 bright=mix(glint,vec3(1.,.83,.564),.21+.53*cloud);
  #ifdef MOON
    cloud=.24*n1+.53*n2+.23*n3;
    atmosphere=mix(vec3(.72,.58,.89),vec3(.61,.72,1.),night);
    bright=vec3(.94,.73,.886);
  #endif
  vec3 c=dark*(.491+.997*cloud)+vec3(.08,.063,.17)*smoothstep(-.22,.28,light);
  float terminator=smoothstep(.015,.59,light+.029*(n3-.5));
  c+=mix(glint,surf,.23)*(.173*cloud+.017)*smoothstep(-.5,.57,light);
  c+=bright*terminator*(.42+.37*cloud+.51*light);
  c+=atmosphere*(.104+.86*max(light,-.083))*pow(rim,2.7);
  c+=vec3(.36,.44,.74)*pow(rim,12.)*(.44+.5*light+.11*beat);
  c=mix(c,mix(vec3(.302,.122,.434),vec3(.06,.099,.32),night),.096);
  gl_FragColor=vec4(c,1.);
}
