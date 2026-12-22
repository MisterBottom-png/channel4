import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rig } from './setup.js';
import { toGlb } from '../src/glb.js';

for (const [name, joints] of [['figure', rig.figure.parts], ['hand', rig.hand.joints]]) {
  test(`${name}.json is whole and matches rig.json`, () => {
    const b = Buffer.from(toGlb(JSON.parse(readFileSync(new URL(`../models/${name}.json`, import.meta.url)))));
    assert.ok(b.length < 3e6);
    assert.equal(b.readUInt32LE(8), b.length);
    const n = b.readUInt32LE(12), doc = JSON.parse(b.subarray(20, 20 + n)), bin = b.subarray(28 + n);
    const read = (k) => {
      const a = doc.accessors[k], v = doc.bufferViews[a.bufferView];
      const T = { 5126: Float32Array, 5121: Uint8Array, 5125: Uint32Array }[a.componentType];
      return new T(new Uint8Array(bin.subarray(v.byteOffset, v.byteOffset + v.byteLength)).buffer);
    };
    assert.deepEqual(doc.nodes.slice(0, joints.length).map((x) => x.name), joints.map((x) => x.name));
    const p = doc.meshes[0].primitives[0], w = read(p.attributes.WEIGHTS_0), j = read(p.attributes.JOINTS_0), tri = read(p.indices);
    for (let i = 0; i < w.length; i += 4) assert.equal(w[i] + w[i + 1] + w[i + 2] + w[i + 3], 255);
    assert.ok(j.every((x) => x < joints.length));
    assert.ok(read(p.attributes.POSITION).every(Number.isFinite));
    if (name === 'hand') {                  // closed: every edge has two sides
      const edges = new Map();
      for (let i = 0; i < tri.length; i += 3) for (let k = 0; k < 3; k++) {
        const a = tri[i + k], c = tri[i + (k + 1) % 3], id = a < c ? a * 1e6 + c : c * 1e6 + a;
        edges.set(id, (edges.get(id) ?? 0) + 1);
      }
      assert.ok([...edges.values()].every((x) => x === 2));
    }
  });
}
