attribute vec4 source;
attribute vec4 path;
varying vec4 tintAlpha;
varying vec3 form;
uniform vec4 coastalTone;
uniform vec4 coastalScore;
uniform vec4 coastalFront;
uniform float coastalPhrase;
uniform float coastalMotion;
uniform float coastalBands[16];
uniform float time;
uniform vec3 routeFrame;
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
  float accent=mix(coastalFront.x,coastalFront.y,smoothstep(21.,96.,-position.z));
  float note=coastalBands[int(mod(floor(-position.z*2.35+.5),16.))];
  float breath=coastalMotion*(.48*note+.29*coastalTone.w+.23*coastalTone.y);
  float a=path.x,b=path.y,c=path.z,d=path.w;
  vec3 p=position;
  if(kind<1.5&&span>180.){
    float summit=p.y*(1.+.12*breath+.064*coastalTone.x*coastalMotion+.052*accent+.05*coastalScore.y);
    p.x+=coastalMotion*summit*(.028*coastalPhrase+.024*coastalTone.y*sin(.76*time-position.z*1.6));
    p.y=summit;
  }
  // Only free atmospheric motes recycle. Crater and island sources
  // stay at their one absolute position for the entire recording.
  p.x-=routeFrame.x;
  if(span<180.)p.x=mod(p.x+.5*span,span)-.5*span;
  else p.x=(p.x-24.)*routeFrame.y+24.;
  if(abs(p.x)>790.){gl_Position=vec4(3.,3.,3.,1.);gl_PointSize=1.;return;}
  float period=kind>6.5?1.54:kind<.5?6.4:kind<1.5?1.66:kind<2.5?5.7:kind<3.5?6.7:8.5;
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
                  (.27+10.6*q)*(1.+.13*coastalTone.x*coastalMotion),2.*(b-.5));
    col=mix(vec3(1.,.47,.087),midSky*.37+keyLight*.125,smoothstep(.01,.37,q));
    size=1.88+1.91*d+q*4.1;
    opacity=(.19+.22*a+.17*coastalTone.x)*(.67+.33*intensity);
  }else if(kind<1.5){
    float toss=1.+coastalMotion*(.21*lift+.19*breath+.22*accent);
    p+=scale*vec3((a-.5)*(2.+q*10.)+1.7*q,
                  (6.+10.*b)*toss*q-11.*q*q,(d-.5)*5.*q+.48);
    col=mix(vec3(1.6,.24,.046),vec3(1.45,.95,.43),c);
    size=.091+.195*d+.097*accent;
    opacity=(.48+.49*c);
  }else if(kind<2.5){
    p+=scale*vec3((a-.5)*15.+(q-.5)*12.*gust+1.9*sway,
                  1.57*cos(phase)+(5.2+1.66*breath)*q+4.*(b-.5),(b-.5)*6.7);
    col=mix(vec3(1.,.56,.74),mix(vec3(1.,.89,.79),glint,.33),c)+.29*breath;
    size=.18+.49*d;
    opacity=.87;
  }else if(kind<3.5){
    p+=scale*vec3((q-.5)*(5.+7.*gust)+.67*sway,9.-20.*q,2.*a);
    col=vec3(.69,.86,1.)+.44*coastalTone.z*intensity;
    size=.047+.18*b*b;
    opacity=.32+.5*d;
  }else if(kind<4.5){
    p+=scale*vec3((a-.5)*15.+q*3.+sway,11.3*q+b*3.+.24*cos(phase),d*2.);
    col=mix(vec3(1.,.37,.1),glint,c*.71)+.33*accent;
    size=.63+.97*c;
    opacity=.89;
  }else if(kind<5.5){
    p+=scale*vec3((a-.5)*13.+1.8*sway,7.8*q+b*3.+.22*cos(phase*6.),d*1.7);
    col=mix(surf,glint,c)+.36*coastalTone.z*intensity;
    size=1.1+1.42*c;
    opacity=.76;
  }else if(kind>6.5){
    float toss=1.+.54*accent+.53*coastalTone.x*coastalMotion+.36*coastalScore.z;
    p+=scale*vec3((a-.5)*(3.1+q*2.7)+.12*sway, q*(1.3+b*2.3)*toss-.93*q*q,.52*d+q*1.6);
    col=mix(surf,vec3(.87,.968,1.),.56+.31*c);
    size=.57+.64*d+.88*q;
    opacity=(.21+.34*b)*(.7+.24*accent);
  }else{
    p+=scale*vec3((a-.5)*9.+2.73*sway,2.1*cos(phase)+2.6*b+q*(4.1+coastalPhrase*1.7*coastalMotion),d*3.);
    col=mix(keyLight,surf,c)+.23*breath;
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
