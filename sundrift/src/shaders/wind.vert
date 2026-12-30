attribute vec4 seed;
uniform float wind;
uniform vec4 flight;
uniform float boost;
uniform float beat;
uniform float travel;
uniform float intensity;
uniform vec3 glint;
uniform vec3 surf;
uniform vec2 screen;
varying vec4 tintAlpha;
varying vec2 uvWind;
void main(){
  float a=seed.x,b=seed.y,c=seed.z,d=seed.w;
  float speed=clamp(smoothstep(.065,.95,wind)+.76*boost+.4*flight.x,.0,1.);
  float power=speed*step(.8,intensity);
  float x=1.41-2.82*fract(travel*(.012+.00682*b)+a);
  float y=(c-.5)*1.77;
  float angle=-(.104+.22*flight.y)*y+.026*(b-.5);
  float w=(.047+.16*d+.14*boost+.18*flight.x)*(.14+.97*power);
  vec2 xy=vec2(x+w*(position.x-1.),y+angle*(x+w*(position.x-1.)));
  xy.y+=position.y*(1.9+1.03*b)/max(1.,screen.y);
  float edge=smoothstep(.65,1.14,abs(x)+.37*abs(y));
  float fade=(1.-smoothstep(.62,.95,abs(y)))*(.048+.33*edge)*power;
  tintAlpha=vec4(mix(glint,surf,c)+.27,fade*(.49+.42*d+.33*beat+.66*boost));
  uvWind=position.xy;
  gl_Position=vec4(xy,0.,1.);
}
