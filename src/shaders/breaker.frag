varying vec3 vColor;
varying float vOpacity;
varying float vMist;
void main(){
  vec2 q=2.*gl_PointCoord-1.;
  float r=dot(q,q);
  float soft=1.-smoothstep(.0,1.,r);
  float shape=mix(1.-smoothstep(.04,1.,r),soft*soft,vMist);
  gl_FragColor=vec4(vColor+.132*soft,vOpacity*shape);
}
