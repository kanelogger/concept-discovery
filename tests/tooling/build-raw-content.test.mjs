import assert from 'node:assert/strict';
import test from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { buildRawContent, checkRawContent } from '../../scripts/build-raw-content.mjs';
import { captureContentPublication } from '../../scripts/content-ledger.mjs';
import { buildContent } from '../../scripts/build-content.mjs';
import { openContentStore } from '../../lib/content-store.mjs';
import { hash } from '../../lib/read-contract.mjs';
import { sourceSnapshot } from '../service/source-fixture.mjs';
import { bookmarkDigests } from '../../lib/content-bookmarks.mjs';

const oldId = '20261201000000-0000001';
const block = '20261201000001-0000002';
const oldPath = 'field/old/article.md';
const body = (name, text, fields='')=>`---\nname: ${name}\n${fields}---\n\n## 核心理解\n\n${text}\n`;
function fixture(t) {
  const root = mkdtempSync(join(tmpdir(),'build-raw-'));
  t.after(()=>rmSync(root,{recursive:true,force:true}));
  const rawRoot = join(root,'raw');
  function write(file,bytes) {
    const dest = join(rawRoot,file);
    mkdirSync(dirname(dest),{recursive:true});
    writeFileSync(dest,bytes);
  }
  function json(file,value) {write(file,JSON.stringify(value));}
  function build(name,previous,sha) {
    return buildRawContent({rawRoot,output:join(root,name),previous:previous && join(root,previous),previousSha256:sha});
  }
  function inspect(name,read) {
    const db = openContentStore(join(root,name,'knowledge.sqlite'));
    try {return read(db);} finally {db.close();}
  }
  return {root,rawRoot,write,json,build,inspect};
}

test('standalone builds, edits and archives public cards and old paragraph bookmarks',t=>{
  const f = fixture(t), text = body('旧卡','旧书签仍在这里。');
  const hint = bookmarkDigests(`<p id="${block}">旧书签仍在这里。</p>`).get(block);
  f.write(oldPath,text);
  f.json('.sync.json',{version:1,identity:'author',cards:{old:{remoteId:oldId}}});
  f.json('.bookmarks.json',{version:1,libraryId:'author',documents:{[oldId]:{
    updated:'20261201101010',rawSha256:hash(text),anchors:{[block]:hint},aliases:['old-alias']}}});
  // The two historical smoke-test cards from a clean checkout must never become active cards.
  f.write('acceptance-fixtures/example/article.md','deliberately not a knowledge card');
  let m = f.build('first');
  assert.equal(m.counts.cards,1);
  assert.throws(()=>f.build('first/assets/nested','first'),/不能位于/);
  f.inspect('first',db=>{
    assert.equal(db.document('old-alias').updated,'20261201101010');
    assert.equal(db.document(block).anchor,block);
    assert.match(db.document('old').html,new RegExp(`id="${block}"`));
  });
  f.write(oldPath,body('旧卡','旧书签仍在这里。\n\n已更新的[新卡](../new-card/article.md)。'));
  f.write('field/new-card/article.md',body('新卡',`从这里打开[[old|旧卡]]，直达[旧卡](/?id=${oldId})的[段落](/?id=${block})。`));
  assert.equal(checkRawContent(f.rawRoot).cards,2);
  m = f.build('edited','first');
  assert.equal(m.counts.graphEdges,2);
  f.inspect('edited',db=>{
    assert.deepEqual(db.search({query:'已更新的'}).map(row=>row.id),[oldId]);
    assert.match(db.document('new-card').html,new RegExp('/cards/'+oldId));
    assert.match(db.document(block).html,new RegExp(`id="${block}"`));
    assert.match(db.card('old').sections.find(s=>s.markdown.includes('已更新的')).id,/^part-/);
  });
  f.write(oldPath,body('旧卡','旧段已经删掉。'));
  f.build('changed','edited');
  f.inspect('changed',db=>{assert.equal(db.document(block).id,oldId);assert.doesNotMatch(db.document(block).html,new RegExp(`id="${block}"`));});
  f.write(oldPath,body('旧卡','旧卡暂时归档。','status: archived\n'));
  f.build('archive','changed');
  f.inspect('archive',db=>assert.throws(()=>db.document(block),/找不到文档/));
  f.write(oldPath,text);
  f.build('restored','archive');
  f.inspect('restored',db=>assert.equal(db.document(block).id,oldId));
});

test('a pinned deployed release supplies its own identities, immutable history and library',t=>{
  const f = fixture(t), deployedId = '20261102000000-aaaaaaa';
  f.json('.sync.json',{version:1,identity:'production',cards:{old:{remoteId:deployedId}}});
  f.write(oldPath,body('线上卡','旧材料供阅读。','sources: [assets/material.md]\n'));
  f.write('field/old/assets/material.md','一个冻结的事实。');
  f.build('deployed');
  const approved = hash(readFileSync(join(f.root,'deployed/manifest.json')));
  f.json('.sync.json',{version:1,identity:'author',cards:{old:{remoteId:oldId}}});
  f.write(oldPath,body('线上卡','这次更新沿用原网址。'));
  rmSync(join(f.rawRoot,'field/old/assets/material.md'));
  assert.throws(()=>f.build('unpinned','deployed'),/跨库/);
  assert.throws(()=>f.build('bad','deployed','0'.repeat(64)),/摘要/);
  const m = f.build('next','deployed',approved);
  assert.equal(m.libraryId,'production');
  assert.equal(m.counts.sources,1);
  f.inspect('next',db=>{
    assert.equal(db.activeMain('old').id,deployedId);
    assert.equal(db.activeMain(oldId),null);
    assert.equal(db.records('sources')[0].markdown,'一个冻结的事实。');
  });
  rmSync(join(f.rawRoot,oldPath));
  assert.throws(()=>f.build('missing','deployed',approved),new RegExp(deployedId));
});

test('source edits produce a second immutable version without a metadata sidecar',t=>{
  const f = fixture(t), path = 'field/owner/assets/note.md';
  f.write('field/owner/article.md',body('资料','独立快照','sources: [assets/note.md]\n'));
  f.write(path,'初稿');
  f.build('first');
  f.write(path,'新稿');
  const second = f.build('second','first');
  assert.equal(second.counts.sources,2);
  f.inspect('second',db=>{
    const versions = db.records('sources').sort((a,b)=>a.version-b.version);
    assert.equal(versions[0].sourceId,versions[1].sourceId);
    assert.deepEqual(versions.map(s=>s.markdown),['初稿','新稿']);
  });
  const next = f.build('same','second');
  assert.deepEqual(next.history,second.history);
});

test('new Markdown sections have stable links in a clean checkout and expose their actual source',t=>{
  const f = fixture(t);
  f.write('field/first/article.md',body('首卡','一段有 **强调** 的正文。'));
  f.build('one');
  const anchor = f.inspect('one',db=>{
    const section = db.card('first').sections.find(s=>s.markdown.includes('**强调**'));
    assert.equal(db.document(section.id).id,'first');
    assert.doesNotMatch(db.document('first').html,/data-raw-/);
    return section.id;
  });
  f.write('field/first/article.md',body('首卡','新增不相关的段落。\n\n一段有 **强调** 的正文。'));
  f.write('field/second/article.md',body('次卡',`读[关联段落](/?id=${anchor})。`));
  assert.equal(checkRawContent(f.rawRoot).cards,2);
  f.build('clean');
  f.inspect('clean',db=>{
    assert.equal(db.document(anchor).blocks.find(b=>b.id===anchor).markdown,'一段有 **强调** 的正文。');
    assert.equal(db.view('graph').edges.length,1);
    assert.match(db.document('first').html,new RegExp(`id="${anchor}"`));
  });
  f.write('field/second/article.md',body('次卡',`[无效段落](/?id=part-first--000000000000000000000000)`));
  assert.throws(()=>checkRawContent(f.rawRoot),/引用没有活动归属/);
  assert.throws(()=>f.build('bad-reference'),/引用没有活动归属/);
});

test('a cross-library update preserves the published structured fields and relations',t=>{
  const f = fixture(t), canonical = body('原名','原卡内容','description: 一句话摘要\n');
  const relation = {id:7,source_concept_id:'original-old',target_concept_id:'another',relation_type:'related_to',note:'正式库的关系'};
  f.write(oldPath,canonical);
  f.json('.sync.json',{version:1,identity:'production',cards:{old:{remoteId:oldId,legacyId:'original-old',legacyMeta:{id:'original-old'}}},relations:[relation]});
  f.json('.bookmarks.json',{version:1,libraryId:'production',documents:{[oldId]:{rawSha256:hash(canonical),updated:'20261101000000',anchors:{[block]:null},fieldSections:{name:block}}}});
  f.build('deployed');
  f.json('.sync.json',{version:1,identity:'author',cards:{old:{remoteId:'20261101000000-abcdefg',legacyId:'author-old'}},relations:[{...relation,note:'作者库不同的关系'}]});
  rmSync(join(f.rawRoot,'.bookmarks.json'));
  const approved = hash(readFileSync(join(f.root,'deployed/manifest.json')));
  f.write(oldPath,body('更新后的名字','改了原稿','description: 新的摘要\n'));
  f.build('next','deployed',approved);
  f.inspect('next',db=>{
    const c = db.card(oldId);
    assert.equal(c.schema,1);
    assert.equal(c.content.name,'更新后的名字');
    assert.equal(c.content.description,'新的摘要');
    assert.deepEqual(c.relations,[relation]);
    assert.equal(c.legacyId,'original-old');
    assert.equal(db.activeMain('author-old'),null);
  });
});

test('retirements follow the affected library across raw edits and protect same-library history without a service',t=>{
  const f = fixture(t), file = 'field/old/assets/note.md';
  const {markdown,...metadata} = sourceSnapshot('retired',{title:'旧资料',markdown:'旧快照正文'});
  const plain = body('旧卡','保存为本地原稿。'), withSource = body('旧卡','保存为本地原稿。','sources: [assets/note.md]\n');
  f.write(oldPath,withSource);
  f.write(file,markdown);
  f.json(file.replace('.md','.json'),metadata);
  f.json('.sync.json',{version:1,identity:'deployed',cards:{old:{remoteId:oldId}}});
  f.build('deployed');
  const deployedSha = hash(readFileSync(join(f.root,'deployed/manifest.json')));
  rmSync(join(f.rawRoot,'.sync.json'));
  f.json('.bookmarks.json',{version:1,libraryId:'author',documents:{},retiredSourceIds:[metadata.id]});
  assert.throws(()=>checkRawContent(f.rawRoot),new RegExp(metadata.id));
  assert.throws(()=>f.build('resurrected'),new RegExp(metadata.id));
  f.write(oldPath,plain);
  // Also reject an orphan sidecar that has only been partially restored.
  assert.throws(()=>checkRawContent(f.rawRoot),new RegExp(metadata.id));
  rmSync(join(f.rawRoot,file.replace('.md','.json')));
  rmSync(join(f.rawRoot,file));
  f.json('.bookmarks.json',{version:1,libraryId:'deployed',documents:{},retiredSourceIds:[metadata.id]});
  assert.throws(()=>f.build('inherited-retired','deployed',deployedSha),/同库已退役来源/);
  f.json('.bookmarks.json',{version:1,libraryId:'author',documents:{},retiredSourceIds:[metadata.id]});
  const first = f.build('author');
  assert.equal(first.libraryId,'author');
  const next = f.build('cross','deployed',deployedSha);
  assert.ok(Object.hasOwn(next.history.sources,metadata.id));
  rmSync(join(f.rawRoot,'.bookmarks.json'));
  const again = f.build('author-again','author');
  assert.equal(again.libraryId,'author');
  f.write(oldPath,withSource);
  f.write(file,markdown);
  f.json(file.replace('.md','.json'),metadata);
  assert.throws(()=>f.build('reintroduced','author-again'),new RegExp(metadata.id));
  assert.throws(()=>f.build('rolled','cross'),/已核准摘要/);
  const fileName=join(f.root,'cross/manifest.json');
  const previous=JSON.parse(readFileSync(fileName));
  previous.authoredDocuments[':raw-content'].requiresApproval=false;
  writeFileSync(fileName,JSON.stringify(previous));
  assert.throws(()=>f.build('downgrade','cross'),/库存不符/);
});

test('the standalone release and Git receipt use the same inputs with or without tracked acceptance fixtures',t=>{
  const f=fixture(t);
  const extra='acceptance-fixtures/example/article.md';
  f.write(oldPath,body('原稿','发布的内容。'));
  f.write(extra,body('夹具','保留在仓库的测试原稿。'));
  const git=(...args)=>execFileSync('git',args,{cwd:f.root,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  git('init');
  git('add','--','raw');
  git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','--no-gpg-sign','-m','Raw originals and fixtures');
  const sourceCommit=git('rev-parse','HEAD');
  const withFixtures = f.build('complete');
  const capture = {cwd:f.root,sourceCommit,rawRoot:f.rawRoot,libraryId:withFixtures.libraryId,publishedRelease:join(f.root,'complete'),
    manifestSha256:hash(readFileSync(join(f.root,'complete/manifest.json')))};
  assert.deepEqual(captureContentPublication(capture).activeIds,['old']);
  const metadata=join(f.root,'metadata.json'), baseline=join(f.root,'baseline.json');
  writeFileSync(metadata,JSON.stringify({version:1,libraryId:'strict',cards:Object.fromEntries(['old','example'].map(id=>[id,{id,updated:'20261201000000'}])),
    readings:{},history:{sources:{},proposals:{},events:{}}}));
  writeFileSync(baseline,JSON.stringify({version:1,libraryId:'strict',sources:[],proposals:[],events:[]}));
  const strict=join(f.root,'strict');
  buildContent({rawRoot:f.rawRoot,output:strict,metadataFile:metadata,baselineFile:baseline});
  const strictCapture={...capture,libraryId:'strict',publishedRelease:strict,manifestSha256:hash(readFileSync(join(strict,'manifest.json')))};
  assert.deepEqual(captureContentPublication(strictCapture).activeIds,['example','old']);
  rmSync(join(f.rawRoot,extra));
  const withoutFixtures=f.build('without-fixtures');
  assert.equal(withoutFixtures.inputs.raw,withFixtures.inputs.raw);
  for (const name of ['manifest.json','knowledge.sqlite']) assert.deepEqual(readFileSync(join(f.root,'complete',name)),readFileSync(join(f.root,'without-fixtures',name)));
  assert.deepEqual(captureContentPublication(capture).activeIds,['old']);
  assert.throws(()=>captureContentPublication(strictCapture),/提交不符/);
  symlinkSync(join(f.rawRoot,oldPath),join(f.rawRoot,extra));
  assert.throws(()=>captureContentPublication(capture),/特殊文件/);
  assert.throws(()=>f.build('special'),/符号链接/);
  git('add','--','raw');
  git('-c','user.name=Test','-c','user.email=test@example.invalid','commit','--no-gpg-sign','-m','Invalid symlink fixture');
  rmSync(join(f.rawRoot,extra));
  assert.throws(()=>captureContentPublication({...capture,sourceCommit:git('rev-parse','HEAD')}),/未核实的目录项/);
  f.write(oldPath,body('原稿','未提交的新正文。'));
  assert.throws(()=>captureContentPublication(capture),/提交不符/);
});

test('the CLI requires a trusted manifest digest whenever a previous release is supplied',t=>{
  const f=fixture(t);
  f.write(oldPath,body('卡片','正文。'));
  f.build('preview');
  const previous=join(f.root,'preview'), cli=fileURLToPath(new URL('../../scripts/build-raw-content.mjs',import.meta.url));
  const args=[cli,'--raw-root',f.rawRoot,'--out',join(f.root,'approved'),'--previous',previous];
  const unpinned=spawnSync(process.execPath,args,{encoding:'utf8'});
  assert.equal(unpinned.status,1);
  assert.match(unpinned.stderr,/--previous-sha256/);
  const pinned=spawnSync(process.execPath,[...args,'--previous-sha256',hash(readFileSync(join(previous,'manifest.json')))],{encoding:'utf8'});
  assert.equal(pinned.status,0,pinned.stderr);
  assert.throws(()=>f.build('unapproved-next','approved'),/已核准摘要/);
  assert.equal(f.build('normal-start','preview').counts.cards,1);
});
