import { lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const state = '.local/reader';
export const control = join(state, 'stop.sock');
export const releases = join(state, 'releases');
export const activeFile = join(state, 'active.json');
export const tokenFile = join(state, 'agent-token');
export const clientFile = join(state, 'client.json');
const ownerFile = 'owner.json';
const invalid = path => { throw new Error('本机服务路径或工作副本归属不符：' + path); };
const checkout = () => realpathSync('.');

function checked(path, kind, optional = false) {
  const stat = lstatSync(path, {throwIfNoEntry:false,bigint:true});
  if (!stat && optional) return null;
  if (!stat || realpathSync(path) !== resolve(checkout(),path)) invalid(path);
  const valid = kind === 'directory' ? stat.isDirectory()
    : stat.nlink === 1n && (kind === 'socket' ? stat.isSocket() : stat.isFile());
  if (!valid || (process.getuid && stat.uid !== BigInt(process.getuid()))) invalid(path);
  return stat;
}

const inode = stat => stat.dev.toString() + ':' + stat.ino.toString();

function owner(directory) {
  return {version:1,checkout:checkout(),root:inode(lstatSync('.',{bigint:true})),reader:inode(directory)};
}

// Publish a complete, marked directory in one rename. Concurrent first starts
// always see either no state or a fully written receipt. An unmarked state is
// never adopted just because it happens to have familiar filenames.
function initialize() {
  const temporary = mkdtempSync('.local/.reader-init-');
  try {
    const identity = owner(checked(temporary,'directory'));
    writeFileSync(join(temporary,ownerFile),JSON.stringify(identity),{mode:0o600,flag:'wx'});
    try { renameSync(temporary,state); }
    catch (error) { if (!['EEXIST','ENOTEMPTY'].includes(error.code)) throw error; }
  } finally { rmSync(temporary,{recursive:true,force:true}); }
}

export function checkReaderState(create = false) {
  if (!checked('.local','directory',true)) {
    if (!create) return false;
    try { mkdirSync('.local',{mode:0o700}); } catch (error) { if (error.code !== 'EEXIST') throw error; }
    checked('.local','directory');
  }
  if (!checked(state,'directory',true)) {
    if (!create) return false;
    initialize();
  }
  const directory = checked(state,'directory');
  if ((directory.mode & 0o077n) !== 0n) invalid(state);
  const marker = join(state,ownerFile);
  checked(marker,'file');
  const receipt = JSON.parse(readFileSync(marker,'utf8'));
  for (const [key,value] of Object.entries(owner(directory))) if (receipt[key] !== value) invalid(marker);
  checked(releases,'directory',true);
  checked(control,'socket',true);
  for (const file of [activeFile,clientFile,tokenFile,...['','-wal','-shm','-journal'].map(suffix=>join(state,'control.sqlite'+suffix))])
    checked(file,'file',true);
  return true;
}

export function socketIdentity() {
  const stat = checked(control,'socket',true);
  return stat ? inode(stat) : null;
}

export function releaseIdentity(name, optional = false) {
  const stat = checked(releasePath(name),'directory',optional);
  return stat ? inode(stat) : null;
}

export function releasePath(name) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(name)) throw new Error('本机内容版本无效');
  return join(releases,name);
}

export function checkRelease(name, optional = false) {
  checkReaderState();
  checked(releases,'directory');
  const directory = releasePath(name);
  if (!checked(directory,'directory',optional)) return null;
  const rootFiles = readdirSync(directory).sort().join(',');
  if (rootFiles !== 'assets,knowledge.sqlite,manifest.json') invalid(directory);
  const manifest = join(directory,'manifest.json');
  checked(manifest,'file');
  checked(join(directory,'knowledge.sqlite'),'file');
  const assets = join(directory,'assets');
  checked(assets,'directory');
  const listed = JSON.parse(readFileSync(manifest,'utf8')).files;
  const files = readdirSync(assets);
  if (!Array.isArray(listed) || listed.length !== files.length + 1) invalid(manifest);
  const paths = new Set(listed.map(row=>row.path));
  if (!paths.has('knowledge.sqlite')) invalid(manifest);
  for (const file of files) {
    if (!/^[a-f0-9]{64}\.[a-z0-9]+$/.test(file) || !paths.has('assets/'+file)) invalid(assets);
    checked(join(assets,file),'file');
  }
  return directory;
}
