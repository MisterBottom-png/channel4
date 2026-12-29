attribute vec4 color;
uniform float wind;
uniform float time;
uniform float velocity;
varying vec3 vPaint;
varying vec3 vN;
varying vec3 vPosition;
varying float vFinish;

void main() {
  vec3 p = position;
  vec3 n = normal;
  if (wind>.5) {
    float w = clamp(-p.x / 1.65, 0., 1.);
    float phase = p.x*5.7 + 4.4*time;
    float curl = .072 + velocity*.05;
    p.y += w * (curl * sin(phase) + .073*sin(phase*1.73+.8));
    p.z += w * .11 * sin(phase*.66);
    n.y -= w * .25*cos(phase);
  }
  vPaint = color.rgb;
  vFinish = floor(uv.x*8.);
  vN = normalize(normalMatrix*n);
  vec4 mv = modelViewMatrix*vec4(p,1.);
  vPosition = mv.xyz;
  gl_Position = projectionMatrix*mv;
}
