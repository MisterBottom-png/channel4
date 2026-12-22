// Everything about how the scene looks: lights, glow, floor, stand, strings
// and the view.
import * as THREE from 'three';

const BLACK = 0x000000;
const BASE = 0.12;       // how thick the stand's base is

export function makeLook(canvas, settings) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BLACK);
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 120);

  // Light: one soft key from the upper left, a faint fill, and the warm glow.
  const key = new THREE.SpotLight(0xfff4ea, 640, 0, 0.36, 0.9, 2);
  key.position.set(-7, 13, 11);
  key.target.position.set(0.3, 3.6, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 8; key.shadow.camera.far = 34;
  key.shadow.radius = 7; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.11;
  const fill = new THREE.HemisphereLight(0xdfe6f2, 0x3a3431, 0.62);
  const rim = new THREE.DirectionalLight(0xff7a2a, 0);
  rim.position.set(2, 3.5, -9);
  const rimLow = new THREE.PointLight(0xffa040, 0, 0, 1.6);
  rimLow.position.set(0.5, -0.6, -5);        // under the table top, so it leaves no spot on it
  // A weak cool light from the right, so the black stand shows in the dark.
  const edge = new THREE.DirectionalLight(0xd6dae2, 1.15);
  edge.position.set(9, 5, 6);
  scene.add(key, key.target, fill, edge, rim, rimLow);

  const white = new THREE.MeshStandardMaterial({ color: 0xe9e5e0, roughness: 0.72, metalness: 0 });
  // Matte: little shine, or the warm light from behind would turn it orange.
  const black = new THREE.MeshPhysicalMaterial({ color: 0x3d3c3e, roughness: 0.8, metalness: 0, specularIntensity: 0.3, side: THREE.DoubleSide });

  // A grey wall far behind, with a small warm light low on it, at the table's
  // edge. The light falls off softly, the way it does on a real wall.
  const NOISE = `
    float hash(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
    float noise(vec2 v){ vec2 i = floor(v), f = fract(v); f = f * f * (3. - 2. * f);
      return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x), mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y); }`;
  const wake = { value: 0 }, dim = { value: 1 };
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.ShaderMaterial({
    depthWrite: false, toneMapped: false, uniforms: { wake, dim },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy + vec2(0., 30.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec2 p; uniform float wake, dim; ${NOISE}
      void main(){
        float near = length(vec2(p.x * .80, p.y * 1.0)), wide = length(vec2(p.x * .62, p.y * .86));
        float plaster = .96 + .045 * noise(p * vec2(.5, .38)) + .03 * noise(p * 2.1);
        // Grey wall, darker towards the corners; warm light laid over it.
        vec3 c = vec3(.365, .335, .322) * exp(-dot(p * vec2(.037, .027), p * vec2(.037, .027)));
        c = mix(c, vec3(.56, .30, .215), .80 * exp(-wide * wide / 78.));
        c = mix(c, vec3(.94, .41, .17), .95 * exp(-near * near / 30.));
        c = mix(c, vec3(1., .70, .29), .95 * exp(-near * near / 7.5));
        c *= plaster;
        c = mix(vec3(.13, .055, .04), c, smoothstep(-.02, .16, p.y));       // the table's edge, a little out of focus
        gl_FragColor = vec4(c * wake * dim + (hash(gl_FragCoord.xy) - .5) / 90. * wake * dim, 1.);
      }`,
  }));
  glow.position.set(0.4, 30, -26);
  glow.renderOrder = -1;
  const backdrop = new THREE.Group();              // turns with the view: level horizon
  backdrop.add(glow);
  scene.add(backdrop);

  // A dark wooden table. Near the wall it catches the warm light.
  const wood = new THREE.MeshLambertMaterial({ color: 0x1c1815, emissive: BLACK, dithering: true });
  wood.onBeforeCompile = (shader) => {
    shader.uniforms.wake = wake;
    shader.vertexShader = shader.vertexShader.replace('void main() {', 'varying vec2 spot; void main() { spot = position.xy;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', `varying vec2 spot; uniform float wake; ${NOISE}\nvoid main() {`)
      .replace('#include <emissivemap_fragment>', `
        float grain = .80 + .22 * noise(spot * vec2(.22, 2.6)) + .16 * noise(spot * vec2(.9, 11.));
        diffuseColor.rgb *= grain;
        float off = 30. - spot.y, across = spot.x - .4;       // how far from the wall, and from the light
        totalEmissiveRadiance = wake * grain * (vec3(.030, .0085, .0045) * exp(-off / 7.) * exp(-across * across / 110.)
          + vec3(.0105, .0068, .0056) * exp(-off / 40.) * exp(-across * across / 800.));`);
  };
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), wood);
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 4;
  floor.receiveShadow = true;
  backdrop.add(floor);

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
  const BITS = 10;
  let lines = null;
  function makeLines(n) {
    const geo = new THREE.BufferGeometry(), index = [];
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * (BITS + 1) * 6), 3).setUsage(THREE.DynamicDrawUsage));
    for (let k = 0; k < n; k++) for (let i = 0; i < BITS; i++) {
      const a = (k * (BITS + 1) + i) * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    geo.setIndex(index);
    lines = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xa9a49e, side: THREE.DoubleSide }));
    lines.frustumCulled = false;
    scene.add(lines);
  }
  const side = new THREE.Vector3(), along = new THREE.Vector3(), eye = new THREE.Vector3();
  // Each entry is { slot, from, to, slack } for a whole string, or
  // { slot, points, thin } for a cut piece. Slots not named are not drawn.
  const dots = Array.from({ length: BITS + 1 }, () => new THREE.Vector3());
  function drawLines(list) {
    const buf = lines.geometry.attributes.position, arr = buf.array;
    arr.fill(0);
    // Never thinner than about one pixel, or it would flicker.
    const thin = Math.max(0.0085, 0.55 * pixel);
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
      for (let i = 0; i <= BITS; i++) {
        along.subVectors(dots[Math.min(i + 1, BITS)], dots[Math.max(i - 1, 0)]);
        side.crossVectors(along, eye.subVectors(dots[i], camera.position)).normalize();
        const p = dots[i];
        arr[o++] = p.x - side.x * half; arr[o++] = p.y - side.y * half; arr[o++] = p.z - side.z * half;
        arr[o++] = p.x + side.x * half; arr[o++] = p.y + side.y * half; arr[o++] = p.z + side.z * half;
      }
    }
    buf.needsUpdate = true;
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

  const focus = new THREE.Vector3(0.15, 3.5, 0), away = new THREE.Vector3(-0.1, 0.13, 1).normalize();
  let far = 24, pixel = 0.01, ratio = Math.min(globalThis.devicePixelRatio || 1, 2);
  // `bottom` is how many pixels the controls cover: the sculpture sits above.
  let bottom = 0;
  function resize(covered) {
    if (Number.isFinite(covered)) bottom = covered;
    const w = canvas.clientWidth || 1, h = canvas.clientHeight || 1, free = Math.max(1 - bottom / h, 0.4);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    const half = Math.tan(camera.fov * Math.PI / 360);
    far = Math.max(4.95 / (half * free), 5.1 / (half * camera.aspect));      // fit height and width
    pixel = 2 * half * far / (h * ratio);
    camera.setViewOffset(w, h, 0, bottom / 2, w, h);
  }
  function moveCamera(time, calm) {
    const a = calm ? 0 : Math.sin(time * 0.11) * 0.035, b = calm ? 0 : Math.sin(time * 0.083) * 0.012;
    camera.position.copy(away).applyAxisAngle(THREE.Object3D.DEFAULT_UP, a).multiplyScalar(far).add(focus);
    camera.position.y += b * far;
    camera.lookAt(focus);
    backdrop.rotation.y = Math.atan2(camera.position.x - focus.x, camera.position.z - focus.z);
  }

  function setPost(p) {
    post.rotation.z = p.lean;
    bendFoot(p.lean);
    shaft.scale.y = p.height - BASE - CURVE + INSIDE;
  }
  // `w`: 0 is full black, 1 is the full orange glow. `light` dims everything.
  function setWake(w, light = 1) {
    renderer.toneMappingExposure = light;
    const e = w * w * (3 - 2 * w);
    wake.value = e;
    dim.value = light;
    rim.intensity = 1.1 * e;
    rimLow.intensity = 6 * e;
  }
  const spot = new THREE.Vector3();
  function toScreen(p) {
    spot.set(...p).project(camera);
    return [(spot.x + 1) / 2 * canvas.clientWidth, (1 - spot.y) / 2 * canvas.clientHeight];
  }
  // Slow devices: softer shadows first, then fewer pixels.
  let level = 0;
  function easeLoad() {
    level++;
    if (level === 1) { key.shadow.mapSize.set(1024, 1024); key.shadow.map?.dispose(); key.shadow.map = null; }
    else if (ratio > 0.75) { ratio = ratio > 1 ? Math.max(1, ratio - 0.5) : 0.75; resize(); }
    return level;
  }
  resize();
  setWake(0);
  return { scene, camera, renderer, addModel, makeLines, drawLines, resize, moveCamera, setPost, setWake, toScreen, easeLoad,
    render() { renderer.render(scene, camera); } };
}
