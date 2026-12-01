import assert from 'node:assert/strict';
import test from 'node:test';
import { bookmarkDigests, restoreBookmarks } from '../../lib/content-bookmarks.mjs';

test('a separator bookmark follows the same two paragraphs after a new section is inserted', () => {
  const id = '20261101000000-abc1234';
  const anchors = bookmarkDigests('<p>甲</p><hr id="'+id+'"><p>乙</p>');
  assert.ok(anchors.has(id));
  const html = '<p>新增</p><hr><p>甲</p><hr><p>乙</p>';
  assert.equal(restoreBookmarks(html,anchors), html.replace('<p>甲</p><hr>', '<p>甲</p><hr id="'+id+'">'));
  assert.equal(restoreBookmarks('<p>甲</p><hr><p>丙</p>',anchors), '<p>甲</p><hr><p>丙</p>');
});

test('repeated text needs distinct context and an ambiguous target receives no anchor', () => {
  const id = '20261101000000-abc1234';
  const original = '<h2>甲</h2><p>共同句</p><h2>乙</h2><p id="'+id+'">共同句</p><p>结束</p>';
  const anchors = bookmarkDigests(original);
  assert.ok(anchors.has(id));
  assert.equal(restoreBookmarks(original.replace(' id="'+id+'"',''),anchors),original);
  const repeated = original.replace(' id="'+id+'"','') + '<h2>乙</h2><p>共同句</p><p>结束</p>';
  assert.equal(restoreBookmarks(repeated,anchors),repeated);
});
