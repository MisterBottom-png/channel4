uniform vec3 plumeColor;
uniform vec3 surf;
uniform float time;
varying vec4 quill;
varying vec2 light;
void main(){
  float x=quill.x,y=quill.y;
  float tip=quill.z;
  float side=quill.w;
  float level=light.x;
  float along=sin(21.*x+tip*3.7-time*7.9+side);
  float rib=abs(y+.12*along);
  float ray=1.-smoothstep(.0,.18+fwidth(y),rib);
  float film=1.-smoothstep(.0,.99,abs(y));
  float speck=pow(max(.0,along),17.)*ray;
  vec3 warm=vec3(1.,.79,.215);
  vec3 tint=mix(mix(warm,plumeColor,tip),mix(surf,vec3(.44,.67,1.),tip),side*.91);
  vec3 glow=mix(tint,vec3(1.,.992,.87),clamp(.16+ray*.64+speck*.63,.0,1.));
  float a=clamp(.64*ray+film*(.49+.26*level+.21*along),.0,.95);
  a*=smoothstep(.0,.08,x)*(1.-smoothstep(.71,1.,x))*(1.-.29*side);
  gl_FragColor=vec4(glow,a*light.y);
}
