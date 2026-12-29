uniform vec3 keyLight;
uniform vec3 midSky;
uniform vec3 horizonColor;
uniform vec3 zenith;
uniform vec4 climate;
uniform float barAccent;
uniform float beat;
uniform float energy;
uniform float frequencies[16];
uniform float time;
uniform vec4 occasion;
uniform vec3 landmark;
uniform vec3 routeFrame;
uniform float night;
uniform float intensity;
uniform vec3 glint;
uniform vec3 surf;
uniform vec3 sunDirection;
uniform sampler2D noiseMap;
uniform vec4 coastalTone;
uniform float coastalPhrase;
varying vec4 vSound;
varying float kind;
varying vec3 vNormal;
varying vec3 vStone;
varying vec3 stream;
varying vec3 vWorld;
float noise2(vec2 p){return texture2D(noiseMap,p/256.).r;}
void main(){
  float h=vWorld.y;
  float note=vSound.x,front=vSound.y,volume=vSound.z,motion=vSound.w;
  float power=coastalTone.x,body=coastalTone.y,air=coastalTone.z;
  float resonance=(.47*note+.31*volume+.22*body)*(.22+.78*motion);
  vec3 n=normalize(vNormal);
  if(!gl_FrontFacing)n=-n;
  vec3 ray=vWorld-cameraPosition;
  float dist=length(ray);
  float nearSun=pow(max(.0,dot(normalize(ray),sunDirection)),8.);
  vec3 key=normalize(vec3(sunDirection.x,.28+sunDirection.y,sunDirection.z));
  float light=dot(n,key);
  float reflection=max(.0,dot(n,vec3(-.2,-.8,.22)));
  float up=max(.0,n.y);
  float shadow=kind<7.5?penumbra(vWorld,.00189):.0;
  float rim=1.-clamp(dot(n,-normalize(ray)),.0,1.);
  vec2 folded=vec2(vStone.x*.86+vStone.z*.672,vStone.y);
  float depth=-vWorld.z;
  float gain=depth<155.?1.:depth<257.?.35:.16;
  float pivot=depth<155.?24.:depth<257.?76.:131.;
  vec2 world=vec2(routeFrame.x+(vWorld.x-pivot)/(1.+gain*(routeFrame.y-1.))+pivot,vWorld.z);
  if(kind>7.5&&kind<8.5)folded=vec2(dot(world,vec2(.26,.17)),h*.31);
  vec2 cliff=folded*vec2(4.5,.51);
  float fracture=noise2(cliff-.41*cliff.yy);
  float geology=noise2(vec2(.73,6.52)*folded+fracture*.34);
  float grain=noise2(folded*13.47+fracture*1.45);
  float striation=.55*fracture+.32*geology+.13*grain;
  vec3 basalt=mix(vec3(.038,.037,.119),vec3(.183,.113,.291),.38+.27*light+.38*striation+.12*up);
  float lit=smoothstep(-.15,.84,light+(striation-.6)*.61);
  vec3 sunshine=mix(keyLight,horizonColor,.24);
  basalt+=sunshine*(.26+.52*striation)*lit*(.56+.44*nearSun)*(1.-shadow*.69);
  basalt+=.07*reflection*surf+.18*glint*up*striation;
  basalt+=sunshine*pow(rim,2.)*(.041+.42*lit)*(.67+.34*nearSun);
  basalt*=.79+.41*striation;
  basalt=mix(basalt,basalt*vec3(.41,.52,.71)+vec3(.019,.018,.053),shadow*.82);
  vec3 c=basalt;
  // Metallic structures and spore-trees grow on the sheltered cliff shelves.
  if(kind>3.5&&kind<4.5) c=basalt*.83+vec3(.097,.075,.132)*(.43+up);
  if(kind>4.5&&kind<5.5) {
    vec3 canopy=mix(vec3(.103,.058,.205),mix(glint,surf,.54),.13+.16*geology);
    c=mix(canopy,glint*.76,.38*lit)+sunshine*up*.16;
    c+=mix(glint,surf,.21)*(.18+.43*up)*(.7*note+.3*air)*intensity;
  }
  if(kind>5.5&&kind<6.5) {
    float intensity=.42+.34*lit+.35*striation;
    c=vec3(.085,.087,.211)+mix(surf,glint,.24)*intensity*(.58+.46*resonance+.48*front);
  }
  if(kind>7.5&&kind<8.5)c+=vec3(.113,.041,.086);
  vec3 far=mix(horizonColor,midSky,.32);
  far+=sunshine*nearSun*.191;
  float fog=bank(noiseMap,world,h,time*intensity);
  float haze=.61*(1.-exp(-dist*.00333));
  float mist=.127*exp(-max(.0,h)*.159)+fog;
  if(kind>7.5&&kind<8.5) {
    // At sunset the warm ridge faces separate from cool gullies. Use
    // world-aligned striations and broad facets before adding the air.
    float distant=smoothstep(245.,387.,-vWorld.z);
    float rock=smoothstep(2.,31.,h);
    float west=dot(n,normalize(vec3(-.72,.44,.33)));
    float albedo=.5+.32*west+.22*up+.15*(striation-.5);
    float ridgeSun=smoothstep(-.21,.68,light+.16*west+.22*(geology-.5));
    float ledge=smoothstep(.53,.86,up)*smoothstep(.48,.78,geology);
    vec3 blue=zenith*.59+midSky*.11+vec3(.049,.018,.062);
    vec3 pink=mix(midSky,horizonColor,.49)*.53+vec3(.07,.015,.05);
    c=mix(blue*.69,pink,.49*albedo);
    c+=sunshine*(.04*nearSun+(.22+.22*rock)*ridgeSun+.112*ledge);
    c+=sunshine*rim*rim*(.049+.2*ridgeSun);
    c*=.81+.22*striation+.094*up+.09*rock;
    haze=.19+.245*distant+.052*nearSun;
    mist=(.13+.14*nearSun)*exp(-max(.0,h)*.19)+fog*(.88+.32*distant);
  }
  if(kind>8.5&&kind<9.5){
    float edgeLight=pow(abs(dot(n,normalize(ray))),.69);
    c=mix(glint,keyLight,.23*grain+.51*up)*(.59+.22*lit+.35*(1.-edgeLight));
    c+=glint*(.18*grain+.21*resonance+.16*air*intensity);
  }
  if(kind>9.5&&kind<10.5)c=glint*(.97+.54*front+.29*note*intensity)+.14;
  if(kind>10.5&&kind<11.5){
    float lava=noise2(vec2(vStone.x*6.8,vStone.y*2.7+time*2.6));
    c=vec3(1.1,.19,.04)+vec3(.07,.55,.09)*lava*(.6+.54*power*intensity+.47*front);
  }
  if(kind>11.5&&kind<12.5){
    vec2 grid=vec2((vStone.x+vStone.z)*4.6,h*4.9);
    vec2 s=fract(grid);
    float lamp=step(.49,noise2(floor(grid)+vec2(.5,.5)))*step(.26,s.x)*step(.42,s.y);
    // Each group of towers follows a different frequency band.
    int band=int(mod(floor(vStone.x*1.9+vStone.z),16.));
    float level=frequencies[band];
    float eq=1.-smoothstep(.0,.63,h-(2.+level*9.));
    c=basalt*.59+midSky*up*.31+surf*pow(rim,2.)*.19;
    c+=mix(glint,surf,level)*lamp*(.36+.43*front+.68*mix(.44,eq,intensity));
    c+=surf*.68*step(.929,fract(.63*h))*step(.78,noise2(vec2(.0,floor(.63*h))));
  }
  if(kind>12.5&&kind<13.5){
    c=mix(vec3(.86,.82,.78),keyLight,.32)*(.61+.38*lit+.25*resonance);
    c+=surf*intensity*body*(.13+.14*rim);
  }
  if(kind>13.5&&kind<14.5){
    c=mix(midSky*.48,surf,.21+.52*lit+.23*up)*(.62+.52*grain);
    c+=glint*striation*.25+vec3(.74,1.,1.)*(.44*pow(rim,2.6)+.19*up+.23*front+.22*air*intensity);
  }
  if(kind>14.5&&kind<15.5){
    // Cool basalt crust. The two fracture scales are anchored in the
    // undeformed stone, so highlights move without the fissures sliding.
    vec2 uv=vec2(.73*vStone.x+.45*vStone.z-.11*vStone.y,.38*vStone.y-.17*vStone.z);
    float warp=noise2(uv*3.1)+.26*noise2(uv*7.7+.3);
    vec2 field=uv+vec2(.39*warp,-.33*warp+.34*uv.x);
    vec2 d=abs(fract(field)-.5);
    float cut=min(d.x,d.y+.17*step(.61,fract(field.x+.37)));
    float aa=clamp(.65*fwidth(cut),.004,.17);
    float hot=.48+(.28*power+.31*note+.18*front)*intensity;
    float seam=(1.-smoothstep(.007,.036+aa,cut))*.038/(.038+.72*aa);
    float halo=1.-smoothstep(.02,.137+aa,cut);
    vec3 coal=basalt*vec3(.54,.43,.48)+vec3(.038,.013,.043)*striation;
    c=coal+hot*(vec3(1.69,.42,.061)*seam+vec3(.32,.048,.009)*halo);
  }
  if(kind>15.5){
    // Sheets bend at different rates as bass, voice and treble move
    // through the three channels. Long strands accelerate under gravity.
    float u=stream.x,t=stream.y;
    float flow=t-time*(.21+.53*motion)+.43*stream.z;
    float current=noise2(vec2(u*8.3,flow*4.73));
    float foam=noise2(vec2(u*26.+current*.77,flow*17.));
    float lace=noise2(vec2(u*46.+.9*current,flow*5.2));
    float energyWave=clamp(.24*power+.61*note+.26*front,.0,1.)*motion;
    float white=smoothstep(.57,.91,.36*current+.31*foam+.33*lace+.18*energyWave);
    float edge=smoothstep(.58,1.08,abs(u));
    float plume=smoothstep(.67,1.,t)*(.43+.56*foam);
    vec3 silk=mix(surf,glint,.24+.26*coastalPhrase);
    vec3 base=mix(silk*.47,silk,.38+.39*lace+.24*energyWave);
    c=mix(basalt,base,clamp(.59+.34*current+.14*note-.43*edge,.0,1.));
    c=mix(c,vec3(.87,.968,1.),clamp(.54*white+.63*plume+.08*foam,.0,1.));
    c+=silk*(.05+.19*energyWave)*(.47+lace);
    c+=vec3(.39,.7,.79)*exp(-t*14.)*(.44+.4*white);
    float lava=smoothstep(.22,.62,surf.r-surf.b);
    vec3 channel=mix(vec3(.58,.062,.032),vec3(1.6,.58,.033),.33*foam+.49*lace+.18*current);
    channel+=vec3(.63,.49,.11)*white*(.38+.75*energyWave);
    c=mix(c,channel,lava);
  }
  c=mix(c,far,clamp(haze+mist,.0,.887));
  c+=mix(glint,sunshine,.62)*(.032+nearSun*.065)*smoothstep(180.,387.,dist);
  c+=surf*.095*(1.-smoothstep(.15,.43,abs(h)));
  // Light winds up through the facets, first at shore then on each ridge.
  // Localized accents stay narrow. Broad reflected light follows level.
  float ridge=step(7.5,kind)*(1.-step(8.5,kind));
  float slash=smoothstep(.71,.99,rim+.29*striation+.23*up);
  float flute=smoothstep(.52,.81,striation)*(.29+.71*lit);
  float crown=smoothstep(.38,mix(4.5,18.,ridge),h);
  vec3 mineral=mix(surf,glint,.42+.27*coastalPhrase);
  vec3 gleam=mix(mineral,sunshine,.37+.31*ridge+.23*power);
  float soft=(.5*volume+.23*power+.27*note)*(.22+.78*motion);
  c*=.958+soft*.036;
  c+=gleam*(.042*soft+.049*resonance*(slash+flute)+.029*volume*intensity*crown);
  c+=mix(mineral,sunshine,.39)*front*(.015+.095*slash+.12*flute);
  if(kind>.5&&kind<3.5){
    vec3 lamp=kind>1.5?kind>2.5?vec3(1.,.336,.118):surf+.28:vec3(1.,.762,.399);
    float blink=kind>2.5?.6+.57*pow(.5+.5*cos(time*5.79+vStone.y),6.):.85+.36*front+.23*resonance;
    c=mix(c,lamp*blink,.89-.38*haze);
  }
  c*=1.-.21*occasion.x;
  if(occasion.w>.0){
    float radius=distance(vWorld,landmark);
    float wave=exp(-abs(radius-occasion.z*83.-3.2)*.22);
    float reveal=(1.-smoothstep(6.,21.,radius))*occasion.y;
    c+=mix(glint,keyLight,.48)*(.39*wave*occasion.w+reveal*(.13+.39*slash+.18*lit));
  }
  gl_FragColor=vec4(c,1.);
}
