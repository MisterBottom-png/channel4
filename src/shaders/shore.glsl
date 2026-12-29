uniform sampler2D shoreMap;
uniform vec4 shoreBand[3];
uniform float shoreRadius;
uniform float waterline;
uniform float barAccent;
uniform float lift;
uniform float anticipation;
uniform float tension;
uniform float melodic;

vec4 shoreAt(vec2 world) {
  float depth=-world.y;
  if(depth<6.||depth>427.)return vec4(12.,.0,.0,.0);
  vec4 strip=depth<shoreBand[1].y?shoreBand[0]:depth<shoreBand[2].y?shoreBand[1]:shoreBand[2];
  vec2 uv=vec2(world.x/strip.x,strip.z+(depth-strip.y)*strip.w);
  vec4 s=texture2D(shoreMap,uv);
  return vec4((2.*s.r-1.)*shoreRadius,2.*s.gb-1.,s.a);
}
