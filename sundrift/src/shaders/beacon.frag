// The same two downstrokes as Dive, a filled sun on Release, then a tick
// for a banked release. No beat flicker or decorative motion on the cue.
uniform vec4 signData; // phase, progress, stem, opacity
varying vec2 p;
float segment(vec2 q,vec2 a,vec2 b){
  vec2 ab=b-a;
  return length(q-a-ab*clamp(dot(q-a,ab)/dot(ab,ab),0.,1.));
}
void main(){
  float aa=max(.012,.62*fwidth(p.y));
  float d=length(p);
  vec2 q=vec2(abs(p.x),p.y);
  vec3 ink=vec3(.039,.042,.144);
  vec3 gold=mix(vec3(1.,.61,.12),vec3(1.,.978,.63),smoothstep(-1.,1.,p.y));
  float disk=1.-smoothstep(.995-aa,.995+aa,d);
  float inset=1.-smoothstep(.885-aa,.885+aa,d);
  float cut=1.-smoothstep(.774-aa,.774+aa,d);
  float stroke;
  vec3 face;
  if(signData.x<.5){
    vec2 h=q+vec2(.0,.13);
    stroke=min(segment(h,vec2(.0,-.29),vec2(.38,.025)),
               segment(h,vec2(.0,.12),vec2(.38,.435)));
    face=mix(ink+vec3(.044,.045,.099),gold+vec3(.0,.057,.12),1.-smoothstep(.105-aa,.105+aa,stroke));
    // The thin inner track fills clockwise on approach.
    float turn=fract(atan(p.x,p.y)/6.2831853+1.);
    float done=1.-smoothstep(signData.y-.008,signData.y+.008,turn);
    float track=1.-smoothstep(.029-aa,.029+aa,abs(d-.665));
    face=mix(face,gold,track*(.13+.87*done));
    face=mix(gold,face,cut);
  }else{
    if(signData.x<1.5){
      stroke=min(segment(q,vec2(.0,.445),vec2(.418,.03)),
                 segment(q,vec2(.0,.37),vec2(.0,-.415)));
    }else{
      stroke=min(segment(p,vec2(-.419,-.013),vec2(-.114,-.303)),
                 segment(p,vec2(-.114,-.303),vec2(.434,.318)));
      gold=vec3(.46,1.,.95);
    }
    face=mix(vec3(1.,.98,.83),gold,cut);
    face=mix(face,ink,1.-smoothstep(.128-aa,.128+aa,stroke));
  }
  float stem=signData.z*(1.-smoothstep(.09-aa,.09+aa,q.x))
             *smoothstep(.54,.91,-p.y)*(1.-smoothstep(1.63,2.14,-p.y));
  vec3 shaft=mix(ink,gold,1.-smoothstep(.04-aa,.04+aa,q.x));
  float glow=.24*exp(-abs(d-1.)*7.);
  vec3 c=mix(mix(gold,shaft,stem),mix(ink,face,inset),disk);
  gl_FragColor=vec4(c,signData.w*max(max(disk,glow),stem));
}
