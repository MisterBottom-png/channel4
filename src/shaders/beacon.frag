uniform vec4 ramp;
uniform float time;
uniform float beat;
uniform float coastalMotion;
varying vec2 coord;
void main(){
  vec2 p=coord*2.-1.;
  float x=abs(p.x);
  float aa=max(.012,1.3*fwidth(p.y));
  // Stacked upstrokes inside an amber sun, with a slim dark keyline so
  // the release point stays legible when it passes in front of the sun.
  float r=length((p-vec2(.0,.13))*vec2(1.,1.25));
  float beam=exp(-19.*x)*smoothstep(.0,.72,-p.y);
  float v=p.y+x*.69-.12;
  float arrow=min(abs(v-.169),abs(v+.14));
  float chevron=(1.-smoothstep(.064,.064+aa,arrow))*(1.-smoothstep(.337,.337+aa,x));
  float halo=exp(-abs(r-.664)*6.7);
  float edge=1.-smoothstep(.028,.028+aa,abs(r-.665));
  float disc=1.-smoothstep(.655,.69+aa,r);
  float flare=.41*beat+.53*ramp.w;
  vec3 gold=mix(vec3(1.,.616,.124),vec3(1.,.974,.69),clamp(.24+flare,.0,1.));
  vec3 c=mix(gold,vec3(.124,.071,.202),disc*.93);
  c=mix(c,gold,edge);
  c=mix(c,vec3(1.,.87,.39)+.32*flare,chevron);
  float shine=.17*halo*(.76+coastalMotion*.24*sin(time*5.));
  float alpha=max(disc*.95,max(edge,max(shine,beam)));
  gl_FragColor=vec4(c,ramp.z*alpha);
}
