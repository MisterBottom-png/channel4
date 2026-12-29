uniform float beat;
uniform float energy;
uniform float time;
uniform float night;
uniform float intensity;
uniform vec3 glint;
uniform vec3 surf;
uniform vec3 sunDirection;
uniform sampler2D noiseMap;
varying float kind;
varying vec3 vNormal;
varying vec3 vStone;
varying vec3 vWorld;
float noise2(vec2 p){return texture2D(noiseMap,p/256.).r;}
void main(){
  float h=vWorld.y;
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 ray=vWorld-cameraPosition;
  float dist=length(ray);
  float nearSun=pow(max(.0,dot(normalize(ray),sunDirection)),8.);
  float light=dot(n,normalize(vec3(.86,.43,.089)));
  float reflection=max(.0,dot(n,vec3(-.2,-.8,.22)));
  float up=max(.0,n.y);
  float shadow=kind<7.5?penumbra(vWorld,.00189):.0;
  float rim=1.-clamp(dot(n,-normalize(ray)),.0,1.);
  vec2 folded=vec2(vStone.x*.86+vStone.z*.672,vStone.y);
  vec2 cliff=folded*vec2(4.5,.51);
  float fracture=noise2(cliff-.41*cliff.yy);
  float geology=noise2(vec2(.73,6.52)*folded+fracture*.34);
  float grain=noise2(folded*13.47+fracture*1.45);
  float striation=.55*fracture+.32*geology+.13*grain;
  vec3 basalt=mix(vec3(.038,.037,.119),vec3(.183,.113,.291),.38+.27*light+.38*striation+.12*up);
  float lit=smoothstep(-.15,.84,light+(striation-.6)*.61);
  vec3 sunshine=mix(vec3(1.,.361,.215),vec3(.38,.57,.97),night);
  basalt+=sunshine*(.26+.52*striation)*lit*(.56+.44*nearSun)*(1.-shadow*.69);
  basalt+=.07*reflection*surf+.18*glint*up*striation;
  basalt+=sunshine*pow(rim,2.)*(.041+.42*lit)*(.67+.34*nearSun);
  basalt*=.79+.41*striation;
  basalt=mix(basalt,basalt*vec3(.41,.52,.71)+vec3(.019,.018,.053),shadow*.82);
  vec3 c=basalt;
  // Metallic structures and spore-trees grow on the sheltered cliff shelves.
  if(kind>3.5&&kind<4.5) c=basalt*.83+vec3(.097,.075,.132)*(.43+up);
  if(kind>4.5&&kind<5.5) {
    vec3 canopy=mix(vec3(.103,.058,.205),mix(glint,surf,.54),.13+.16*geology);
    c=mix(canopy,glint*.76,.38*lit)+sunshine*up*.16;
  }
  if(kind>5.5&&kind<6.5) {
    float intensity=.42+.34*lit+.35*striation;
    c=vec3(.085,.087,.211)+mix(surf,glint,.24)*intensity*(.67+.33*energy+.26*beat);
  }
  if(kind>7.5&&kind<8.5)c+=vec3(.113,.041,.086);
  vec3 far=mix(vec3(.742,.314,.56),vec3(.209,.249,.564),night);
  far+=sunshine*nearSun*.191;
  float haze=.71*(1.-exp(-dist*.00354));
  float mist=(.16+.42*smoothstep(83.,352.,dist))*exp(-max(.0,h)*.159);
  if(kind>7.5) {
    // At distance broad shapes and the light on the ridges replace fine grain.
    c=vec3(.136,.071,.286)+.346*lit*sunshine+sunshine*.125*nearSun;
    c+=sunshine*.18*pow(rim,2.)*max(.0,n.x);
    c*=.81+.22*up+.073*grain;
    haze=.7*smoothstep(100.,360.,dist)+.07;
    mist=(.33+.36*nearSun)*exp(-max(.0,h)*.13);
  }
  c=mix(c,far,clamp(haze+mist,.0,.887));
  c+=mix(glint,sunshine,.62)*(.068+nearSun*.11)*smoothstep(180.,387.,dist);
  c+=surf*.095*(1.-smoothstep(.15,.43,abs(h)));
  if(kind>.5&&kind<3.5){
    vec3 lamp=kind>1.5?kind>2.5?vec3(1.,.336,.118):surf+.28:vec3(1.,.762,.399);
    float blink=kind>2.5?.6+.57*pow(.5+.5*cos(time*5.79+vStone.y),6.):.93+.26*beat;
    c=mix(c,lamp*blink,.89-.38*haze);
  }
  gl_FragColor=vec4(c,1.);
}
