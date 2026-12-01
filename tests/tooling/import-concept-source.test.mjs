import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { sourceSnapshot } from '../service/source-fixture.mjs';

const tool = fileURLToPath(new URL('../../skills/import-concept-source/scripts/plan-source.mjs', import.meta.url));
const url = 'https://example.com/one';
const capture = (fetched, body) => `---\ntitle: 原文\nurl: ${url}\nfetched_at: ${fetched}\n---\n\n${body}\n`;
const card = sources => `---\nname: 实例\nsources: [${sources}]\n---\n\n## 核心理解\n\n给出一条完整的观察。\n`;

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), 'import-concept-source-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const raw = join(root, 'raw');
  const target = join(root, 'capture.md');
  const write = (relative, contents) => {
    const path = join(raw, relative);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  };
  const run = (markdown, ...extra) => {
    writeFileSync(target, markdown);
    return spawnSync(process.execPath, [tool, '--raw-root', raw, '--card', 'one', '--markdown', target, ...extra], { encoding: 'utf8' });
  };
  return { run, write };
}

test('reimporting an unchanged page keeps its snapshot even when the fetch time changes', t => {
  const { run, write } = fixture(t);
  const old = capture('2026-11-01T00:00:00Z', '# 原文\n\n已保存的正文。');
  const { markdown, ...metadata } = sourceSnapshot('one', { title:'原文', url, markdown:old });
  write('元认知/one/article.md', card('assets/source.md'));
  write('元认知/one/assets/source.md', markdown);
  write('元认知/one/assets/source.json', JSON.stringify(metadata));

  const repeated = run(capture('2026-11-02T00:00:00Z', '# 原文\n\n已保存的正文。'));
  assert.equal(repeated.status, 0, repeated.stderr);
  const plan = JSON.parse(repeated.stdout);
  assert.equal(plan.source.reuse, true);
  assert.deepEqual(plan.source.metadata, metadata);

  const changed = run(capture('2026-11-02T00:00:00Z', '# 原文\n\n网页增加了一个段落。'));
  assert.equal(changed.status, 1);
  assert.match(changed.stderr, /--replaces/);
});

test('replacing a shared source keeps the old file for other cards', t => {
  const { run, write } = fixture(t);
  const { markdown, ...metadata } = sourceSnapshot('one', { title:'原文', markdown:'# 原文\n\n旧正文。\n' });
  write('元认知/one/article.md', card('assets/source.md'));
  write('元认知/one/assets/source.md', markdown);
  write('元认知/one/assets/source.json', JSON.stringify(metadata));
  write('元认知/two/article.md', card('../one/assets/source.md'));

  const input = capture('2026-11-02T00:00:00Z', '# 原文\n\n网页正文。');
  const result = run(input, '--replaces', metadata.id);
  assert.equal(result.status, 0, result.stderr);
  const plan = JSON.parse(result.stdout);
  assert.equal(plan.source.metadata.sourceId, metadata.sourceId);
  assert.equal(plan.source.metadata.version, 2);
  assert.equal(plan.previous.id, metadata.id);
  assert.equal(plan.previous.archive, undefined);

  write(plan.source.path, input);
  write(plan.source.path.replace(/\.md$/u, '.json'), JSON.stringify(plan.source.metadata));
  write('元认知/one/article.md', card(plan.source.relativePath));
  const retried = run(input, '--replaces', metadata.id);
  assert.equal(retried.status, 0, retried.stderr);
  assert.deepEqual(JSON.parse(retried.stdout).source, { ...plan.source, reuse:true });
});

test('replacing an independent source archives it under an ASCII directory', t => {
  const { run, write } = fixture(t);
  const { markdown, ...metadata } = sourceSnapshot('one', {title:'原文',markdown:'# 原文\n\n旧正文。\n'});
  write('psychology/one/article.md',card('assets/source.md'));
  write('psychology/one/assets/source.md',markdown);
  write('psychology/one/assets/source.json',JSON.stringify(metadata));
  const result=run(capture('2026-11-02T00:00:00Z','# 原文\n\n网页正文。'),'--replaces',metadata.id);
  assert.equal(result.status,0,result.stderr);
  const archive=JSON.parse(result.stdout).previous.archive;
  const folder='unfiled/source-'+metadata.id.slice(4);
  assert.deepEqual(archive,{article:folder+'/article.md',path:folder+'/assets/source.md',relativePath:'assets/source.md'});
});

test('a complete snapshot pair can be reused when the card update was interrupted', t => {
  const { run, write } = fixture(t);
  write('元认知/one/article.md', card(''));
  const input = capture('2026-11-02T00:00:00Z', '# 原文\n\n网页正文。');
  const initial = run(input);
  assert.equal(initial.status, 0, initial.stderr);
  const { source } = JSON.parse(initial.stdout);
  write(source.path, input);
  write(source.path.replace(/\.md$/u,'.json'), JSON.stringify(source.metadata));

  const retried = run(input);
  assert.equal(retried.status, 0, retried.stderr);
  assert.deepEqual(JSON.parse(retried.stdout).source, { ...source, reuse:true });

  write(source.path, '另一份内容。');
  const conflict = run(input);
  assert.equal(conflict.status, 1);
  assert.match(conflict.stderr, /与计划不符/);
});

test('a source plan accepts a published block bookmark and declines a retired snapshot',t=>{
  const {run,write} = fixture(t), id = '20261201000000-0000001', anchor='20261201000000-0000002';
  write('field/one/article.md',card('') + `\n旧[段落](/?id=${anchor})。\n`);
  write('.sync.json',JSON.stringify({version:1,identity:'owner',cards:{one:{remoteId:id}}}));
  const book = {version:1,libraryId:'owner',documents:{[id]:{anchors:{[anchor]:null}}}};
  write('.bookmarks.json',JSON.stringify(book));
  const input=capture('2026-11-02T00:00:00Z','文章正文。');
  const plan=run(input);
  assert.equal(plan.status,0,plan.stderr);
  book.retiredSourceIds=[JSON.parse(plan.stdout).source.metadata.id];
  write('.bookmarks.json',JSON.stringify(book));
  const retired=run(input);
  assert.equal(retired.status,1);
  assert.match(retired.stderr,/已退役/);
});
