import test from 'node:test';
import assert from 'node:assert/strict';
import { documentTags, listOptions } from '../../lib/card-list.mjs';
import { atlasTargetHref, readRoute, routeHref } from '../../web/routes.mjs';

test('index URLs distinguish discipline browsing, filtered results, the timeline and legacy deck links', () => {
  for (const url of ['/', '/cards']) assert.equal(readRoute(url).scenario.view, 'disciplines');
  for (const url of ['/cards?page=1', '/cards?tag=数学', '/cards?from=2026-11-01', '/cards?q=关键词']) {
    assert.equal(readRoute(url).scenario, undefined);
  }
  assert.equal(routeHref('list', null, { page: 1 }), '/cards?view=updated');
  assert.equal(readRoute('/cards?view=updated').scenario, undefined);
  for (const view of ['disciplines', 'scenes']) {
    const target = { view, categoryId: 'category', entryId: 'entry' };
    const url = atlasTargetHref(target, 'new');
    const legacy = '/scenarios?' + (view === 'disciplines' ? 'view=discipline&' : '') + 'entry=entry&card=new#category';
    const position = readRoute(legacy).scenario;
    assert.equal(position.view, view);
    assert.equal(position.cards.entry, 'new');
    assert.deepEqual(readRoute(url).scenario, position);
    assert.equal(routeHref('scenarios', position), url);
  }
});

test('wiki source links survive direct navigation and refresh without carrying card search state', () => {
  const href = routeHref('wiki', 'src_abcd', { query: '旧搜索' }, '', 'ask');
  assert.equal(href, '/wiki?source=src_abcd');
  assert.equal(readRoute(href).kind, 'wiki');
  assert.equal(new URL(href, 'http://localhost').searchParams.get('source'), 'src_abcd');
});

test('tags are read from actual tag sections, without treating code examples or other sections as tags', () => {
  assert.deepEqual(documentTags('## 标签\n\n方法论、验证\n\n## 用法\n\n不是标签\n\n```md\n## 标签\n伪标签\n```'), ['方法论', '验证']);
  assert.deepEqual(documentTags('## 中文 · 标签\n\n{{{row\n\n- 中文\n- 方法\n\n}}}\n{: custom-cd-field="tags"}'), ['中文', '方法']);
});

test('date and pagination boundaries reject invalid calendar days and reversed ranges', () => {
  for (const input of [{ updatedFrom: '2026-13-01' }, { updatedTo: '2026-02-30' }, { updatedFrom: '2026-11-06', updatedTo: '2026-11-05' }, { offset: -1 }, { limit: 0 }, { tag: 7 }]) {
    assert.throws(() => listOptions(input), e => e.code === 'invalid_input');
  }
  assert.equal(listOptions({ updatedFrom: '2024-02-29' }).updatedFrom, '2024-02-29');
  assert.throws(() => listOptions({ includeTags: 'yes' }), { code: 'invalid_input' });
});

test('list and detail routes preserve filters and page, including older bookmarks', () => {
  const filters = { query: '队列', tag: '方法论', updatedFrom: '2026-11-01', updatedTo: '2026-11-05', page: 3 };
  for (const kind of ['list', 'detail']) {
    const href = routeHref(kind, 'doc', filters);
    assert.equal(readRoute(href).kind, kind);
    assert.deepEqual(readRoute(href).filters, filters);
  }
  assert.equal(readRoute('/?id=legacy#anchor').id, 'legacy');
  assert.equal(readRoute('/?id=legacy#anchor').hash, '#anchor');
  assert.equal(readRoute('/cards?page=-1').filters.page, 1);
});

test('legacy structured tags preserve punctuation and discard empty placeholders', () => {
  assert.deepEqual(documentTags('## 中文 · 标签\n\n- 分析,设计\n- 边界；适用性'), ['分析,设计', '边界；适用性']);
  assert.deepEqual(documentTags('## 中文 · 标签\n\n\u200b'), []);
});

test('legacy tag lists survive native block attributes and preserve technical terms', () => {
  const raw = '## 中文 · 名称\n{: id="20261106000000-abcdefg"}\n\n示例\n\n## 中文 · 标签\n{: id="20261106000000-abcdefg"}\n\n{{{row\n\n- 认知偏差\n- API 设计\n  {: id="20261106000000-abcdefg"}\n\n}}}\n{: id="20261106000000-abcdefg" custom-cd-field="tags"}';
  assert.deepEqual(documentTags(raw), ['认知偏差', 'API 设计']);
  assert.deepEqual(documentTags('## 标签\n\n分析,设计、边界；适用性'), ['分析,设计', '边界；适用性']);
  assert.deepEqual(documentTags('## tags\n\nAPI\n\n## English · 标签\n\n旧标签'), []);
});

test('the detail route for the public ID new preserves filters and does not collide with the old list bookmark', () => {
  const selected = { query: '搜索', tag: '学科', page: 2 };
  const href = routeHref('detail', 'new', selected, '#正文');
  const target = readRoute(href);
  assert.equal(target.kind, 'detail');
  assert.equal(target.id, 'new');
  assert.equal(target.filters.page, 2);
  assert.equal(target.filters.query, selected.query);
  assert.equal(target.filters.tag, selected.tag);
  assert.equal(decodeURIComponent(target.hash), '#正文');
  assert.equal(readRoute('/cards/new').kind, 'list');
});
