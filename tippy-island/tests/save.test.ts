import assert from 'node:assert/strict';
import test from 'node:test';
import { stickerIds } from '../src/data/stickers.ts';
import { merge, pack, photoFile, unpack, type Pages } from '../src/stickers/save.ts';

const photo = 'data:image/jpeg;base64,/9j/4AAQ';

test('a whole book comes back from its file just as it was', () => {
  const book: Pages = new Map(stickerIds.map((id, i) => [id, { at: 1000 + i, photo: i % 3 ? photo : '' }]));
  assert.deepEqual(unpack(pack(book)), book);
  assert.deepEqual(unpack(pack(new Map())), new Map());
});

test('a file that is not a book is refused, and strange things inside one are left out', () => {
  for (const text of ['', 'hello', '[]', 'null', '7', '{"game":"chess","stickers":{}}', '{"game":"tippy-island"}']) assert.equal(unpack(text), null, text);
  const odd = unpack(JSON.stringify({ game: 'tippy-island', stickers: {
    airCow: { at: 'x', photo: 'javascript:alert(1)' }, hotBeef: { at: 5, photo: 'data:image/jpeg;base64,"><script>' }, __proto__x: { at: 1, photo }, bigBird: 4, wetDog: { at: 5, photo },
  } }));
  assert.deepEqual(odd, new Map([['airCow', { at: 0, photo: '' }], ['hotBeef', { at: 5, photo: '' }], ['wetDog', { at: 5, photo }]]));
});

test('loading a book never takes a sticker or a photo away', () => {
  const mine: Pages = new Map([['airCow', { at: 1, photo }], ['bigBird', { at: 1, photo: '' }]]);
  const fresh = merge(mine, new Map([['airCow', { at: 9, photo: '' }], ['bigBird', { at: 9, photo }], ['wetDog', { at: 9, photo: '' }]]));
  assert.deepEqual(fresh, ['bigBird', 'wetDog']);
  assert.equal(mine.get('airCow')!.photo, photo);
  assert.equal(mine.size, 3);
});

test('a photo becomes a real picture file again', async () => {
  const file = photoFile(photo);
  assert.equal(file.type, 'image/jpeg');
  assert.deepEqual([...new Uint8Array(await file.arrayBuffer())].slice(0, 3), [0xff, 0xd8, 0xff]);
});
