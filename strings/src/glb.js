// glTF with its data inside (base64) -> the bytes of a .glb file. Done here
// because a page may not be allowed to fetch the data: address in the file.
export function toGlb(doc) {
  const { uri, ...buffer } = doc.buffers[0], text = atob(uri.slice(uri.indexOf(',') + 1));
  const words = new TextEncoder().encode(JSON.stringify({ ...doc, buffers: [buffer] }));
  const head = Math.ceil(words.length / 4) * 4, body = Math.ceil(text.length / 4) * 4;
  const bytes = new Uint8Array(28 + head + body), view = new DataView(bytes.buffer);
  [0x46546C67, 2, bytes.length, head, 0x4E4F534A].forEach((n, i) => view.setUint32(i * 4, n, true));
  bytes.fill(32, 20, 20 + head).set(words, 20);
  view.setUint32(20 + head, body, true);
  view.setUint32(24 + head, 0x004E4942, true);
  for (let i = 0; i < text.length; i++) bytes[28 + head + i] = text.charCodeAt(i);
  return bytes.buffer;
}
