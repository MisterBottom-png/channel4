// Everything about how the scene looks: lights, glow, floor, stand, strings
// and the view.
import * as THREE from 'three';
import { makeFinish } from './finish.js';

const BLACK = 0x000000;
const BASE = 0.12;       // how thick the stand's base is

export function makeLook(canvas, settings) {
  const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;           // the scene is drawn twice, the shadows once
  const finish = makeFinish(renderer);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BLACK);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 120);

  // What the smooth surfaces see around them: a large soft window up on the
  // left, a narrow one on the right, and dark everywhere else.
  function studio() {
    const room = new THREE.Scene(), panel = (w, h, x, y, z, light) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...light), side: THREE.DoubleSide }));
      m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
    };
    room.background = new THREE.Color(0.012, 0.012, 0.014);
    panel(9, 7, -8, 8, 6, [5, 4.7, 4.3]);
    panel(1.6, 9, 11, 2, 3, [1.1, 1.25, 1.5]);
    panel(12, 1.2, 0, 3, -11, [0.5, 0.5, 0.6]);
    const maker = new THREE.PMREMGenerator(renderer), made = maker.fromScene(room, 0.03).texture;
    maker.dispose();
    return made;
  }
  scene.environment = studio();
  scene.environmentIntensity = 0.62;

  // Light: one key from the upper left that models the white, and the warm glow.
  const key = new THREE.SpotLight(0xfff1e2, 900, 0, 0.36, 0.95, 2);
  key.position.set(-8.5, 13.5, 8.5);
  key.target.position.set(0.3, 3.4, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 8; key.shadow.camera.far = 34;
  key.shadow.radius = 2.4; key.shadow.bias = -0.0008; key.shadow.normalBias = 0.07;
  const rim = new THREE.DirectionalLight(0xff7a2a, 0);
  rim.position.set(2, 3.2, -9);
  const rimLow = new THREE.PointLight(0xffa040, 0, 0, 1.6);
  rimLow.position.set(0.5, -0.6, -5);        // under the table top, so it leaves no spot on it
  // A weak cool light from behind on the right draws the edges in the dark.
  const edge = new THREE.DirectionalLight(0xb9c8e6, 0.9);
  edge.position.set(9, 6, -5);
  const across = new THREE.DirectionalLight(0xd6dae2, 0.75);
  across.position.set(9, 4, 7);
  // These stay where they are as seen by the viewer, wherever the view goes.
  const lamps = new THREE.Group();
  lamps.add(edge, across, rim, rimLow);
  scene.add(key, key.target, lamps);

  const NOISE = `
    float hash(vec2 v){ vec3 p = fract(vec3(v.xyx) * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
    float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }`;
  const wake = { value: 0 }, clock = { value: 0 };
  // The colours of the glow, from the outside in. They follow how things stand
  // between the figure and the visitor.
  const glowing = { value: [0, 1, 2, 3].map(() => new THREE.Color()) }, spread = { value: 1 };
  const MOODS = {
    hurt: [[0.030, 0.025, 0.028], [0.075, 0.012, 0.010], [0.34, 0.030, 0.012], [0.62, 0.095, 0.015]],
    plain: [[0.050, 0.045, 0.045], [0.12, 0.034, 0.018], [0.48, 0.105, 0.018], [0.95, 0.42, 0.045]],
    loved: [[0.066, 0.056, 0.050], [0.17, 0.068, 0.028], [0.58, 0.20, 0.036], [1.15, 0.66, 0.14]],
  };
  let mood = 0;
  function setMood(trust) {
    mood = trust;
    const other = trust < 0 ? MOODS.hurt : MOODS.loved, t = Math.min(1, Math.abs(trust) * 1.3);
    glowing.value.forEach((c, i) => c.setRGB(...MOODS.plain[i].map((v, j) => v + (other[i][j] - v) * t)));
    spread.value = 1 + 0.16 * trust;
    rim.color.copy(glowing.value[2]).multiplyScalar(1 / glowing.value[2].r);
    rimLow.color.copy(glowing.value[3]).multiplyScalar(1 / glowing.value[3].r);
  }
  setMood(0);

  // White plaster. Creases are darker and warmer (baked into the models), and
  // when the glow is behind it, thin edges let some of that light through.
  const white = new THREE.MeshPhysicalMaterial({ color: 0xe8e2da, roughness: 0.58, metalness: 0, clearcoat: 0.12, clearcoatRoughness: 0.45, vertexColors: true });
  white.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wake, glowing });
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float wake; uniform vec3 glowing[4];\nvoid main() {')
      .replace('#include <color_fragment>', `
        float open_ = vColor.r;
        diffuseColor.rgb *= mix(vec3(.30, .19, .155), vec3(1.), smoothstep(.12, .98, open_));`)
      .replace('#include <emissivemap_fragment>', `
        float edge_ = 1. - abs(dot(normalize(normal), normalize(vViewPosition)));
        totalEmissiveRadiance += wake * open_ * glowing[2] * (.55 * pow(edge_, 3.2) + .04);`);
  };
  const black = new THREE.MeshPhysicalMaterial({ color: 0x232225, roughness: 0.55, metalness: 0, specularIntensity: 0.3, side: THREE.DoubleSide });
  black.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n        reflectedLight.directSpecular *= .3;');
  };

  // `cast` is the outline of hand, figure and strings as seen from a low light
  // in front of them, which throws their shadow on the wall.
  const caster = new THREE.PerspectiveCamera(46, 1.25, 1, 60), thrown = { value: null }, castBy = { value: new THREE.Matrix4() }, castHow = { value: 0 };
  const outlineOf = new THREE.WebGLRenderTarget(640, 512, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const plainWhite = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  thrown.value = outlineOf.texture;

  // A wall far behind, with a warm light low on it, at the table's edge. The
  // light falls off softly and breathes very slowly, like embers.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.ShaderMaterial({
    depthWrite: false, toneMapped: false, uniforms: { wake, glowing, spread, clock, thrown, castBy, castHow },
    vertexShader: 'varying vec2 p; varying vec4 shade; uniform mat4 castBy; void main(){ p = position.xy + vec2(0., 30.); shade = castBy * modelMatrix * vec4(position, 1.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec2 p; varying vec4 shade; uniform sampler2D thrown; uniform float wake, spread, clock, castHow; uniform vec3 glowing[4]; ${NOISE}
      void main(){
        vec2 q = p / spread;
        float drift = noise(q * .16 + vec2(clock * .035, -clock * .02)) - .5, near = length(vec2(q.x * .74, q.y)) + drift * 1.5, wide = length(vec2(q.x * .56, q.y * .84)) + drift * 2.2;
        float plaster = .95 + .07 * noise(p * vec2(.5, .38)) + .04 * noise(p * 2.1) + .025 * noise(p * 7.);
        float alive = 1. + .05 * sin(clock * .7) + .03 * sin(clock * 1.13);
        vec3 c = glowing[0] * exp(-dot(p * vec2(.045, .036), p * vec2(.045, .036)));
        c += glowing[1] * exp(-wide * wide / 85.);
        c += glowing[2] * exp(-near * near / 27.) * alive;
        c += glowing[3] * exp(-near * near / 6.5) * alive;
        // The big soft shadow of the hand and the figure.
        vec2 s = shade.xy / shade.w;
        float dark = 0.;
        if (castHow > 0. && all(greaterThan(s, vec2(0.))) && all(lessThan(s, vec2(1.)))) {
          for (int i = 0; i < 8; i++) { float a = float(i) * 2.4, r = sqrt((float(i) + .5) / 8.) * .013; dark += textureLod(thrown, s + vec2(cos(a), sin(a)) * r, 2.).r / 8.; }
        }
        c *= 1. - castHow * dark;
        c *= plaster * smoothstep(-.05, .22, p.y);                    // the table's edge, a little out of focus
        gl_FragColor = vec4(c * wake * (.55 + .45 * wake), 1.);
      }`,
  }));
  glow.position.set(0.4, 30, -26);
  glow.renderOrder = -1;
  const backdrop = new THREE.Group();              // turns with the view: level horizon
  backdrop.add(glow);
  scene.add(backdrop);

  // A dark polished wooden table. It mirrors the scene softly: `mirror` holds
  // the scene as seen from below the table top.
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: finish.target.texture.type, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const under = new THREE.PerspectiveCamera(), mirrored = { value: new THREE.Matrix4() }, seenIn = { value: mirror.texture }, mirrorHow = { value: 1 };
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1d15, roughness: 0.62, metalness: 0, envMapIntensity: 0.12, dithering: true });
  wood.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { wake, glowing, mirrored, seenIn, mirrorHow });
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec2 spot; varying vec4 facing_; uniform mat4 mirrored;\nvoid main() { spot = position.xy; facing_ = mirrored * modelMatrix * vec4(position, 1.);');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying vec2 spot; varying vec4 facing_; uniform float wake; uniform vec3 glowing[4]; uniform sampler2D seenIn; uniform float mirrorHow; ${NOISE}
        float grain_;
        void main() {`)
      .replace('#include <color_fragment>', `
        float warp = noise(spot * vec2(.12, .5)) * 2.4;
        float rings = noise(vec2(spot.x * .16, spot.y * 2.2 + warp)), fine = noise(vec2(spot.x * .7, spot.y * 17.)), pore = noise(vec2(spot.x * 2.2, spot.y * 48.));
        grain_ = .42 + .62 * rings + .30 * fine + .16 * pore;
        diffuseColor.rgb *= grain_;`)
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n        reflectedLight.directSpecular *= .05;')   // the mirror does this better
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * (.85 + .3 * fine);')
      .replace('#include <opaque_fragment>', `
        // The mirror image, pulled long and blurred the way worn varnish does.
        if (mirrorHow > 0.) {
        vec2 at_ = facing_.xy / facing_.w + vec2(fine - .5, rings - .5) * vec2(.004, .010);
        vec3 back = vec3(0.); float sum = 0.;
        for (int i = -3; i <= 3; i++) { float f = float(i), k = exp(-f * f / 5.); back += textureLod(seenIn, at_ + vec2(0., f * .006), 1.6).rgb * k; sum += k; }
        float graze = pow(1. - abs(dot(normalize(vViewPosition), normalize(normal))), 3.);
        outgoingLight += min(back / sum, vec3(1.2)) * (.018 + .20 * graze) * mix(1., .25, smoothstep(-1., -8., spot.y)) * (.55 + .55 * grain_);
        }
        #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).translate(0, -50, 0), wood)      // it reaches past the viewer;
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 4;
  floor.receiveShadow = true;
  backdrop.add(floor);

  // Dust, drifting slowly. It only shows where light falls on it.
  const DUST = 190, dustAt = new Float32Array(DUST * 3), dustKind = new Float32Array(DUST * 2);
  for (let i = 0, n = 11; i < DUST; i++) {
    const next = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    dustAt.set([(next() - 0.5) * 17, next() * 9.5, (next() - 0.5) * 11], i * 3);
    dustKind.set([next(), next() ** 3], i * 2);
  }
  const dustShape = new THREE.BufferGeometry();
  dustShape.setAttribute('position', new THREE.BufferAttribute(dustAt, 3));
  dustShape.setAttribute('kind', new THREE.BufferAttribute(dustKind, 2));
  const dotSize = { value: 1 };
  const dust = new THREE.Points(dustShape, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: { wake, clock, glowing, dotSize },
    vertexShader: `attribute vec2 kind; uniform float wake, clock, dotSize; uniform vec3 glowing[4]; varying vec3 light;
      void main(){
        float t = clock * (.04 + .05 * kind.x), a = kind.x * 40.;
        vec3 p = position + vec3(sin(t * 2.1 + a) * .7 + sin(t * .9 + a * 2.) * .5, 0., cos(t * 1.7 + a) * .6);
        p.y = mod(position.y + t * 1.6 * (kind.x - .35) + sin(t * 3. + a) * .2, 9.5);
        vec3 beam = normalize(vec3(8.8, -10.1, -8.5)), off = p - vec3(-8.5, 13.5, 8.5);
        float lit = smoothstep(4.8, .6, length(cross(off, beam))), warm = exp(-dot(p.xy - vec2(.4, 1.), p.xy - vec2(.4, 1.)) / 30.);
        light = (vec3(.30, .28, .25) * lit * .55 + glowing[3] * warm * wake * .22) * (.35 + .65 * sin(t * 5. + a) * sin(t * 5. + a));
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_Position = projectionMatrix * v;
        gl_PointSize = dotSize * (.022 + .05 * kind.y) / -v.z;
      }`,
    fragmentShader: 'varying vec3 light; void main(){ float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(light * smoothstep(1., .1, d), 1.); }',
  }));
  dust.frustumCulled = false;
  scene.add(dust);

  // Stand: one solid matte pole with a shallow groove down its front. It curves
  // out into a thin flat base.
  const post = new THREE.Group(), W = 0.27, D = 0.22;       // half its width and depth
  const section = (grow) => {                               // seen from above
    const w = W + grow, d = D + grow, r = 0.07, g = 0.15, path = new THREE.Shape();
    path.moveTo(-w + r, -d).lineTo(w - r, -d).quadraticCurveTo(w, -d, w, -d + r).lineTo(w, d - r * 0.6);
    path.quadraticCurveTo(w, d, w - r * 0.6, d).lineTo(g + 0.04, d);
    path.bezierCurveTo(g, d - 0.13, -g, d - 0.13, -g - 0.04, d);
    path.lineTo(-w + r * 0.6, d).quadraticCurveTo(-w, d, -w, d - r * 0.6).lineTo(-w, -d + r).quadraticCurveTo(-w, -d, -w + r, -d);
    return path.getPoints(10);
  };
  // Walls through a row of sections: [height, how much wider].
  const walls = (rows) => {
    const at = [], index = [], n = section(0).length;
    for (const [y, grow] of rows) for (const q of section(grow)) at.push(q.x, y, q.y);
    for (let r = 0; r + 1 < rows.length; r++) for (let i = 0; i < n - 1; i++) {
      const a = r * n + i, b = a + n;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, black);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  const CURVE = 0.34, SPREAD = 0.13, INSIDE = 0.3;          // INSIDE: how far it goes up into the wrist
  const shaft = walls([[0, 0], [1, 0]]);
  const foot = walls(Array.from({ length: 12 }, (_, i) => {
    const a = i / 11 * Math.PI / 2;
    return [BASE + CURVE * (1 - Math.cos(a)), SPREAD * (1 - Math.sin(a))];
  }));
  // When the pole leans, the foot bends with it: not at all where it meets the
  // base, fully where it meets the pole.
  const straight = foot.geometry.attributes.position.array.slice();
  function bendFoot(lean) {
    const at = foot.geometry.attributes.position;
    for (let i = 0; i < straight.length; i += 3) {
      const x = straight[i], y = straight[i + 1], u = (y - BASE) / CURVE, a = lean * u * u * (3 - 2 * u);
      at.array[i] = x * Math.cos(a) - y * Math.sin(a);
      at.array[i + 1] = x * Math.sin(a) + y * Math.cos(a);
    }
    at.needsUpdate = true;
  }
  foot.frustumCulled = false;
  shaft.position.y = BASE + CURVE;
  post.add(shaft);
  post.position.set(settings.postX, 0, 0);
  foot.position.x = settings.postX;
  scene.add(post, foot);
  const outline = (pts) => pts.map(([x, z]) => new THREE.Vector2(x, z));
  const frame = new THREE.Shape(outline([[0.42, -0.38], [0.42, 0.38], [-0.55, 0.40], [-2.35, 2.15], [-4.5, 1.65], [-3.9, 0.35], [-1.5, -0.10], [-0.45, -0.38]]));
  frame.holes.push(new THREE.Path(outline([[-1.25, 0.5], [-3.55, 0.72], [-3.85, 1.42], [-2.5, 1.74]])));
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: BASE - 0.03, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2 }), black);
  base.rotation.x = Math.PI / 2;
  base.position.set(settings.postX, BASE - 0.015, 0);
  base.castShadow = base.receiveShadow = true;
  scene.add(base);

  function addModel(root) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      o.material = white;
      o.castShadow = o.receiveShadow = true;
      o.frustumCulled = false;
    });
    scene.add(root);
  }

  // Strings are thin ribbons that always face the viewer and sag when slack.
  // Their edges fade out, so they stay fine at any size, and they shine when tight.
  const BITS = 10, ROOM = 2.2;            // ROOM: how much wider the ribbon is than the string
  let lines = null;
  function makeLines(n) {
    const geo = new THREE.BufferGeometry(), index = [], many = n * (BITS + 1) * 2, over = new Float32Array(many * 2);
    for (let i = 0; i < many; i++) over.set([i % 2 ? 1 : -1, (Math.floor(i / 2) % (BITS + 1)) / BITS], i * 2);
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(many * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('shine', new THREE.BufferAttribute(new Float32Array(many), 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('over', new THREE.BufferAttribute(over, 2));
    for (let k = 0; k < n; k++) for (let i = 0; i < BITS; i++) {
      const a = (k * (BITS + 1) + i) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(index);
    lines = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, uniforms: { wake, glowing, clock },
      vertexShader: `attribute float shine; attribute vec2 over; varying float tight; varying vec2 on; varying vec3 at;
        void main(){ tight = shine; on = over; at = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
      fragmentShader: `varying float tight; varying vec2 on; varying vec3 at; uniform float wake, clock; uniform vec3 glowing[4];
        void main(){
          float edge = abs(on.x) * ${ROOM.toFixed(1)}, soft = 1. - smoothstep(.55, 1.55, edge), round_ = sqrt(max(0., 1. - edge * edge * .6));
          float silk = .85 + .15 * sin(at.y * 23. + at.x * 7.);
          vec3 c = vec3(.46, .44, .41) * silk * (.45 + .55 * round_) * smoothstep(-1., 5., at.y + 1.2);
          c += wake * glowing[3] * .10 * exp(-dot(at.xy - vec2(.4, .6), at.xy - vec2(.4, .6)) / 16.);
          c += tight * (vec3(.75, .70, .62) + wake * glowing[2] * .5) * (.5 + .5 * round_);
          gl_FragColor = vec4(c, soft * .92);
        }`,
    }));
    lines.frustumCulled = false;
    lines.renderOrder = 2;
    scene.add(lines);
  }
  const side = new THREE.Vector3(), along = new THREE.Vector3(), eye = new THREE.Vector3();
  // Each entry is { slot, from, to, slack } for a whole string, or
  // { slot, points, thin } for a cut piece. Slots not named are not drawn.
  const dots = Array.from({ length: BITS + 1 }, () => new THREE.Vector3());
  function drawLines(list) {
    const buf = lines.geometry.attributes.position, arr = buf.array, shine = lines.geometry.attributes.shine;
    arr.fill(0);
    // Never thinner than about one pixel, or it would flicker.
    const thin = Math.max(0.0078, 0.5 * pixel) * ROOM;
    for (const l of list) {
      if (l.points) dots.forEach((d, i) => d.set(...l.points[i]));
      else {
        sag(l);
        // Held in its hand: two straight parts, as firmly as it holds.
        if (l.through) dots.forEach((d, i) => {
          const t = i / BITS * 2, [a, b, u] = t < 1 ? [l.from, l.through, t] : [l.through, l.to, t - 1];
          d.lerp(eye.set(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u), l.hold);
        });
      }
      const half = thin * (l.thin ?? 1);
      let o = l.slot * (BITS + 1) * 6;
      shine.array.fill(l.shine ?? 0, o / 3, o / 3 + (BITS + 1) * 2);
      for (let i = 0; i <= BITS; i++) {
        along.subVectors(dots[Math.min(i + 1, BITS)], dots[Math.max(i - 1, 0)]);
        side.crossVectors(along, eye.subVectors(dots[i], camera.position)).normalize();
        const p = dots[i];
        arr[o++] = p.x - side.x * half; arr[o++] = p.y - side.y * half; arr[o++] = p.z - side.z * half;
        arr[o++] = p.x + side.x * half; arr[o++] = p.y + side.y * half; arr[o++] = p.z + side.z * half;
      }
    }
    buf.needsUpdate = shine.needsUpdate = true;
  }
  function sag(l) {
    along.set(l.to[0] - l.from[0], l.to[1] - l.from[1], l.to[2] - l.from[2]);
    const deep = Math.sqrt(Math.max(l.slack, 0) * (along.length() || 1) * 0.375);
    eye.set(...l.from).sub(camera.position);
    side.crossVectors(along, eye).normalize();
    dots.forEach((d, i) => {
      const t = i / BITS, bow = 4 * t * (1 - t) * deep;
      d.set(l.from[0] + along.x * t, l.from[1] + along.y * t, l.from[2] + along.z * t).addScaledVector(side, bow * (l.slot % 2 ? 0.4 : -0.4));
      d.y = Math.max(d.y - bow * 0.35, 0.02);
    });
  }

  // The view: how near, what it looks at, how high it stands and how far round.
  const WIDE = { near: 1, x: 0.15, y: 3.5, high: 0.13, side: -0.1, round: 0, room: 5.1 };      // `round`: turned about the figure, `room`: half the width it needs
  const focus = new THREE.Vector3(), away = new THREE.Vector3(), shot = { ...WIDE }, turning = {};
  let flipped = false, roomy = [24, 5];
  let goal = WIDE, drawnAt = 0;
  let full = 24, pixel = 0.01, ratio = Math.min(globalThis.devicePixelRatio || 1, 1.75), quality = 2;
  // `bottom` is how many pixels the controls cover: the sculpture sits above.
  let bottom = 0;
  function resize(covered) {
    if (Number.isFinite(covered)) bottom = covered;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, free = Math.max(1 - bottom / h, 0.4);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(camera.fov * Math.PI / 360);
    roomy = [4.95 / (half * free), 1 / (half * camera.aspect)];
    full = Math.max(roomy[0], roomy[1] * 5.1);      // fit height and width
    pixel = 2 * half * full / (h * ratio);
    camera.setViewOffset(w, h, 0, bottom / 2, w, h);
    finish.resize(Math.round(w * ratio), Math.round(h * ratio));
    mirror.setSize(Math.max(64, Math.round(w * ratio / (4 - quality))), Math.max(64, Math.round(h * ratio / (4 - quality))));
    dotSize.value = h * ratio / half / 2;
  }
  // Where the view should go. It glides there, or is there at once.
  function setShot(to, at_once = false) {
    goal = { ...WIDE, ...to };
    if (at_once) for (const k in WIDE) { shot[k] = goal[k]; turning[k] = 0; }
  }
  function glide(dt) {
    const w = 1.5, e = Math.exp(-w * dt);
    for (const k in WIDE) {
      const v = turning[k] ?? 0, off = shot[k] - goal[k], t = (v + w * off) * dt;
      shot[k] = goal[k] + (off + t) * e;
      turning[k] = (v - w * t) * e;
    }
    focus.set(shot.x, shot.y, 0);
    away.set(shot.side, shot.high, 1).normalize().applyAxisAngle(THREE.Object3D.DEFAULT_UP, shot.round);
  }
  function moveCamera(time, calm) {
    clock.value = calm ? 0 : time;
    glide(Math.min(Math.max(time - drawnAt, 0), 0.1));
    drawnAt = time;
    key.target.position.y = 3.4 + (shot.y - WIDE.y) * 0.8;      // the light follows it up
    const far = Math.max(roomy[0], roomy[1] * shot.room) * shot.near;
    const a = calm ? 0 : Math.sin(time * 0.11) * 0.035, b = calm ? 0 : Math.sin(time * 0.083) * 0.012;
    camera.position.copy(away).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).multiplyScalar(far).add(focus);
    camera.position.y = Math.max(0.5, camera.position.y + b * far);
    camera.lookAt(focus);
    lamps.rotation.y = backdrop.rotation.y = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z);
  }

  // Puppet mode: the big hand floats, and the picture can be flipped like a mirror.
  function setFront(on, flip = false) {
    post.visible = foot.visible = base.visible = !on;
    flipped = on && flip;
    finish.flip(flipped);
  }
  function setPost(p) {
    post.rotation.z = p.lean;
    bendFoot(p.lean);
    shaft.scale.y = p.height - BASE - CURVE + INSIDE;
  }
  // `w`: 0 is full black, 1 is the full orange glow. `light` dims everything.
  function setWake(w, light = 1) {
    brightness = light;
    const e = w * w * (3 - 2 * w);
    wake.value = e;
    rim.intensity = 1.5 * e;
    rimLow.intensity = 9 * e;
  }
  const UP = new THREE.Vector3(), aim = new THREE.Vector3();
  const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
  function drawShadow() {
    castHow.value = level ? 0 : 0.5;
    if (level || wake.value < 0.005) return;
    caster.position.set(4.2, 4.6, 29 - 8 * wake.value).applyAxisAngle(THREE.Object3D.DEFAULT_UP, shot.round);      // it grows as the figure wakes
    caster.lookAt(0.2, 0.7 + shot.y, 0);
    caster.updateMatrixWorld();
    castBy.value.copy(HALF).multiply(caster.projectionMatrix).multiply(caster.matrixWorldInverse);
    backdrop.visible = dust.visible = false;
    scene.overrideMaterial = plainWhite;
    renderer.setRenderTarget(outlineOf);
    renderer.render(scene, caster);
    scene.overrideMaterial = null;
    backdrop.visible = dust.visible = true;
  }
  // The scene upside down, as the table sees it.
  function drawMirror() {
    if (!mirrorHow.value) return;
    camera.updateMatrixWorld();
    camera.getWorldDirection(aim).add(camera.position);
    under.position.copy(camera.position).setY(-camera.position.y);
    under.up.copy(UP.set(0, 1, 0).applyQuaternion(camera.quaternion)).setY(-UP.y);
    under.lookAt(aim.x, -aim.y, aim.z);
    under.updateMatrixWorld();
    under.projectionMatrix.copy(camera.projectionMatrix);
    under.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrored.value.copy(HALF).multiply(under.projectionMatrix).multiply(under.matrixWorldInverse);
    floor.visible = dust.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, under);
    floor.visible = dust.visible = true;
  }
  const spot = new THREE.Vector3();
  function toScreen(p) {
    spot.set(...p).project(camera);
    return [((flipped ? -spot.x : spot.x) + 1) / 2 * canvas.clientWidth, (1 - spot.y) / 2 * canvas.clientHeight];
  }
  // Slow devices: softer shadows and mirror first and none on the wall, then no
  // bleeding of light and rougher edges, then no mirror, then fewer pixels.
  let level = 0, brightness = 1;
  function easeLoad() {
    level++;
    if (level === 1) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; quality = 0; resize(); }
    else if (level === 2) finish.simple();
    else if (level === 3) mirrorHow.value = 0;
    else if (ratio > 0.75) { ratio = ratio > 1 ? Math.max(1, ratio - 0.5) : 0.75; resize(); }
    return level;
  }
  resize();
  setWake(0);
  return { scene, camera, renderer, addModel, makeLines, drawLines, resize, moveCamera, setShot, setPost, setFront, setWake, setMood, toScreen, easeLoad,
    get mood() { return mood; }, get eyes() { return camera.position; },
    render(time = 0) {
      renderer.shadowMap.needsUpdate = true;
      drawShadow();
      drawMirror();
      renderer.setRenderTarget(finish.target);
      renderer.render(scene, camera);
      finish.draw(brightness, time);
    } };
}
