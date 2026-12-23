// Runs in the background (a worker), so finding the hand never slows the picture.
// Pictures come in, 21 points on one hand go out.
//
// The library tries to send usage reports to Google. Here it cannot: anything
// that is not one of the files it was given is refused, before it is loaded.
const files = {};                     // name -> address
const load = self.fetch.bind(self), WASM = 'vision_wasm_module_internal.wasm';
// The library's own way to load its program does not work in every kind of worker.
self.importScripts = () => { throw new TypeError('use import'); };
let wasm = null;
self.fetch = (what, options) => {
  const url = String(what?.url ?? what);
  if (!Object.values(files).includes(url)) return Promise.reject(new TypeError('not allowed'));
  // Loaded already, by `bytes` below, which can tell how far it is.
  if (wasm && url === files[WASM]) return Promise.resolve(new Response(wasm, { headers: { 'content-type': 'application/wasm' } }));
  return load(what, options);
};
for (const name of ['XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource']) {
  if (name in self) Object.defineProperty(self, name, { value: undefined });
}
if (self.navigator.sendBeacon) Object.defineProperty(self.navigator, 'sendBeacon', { value: () => false });

const BYTES = 22_500_000;           // about how much there is to load
let got = 0, finder = null, colours = null, toColours = null;
async function bytes(name) {
  const answer = await load(files[name]);
  if (!answer.ok) throw new Error(`${name} did not load`);
  const reader = answer.body.getReader(), parts = [];
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    got += value.length;
    postMessage({ loaded: Math.min(got / BYTES, 1) });
  }
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

async function begin() {
  const [{ HandLandmarker }, pixels, program, model] = await Promise.all([
    import(files['vision_bundle.mjs']), import(files['pixels.js']), bytes(WASM), bytes('hand_landmarker.task')]);
  ({ toColours } = pixels);
  wasm = program;
  finder = await HandLandmarker.createFromOptions(
    { wasmLoaderPath: files['vision_wasm_module_internal.js'], wasmBinaryPath: files[WASM] },
    { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 1 });
  wasm = null;
  postMessage({ ready: true });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.begin) {
      for (const [name, at] of Object.entries(data.begin)) files[name] = at instanceof Blob ? URL.createObjectURL(at) : at;
      return await begin();
    }
    const { picture, time } = data, { width, height, bytes } = picture;
    if (bytes) {
      if (colours?.width !== width || colours.height !== height) colours = new ImageData(width, height);
      toColours(picture.format, new Uint8Array(bytes), picture.planes, width, height, colours.data);
    }
    const { landmarks, worldLandmarks } = finder.detectForVideo(bytes ? colours : picture, time);
    if (!bytes) picture.close();
    postMessage({ hand: landmarks.length ? { points: landmarks[0], world: worldLandmarks[0], width, height } : null, room: bytes }, bytes ? [bytes] : []);
  } catch (e) {
    postMessage({ failed: String(e?.message ?? e) });
  }
};
