attribute float materialId;
varying float kind;
varying vec3 vNormal;
varying vec3 vStone;
varying vec3 vWorld;
uniform float time;
uniform float energy;
uniform float beat;
void main(){
  vec3 p=position;
  kind=materialId;
  vStone=p;
  if(kind>4.5&&kind<5.5) {
    p.x+=.027*sin(.7*time+1.6*p.z+.74*p.y);
    p.y+=.028*sin(2.42*p.x+time*1.73+.94*p.z);
  }
  if(kind>6.5&&kind<7.5){
    p.y+=.091*sin(2.11*time+18.47*p.x)+.05*beat;
  }
  if(kind>8.5&&kind<9.5||kind>12.5&&kind<13.5) {
    float a=smoothstep(.72,5.5,p.y);
    p.x+=a*.121*sin(1.53*time+p.y*.92+.72*p.z);
    p.z+=a*.13*sin(.71*time+p.x+p.z*2.46);
  }
  vNormal=mat3(modelMatrix)*normal;
  vec4 world=modelMatrix*vec4(p,1.);
  vWorld=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
