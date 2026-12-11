import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildRawContent } from '../../scripts/build-raw-content.mjs';
import { createReaderApp } from '../../server/reader-http.mjs';
import { openContentReader } from '../../server/content-reader.mjs';
import { commands } from '../../lib/client.mjs';
import { sourceSnapshot } from './source-fixture.mjs';

const origin = 'http://127.0.0.1';
const auth = { authorization: 'Bearer fixture-agent' };

async function fixture(t, { withSource = false, onDispatch } = {}) {
  const root = mkdtempSync(join(tmpdir(), 'cd-wiki-http-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const rawRoot = join(root, 'raw');
  const folder = join(rawRoot, '方法', 'sample');
  mkdirSync(join(folder, 'assets'), { recursive: true });
  writeFileSync(join(rawRoot, '.sync.json'), JSON.stringify({ version: 1, identity: 'fixture-library' }));
  let source = null;
  if (withSource) {
    source = sourceSnapshot('source-http', {
      title: '来源测试', markdown: '保留原文。\n\n<script>bad()</script>', url: 'https://example.org/source', version: 1,
    });
    const { markdown, ...sidecar } = source;
    writeFileSync(join(folder, 'assets', 'source.md'), markdown);
    writeFileSync(join(folder, 'assets', 'source.json'), JSON.stringify(sidecar));
    writeFileSync(join(folder, 'article.md'), '---\nname: 样本\nsources: [assets/source.md]\n---\n\n## 核心理解\n\n参见[来源](assets/source.md)。\n');
  } else {
    writeFileSync(join(folder, 'article.md'), '---\nname: 样本\n---\n\n## 核心理解\n\n正文。\n');
  }
  const release = join(root, 'release');
  buildRawContent({ rawRoot, output: release });
  const reader = openContentReader({ directory: release, libraryId: 'fixture-library', origin });
  t.after(() => reader.close());
  const contentReader = onDispatch ? { ...reader, dispatch: onDispatch } : reader;
  const app = createReaderApp({ authMode: 'local', publicUrl: origin, agentToken: 'fixture-agent', contentReader });
  await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => app.close(resolve)));
  const url = origin + ':' + app.address().port;
  const post = (name, input, headers = {}) => fetch(url + '/api/v1/commands/' + name,
    { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(input) });
  return { url, post, source };
}

test('sources and historical commands read cleanly and reject invalid origins or IDs', async t => {
  const empty = await fixture(t);
  assert.deepEqual(commands, ['list', 'search', 'get', 'get-document', 'sources-list', 'source-get', 'wiki-card', 'wiki-proposals', 'wiki-proposal', 'wiki-events']);
  assert.equal((await empty.post('sources-list', {})).status, 403);
  assert.equal((await empty.post('sources-list', {}, { origin: 'https://wrong.invalid' })).status, 403);
  assert.equal((await empty.post('sources-list', {}, { authorization: 'Bearer invalid', origin })).status, 401);
  for (const command of ['sources-list', 'wiki-events', 'wiki-proposals']) {
    assert.deepEqual(await (await empty.post(command, {}, { origin })).json(), { ok: true, data: { items: [] } });
  }
  assert.equal((await empty.post('source-get', { id: 'src_' + 'a'.repeat(32) }, auth)).status, 404);

  const populated = await fixture(t, { withSource: true });
  assert.equal((await fetch(populated.url + '/wiki?source=' + populated.source.id)).status, 200);
  assert.equal((await fetch(populated.url + '/wiki/sources/' + populated.source.id, { headers: auth })).status, 404);
  for (const headers of [{ origin }, auth]) {
    const listed = await (await populated.post('sources-list', {}, headers)).json();
    assert.equal(listed.data.items[0].id, populated.source.id);
    assert.deepEqual((await (await populated.post('source-get', { id: populated.source.id }, headers)).json()).data, populated.source);
    assert.equal((await populated.post('source-get', { id: '../../service.json' }, headers)).status, 400);
  }
});

test('retired writes, operation reconciliation, model, preview and upload are denied before parsing or dispatch', async t => {
  const effects = [];
  const { url } = await fixture(t, {
    onDispatch: (command) => { effects.push(command); throw new Error(command); },
  });
  const retired = ['create', 'save-document', 'delete-document', 'update-block', 'append', 'recover', 'operation-status',
    'source-import', 'wiki-draft', 'wiki-propose', 'wiki-apply', 'wiki-understanding', 'wiki-recover', 'ask', 'polish-description', 'init', 'raw-probe', 'raw-convert-document', 'future-write'];
  for (const headers of [{ origin }, auth]) {
    for (const command of retired) {
      const response = await fetch(url + '/api/v1/commands/' + command, { method: 'POST', headers, body: '{' });
      assert.equal(response.status, 404, command);
      assert.equal((await response.json()).error.code, 'invalid_command', command);
    }
    for (const [path, method] of [['/api/model-settings', 'GET'], ['/api/model-settings', 'PUT'], ['/api/assets', 'POST'], ['/api/preview', 'POST']]) {
      const response = await fetch(url + path, { method, headers, body: method === 'GET' ? undefined : '{' });
      assert.equal(response.status, 404, path);
    }
  }
  assert.deepEqual(effects, []);
});
