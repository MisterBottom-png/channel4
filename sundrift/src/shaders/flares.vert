attribute vec4 flare;
uniform float time;
uniform float pixel;
uniform vec4 vista;
uniform vec4 atmosphere;
uniform float coastalMotion;
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform float coastalBands[16];
uniform vec3 glint;
uniform vec3 surf;
varying vec3 glow;
varying float core;

void main(){
  float world=atmosphere.x;
  vec3 p=position;
  float t=time*coastalMotion;
  float k=flare.y;
  float voice=coastalBands[int(clamp(floor(15.99*k),.0,15.))];
  float power=.37*coastalTone.x+.37*voice+.26*coastalTone.w;
  float surge=vista.z;
  float x=fract(k*2.-t*.185-.29*vista.y);
  float sweep=exp(-abs(x-.5)*21.)*coastalMotion;
  float accent=coastalFront.w;
  vec3 tint=mix(surf,glint,.5+.49*cos(12.*k));
  float a=.34+.32*power+.43*accent+.57*sweep+.66*surge;
  if(world==.0){
    tint=mix(vec3(1.,.207,.034),vec3(1.,.873,.438),k);
    a*=.46+.76*sweep+.69*surge;
  }else if(world==1.){
    tint=mix(vec3(1.,.251,.394),vec3(1.,.814,.364),k);
    if(flare.w>.5){
      float drop=fract(5.9*k+t*(.12+.071*k));
      p.x+=sin(7.*drop+39.*k)*9.+35.*drop*drop;
      p.y-=77.*drop;
      p.z+=13.*sin(3.*drop+7.*k);
      a*=sin(drop*3.14159)*(.37+.69*voice+.59*surge)*coastalMotion;
    }
  }else if(world==2.){
    tint=mix(vec3(1.,.081,.018),vec3(1.,.473,.094),k);
    a*=.89+.39*power+.54*surge;
  }else if(world==3.){
    tint=mix(vec3(.061,.423,1.),vec3(.081,1.,.855),k);
    a*=.5+.78*sweep;
  }else if(world==4.){
    float ladder=fract(t*.123+.1*k);
    float wave=exp(-abs(position.y-211.*ladder)*.041)*coastalMotion;
    a*=.62+.54*sweep+.61*wave;
  }else if(world==5.){
    tint=vec3(1.,.57,.14);
    a*=.71+.28*voice;
  }else{
    tint=mix(vec3(.056,.991,.847),vec3(.76,.198,1.),k);
    float wave=exp(-abs(fract(k-t*.183)-.5)*12.)*coastalMotion;
    a*=.61+.82*wave;
  }
  vec4 eye=modelViewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(pixel*flare.x*(680./-eye.z)*(.81+.31*power+.28*surge),1.2,116.);
  glow=tint*flare.z*a;
  core=flare.x<22.?.57:flare.x>76.?.0:.26;
}
