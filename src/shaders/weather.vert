attribute vec4 source;
attribute vec4 path;
varying vec4 tintAlpha;
varying vec3 form;
uniform float time;
uniform float travel;
uniform float barAccent;
uniform float lift;
uniform float anticipation;
uniform float beat;
uniform float bass;
uniform float treble;
uniform float intensity;
uniform vec3 surf;
uniform vec3 keyLight;
uniform vec3 midSky;
uniform vec3 glint;
uniform vec4 climate;
uniform float pixel;
void main(){
  float span=source.x,kind=source.y,scale=source.z;
  float a=path.x,b=path.y,c=path.z,d=path.w;
  vec3 p=position;
  // Wrapping before animating keeps the origin fixed in the world.
  p.x=mod(p.x-travel+.5*span,span)-.5*span;
  float period=kind<.5?6.4:kind<1.5?1.66:kind<2.5?5.7:kind<3.5?6.7:8.5;
  float tau=time*(.72+.28*intensity);
  float q=fract(source.w+tau*(.81+.42*c)/period);
  float phase=6.283185*(d+.64*q);
  float fade=smoothstep(.0,.13,q)*(1.-smoothstep(.66,1.,q));
  float sway=sin(phase);
  float gust=climate.y;
  float size=1.,opacity=1.;
  vec3 col=glint;
  if(kind<.5){
    // Wind and a fresh bass pulse lift a warm column of vapour.
    p+=scale*vec3((a-.5)*(1.55+3.1*q)+q*(2.+gust*9.)+.52*sway*q,
                  (.27+10.6*q)*(1.+.037*beat),2.*(b-.5));
    col=mix(vec3(1.,.47,.087),midSky*.37+keyLight*.125,smoothstep(.01,.37,q));
    size=1.88+1.91*d+q*4.1;
    opacity=(.21+.22*a+.094*bass)*(.67+.33*intensity);
  }else if(kind<1.5){
    float toss=1.+intensity*(.28*lift+.23*barAccent);
    p+=scale*vec3((a-.5)*(2.+q*10.)+1.7*q,
                  (6.+10.*b)*toss*q-11.*q*q,(d-.5)*5.*q+.48);
    col=mix(vec3(1.6,.24,.046),vec3(1.45,.95,.43),c);
    size=.091+.195*d+.065*beat;
    opacity=(.48+.49*c);
  }else if(kind<2.5){
    p+=scale*vec3((a-.5)*15.+(q-.5)*12.*gust+1.9*sway,
                  1.57*cos(phase)+5.2*q+4.*(b-.5),(b-.5)*6.7);
    col=mix(vec3(1.,.56,.74),mix(vec3(1.,.89,.79),glint,.33),c)+.21*beat;
    size=.18+.49*d;
    opacity=.87;
  }else if(kind<3.5){
    p+=scale*vec3((q-.5)*(5.+7.*gust)+.67*sway,9.-20.*q,2.*a);
    col=vec3(.69,.86,1.)+.35*beat;
    size=.047+.18*b*b;
    opacity=.32+.5*d;
  }else if(kind<4.5){
    p+=scale*vec3((a-.5)*15.+q*3.+sway,11.3*q+b*3.+.24*cos(phase),d*2.);
    col=mix(vec3(1.,.37,.1),glint,c*.71)+.31*beat;
    size=.63+.97*c;
    opacity=.89;
  }else if(kind<5.5){
    p+=scale*vec3((a-.5)*13.+1.8*sway,7.8*q+b*3.+.22*cos(phase*6.),d*1.7);
    col=mix(surf,glint,c)+.27*treble;
    size=1.1+1.42*c;
    opacity=.76;
  }else{
    p+=scale*vec3((a-.5)*9.+2.73*sway,2.1*cos(phase)+2.6*b+q*4.1,d*3.);
    col=mix(keyLight,surf,c)+.19*beat;
    size=1.54+1.22*c;
    opacity=.93;
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(pixel*size*scale*743./max(4.,-eye.z),1.,104.);
  opacity*=1.-smoothstep(127.,221.,-eye.z);
  tintAlpha=vec4(col,opacity*fade*(.49+.51*intensity));
  form=vec3(kind,phase+2.*q+anticipation*.12,d);
}
