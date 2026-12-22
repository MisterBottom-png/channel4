// Runs in the background (a worker), so finding the hand never slows the picture.
// Pictures come in, 21 points on one hand go out.
//
// The library tries to send usage reports to Google. Here it cannot: anything
// that is not one of this page's own files is refused, before it is loaded.
const own = new URL('../vendor/', import.meta.url), load = self.fetch.bind(self), WASM = 'vision_wasm_module_internal.wasm';
let wasm = null;
self.fetch = (what, options) => {
  const url = new URL(what?.url ?? what, own);
  if (!url.href.startsWith(own.href)) return Promise.reject(new TypeError('not allowed'));
  // Loaded already, by `bytes` below, which can tell how far it is.
  if (wasm && url.pathname.endsWith(WASM)) return Promise.resolve(new Response(wasm, { headers: { 'content-type': 'application/wasm' } }));
  return load(what, options);
};
for (const name of ['XMLHttpRequest', 'WebSocket', 'WebSocketStream', 'WebTransport', 'EventSource']) {
  if (name in self) Object.defineProperty(self, name, { value: undefined });
}
if (self.navigator.sendBeacon) Object.defineProperty(self.navigator, 'sendBeacon', { value: () => false });

const BYTES = 22_500_000;           // about how much there is to load
let got = 0, finder = null;
async function bytes(name) {
  const answer = await load(new URL(name, own));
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
  const [{ HandLandmarker }, program, model] = await Promise.all([
    import(new URL('vision_bundle.mjs', own)), bytes(WASM), bytes('hand_landmarker.task')]);
  wasm = program;
  finder = await HandLandmarker.createFromOptions(
    { wasmLoaderPath: new URL('vision_wasm_module_internal.js', own).href, wasmBinaryPath: new URL(WASM, own).href },
    { baseOptions: { modelAssetBuffer: model, delegate: 'CPU' }, runningMode: 'VIDEO', numHands: 1 });
  wasm = null;
  postMessage({ ready: true });
}

self.onmessage = async ({ data }) => {
  try {
    if (data.begin) return await begin();
    const { landmarks, worldLandmarks } = finder.detectForVideo(data.picture, data.time);
    const { width, height } = data.picture;
    data.picture.close();
    postMessage({ hand: landmarks.length ? { points: landmarks[0], world: worldLandmarks[0], width, height } : null });
  } catch (e) {
    postMessage({ failed: String(e?.message ?? e) });
  }
};
