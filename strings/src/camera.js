// The visitor's camera. Its picture goes to the worker and nowhere else: it is
// never shown, saved or sent.
import { makeHandReader } from './handpose.js';
import { canRead } from './pixels.js';
import { fileAt, filesFor, startWorker } from './files.js';

// All the worker may load.
const FILES = ['src/pixels.js', ...['vision_bundle.mjs', 'vision_wasm_module_internal.js', 'vision_wasm_module_internal.wasm', 'hand_landmarker.task'].map((n) => `vendor/${n}`)];

const WHY = {
  NotAllowedError: 'The camera is not allowed here. Use touch or mouse.',
  SecurityError: 'The camera is not allowed here. Use touch or mouse.',
  NotFoundError: 'No camera was found. Use touch or mouse.',
  OverconstrainedError: 'No camera was found. Use touch or mouse.',
  NotReadableError: 'Another app is using the camera. Close it and try again, or use touch or mouse.',
};
const OTHER = 'The camera did not start. Use touch or mouse.';

// Is it worth offering the camera here? Not without a camera to ask for, and not
// where the host keeps back the tracking file. Looks at the answer, not the file.
export async function cameraWorks() {
  if (!globalThis.navigator?.mediaDevices?.getUserMedia || !globalThis.Worker) return false;
  const stop = new AbortController();
  try {
    return (await fetch(fileAt('vendor/hand_landmarker.task'), { signal: stop.signal })).ok;
  } catch { return true; } finally { stop.abort(); }      // a hiccup: let the button try
}

// `changed(state, text)` is told about: off, asking, loading, on, failed.
export function makeCamera(changed, devices = globalThis.navigator?.mediaDevices) {
  const reader = makeHandReader(), video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  let state = 'off', stream = null, worker = null, ready = null, busy = false, sent = 0, frame = -1, points = null, run = 0, room = null, copies = 'VideoFrame' in globalThis;
  const set = (next, text) => { state = next; changed(next, text); };

  function helper() {
    ready ??= new Promise((done, fail) => {
      worker = startWorker('src/tracker.js');
      const broken = (why) => { worker?.terminate(); worker = ready = null; busy = false; fail(new Error(why)); if (state === 'on') stop('failed', OTHER); };
      worker.onerror = (e) => broken(e.message || 'the worker did not start');
      worker.onmessage = ({ data }) => {
        if (data.failed) return broken(data.failed);
        if (data.ready) return done();
        if ('loaded' in data) { if (state === 'loading') changed('loading', `Getting ready: ${Math.floor(data.loaded * 99)}%`); return; }
        busy = false;
        if (data.room) room = data.room;      // the memory comes back, to be used again
        if (state !== 'on') return;
        points = data.hand?.points ?? null;
        reader.see(data.hand, performance.now() / 1000);
        look();                             // the next picture at once
      };
      const mine = worker;
      filesFor(FILES).then((found) => mine.postMessage({ begin: Object.fromEntries(FILES.map((path, i) => [path.split('/').pop(), found[i]])) }),
        (e) => broken(e.message));
    });
    return ready;
  }
  function stop(next = 'off', text = '') {
    run++;
    stream?.getTracks().forEach((t) => t.stop());
    stream = video.srcObject = points = null;
    reader.forget();
    reader.pose.present = false;
    set(next, text);
  }
  // Only from a click: browsers and the page's host both ask the visitor.
  async function start() {
    if (['asking', 'loading', 'on'].includes(state)) return;
    const mine = ++run;
    set('asking', 'Allow the camera to use your hand.');
    try {
      if (!devices?.getUserMedia) throw Object.assign(new Error('no camera here'), { name: 'NotFoundError' });
      const got = await devices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, frameRate: { ideal: 30 }, facingMode: 'user' }, audio: false });
      if (mine !== run) { got.getTracks().forEach((t) => t.stop()); return; }
      stream = got;
      stream.getVideoTracks()[0].addEventListener('ended', () => { if (mine === run) stop('failed', 'The camera stopped. Use touch or mouse.'); });
      video.srcObject = stream;
      set('loading', 'Getting ready');
      await Promise.all([video.play(), helper()]);
      if (mine === run) set('on', '');
    } catch (e) {
      if (mine !== run) return;
      console.warn('camera:', e.name, e.message);
      stop('failed', (WHY[e.name] ?? OTHER) + (globalThis.location?.protocol === 'file:' && e.name !== 'NotReadableError' ? ' For the camera, open this file in Chrome or Edge.' : ''));
    }
  }
  // Once per drawn frame: hand the newest picture over when the worker is free.
  function look() {
    if (state !== 'on' || busy || document.hidden || video.readyState < 2 || video.currentTime === frame) return;
    busy = true;
    frame = video.currentTime;
    (copies ? copy().catch(() => { copies = false; return whole(); }) : whole()).then((picture) => {
      if (!worker || state !== 'on') { busy = false; picture.close?.(); return; }
      sent = Math.max(sent + 1, performance.now());
      worker.postMessage({ picture, time: sent }, [picture.bytes ?? picture]);
    }, () => { busy = false; });
  }
  // The raw picture (see pixels.js), or where a browser cannot do that, all of it.
  const whole = () => createImageBitmap(video);
  async function copy() {
    const f = new VideoFrame(video);
    try {
      if (!canRead(f.format)) throw new Error(`cannot read ${f.format}`);
      const { width, height } = f.visibleRect, size = f.allocationSize();
      const bytes = room?.byteLength === size ? room : new ArrayBuffer(size);
      room = null;
      return { bytes, planes: await f.copyTo(bytes), format: f.format, width, height };
    } finally { f.close(); }
  }
  return { start, stop, look, wide: reader.wide, get state() { return state; }, get points() { return state === 'on' ? points : null; },
    get pose() { return state === 'on' ? reader.pose : null; } };
}

// A small drawing of the hand as the piece sees it: dots and lines, no picture.
const LINES = [[0, 1, 2, 3, 4], [0, 5, 6, 7, 8], [5, 9, 10, 11, 12], [9, 13, 14, 15, 16], [13, 17, 18, 19, 20], [0, 17]];
export function drawSeen(canvas, points) {
  const c = canvas.getContext('2d'), { width: w, height: h } = canvas;
  c.clearRect(0, 0, w, h);
  if (!points) return;
  const at = (k) => [(1 - points[k].x) * w, points[k].y * h];
  c.strokeStyle = '#cfc9c2'; c.lineWidth = w / 70; c.lineCap = c.lineJoin = 'round';
  for (const line of LINES) { c.beginPath(); line.forEach((k) => c.lineTo(...at(k))); c.stroke(); }
  c.fillStyle = '#ffa84a';
  for (const k of [4, 8, 12, 16, 20]) { c.beginPath(); c.arc(...at(k), w / 38, 0, 7); c.fill(); }
}
