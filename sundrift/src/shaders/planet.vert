varying vec3 vLocal;
varying vec3 vSurface;
varying vec3 vView;
void main() {
  vec4 p=modelMatrix*vec4(position,1.);
  vSurface=normalize(mat3(modelMatrix)*normal);
  vLocal=position;
  vView=cameraPosition-p.xyz;
  gl_Position=projectionMatrix*viewMatrix*p;
}
