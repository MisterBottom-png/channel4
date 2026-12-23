// The last touches on every picture: bright things bleed a little light, the
// corners fall off, and there is a trace of film grain. The scene is first
// drawn with real light values, then turned into screen colours here.
import * as THREE from 'three';

const LEVELS = 5;
const PLAIN = 'varying vec2 at; void main(){ at = uv; gl_Position = vec4(position.xy, 0., 1.); }';

export function makeFinish(renderer) {
  const type = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
  const target = (samples = 0) => new THREE.WebGLRenderTarget(4, 4, { type, samples, depthBuffer: samples > 0, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const scene = target(4), small = Array.from({ length: LEVELS }, () => target());
  const flat = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const pass = (fragmentShader, uniforms, more) => new THREE.ShaderMaterial({ vertexShader: PLAIN, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false, ...more });
  // Halves the picture. The first time it keeps mostly what is bright.
  const down = pass(`varying vec2 at; uniform sampler2D from; uniform vec2 dot_; uniform float bright;
    vec3 t(float x, float y){ return min(texture2D(from, at + vec2(x, y) * dot_).rgb, vec3(12.)); }
    void main(){
      vec3 c = t(0., 0.) * .25 + (t(-1., -1.) + t(1., -1.) + t(-1., 1.) + t(1., 1.)) * .125 + (t(-2., 0.) + t(2., 0.) + t(0., -2.) + t(0., 2.)) * .0625;
      float l = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * mix(1., smoothstep(.8, 2.2, l), bright), 1.);
    }`, { from: { value: null }, dot_: { value: new THREE.Vector2() }, bright: { value: 0 } });
  const up = pass(`varying vec2 at; uniform sampler2D from; uniform vec2 dot_;
    vec3 t(float x, float y){ return texture2D(from, at + vec2(x, y) * dot_).rgb; }
    void main(){ gl_FragColor = vec4((t(0., 0.) * 4. + (t(-1., 0.) + t(1., 0.) + t(0., -1.) + t(0., 1.)) * 2. + t(-1., -1.) + t(1., -1.) + t(-1., 1.) + t(1., 1.)) / 16., 1.); }`,
  { from: down.uniforms.from, dot_: down.uniforms.dot_ }, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
  const last = pass(`varying vec2 at; uniform sampler2D from, soft; uniform float light, time, wide, flip;
    float hash(vec2 v){ vec3 p = fract(vec3(v.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    // Film-like: bright light rolls off gently instead of clipping (ACES, fitted by S. Hill).
    vec3 film(vec3 c){
      c = mat3(.59719, .07600, .02840, .35458, .90834, .13383, .04823, .01566, .83777) * c / .6;
      c = (c * (c + .0245786) - .000090537) / (c * (.983729 * c + .4329510) + .238081);
      return clamp(mat3(1.60475, -.10208, -.00327, -.53108, 1.10813, -.07276, -.07367, -.00605, 1.07602) * c, 0., 1.);
    }
    void main(){
      vec2 see = vec2(mix(at.x, 1. - at.x, flip), at.y);
      vec3 c = texture2D(from, see).rgb + texture2D(soft, see).rgb * .075;
      vec2 off = (at - vec2(.5, .52)) * vec2(min(wide, 1.7), 1.15);
      c *= mix(1., .34, smoothstep(.25, 1.15, length(off)));
      c = film(c * light);
      c = mix(c * 12.92, 1.055 * pow(max(c, 0.), vec3(1. / 2.4)) - .055, step(.0031308, c));
      float l = dot(c, vec3(.3, .6, .1)), g = hash(gl_FragCoord.xy + fract(time) * 719.) - .5;
      gl_FragColor = vec4(c + g * mix(.016, .034, smoothstep(0., .4, l) * smoothstep(1., .5, l)) * smoothstep(0., .02, light), 1.);
    }`, { from: { value: scene.texture }, soft: { value: small[0].texture }, light: { value: 1 }, time: { value: 0 }, wide: { value: 1 }, flip: { value: 0 } });

  function run(material, from, to) {
    quad.material = material;
    if (from) { down.uniforms.from.value = from.texture; down.uniforms.dot_.value.set(1 / from.width, 1 / from.height); }
    renderer.setRenderTarget(to);
    renderer.render(quad, flat);
  }
  let bleed = true;
  return {
    target: scene,
    flip(on) { last.uniforms.flip.value = on ? 1 : 0; },
    resize(w, h) {
      scene.setSize(w, h);
      small.forEach((t, i) => t.setSize(Math.max(1, w >> (i + 1)), Math.max(1, h >> (i + 1))));
      last.uniforms.wide.value = w / h;
    },
    // Slow devices: no bleeding of light, and edges smoothed less.
    simple() {
      bleed = false;
      scene.samples = 2;
      scene.dispose();
      renderer.setRenderTarget(small[0]);
      renderer.clear();
      renderer.setRenderTarget(null);
    },
    draw(light, time) {
      if (bleed) {
        small.forEach((to, i) => { down.uniforms.bright.value = i ? 0 : 1; run(down, i ? small[i - 1] : scene, to); });
        const clear = renderer.autoClear;
        renderer.autoClear = false;
        for (let i = LEVELS - 1; i > 0; i--) run(up, small[i], small[i - 1]);
        renderer.autoClear = clear;
      }
      last.uniforms.light.value = light;
      last.uniforms.time.value = time;
      run(last, null, null);
    },
  };
}
