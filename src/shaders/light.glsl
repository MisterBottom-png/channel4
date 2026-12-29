uniform sampler2D rocksDepth;
uniform mat4 rocksToLight;
uniform float rocksDrift;
float penumbra(vec3 point,float bias) {
  vec3 p=(rocksToLight*vec4(point+vec3(rocksDrift,0.,0.),1.)).xyz*.5+.5;
  float edge=max(abs(p.x-.5),abs(p.y-.5));
  if(edge>=.5||p.z<.0||p.z>1.)return .0;
  vec2 stepSize=vec2(.00062,.00081);
  float depth=p.z-bias;
  float coverage=step(texture2D(rocksDepth,p.xy-stepSize).r,depth)
    +step(texture2D(rocksDepth,p.xy+stepSize).r,depth)
    +step(texture2D(rocksDepth,p.xy+stepSize*vec2(1.,-1.)).r,depth)
    +step(texture2D(rocksDepth,p.xy+stepSize*vec2(-1.,1.)).r,depth);
  return coverage*.25*(1.-smoothstep(.41,.5,edge));
}
