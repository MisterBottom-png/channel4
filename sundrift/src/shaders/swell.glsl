// Analytic displacements and both surface derivatives, in metres. Incoming
// swell, run-up, breakers, and the spray emitters all use the same phase.
void component(inout vec3 g,vec2 point,vec2 k,float phase,float a) {
  float theta=dot(point,k)+phase;
  g+=a*vec3(sin(theta),k*cos(theta));
}
vec3 swellAt(vec2 p,float t){
  float packet=sin(dot(p,vec2(.036,.054))-.36*t);
  float shear=cos(dot(p,vec2(-.047,.031))-.271*t);
  vec3 g=vec3(.0);
  component(g,p,vec2(.158,.129),-1.42*t+.73*shear,.76+.19*packet);
  component(g,p,vec2(.092,.216),-1.52*t+.54*packet,.524);
  component(g,p,vec2(-.081,.148),-1.29*t-.8*shear,.47-.12*packet);
  component(g,p,vec2(-.232,-.069),1.54*t+.53*packet,.32+.1*shear);
  component(g,p,vec2(.044,-.086),.973*t+.34*shear,.303);
  // Sharp peaks, broader hollows.
  return vec3(g.x+.122*g.x*g.x-.092,(1.+.244*g.x)*g.yz);
}
float surge(vec2 p,vec2 normal,float t){
  vec3 g=swellAt(p+normal*1.94,t);
  // The leading edge of a train, as well as a large crest, throws spray.
  return smoothstep(-.76,1.63,g.x+1.93*dot(g.yz,normal));
}
