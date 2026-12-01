import assert from 'node:assert/strict';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { hash } from '../../lib/read-contract.mjs';
import { openContentStore } from '../../lib/content-reader-store.mjs';
import { buildRawContent } from '../../scripts/build-raw-content.mjs';
import { openContentReader } from '../../server/content-reader.mjs';
import { fixture, old, reading, childBlock } from './content-command-fixture.mjs';

const cardID = '20261201000000-more111';
const anchor = '20261201000000-mark222';
const readme = (title, text, fields='') => '---\nname: '+title+'\n'+fields+'---\n\n## 核心理解\n\n'+text+'\n';
function put(root, file, text) {
  const path = join(root,file);
  mkdirSync(join(path,'..'),{recursive:true});
  writeFileSync(path,text);
}
const stamp = path => hash(readFileSync(join(path,'manifest.json')));
function reader(t, path, libraryId) {
  const r = openContentReader({directory:path,libraryId,origin:'https://site.example'});
  t.after(()=>r.close());
  return r;
}

for (const authorLibrary of ['production','author-library']) {
  test('carries only active release-only cards, their readings, assets and bookmarks from '+authorLibrary,async t=>{
    const root = mkdtempSync(join(tmpdir(),'cd-retain-raw-'));
    t.after(()=>rmSync(root,{recursive:true,force:true}));
    const raw = join(root,'raw'), nextRaw = join(root,'next');
    const sync = {version:1,identity:'production',cards:{'remote-only':{remoteId:cardID}}};
    put(raw,'.sync.json',JSON.stringify(sync));
    put(raw,'.bookmarks.json',JSON.stringify({version:1,libraryId:'production',documents:{[cardID]:{anchors:{[anchor]:hash(['p','只在线上可见。'])}}}}));
    put(raw,'method/shared/article.md',readme('共同原稿','阅读 [旧位置](/?id='+anchor+')。'));
    put(raw,'method/hidden/article.md',readme('归档','曾经存在。','status: archived\n'));
    const exclusive = 'method/remote-only/article.md', appendix='method/remote-only/assets/notes.md';
    put(raw,exclusive,readme('站点独有','只在线上可见。\n\n参考 [[shared]]。\n\n![印章](assets/seal.png)','readings: [{title: 观察记录, path: assets/notes.md}]\n'));
    put(raw,appendix,'早期的证据。\n\n![印章](seal.png)');
    const png = readFileSync(new URL('../../web/share-cover.png',import.meta.url));
    put(raw,'method/remote-only/assets/seal.png',png);
    const v1 = join(root,'v1'), v2=join(root,'v2'), v3=join(root,'v3');
    buildRawContent({rawRoot:raw,output:v1});
    const before = reader(t,v1,'production');
    const read = (r,id)=>r.dispatch('get-document',{id});
    const main = read(before,cardID), child = main.readings[0].id;
    assert.match(main.html,new RegExp('id="'+anchor+'"'));
    put(nextRaw,'.sync.json',JSON.stringify({version:1,identity:authorLibrary}));
    put(nextRaw,'method/shared/article.md',readme('共同原稿','新版来自作者。[定位](/?id='+anchor+')。参阅 [[remote-only]] 和[补读](../remote-only/assets/notes.md)。'));
    const build = extra=>buildRawContent({rawRoot:nextRaw,output:v2,previous:v1,previousSha256:stamp(v1),...extra});
    assert.throws(()=>build({}),/上版活动卡缺少对应原稿/);
    assert.throws(()=>build({retainUnmatched:true,previousSha256:undefined}),/已核准/);
    assert.throws(()=>build({retainUnmatched:true,previousSha256:'0'.repeat(64)}),/清单与预期摘要/);
    assert.deepEqual(build({retainUnmatched:true}).inputs.retainedMainIds,[cardID]);
    const after = reader(t,v2,'production');
    for (const ref of [anchor,cardID,'remote-only',child]) assert.deepEqual(read(after,ref),read(before,ref));
    assert.deepEqual(after.dispatch('get',{id:cardID}),before.dispatch('get',{id:cardID}));
    assert.equal(after.activeMain('hidden'),null);
    assert.equal(after.dispatch('search',{query:'早期的证据'})[0].id,cardID);
    assert.deepEqual(Buffer.from(await (await after.readAsset('/assets/'+hash(png)+'.png')).arrayBuffer()),png);
    const store = openContentStore(join(v2,'knowledge.sqlite'));
    try {
      assert.deepEqual(store.buildAssets().find(row=>row.hash === hash(png)).owners,[appendix,'remote-only'].sort());
    } finally { store.close(); }
    const graph = JSON.parse(after.readView('graph').body).data;
    assert.deepEqual(new Set(graph.edges.map(r=>r.source+' → '+r.target)),new Set(['shared → '+cardID,cardID+' → shared']));
    const v2Args = {rawRoot:nextRaw,previous:v2,previousSha256:stamp(v2),output:v3,retainUnmatched:true};
    put(nextRaw,'method/hidden/article.md',readme('归档','试图重新激活。'));
    assert.throws(()=>buildRawContent(v2Args),/保留模式恢复已隐藏/);
    rmSync(join(nextRaw,'method/hidden'),{recursive:true});
    cpSync(join(raw,'method/remote-only'),join(nextRaw,'method/remote-only'),{recursive:true});
    put(nextRaw,exclusive,readme('已由原稿接管','只在线上可见。\n\n新写的判断。\n\n参考 [[shared]]。','readings: [{title: 观察记录, path: assets/notes.md}]\n'));
    buildRawContent({...v2Args,retainUnmatched:false});
    const authored = reader(t,v3,'production');
    assert.equal(read(authored,anchor).id,cardID);
    assert.equal(read(authored,cardID).readings[0].id,child);
    assert.equal(authored.dispatch('search',{query:'新写的判断'})[0].id,cardID);
    const wrong = join(root,'wrong');
    put(wrong,'method/unrelated/article.md',readme('其他库','新材料。'));
    assert.throws(()=>build({rawRoot:wrong,output:join(root,'wrong-release'),retainUnmatched:true}),/没有共同的活动卡/);
  });
}

test('preserves the exact frozen search text, public payloads, old block ownership and historical records',t=>{
  const f = fixture(t), v1 = join(f.root,'v1'), v2=join(f.root,'v2');
  f.build({output:v1});
  const raw = join(f.root,'next');
  put(raw,'其他/new/article.md',readme('新卡','从另一份原稿继续。'));
  buildRawContent({rawRoot:raw,output:v2,previous:v1,previousSha256:stamp(v1),retainUnmatched:true});
  const before = reader(t,v1,'fixture'), after = reader(t,v2,'fixture');
  for (const [cmd,input] of [['get-document',{id:childBlock}],['get-document',{id:reading}],['get',{id:old}],
    ['search',{query:'仅原生索引字段'}],['sources-list',{}],['wiki-proposals',{}],['wiki-events',{}]]) {
    assert.deepEqual(after.dispatch(cmd,input),before.dispatch(cmd,input));
  }
});
