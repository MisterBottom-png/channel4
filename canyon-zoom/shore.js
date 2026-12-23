// Where the river touches rock. Once a round, the canyon and its boulders are looked at from straight above, cut off just over the river:
// where the first thing seen is the inside of a shape, there is rock at that spot. From that comes the map the river needs.
// red: how far it is to the nearest rock (0 to REACH metres), green: is there rock close by up the river, whose wake runs over this spot,
// blue: how much the current leans sideways, alpha: how fast it is (0 to 1)
import * as THREE from 'three';
export const REACH = 3;
const WATER = -2.6, WIDE = 120, LONG = 240, sm = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const FACE = 'void main(){gl_FragColor=vec4(gl_FrontFacing?0.:1.,0.,0.,1.);}';

// things: { geometry, material, matrix }, deep: how deep the river is (240 by 480), lean(s): how much the river turns, s metres down, center(s): where its middle is
export async function build({ gl, mat, things, deep, lean, center, phone, quiet }) {
  const W = phone ? 512 : 1024, H = W * 2, M = WIDE / W, rt = new THREE.WebGLRenderTarget(W, H, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, LONG / 2, -LONG / 2, 0, 40);
  cam.position.set(0, WATER + .06, -LONG / 2); cam.up.set(0, 0, -1); cam.lookAt(0, -99, -LONG / 2); cam.updateMatrixWorld();
  for (const o of things) { const k = new THREE.Mesh(o.geometry, mat(o.material.vertexShader, FACE, o.material.uniforms, { side: THREE.DoubleSide })); k.position.copy(o.position); k.scale.copy(o.scale); k.frustumCulled = false; scene.add(k); }
  const keep = gl.getRenderTarget(), color = gl.getClearColor(new THREE.Color()), alpha = gl.getClearAlpha(), px = new Uint8Array(W * H * 4); gl.setRenderTarget(rt); gl.setClearColor(0, 0); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(keep); gl.setClearColor(color, alpha);
  await gl.readRenderTargetPixelsAsync(rt, 0, 0, W, H, px); rt.dispose(); await quiet();
  const N = W * H, rock = new Uint8Array(N), d = new Float32Array(N).fill(REACH / M);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = j * W + i; if (px[k * 4 + 3] ? px[k * 4] > 127 : deep[(j * 480 / H | 0) * 240 + (i * 240 / W | 0)] < 5) { rock[k] = 1; d[k] = 0; } }
  const D = Math.SQRT2; for (let j = 1; j < H; j++) for (let i = 1; i < W - 1; i++) { const k = j * W + i; d[k] = Math.min(d[k], d[k - 1] + 1, d[k - W] + 1, d[k - W - 1] + D, d[k - W + 1] + D); }
  await quiet(); for (let j = H - 2; j >= 0; j--) for (let i = W - 2; i > 0; i--) { const k = j * W + i; d[k] = Math.min(d[k], d[k + 1] + 1, d[k + W] + 1, d[k + W + 1] + D, d[k + W - 1] + D); }
  await quiet(); const out = new Uint8Array(N * 4), wake = new Float32Array(N), drop = Math.exp(-M / 1.5);
  for (let j = 0; j < H; j++) {
    const s = (j + .5) * M, t = lean(s), row = j * W, mid = Math.min(W - 2, Math.max(1, Math.round((center(s) + WIDE / 2) / M))); let a = mid, b = mid; while (a > 1 && !rock[row + a]) a--; while (b < W - 2 && !rock[row + b]) b++; const fast = Math.min(1, Math.max(.45, 8.5 / Math.max(3, (b - a) * M)));      // where it is narrow it runs faster
    for (let i = 1; i < W - 1; i++) { const k = row + i;
      if (j) { const f = Math.min(W - 2.01, Math.max(0, i - t)), q = f | 0, up = k - W - i + q; wake[k] = rock[k] ? 1 : ((wake[up] * (1 - f + q) + wake[up + 1] * (f - q)) * .9 + (wake[k - W - 1] + wake[k - W + 1]) * .05) * drop; }
      const far = d[k] * M, l = Math.hypot(t, 1), gx = j && j < H - 1 ? d[k + 1] - d[k - 1] : 0, gy = j && j < H - 1 ? d[k + W] - d[k - W] : 0, g = Math.hypot(gx, gy) || 1; let x = t / l, y = 1 / l; const nx = gx / g, ny = gy / g, into = Math.min(0, x * nx + y * ny) * (1 - sm(.2, 1.6, far)); x -= nx * into; y -= ny * into;      // the current parts around what stands in it
      out[k * 4] = 255 * Math.min(1, far / REACH); out[k * 4 + 1] = 255 * wake[k]; out[k * 4 + 2] = 128 + 127 * x / (Math.hypot(x, y) || 1); out[k * 4 + 3] = 255 * fast * (.12 + .88 * sm(.05, 2.4, far)) * (1 - .55 * wake[k]); }
  }
  const t = new THREE.DataTexture(out, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
