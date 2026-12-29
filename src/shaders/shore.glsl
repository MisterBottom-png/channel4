uniform vec3 routeFrame;
uniform sampler2D shoreMap;
uniform vec4 shoreBand[3];
uniform vec2 shorePages[3];
uniform float shoreRadius;
uniform float waterline;
uniform float barAccent;
uniform float lift;
uniform float anticipation;
uniform float tension;
uniform float melodic;

vec2 coastProjection(float depth){
  float gain=depth<155.?1.:depth<257.?.35:.16;
  float center=depth<155.?24.:depth<257.?76.:131.;
  return vec2(1.+gain*(routeFrame.y-1.),center);
}
vec4 shoreAt(vec2 world) {
  float depth=-world.y;
  vec2 projection=coastProjection(depth);
  world.x=routeFrame.x+(world.x-projection.y)/projection.x+projection.y;
  if(depth<6.||depth>427.)return vec4(12.,.0,.0,.0);
  int index=depth<shoreBand[1].y?0:depth<shoreBand[2].y?1:2;
  vec4 strip=shoreBand[index];
  vec2 pages=shorePages[index];
  float page=fract(world.x/strip.x)*pages.x;
  float v=clamp((depth-strip.y)*strip.w,.0,pages.y);
  vec2 uv=vec2((1.+2046.*fract(page))/2048.,strip.z+floor(page)*pages.y+v);
  vec4 s=texture2D(shoreMap,uv);
  return vec4((2.*s.r-1.)*shoreRadius,2.*s.gb-1.,s.a);
}
