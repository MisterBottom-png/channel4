varying vec3 ray;
void main(){
  vec3 p=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
  ray=p;
  gl_Position=projectionMatrix*viewMatrix*vec4(p+cameraPosition,1.);
}
