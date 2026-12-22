// Everything about how the scene looks: lights, glow, floor, stand, strings
// and the view.
import * as THREE from 'three';

const BLACK = 0x000000;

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
  key.shadow.radius = 7; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.045;
  const fill = new THREE.HemisphereLight(0xdfe6f2, 0x3a3431, 0.62);
  const rim = new THREE.DirectionalLight(0xff7a2a, 0);
  rim.position.set(2, 3.5, -9);
  const rimLow = new THREE.PointLight(0xffa040, 0, 0, 1.6);
  rimLow.position.set(0.5, 1.2, -5);
  // A weak cool light from the right, so the black stand shows in the dark.
  const edge = new THREE.DirectionalLight(0xc9d6ee, 0.9);
  edge.position.set(9, 5, 6);
  scene.add(key, key.target, fill, edge, rim, rimLow);

  const white = new THREE.MeshStandardMaterial({ color: 0xe9e5e0, roughness: 0.72, metalness: 0 });
  const black = new THREE.MeshStandardMaterial({ color: 0x232327, roughness: 0.6, metalness: 0.15 });

  // The glow stands far behind everything, brightest just above the floor.
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(160, 60), new THREE.ShaderMaterial({
    depthWrite: false, toneMapped: false,
    uniforms: { wake: { value: 0 } },
    vertexShader: 'varying vec2 p; void main(){ p = position.xy + vec2(0., 30.); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `
      varying vec2 p; uniform float wake;
      float grain(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){
        float d = length(vec2(p.x * .62, p.y * 1.3)) / 15.;
        vec3 c = mix(vec3(1., .66, .20), vec3(.86, .34, .13), smoothstep(0., .42, d));
        c = mix(c, vec3(.30, .19, .16), smoothstep(.32, .95, d));
        c = mix(c, vec3(.13, .12, .12), smoothstep(.85, 1.7, d));
        gl_FragColor = vec4(c * wake + (grain(gl_FragCoord.xy) - .5) / 200. * wake, 1.);
      }`,
  }));
  glow.position.set(0.4, 30, -26);
  glow.renderOrder = -1;
  const backdrop = new THREE.Group();              // turns with the view: level horizon
  backdrop.add(glow);
  scene.add(backdrop);

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 60),
    new THREE.MeshLambertMaterial({ color: 0x0b0807, emissive: 0x1d0906 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = 4;
  floor.receiveShadow = true;
  backdrop.add(floor);

  // Stand: an open channel for the post, on a flat angled frame.
  const post = new THREE.Group(), T = 0.07, W = 0.56, D = 0.5;
  const plate = (w, d, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 1, d), black);
    m.position.set(x, 0.5, z);
    m.castShadow = m.receiveShadow = true;
    post.add(m);
  };
  plate(W, T, 0, -D / 2); plate(T, D, -W / 2 + T / 2, 0); plate(T, D, W / 2 - T / 2, 0);
  post.position.set(settings.postX, 0, 0);
  scene.add(post);
  const outline = (pts) => pts.map(([x, z]) => new THREE.Vector2(x, z));
  const frame = new THREE.Shape(outline([[0.42, -0.4], [0.42, 0.34], [-0.55, 0.34], [-2.35, 2.15], [-4.5, 1.65], [-3.9, 0.35], [-1.5, -0.12], [-0.45, -0.4]]));
  frame.holes.push(new THREE.Path(outline([[-1.25, 0.5], [-3.55, 0.72], [-3.85, 1.42], [-2.5, 1.74]])));
  const base = new THREE.Mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.13, bevelSize: 0.025, bevelThickness: 0.025, bevelSegments: 2 }), black);
  base.rotation.x = Math.PI / 2;
  base.position.set(settings.postX, 0.18, 0);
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
    post.scale.y = p.height;
  }
  // `w`: 0 is full black, 1 is the full orange glow. `light` dims everything.
  function setWake(w, light = 1) {
    renderer.toneMappingExposure = light;
    const e = w * w * (3 - 2 * w);
    glow.material.uniforms.wake.value = e * light;
    rim.intensity = 1.1 * e;
    rimLow.intensity = 6 * e;
    floor.material.emissiveIntensity = e;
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
    else if (ratio > 1) { ratio = Math.max(1, ratio - 0.5); resize(); }
    return level;
  }
  resize();
  setWake(0);
  return { scene, camera, renderer, addModel, makeLines, drawLines, resize, moveCamera, setPost, setWake, toScreen, easeLoad,
    render() { renderer.render(scene, camera); } };
}
