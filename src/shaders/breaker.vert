attribute vec4 throwData;
attribute vec4 current;
uniform float time;
uniform float travel;
uniform float energy;
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform float intensity;
uniform float night;
uniform vec2 screen;
uniform vec3 sunDirection;
varying vec3 vColor;
varying float vOpacity;
varying float vMist;
void main(){
  vec2 mapping=coastProjection(-position.z);
  float x=(position.x-routeFrame.x-mapping.y)*mapping.x+mapping.y;
  vec2 p=vec2(x,position.z);
  // Coarse culling before evaluating each ballistic path.
  vec4 origin=projectionMatrix*viewMatrix*vec4(x,.9,p.y,1.);
  if(abs(origin.x)>origin.w+6.||origin.w<0.){
    gl_Position=vec4(3.,3.,3.,1.);
    gl_PointSize=1.;
    return;
  }
  float depth=-p.y;
  float far=smoothstep(35.,206.,depth);
  float nightLight=1.-.42*night;
  vec2 seaDir=current.xy;
  float exposure=current.z;
  float mist=current.w;
  float life=.6+.48*throwData.y+.25*mist;
  float age=fract(time/life+throwData.x);
  float elapsed=life*age;
  float start=time-elapsed;
  vec2 anchor=p+vec2(travel,0.);
  float power=surge(anchor,seaDir,start);
  float accent=mix(coastalFront.x,coastalFront.y,smoothstep(21.,96.,depth));
  float gust=clamp(.05+.12*energy+.13*coastalTone.x+.9*power+.17*accent,.0,1.2);
  float force=(.24+.84*exposure)*gust*(.61+.39*intensity);
  float scale=1.+.77*far;
  // Droplets fly outward rather than burrowing into the cliff.
  vec2 tangent=vec2(-seaDir.y,seaDir.x);
  float side=throwData.z*2.-1.;
  vec2 velocity=seaDir*(.53+throwData.w*2.7)+tangent*side*(1.9+.68*power);
  vec2 shift=velocity*(.41+force)*elapsed;
  shift+=vec2(.31,.08)*elapsed*elapsed;
  float rise=(.31+2.72*force)*(.24+.76*throwData.y);
  float h=waterline+.14+scale*(rise*(4.*age*(1.-age))-.53*age);
  vec3 world=vec3(p.x+shift.x*scale,h,p.y+shift.y*scale);
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  float px=.5*screen.y*projectionMatrix[1][1]/gl_Position.w;
  float radius=mix(.045+.139*throwData.w,.54+.93*throwData.w,mist);
  gl_PointSize=clamp(scale*px*radius*(.86+.44*force+.46*age),1.,46.);
  vec3 eye=normalize(world-cameraPosition);
  float sunset=pow(max(.0,dot(eye,sunDirection)),13.);
  vColor=mix(vec3(.71,.875,1.),vec3(1.,.823,.74),sunset)*nightLight;
  vColor+=.12*coastalTone.z*intensity;
  vMist=mist;
  float opacity=mix(.59+.39*throwData.y,.22,mist);
  vOpacity=opacity*( .29+.79*force)*(1.-.64*far)*(1.-smoothstep(.41,1.,age));
  vOpacity*=.75+.25*intensity;
}
