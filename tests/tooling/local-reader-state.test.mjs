import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { checkReaderState } from '../../lib/local-reader-state.mjs';

const script = fileURLToPath(new URL('../../scripts/local-reader.mjs',import.meta.url));
test('start and stop reject foreign state and linked private paths before touching their targets', t => {
  const temp = mkdtempSync(join(tmpdir(),'cd-reader-ownership-'));
  t.after(()=>rmSync(temp,{recursive:true,force:true}));
  const checkout = join(temp,'checkout'), target = join(temp,'unrelated');
  mkdirSync(checkout); mkdirSync(target);
  const sentinel = join(target,'sentinel');
  writeFileSync(sentinel,'untouched');
  const cwd = process.cwd();
  function initialize() {
    process.chdir(checkout);
    try { checkReaderState(true); } finally { process.chdir(cwd); }
  }
  const local = join(checkout,'.local'), state = join(local,'reader');
  function reject(action) {
    const result = spawnSync(process.execPath,[script,action],{cwd:checkout,encoding:'utf8'});
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/归属不符/);
    assert.equal(readFileSync(sentinel,'utf8'),'untouched');
  }
  symlinkSync(target,local);
  reject('stop'); reject('start');
  assert.deepEqual(readdirSync(target),['sentinel']);
  rmSync(local); mkdirSync(local);
  symlinkSync(target,state); reject('stop'); rmSync(state);
  initialize();
  const foreign = join(temp,'other');
  mkdirSync(foreign);
  cpSync(local,join(foreign,'.local'),{recursive:true});
  const copied = spawnSync(process.execPath,[script,'stop'],{cwd:foreign,encoding:'utf8'});
  assert.notEqual(copied.status,0);
  assert.match(copied.stderr,/归属不符/);

  symlinkSync(target,join(state,'releases'));
  reject('stop'); reject('start');
  rmSync(join(state,'releases'));
  assert.deepEqual(readdirSync(target),['sentinel']);
  for (const name of ['control.sqlite','control.sqlite-journal','control.sqlite-shm','control.sqlite-wal','agent-token','client.json','active.json','stop.sock']) {
    const path = join(state,name);
    for (const link of [symlinkSync,linkSync]) {
      link(sentinel,path);
      reject('stop');
      assert.equal(lstatSync(path).isSymbolicLink(),link === symlinkSync);
      rmSync(path);
    }
  }
  assert.deepEqual(readdirSync(state),['owner.json']);
});
