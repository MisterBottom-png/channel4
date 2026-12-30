varying float kind;
varying vec3 vNormal;
varying vec3 vStone;
varying vec3 vWorld;
varying vec4 vSound;
varying vec3 stream;
void main(){
  kind=materialId;
  stream=vec3(fold.x*1.53846,fold.y*1.2,fold.z*6.);
  vStone=position;
  vec3 p=playStone(position,vSound);
  vNormal=mat3(modelMatrix)*normal;
  vec4 world=modelMatrix*vec4(p,1.);
  vWorld=world.xyz;
  gl_Position=projectionMatrix*viewMatrix*world;
}
