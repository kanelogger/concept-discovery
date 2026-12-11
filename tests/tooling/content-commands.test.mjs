import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createContentCommands } from '../../lib/content-commands.mjs';
import { openContentStore } from '../../lib/content-reader-store.mjs';
import { hash } from '../../lib/read-contract.mjs';
import { fixture, old, reading, block, childBlock, updated, shadow } from './content-command-fixture.mjs';

test('ten public commands preserve hashes, document and block ownership, history and failure codes', t => {
  const {relation,source,proposal,audit,event,build} = fixture(t);
  const store = openContentStore(build());
  t.after(()=>store.close());
  const run = createContentCommands(store,{origin:shadow});
  const oldGet = run('get',{id:'concept:old'});
  assert.equal(oldGet.id,old);
  assert.equal(oldGet.documentId,old);
  assert.equal(oldGet.legacyId,'concept:old');
  assert.equal(oldGet.schema,1);
  assert.equal(oldGet.version,3);
  assert.equal(oldGet.title,'旧卡');
  assert.equal(oldGet.summary,'冻结的字段摘要');
  assert.equal(oldGet.sources,'[原文](/wiki?source='+source.id+')');
  assert.equal(oldGet.hashSource,'raw-markdown');
  assert.equal(oldGet.hash,hash(oldGet.markdown));
  assert.equal(oldGet.url,shadow+'/?id='+old);
  assert.deepEqual(oldGet.relations,[relation]);
  assert.equal(oldGet.readings[0].id,reading);
  assert.equal(oldGet.sections[0].id,block);
  const mainDoc = store.document(old,shadow);
  const childDoc = store.document(reading,shadow);
  assert.deepEqual(run('get-document',{id:block}),{...mainDoc,anchor:block,url:shadow+'/?id='+old,
    readings:[{id:reading,title:'附录',url:shadow+'/?id='+reading}]});
  assert.deepEqual(run('get-document',{id:childBlock}),{...childDoc,anchor:childBlock,url:shadow+'/?id='+reading});
  assert.deepEqual(run('wiki-card',{id:'old'}),{id:old,revision:mainDoc.revision,question:'记得吗？'});
  for (const query of ['补读独有','仅原生索引','不在库内 索引字段']) {
    assert.deepEqual(run('search',{query}),[{id:old,legacyId:'meta:old',name:oldGet.content.name,
      summary:oldGet.summary,sources:oldGet.sources,url:shadow+'/?id='+old}]);
    assert.deepEqual(run('list',{query,includeTags:'page'}).items.map(item=>item.id),[old]);
  }
  const page = run('list',{limit:1,offset:1,includeTags:true});
  assert.equal(page.total,2);
  assert.equal(page.hasMore,false);
  assert.deepEqual(page.items,[{id:old,title:'旧卡',tags:['学科：学科','方法'],summary:'',updated}]);
  assert.deepEqual(run('search',{query:'找不到的字段'}),[]);
  const fresh = run('get',{id:'new'});
  assert.equal(fresh.schema,2);
  assert.equal(fresh.hash,hash(fresh.markdown));
  assert.ok(fresh.markdown.includes('另一份原稿。'));
  const {markdown,...summary} = source;
  assert.deepEqual(run('sources-list'),{items:[{...summary,characters:2}]});
  assert.deepEqual(run('source-get',{id:source.id}),source);
  assert.deepEqual(run('wiki-proposals'),{items:[proposal]});
  assert.deepEqual(run('wiki-proposal',{id:proposal.id}),proposal);
  assert.deepEqual(run('wiki-events'),{items:[event]});
  for (const [command,input,code] of [
    ['get',{id:reading},'identity_conflict'],['get',{id:block},'identity_conflict'],
    ['get-document',{id:'20261101122222-zzzzzzz'},'outside_scope'],['get-document',{id:'missing'},'identity_conflict'],
    ['list',{limit:0},'invalid_input'],['search',{locale:'zh'},'invalid_input'],['get',{option:{language:'zh'}},'invalid_input'],
    ['wiki-events',[],'invalid_input'],['source-get',{id:'../source'},'invalid_input'],
    ['source-get',{id:'src_ffffffffffffffff'},'not_found'],['wiki-proposal',{id:audit.id},'outside_scope'],
    ['save-document',{},'invalid_command'],
  ]) assert.throws(()=>run(command,input),{code},command);
});

test('partial native freezes and pre-projection databases stay available only for offline reads', t => {
  const {build} = fixture(t);
  const file = build({unfreeze:true});
  let store = openContentStore(file);
  try {
    assert.equal(store.document(old).id,old);
    assert.throws(()=>createContentCommands(store),{code:'configuration'});
  } finally { store.close(); }
  const database = new DatabaseSync(file);
  try { database.exec('PRAGMA user_version=1'); } finally { database.close(); }
  store = openContentStore(file);
  try {
    assert.equal(store.list({}).total,2);
    assert.throws(()=>createContentCommands(store),/版本 2/);
  } finally { store.close(); }
});
