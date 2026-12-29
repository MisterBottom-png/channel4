attribute vec4 mark;
uniform vec4 coastalTone;
uniform vec4 coastalFront;
uniform vec4 vista;
uniform float time;
uniform float coastalMotion;
uniform float coastalBands[16];
varying vec4 material;
varying vec3 local;
varying vec3 point;
varying vec3 surface;
varying vec2 energy;
void main(){
  vec3 p=position;
  float part=mark.x;
  float u=mark.y,v=mark.z,k=mark.w;
  float phase=k*6.2831853;
  float voice=coastalBands[int(clamp(floor(15.99*k),.0,15.))];
  float power=.37*coastalTone.x+.37*voice+.26*coastalTone.w;
  float move=coastalMotion;
  float t=time*move;
  float surge=vista.z;
  if(part==M_CLOTH){
    float belly=sin(3.14159265*u)*sin(3.14159265*v);
    float wave=sin(4.4*u+8.5*v-1.6*t+phase);
    p.z+=belly*(1.+move*(4.+12.*power+4.3*surge))*(.62+wave);
    p.x+=move*belly*3.*sin(4.*u+.81*t+phase);
  }
  if(part==M_BLOOM||part==M_CANOPY||part==M_LEAF){
    float wind=sin(.018*p.x+.012*p.y+1.2*t);
    p.x+=move*(1.9+3.1*voice)*wind;
    p.y+=move*(wind*.87+2.35*(power+surge)*smoothstep(80.,203.,p.y));
  }
  if(part==M_EMBER){
    float age=fract(.61*t+k*26.);
    float reach=17.+36.*fract(37.1*k);
    float strength=move*(.27+.32*power+.31*coastalFront.w+.62*surge);
    p.y+=reach*4.*age*(1.-age)*strength;
    p.xz+=strength*age*63.*vec2(cos(phase),sin(phase));
    p.y-=smoothstep(.68,1.,age)*63.;
    if(move==0.)p.y-=73.;
  }
  local=position;
  point=(modelMatrix*vec4(p,1.)).xyz;
  // Scale differs across axes on a phone. Use inverse-transpose
  // normals, then bring them back from view space for world lighting.
  vec3 gradient=normalMatrix*normal;
  surface=(gradient/max(length(gradient),.00001))*mat3(viewMatrix);
  material=mark;
  energy=vec2(voice,power);
  gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
}
