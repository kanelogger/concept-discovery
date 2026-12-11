import test from 'node:test';
import assert from 'node:assert/strict';
import { renderMarkdown } from '../../server/render.mjs';

test('resized Markdown images retain bounded dimensions without admitting arbitrary HTML', () => {
  const source = '<img src="/assets/photo.png" alt="示例" width="320" height="180" style="position:fixed" onerror="alert(1)" />';
  const html = renderMarkdown(source);
  assert.match(html, /width="320" height="180"/);
  assert.doesNotMatch(html, /style=|onerror=/);
  for (const width of ['0', '-1', '100%', '99999', '100;position:fixed']) {
    assert.doesNotMatch(renderMarkdown(`<img src="/assets/photo.png" width="${width}">`), / width=/);
  }
  assert.doesNotMatch(renderMarkdown('<img src="javascript:alert(1)" width="320">'), /<img/);
});
