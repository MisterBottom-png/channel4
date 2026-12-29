varying vec3 glow;
varying float core;
void main(){
  vec2 p=gl_PointCoord*2.-1.;
  float r=length(p);
  float bulb=core*(exp(-r*r*69.)+.69*exp(-abs(p.y)*53.-abs(p.x)*4.5));
  float falloff=(.33*exp(-r*r*6.)+bulb)*(1.-smoothstep(.72,1.,r));
  gl_FragColor=vec4(glow,falloff);
}
