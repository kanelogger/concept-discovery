import assert from 'node:assert/strict';
import {mkdtempSync, mkdirSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {rmSync} from 'node:fs';
import {test} from 'node:test';
import {buildRawContent} from '../../scripts/build-raw-content.mjs';
import {openContentReader} from '../../server/content-reader.mjs';
import {openContentStore} from '../../lib/content-reader-store.mjs';
import {publicExcerpt} from '../../lib/reading-index.mjs';
import {fixture, old} from './content-command-fixture.mjs';
import {catalogue,selection} from '../../web/lib/catalog.mjs';
import {brotliDecompressSync} from 'node:zlib';

test('real catalogue, stable keys, global title ranking, aliases and paging use the authorised release',t=>{
  const tmp=mkdtempSync(join(tmpdir(),'cd-reading-'));
  t.after(()=>rmSync(tmp,{recursive:true,force:true}));
  const root=join(tmp,'raw');
  function card(id,title,body,extra='') {
    const dir=join(root,'科学',id);
    mkdirSync(dir,{recursive:true});
    writeFileSync(join(dir,'article.md'),'---\nid: '+id+'\nname: '+title+'\n'+extra+'---\n\n## 核心理解\n\n'+body+'\n\n## 适用情境\n\n下雨时。\n');
  }
  card('a','天气','天气理解。','aliases: [Weather]\nalso_in: [物理]\n');
  card('b','预报','预报理解。','aliases: [天气]\n');
  card('c','天气变化','请看 [[a]]。');
  for(let i=0;i<24;i++)card('more-'+i,'城市 '+i,'观察天气和天气预报。');
  function open(libraryId,n) {
    writeFileSync(join(root,'.sync.json'),JSON.stringify({version:1,identity:libraryId}));
    const directory=join(tmp,'release-'+n);
    buildRawContent({rawRoot:root,output:directory});
    const reader=openContentReader({directory,libraryId,origin:'http://localhost'});
    t.after(()=>reader.close());
    return reader;
  }
  const reader=open('reading-a',1);
  const index=r=>{
    const {body,packed}=r.readView('scenarios');
    assert.deepEqual(brotliDecompressSync(packed),body);
    return JSON.parse(body).data;
  };
  const data=index(reader);
  const one=data.cards.find(c=>c.id==='a');
  assert.ok(one.token);
  assert.deepEqual(one.aliases,['Weather']);
  assert.deepEqual(one.disciplines,['科学','物理']);
  assert.equal(one.situation,'下雨时。');
  assert.deepEqual(one.related,['c']);
  assert.equal(data.cards.length,27);
  assert.equal(index(open('reading-a',2)).cards.find(c=>c.id==='a').token,one.token);
  assert.notEqual(index(open('reading-b',3)).cards.find(c=>c.id==='a').token,one.token);
  const run=input=>reader.dispatch('list',{query:'天气',limit:20,...input});
  assert.ok(!run({}).matchIds);
  const result=run({preview:true});
  assert.ok(data.indexVersion);
  assert.equal(result.indexVersion,data.indexVersion);
  assert.equal(run({preview:true,query:''}).indexVersion,data.indexVersion);
  assert.equal(run({}).indexVersion,undefined);
  assert.equal(result.total,27);
  assert.deepEqual(result.matchIds.slice(0,3),['a','b','c']);
  assert.ok(result.items[3].summary.includes('天气'));
  assert.deepEqual(run({preview:true,offset:20}).items.map(c=>c.id),result.matchIds.slice(20));
  assert.deepEqual(run({preview:true,tag:'学科：物理'}).matchIds,['a']);
  assert.equal(run({query:'WEATHER',preview:true}).items[0].id,'a');
  assert.throws(()=>run({preview:1}),{code:'invalid_input'});

  const catalog=catalogue(data,()=>0);
  assert.equal(catalog.cards.length,27);
  const room={...catalog,isBinned:id=>id==='a',binIds:['a'],savedIds:['c']};
  const state={route:'list',scenarioPosition:{},query:'天气',items:result.items,matchIds:result.matchIds};
  const view=selection(state,room);
  assert.equal(view.rows.length,26);
  assert.equal(view.rows[0].id,'b');
  assert.deepEqual(selection({...state,listScope:{collection:'saved'}},room).rows.map(c=>c.id),['c']);
  const unavailable={...catalogue(null,()=>0),isBinned:()=>false,binIds:[],savedIds:[]};
  for(const collection of ['saved','bin']){
    assert.deepEqual(selection({...state,listScope:{collection}},unavailable).rows,[]);
  }
});

test('preview text comes from rendered documents, never from private index-only terms',t=>{
  const html='<p><a href="/?id=attr">黑<strong>天</strong>鹅</a> &amp; &#x6797; <img alt="书" src="/assets/hidden"/></p>';
  assert.equal(publicExcerpt('黑天鹅',[{html}]),'黑天鹅 & 林 书');
  assert.equal(publicExcerpt('hidden',[{html}]),'');
  const store=openContentStore(fixture(t).build());
  t.after(()=>store.close());
  const results=query=>store.list({query,preview:true}).items;
  assert.equal(results('仅原生索引')[0].summary,'');
  const hit=results('补读独有')[0];
  assert.equal(hit.id,old);
  assert.match(hit.summary,/补读独有/);
});
