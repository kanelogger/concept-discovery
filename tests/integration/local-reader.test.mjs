import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { once } from 'node:events';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const runtime = fileURLToPath(new URL('../../scripts/local-reader.mjs',import.meta.url));
const cli = fileURLToPath(new URL('../../bin/concept-discovery.mjs',import.meta.url));

test('start, refresh, query and stop a checkout using only its raw files and Node', async t => {
  const probe = createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const port = probe.address().port;
  await probe[Symbol.asyncDispose]();
  const directory = mkdtempSync(join(tmpdir(),'cd-local-reader-'));
  const url = 'http://127.0.0.1:'+port;
  const env = {...process.env,CONCEPT_LOCAL_PORT:String(port)};
  const guard = new URL('./standalone-imports.mjs', import.meta.url);
  env.NODE_OPTIONS = [env.NODE_OPTIONS, '--import=' + guard.href].filter(Boolean).join(' ');
  delete env.CONCEPT_DISCOVERY_CONFIG;
  function run(script,args,input = '') {
    return new Promise((yes,no) => {
      const child = execFile(process.execPath,[script,...args],{cwd:directory,env,encoding:'utf8'},(error,stdout) => {
        if (error) no(error);
        else yes(stdout);
      });
      child.stdin.end(input);
    });
  }
  const control = command => run(runtime,[command]);
  const query = async (command,input) => JSON.parse(await run(cli,[command],JSON.stringify(input))).data;
  function card(id,title,body) {
    const folder = join(directory,'raw','methods',id);
    mkdirSync(folder,{recursive:true});
    const file = join(folder,'article.md');
    writeFileSync(file,'---\nname: '+title+'\n---\n\n## 核心理解\n\n'+body+'\n');
    return file;
  }
  t.after(async () => {
    try { await control('stop'); }
    finally { rmSync(directory,{recursive:true,force:true}); }
  });
  card('observation','观察','第一份原稿。');
  const check = fileURLToPath(new URL('../../scripts/raw.mjs', import.meta.url));
  assert.equal(JSON.parse(await run(check,['check','--json'])).cards,1);
  await control('start');
  assert.equal((await query('list',{})).total,1);
  assert.equal((await fetch(url+'/cards')).status,200);
  assert.equal((await (await fetch(url+'/api/status')).json()).data.readOnly,true);
  card('comparison','比较','根据[观察](../observation/article.md)检验。');
  const edited = card('observation','观察','新增的红色图章。[比较](../comparison/article.md)');
  await Promise.all([control('start'),control('start')]);
  assert.equal((await query('search',{query:'红色图章'}))[0].id,'observation');
  assert.equal((await query('get-document',{id:'comparison'})).title,'比较');
  const {data:graph} = await (await fetch(url+'/api/graph')).json();
  assert.equal(graph.edges.length,2);
  const saved = readFileSync(edited);
  writeFileSync(edited,'---\nname: [\n---\n');
  await assert.rejects(control('start'));
  assert.equal((await query('list',{})).total,2);
  writeFileSync(edited,saved);
  const occupied = createServer();
  occupied.listen(0,'127.0.0.1');
  await once(occupied,'listening');
  try {
    env.CONCEPT_LOCAL_PORT = String(occupied.address().port);
    await assert.rejects(control('start'), /EADDRINUSE|address already in use/);
    assert.equal((await query('list',{})).total,2);
  } finally {
    env.CONCEPT_LOCAL_PORT = String(port);
    await occupied[Symbol.asyncDispose]();
  }
  await control('stop');
  await assert.rejects(fetch(url+'/api/status'));
  await control('stop');
  await control('start');
  assert.equal((await query('list',{})).total,2);
  const state = join(directory,'.local/reader');
  const active = JSON.parse(readFileSync(join(state,'active.json'),'utf8'));
  writeFileSync(join(state,'releases',active.name,'manifest.json'),'damaged content manifest');
  await control('stop');
  await assert.rejects(fetch(url+'/api/status'));
});
