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
  // End under the eye, even on a tall phone. A cubic stretch keeps
  // the samples next to the rider at a fixed world-space density.
  float depth=row<0.?row*mix(17.6,.965*cameraPosition.z,row*row):row;
  float az=frustum.y;
  float q=position.x*frustum.x;
  float ray=(sin(az)+q*cos(az))/max(.115,cos(az)-q*sin(az));
  float x=cameraPosition.x+ray*(cameraPosition.z+depth);
  float wx=x+travel;
  vec2 point=vec2(wx,-depth);
  vec4 coast=shoreAt(vec2(x,-depth));
  float beach=1.-smoothstep(.0,10.3,coast.x);
  float d=max(.0,depth),f=max(.0,-depth);
  // One bent ridge crosses the lane. Continue it in both directions
  // before blending into the travelling wind swell out by the rocks.
  float swirl=.073*wx-.107*depth+.41*time;
  float phase=.087*wx-.041*depth-.29*time;
  float packet=sin(phase);
  float spread=smoothstep(.0,28.,abs(depth));
  float shear=.143*depth-.69*time;
  float sweep=.073*depth+.34*time;
  float bend=-.32*depth+1.06*(sin(shear)-sin(-.69*time))
             +1.39*(sin(sweep)-sin(.34*time))
             +spread*(3.92*sin(swirl)+1.5*packet)+1.91*beach*coast.y;
  float slopeAlong=1.+spread*(.2862*cos(swirl)+.1305*cos(phase));
  float bendSlope=-.32+.15158*cos(shear)+.10147*cos(sweep)
                  -spread*(.4194*cos(swirl)+.0615*cos(phase))
                  +(3.92*sin(swirl)+1.5*packet)*.007653*depth*max(.0,1.-abs(depth)/28.);
  vec4 lip=curve((x+bend)/routeFrame.z);
  lip.y/=routeFrame.z;
  vRoll=clamp(.17+.37*lip.w+.31*lip.z,.0,1.);
  float ys=mix(frustum.z,1.,smoothstep(.0,60.,d));
  lip.xy*=ys;
  float edge=sqrt(depth*depth+2.25);
  float roundness=edge-1.5;
  float bank=depth<.0?.038:.015;
  float frontDrop=depth<0.?.175*roundness+.0083*f*f:0.;
  float fade=(1.-smoothstep(15.+4.*packet,64.+13.*packet,d))*(1.-smoothstep(184.,214.,abs(x+bend)));
  float heightScale=exp(-bank*roundness)*fade;
  float shelf=depth>0.?1.94*ys*(1.-exp(-roundness*.064)):0.;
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
  component(chop,point,vec2(.52,-1.69),-2.91*time,.037+.054*intensity*body);
  component(chop,point,vec2(1.19,2.31),-5.19*time,.024+.042*intensity*high);
  float surgeBeat=sin(1.33*wx+.74*depth-4.1*time);
  float nearEdge=exp(-abs(depth)*.27);
  float rise=smoothstep(.0,5.6,abs(depth));
  amp+=nearEdge*.22*intensity*(body+beat);
  float flutter=(.023+.042*intensity*beat)*surgeBeat*nearEdge*smoothstep(.0,2.1,abs(depth));
  chop*=amp*rise*(1.-.21*smoothstep(.0,5.,f));
  vec3 crossSea=swellAt(point,time);
  float waves=smoothstep(.0,22.,abs(depth))*(1.-.81*smoothstep(50.,238.,d))*(1.-smoothstep(235.,455.,d));
  float seaBeat=mix(coastalFront.x,coastalFront.y,smoothstep(.0,63.,d));
  crossSea*=waves*(.77+(.22*energy+.33*coastalTone.x+.116*anticipation+.116*seaBeat)*intensity);
  float trim=sin(7.7*wx-.86*time)+.45*sin(15.7*wx+1.8*time);
  float y=(lip.x-shelf)*heightScale+chop.x+crossSea.x+trim*.009*heightScale*rise+flutter-frontDrop;
  float sx=lip.y*heightScale*slopeAlong+chop.y+crossSea.y;
  float sz=-lip.y*heightScale*bendSlope+chop.z+crossSea.z;
  sz+=bank*depth/edge*heightScale*(lip.x-shelf)+.064*(1.94*ys-shelf)*heightScale*d/edge-.175*f/edge-.0166*f;
  if(f>0.){
    // Sightline to the contact point in this column. The back of a steep
    // shoulder can otherwise hide the next downhill. Ease only protruding
    // water below the ray, carrying the slope through the smooth minimum.
    float laneX=cameraPosition.x+ray*cameraPosition.z;
    vec2 lane=curve(laneX/routeFrame.z).xy*frustum.z;
    lane.y/=routeFrame.z;
    float clearance=.232;
    float tilt=(cameraPosition.y-lane.x)/cameraPosition.z-clearance;
    float ceiling=lane.x+f*tilt;
    float soften=min(.82,.217*f);
    float w=clamp(.5+.5*(y-ceiling)/soften,.0,1.);
    y=mix(y,ceiling,w)-soften*w*(1.-w);
    sx=mix(sx,lane.y,w);
    sz=mix(sz,-tilt-lane.y*ray,w);
  }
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
  vLip=vec2(mix(farCap,lip.z,fade*(1.-smoothstep(3.,21.,f)))*(1.-beach),mix(sx,lip.y*heightScale,fade));
  vMirror=mirrorView*vec4(x,.0,-depth,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(vSurface,1.);
}
