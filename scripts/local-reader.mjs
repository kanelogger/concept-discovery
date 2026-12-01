import { execFileSync, fork } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { connect, createServer } from 'node:net';
import { join, resolve } from 'node:path';
import { state,control,releases,activeFile,clientFile,tokenFile,checkReaderState,checkRelease,releaseIdentity,releasePath,socketIdentity } from '../lib/local-reader-state.mjs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { openContentReader } from '../server/content-reader.mjs';
import { createReaderApp } from '../server/reader-http.mjs';

// A checkout owns its credentials, releases and control socket. Never signal a PID
// from disk: it may have been reused by the time the next command runs.
const script = fileURLToPath(import.meta.url);

function writeConfig(file, value) {
  checkReaderState();
  const temporary = file + '.' + randomUUID();
  writeFileSync(temporary, JSON.stringify(value) + '\n', {mode:0o600, flag:'wx'});
  renameSync(temporary, file);
}

function readActive(checkContent = true) {
  checkReaderState();
  if (!lstatSync(activeFile, {throwIfNoEntry:false})) return null;
  const active = JSON.parse(readFileSync(activeFile, 'utf8'));
  if (checkContent) checkRelease(active.name);
  const identity = releaseIdentity(active.name,!checkContent);
  if (identity && identity !== active.directory) throw new Error('本机内容版本目录与活动收据不符');
  if (!Number.isInteger(active.port) || active.port < 1 || active.port > 65535 || !/^\d+:\d+$/.test(active.socket)) throw new Error('本机活动版本收据无效');
  return active;
}

async function stop() {
  if (!checkReaderState()) return false;
  const active = readActive(false), identity = socketIdentity();
  if (!identity) return false;
  if (active?.socket !== identity) throw new Error('本机服务套接字与活动版本的归属不符');
  const socket = connect(control);
  let reply = '';
  socket.setEncoding('utf8').on('data', chunk => { reply += chunk; });
  socket.setTimeout(30000, () => socket.destroy(new Error('等待本机服务停止超时')));
  try {
    await once(socket, 'end');
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    if (error.code !== 'ECONNREFUSED' || !lstatSync(control, {throwIfNoEntry:false})?.isSocket()) throw error;
    checkReaderState();
    if (socketIdentity() !== identity) throw new Error('本机服务套接字归属发生变化');
    rmSync(control); // An interrupted service left its own inactive socket.
    return false;
  } finally { socket.destroy(); }
  if (reply !== 'stopped\n') throw new Error('本机服务未确认关闭');
  return true;
}

async function serve({name, port}) {
  const url = 'http://127.0.0.1:' + port;
  const directory = checkRelease(name);
  const {libraryId} = JSON.parse(readFileSync(join(directory, 'manifest.json'), 'utf8'));
  const reader = openContentReader({directory, libraryId, origin:url});
  const token = lstatSync(tokenFile);
  if (!token.isFile() || token.nlink !== 1 || (token.mode & 0o077)) throw new Error('本机读取令牌必须是独立的私有文件');
  const site = createReaderApp({contentReader:reader, publicUrl:url, authMode:'local',
    agentToken:readFileSync(tokenFile, 'utf8').trim(), requireUIAssets:true});
  const controller = createServer(socket => {
    socket.on('error', () => {});
    controller.close();
    const timeout = setTimeout(() => site.closeAllConnections(), 10000).unref();
    site.close(() => { clearTimeout(timeout); socket.end('stopped\n'); });
  });
  site.once('close', () => reader.close());
  const shutdown = () => { controller.close(); site.close(); };
  for (const signal of ['SIGTERM','SIGINT']) process.once(signal, shutdown);
  // Only relinquish the old listener after the candidate has loaded its entire
  // manifest, database and web bundle. Losing the launcher beforehand cancels it.
  process.once('disconnect', shutdown);
  process.send({ready:true});
  const [instruction] = await once(process, 'message');
  if (instruction !== 'listen') throw new Error('无效的本机启动请求');
  try {
    checkReaderState();
    controller.listen(control);
    await once(controller, 'listening');
    site.listen(port, '127.0.0.1');
    await once(site, 'listening');
    writeConfig(clientFile, {url,tokenFile:'agent-token'});
    writeConfig(activeFile, {name,port,socket:socketIdentity(),directory:releaseIdentity(name)});
  } catch (error) { shutdown(); throw error; }
  process.removeListener('disconnect', shutdown);
  process.send({ready:true}, () => process.disconnect());
}

function nextMessage(child) {
  return new Promise((yes, no) => {
    const message = value => { cleanup(); value.ready ? yes() : no(new Error(value.error)); };
    const exit = code => { cleanup(); no(new Error('本机服务提前退出，退出码 ' + code)); };
    const error = reason => { cleanup(); no(reason); };
    const cleanup = () => {
      child.off('message',message).off('exit',exit).off('error',error);
    };
    child.once('message',message).once('exit',exit).once('error',error);
  });
}

async function launch(active, beforeListen) {
  const child = fork(script, ['serve',active.name,String(active.port)], {
    detached:true, stdio:['ignore','ignore','ignore','ipc'], execArgv:[],
  });
  try {
    await nextMessage(child);
    if (beforeListen) await beforeListen();
    const listening = nextMessage(child);
    child.send('listen');
    await listening;
  } catch (error) {
    if (child.connected) child.disconnect();
    throw error;
  } finally { child.unref(); }
}

async function run(action) {
  if (!checkReaderState(action !== 'stop')) return console.log('本机服务已停止');
  // SQLite releases this process lock on crashes. Separate invocations cannot
  // rebuild from different predecessors or stop a service another is launching.
  const lock = new DatabaseSync(join(state, 'control.sqlite'));
  try {
    lock.exec('PRAGMA busy_timeout=120000; BEGIN IMMEDIATE');
    checkReaderState();
    if (action === 'stop') { await stop(); return console.log('本机服务已停止'); }
    const port = Number(process.env.CONCEPT_LOCAL_PORT ?? 6806);
    if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('CONCEPT_LOCAL_PORT 需要 1 到 65535 的整数');
    mkdirSync(releases,{recursive:true,mode:0o700});
    checkReaderState();
    if (!lstatSync(tokenFile,{throwIfNoEntry:false}))
      writeFileSync(tokenFile,randomBytes(32).toString('base64url')+'\n',{mode:0o600,flag:'wx'});
    const prior = readActive();
    const name = randomUUID(), output = releasePath(name);
    let stopped = false;
    try {
      const {buildRawContent} = await import('./build-raw-content.mjs');
      await buildRawContent({rawRoot:resolve('raw'),output,previous:prior && releasePath(prior.name)});
      execFileSync(process.execPath,[fileURLToPath(new URL('./build-web.mjs',import.meta.url))],{stdio:'inherit'});
      await launch({name,port}, async () => { stopped = await stop(); });
    } catch (error) {
      if (readActive()?.name !== name && checkRelease(name,true)) rmSync(output,{recursive:true,force:true});
      if (stopped && prior) {
        try { await launch(prior); }
        catch (recovery) { throw new Error(error.message + '。恢复上一次本机服务时失败：' + recovery.message); }
      }
      throw error;
    }
    if (prior) rmSync(checkRelease(prior.name),{recursive:true,force:true});
    console.log('本机知识库已就绪 http://127.0.0.1:' + port);
  } finally { lock.close(); }
}

try {
  const [action, name, port, ...extra] = process.argv.slice(2);
  if (action === 'serve' && process.send && name && port && !extra.length) await serve({name,port:Number(port)});
  else if (['start','stop'].includes(action) && !name) await run(action);
  else throw new Error('用法：npm start 或 npm stop');
} catch (error) {
  if (process.send && process.connected) process.send({error:error.message}, () => process.disconnect());
  else console.error(error.message);
  process.exitCode = 1;
}
