attribute float row;
uniform highp sampler2D profileMap;
uniform vec4 profile; // grid origin, spacing, last texel, camera footprint
uniform vec3 frustum; // tangent of half the horizontal FOV, yaw, vertical exaggeration
uniform float time;
uniform float energy;
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform float beat;
uniform float frequencies[16];
uniform float bass;
uniform float travel;
uniform float intensity;
uniform mat4 mirrorView;
varying vec3 vSurface;
varying vec4 vMirror;
varying vec3 vNormal;
varying float vBreaking;
varying float vHeight;
varying float vRoll;
varying vec2 vLip;
varying float vImpact;

vec4 curve(float px){
  float x=clamp((px-profile.x)/profile.y,0.,profile.z);
  int a=int(floor(x));
  vec4 low=texelFetch(profileMap,ivec2(a,0),0);
  vec4 high=texelFetch(profileMap,ivec2(min(a+1,int(profile.z)),0),0);
  return mix(low,high,fract(x));
}
void main() {
  float depth=row;
  float az=frustum.y;
  float q=position.x*frustum.x;
  float ray=(sin(az)+q*cos(az))/max(.115,cos(az)-q*sin(az));
  float x=cameraPosition.x+ray*(cameraPosition.z+depth);
  float wx=x+travel;
  vec2 point=vec2(wx,-depth);
  vec4 coast=shoreAt(vec2(x,-depth));
  float beach=1.-smoothstep(.0,10.3,coast.x);
  float d=max(.0,depth),f=max(.0,-depth);
  // The contact cross-section follows the exact physics curve. Bend and
  // spread each crest separately as the shelf gives way to crossing seas.
  float wind=.69*time;
  float swirl=.078*wx-.121*d+.46*time;
  float packet=sin(.087*wx-.041*d-.29*time);
  float spread=smoothstep(.0,23.,d);
  float bend=.244*d+1.43*(sin(d*.144-wind)-sin(-wind))
             +1.94*(sin(d*.075+.34*time)-sin(.34*time))
             +spread*(3.92*sin(swirl)+1.5*packet)+1.91*beach*coast.y;
  float bendSlope=.244+.206*cos(d*.144-wind)+.146*cos(d*.075+.34*time)
                    -.474*spread*cos(swirl);
  if(depth<0.){
    // A moving shoulder with a stationary join at the exact lane.
    float turn=.47*depth+1.49*time-.18*wx;
    float undertow=.37*wx-.76*depth-2.67*time;
    float drift=.72*sin(turn)+.36*sin(undertow)+depth*.18;
    float strength=smoothstep(.0,3.8,f);
    bend=drift*strength;
    bendSlope=strength*(.3384*cos(turn)-.2736*cos(undertow)+.18)
          -drift*1.57895*clamp(f/3.8,.0,1.)*max(.0,1.-f/3.8);
  }
  vec4 lip=curve((x+bend)/routeFrame.z);
  lip.y/=routeFrame.z;
  vRoll=clamp(.17+.37*lip.w+.31*lip.z,.0,1.);
  float ys=mix(frustum.z,1.,smoothstep(.0,60.,d));
  lip.xy*=ys;
  float edge=sqrt(depth*depth+.18);
  float roundness=edge-.424264;
  float frontDrop=.72*(sqrt(f*f+.18)-.424264)+.021*f*f;
  float fade=(1.-smoothstep(8.+4.*packet,49.+13.*packet,d))*(1.-smoothstep(184.,214.,abs(x+bend)));
  float heightScale=exp(-d*.021-f*.094)*fade;
  float shelf=2.19*ys*(1.-exp(-d*.092));
  vec3 chop=vec3(.0);
  component(chop,point,vec2(.31,-.34),-1.97*time,.221);
  component(chop,point,vec2(-.106,.513),-2.27*time,.183);
  component(chop,point,vec2(.51,.28),-2.38*time,.131);
  component(chop,point,vec2(.217,1.39),-3.46*time,.064);
  component(chop,point,vec2(.871,-2.61),-4.156*time,.042);
  component(chop,point,vec2(-1.81,-3.434),4.6*time,.033);
  float amp=(.81+(.41*energy+.23*bass+.09*tension)*intensity)*(1.-smoothstep(24.,112.,d));
  // Let the low bands expand the swell and the upper partials ruffle
  // its skin. Zero displacement at row zero keeps board contact exact.
  float body=.39*frequencies[1]+.37*frequencies[3]+.24*frequencies[5];
  float high=.47*frequencies[9]+.29*frequencies[11]+.24*frequencies[13];
  if(depth<.0){
    component(chop,point,vec2(.52,-1.69),-2.91*time,.084+.116*intensity*body);
    component(chop,point,vec2(1.19,2.31),-5.19*time,.04+.068*intensity*high);
  }
  float surgeBeat=sin(1.33*wx+.74*depth-4.1*time);
  float nearEdge=exp(-abs(depth)*.36);
  float rise=depth<.0?.79*smoothstep(.0,2.3,f):smoothstep(.0,3.8,d);
  amp+=nearEdge*.32*intensity*(body+beat);
  float flutter=(.048+.073*intensity*beat)*surgeBeat*nearEdge*smoothstep(.0,1.15,abs(depth));
  chop*=amp*rise;
  vec3 crossSea=swellAt(point,time);
  float waves=smoothstep(.0,19.,d)*(1.-.81*smoothstep(50.,238.,d))*(1.-smoothstep(235.,455.,d));
  float seaBeat=mix(coastalFront.x,coastalFront.y,smoothstep(.0,63.,d));
  crossSea*=waves*(.77+(.22*energy+.33*coastalTone.x+.116*anticipation+.116*seaBeat)*intensity);
  float trim=sin(7.7*wx-.86*time)+.45*sin(15.7*wx+1.8*time);
  float y=(lip.x-shelf)*heightScale+chop.x+crossSea.x+trim*.009*heightScale*rise+flutter-frontDrop;
  float sx=lip.y*heightScale*(1.+.31*spread*cos(swirl))+chop.y+crossSea.y;
  float sz=-lip.y*heightScale*bendSlope+chop.z+crossSea.z;
  if(depth<.0)sz-=.72*f/edge+.042*f+.094*lip.x*heightScale;
  else sz+=.021*heightScale*(lip.x-shelf)+.2015*ys*exp(-d*.092)*heightScale;
  if(depth>3.){
    float shelter=smoothstep(3.,16.,d)*(1.-smoothstep(-2.2,.31,y));
    y=mix(y,.43*y-.23,shelter);
    sx*=1.-shelter*.48;
    sz*=1.-shelter*.48;
  }
  vImpact=0.;
  if(beach>0.){
    vec2 seaDir=coast.yz;
    float power=surge(point,seaDir,time);
    vImpact=power*coast.a;
    float weight=smoothstep(.15,6.1,coast.x);
    float ledge=max(.0,coast.x);
    float phase=3.12*ledge-4.51*time+.38*packet;
    // Rebound moves away from the contact, parallel to the local gradient.
    float falloff=exp(-ledge*.33);
    float rebound=(.092+.18*vImpact)*falloff;
    float surgeHeight=waterline+.39*vImpact+rebound*sin(phase);
    vec2 slope=seaDir*(rebound*3.12*cos(phase)+
        (y-surgeHeight)*.236*sin(3.14159*weight));
    y=mix(surgeHeight,y,weight)-clamp(-coast.x,.0,1.7);
    sx=sx*weight+slope.x;
    sz=sz*weight+slope.y;
  }
  vSurface=vec3(x,y,-depth);
  vHeight=chop.x+crossSea.x*.5;
  vBreaking=exp(-roundness*.246);
  vNormal=vec3(-sx,1.,-sz);
  float farCap=smoothstep(.32,2.17,crossSea.x+.31*chop.x);
  vLip=vec2(mix(farCap,lip.z,fade)*(1.-beach),mix(sx,lip.y*heightScale,fade));
  vMirror=mirrorView*vec4(x,.0,-depth,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vSurface,1.);
}
