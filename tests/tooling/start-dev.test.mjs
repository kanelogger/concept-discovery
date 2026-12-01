import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('launcher starts or rebuilds the SQLite reader and forwards stop without other services', t => {
  const directory = mkdtempSync(join(tmpdir(), 'cd-launch-'));
  t.after(() => rmSync(directory, { recursive:true, force:true }));
  const project = join(directory,'test project');
  mkdirSync(project);
  const launcher = join(project,'start-dev.sh');
  cpSync(new URL('../../start-dev.sh', import.meta.url),launcher);
  writeFileSync(join(directory,'npm'), '#!/bin/sh\npwd > "$TRACE"\nprintf "%s\\n" "$*" >> "$TRACE"\nexit 23\n', {mode:0o755});
  const env = {PATH:directory+':/usr/bin:/bin',TRACE:join(directory,'calls')};
  const run = (...args) => spawnSync(launcher,args,{cwd:directory,env,encoding:'utf8'});
  for (const [args,command] of [[[], 'start'],[['restart'],'start'],[['stop'],'stop']]) {
    const result = run(...args);
    assert.equal(result.status,23,result.stderr);
    assert.deepEqual(readFileSync(env.TRACE,'utf8').trim().split('\n'),[project,command]);
  }
  assert.equal(run('--help').status,0);
  assert.equal(run('invalid').status,2);
  assert.equal(run('stop','extra').status,2);
});
