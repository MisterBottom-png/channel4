varying vec3 vPaint;
varying vec3 vN;
varying vec3 vPosition;
varying float vFinish;
uniform float time;
uniform float pulse;
uniform float closeup;
uniform bool maskPass;
uniform vec3 edge;
uniform float style;

float spec(vec3 r, vec3 l, float power) {
  return pow(max(0.,dot(r,normalize(l))),power);
}
float band(float x, float center, float width) {
  return 1.-smoothstep(width*.28,width,abs(x-center));
}

void main() {
  if(maskPass){
    gl_FragColor=vec4(1.);
    return;
  }
  // Light and tone ramps here are deliberately authored in display space.
  vec3 n=normalize(vN)*(gl_FrontFacing?1.:-1.);
  vec3 v=normalize(mix(vec3(0.,0.,1.),-normalize(vPosition),closeup));
  vec3 r=reflect(-v,n);
  float face=max(.0,dot(n,v));
  float rim=pow(1.-face,2.4);
  vec3 base=pow(max(vPaint,vec3(.00016)),vec3(.454545));
  float sun=dot(n,normalize(vec3(.86,.61,.52)));
  float key=smoothstep(-.4,.81,sun);
  float sky=max(0.,n.y*.72+n.z*.48);
  float bounce=max(0.,dot(n,normalize(vec3(-.25,-1.,-.1))));
  vec3 gold=vec3(1.,.55,.20);
  vec3 blue=vec3(.20,.74,1.);
  vec3 shade=mix(vec3(.48,.48,.69),vec3(1.13,1.015,.935),key);
  shade+=vec3(.20,.23,.30)*sky+vec3(.02,.25,.32)*bounce;
  vec3 c=base*shade;
  float finish=vFinish;
  if (finish>1.5 && finish<2.5) {
    // Layered horizon and stylized island reflections inside the smoked visor.
    float lat=r.y+.11*r.x+.022*sin(4.5*r.x);
    float range=sin(14.*r.x+1.6*r.z)*.045+sin(25.*r.x)*.027;
    float water=1.-smoothstep(-.26,-.005,lat);
    vec3 glass=base*mix(.17,1.0,smoothstep(.04,1.,lat));
    glass=mix(glass,vec3(.028,.115,.23)+.25*blue*(1.-smoothstep(-1.,-.5,lat)),water*.75);
    glass+=blue*band(lat,-.47,.012)*.4;
    glass+=vec3(.52,.25,.65)*smoothstep(.2,1.,lat)*.52;
    float sunward=smoothstep(-.38,.96,r.x);
    glass+=vec3(.99,.31,.16)*band(lat,.099,.46)*(.09+sunward*.67);
    glass*=.5+.5*smoothstep(-.08+range,.007+range,lat);
    glass+=vec3(.88,.39,.2)*band(lat,.015+range,.016)*sunward;
    glass+=vec3(1.,.84,.49)*spec(r,vec3(1.,.12,-.38),69.)*.83;
    float studio=r.y-.27*r.x;
    glass+=vec3(.43,.64,1.)*band(studio,.684,.044)*(1.-smoothstep(-.3,.4,r.x))*.68;
    glass+=vec3(.21,.56,.98)*band(studio,.634,.009)*(1.-smoothstep(-.4,.1,r.x));
    glass+=vec3(.55,.79,.99)*spec(r,vec3(-.8,.51,-.47),74.);
    c=glass+rim*mix(blue,gold,n.x*.5+.5)*.8;
    if(style>.5)c=c*.66+edge*.21*rim;
  } else if ((finish>2.5 && finish<3.5) || finish>6.5) {
    c=base*1.24+vec3(.048+.152*pulse);
    if(finish>6.5) c+=.09;
  } else {
    float cloth=step(.5,finish)*(1.-step(1.5,finish));
    float rubber=step(3.5,finish)*(1.-step(4.5,finish));
    float metal=step(4.5,finish);
    float polish=1.-cloth*.83-rubber*.76;
    float reflection=1.-smoothstep(.0,.13,abs(r.y-.15));
    c+=metal*reflection*gold*.24;
    c+=polish*(.48*spec(r,vec3(.84,.72,.69),29.)*vec3(1.,.89,.81)
       +.49*spec(r,vec3(-.56,.84,-.2),42.)*vec3(.8,.88,1.));
    c+=polish*spec(r,vec3(-.68,.78,.28),8.)*.145*blue;
    c+=polish*band(r.y+.04*r.x,.79,.042)*.135;
    c+=vec3(.027,.28,.46)*pow(bounce,4.)*(.46+.33*polish);
    c+=.033*vec3(.08,.14,.56);
    c+=rim*mix(blue,vec3(1.,.46,.11),smoothstep(-.35,.72,n.x+n.y*.21))*.82;
    c+=gold*.39*pow(max(0.,dot(n,normalize(vec3(.9,.22,-.13)))),6.);
    c+=.13*edge*max(0.,-n.y)*rim;
    c=mix(c,base*1.13,.185*(1.-closeup));
    c-=.074*base*key;
  }
  // A cool edge picks out the smaller figure against a bright sunset.
  // Leave the large, studio-lit portrait and the dark visor unchanged.
  if(closeup<.5&&(finish<1.5||finish>2.5)){
    float trim=1.-smoothstep(.085,.44,face);
    float fox=1.-step(.45,abs(style-1.));
    c+=trim*vec3(.14,.28,.35)*(.85+.56*fox);
    c+=fox*vec3(.105,.118,.145)*max(.0,n.y+.23);
  }
  gl_FragColor=vec4(clamp(c,0.,1.),1.);
}
