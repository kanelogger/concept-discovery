import { lstatSync, readFileSync, readdirSync, realpathSync, unlinkSync, writeFileSync, linkSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { canonical, fail, hash } from './siyuan.mjs';
import { createWikiStore } from './wiki-store.mjs';
import { libraryStatePath, readRetiredSources, retiredSourcePath, sourceRetirementDigest, sourceRetirementId } from './source-retirement.mjs';

const digest = value => hash(canonical(value));
const object = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const kinds = ['sources','proposals','events'];
const validDigest = value => typeof value === 'string' && sourceRetirementDigest.test(value);
const validId = value => typeof value === 'string' && sourceRetirementId.test(value);
const requireMatch = (ok, message) => { if (!ok) fail('content_conflict',message); };

export function retirementInventory(store) {
  const records={sources:store.listSources(),proposals:store.listProposals(),events:store.events()};
  return Object.fromEntries(kinds.map(kind=>[kind,Object.fromEntries(records[kind].map(row=>[row.id,digest(row)]))]));
}

export function verifyRetirementInventory(before, after, targets, {inProgress=false}={}) {
  for (const kind of kinds) {
    const required=before?.[kind], actual=after?.[kind];
    requireMatch(object(required) && object(actual) && Object.values(required).every(validDigest), '历史资料库存无效：'+kind);
    const expected=Object.fromEntries(Object.entries(required).filter(([id])=>
      kind!=='sources' || !targets.has(id) || (inProgress && Object.hasOwn(actual,id))));
    requireMatch(digest(expected)===digest(actual), '来源退役前后库存不符：'+kind);
  }
}

function directory(path, optional=false) {
  const stat=lstatSync(path,{throwIfNoEntry:false});
  if (!stat && optional) return null;
  requireMatch(stat?.isDirectory() && realpathSync(path)===path, '资料目录无效：'+path);
  return path;
}

function rawFile(path) {
  const stat=lstatSync(path,{throwIfNoEntry:false});
  if (!stat) return null;
  requireMatch(stat.isFile() && stat.nlink===1, '来源或收据文件无效：'+path);
  return readFileSync(path);
}

export function checkSourceRetirement({identity,stateDir,state,manifest,manifestSha256,existing}) {
  requireMatch(manifest?.version===1 && manifest.identity===identity && validDigest(manifestSha256) &&
    Array.isArray(manifest.ids) && manifest.ids.length && manifest.ids.every(validId) &&
    new Set(manifest.ids).size===manifest.ids.length && object(manifest.local), '冻结的退役清单或库身份无效。');
  const {before,records,receipts,bindings}=manifest.local;
  const ids=new Set(manifest.ids);
  requireMatch(object(records) && Object.keys(records).every(id=>ids.has(id)) && object(receipts) &&
    object(bindings) && object(state.sources), '本机退役清单条目无效。');
  const retire=new Set(Object.keys(records));
  for (const [id,record] of Object.entries(records)) {
    requireMatch(validId(record?.sourceId) && Number.isSafeInteger(record.version) && record.version>0 &&
      Number.isFinite(Date.parse(record.createdAt)) && validDigest(record.hash) && validDigest(record.digest) &&
      before?.sources?.[id]===record.digest,
    '来源退役条目与迁移前库存不符：'+id);
  }
  const marker={version:1,identity,manifestSha256,ids:[...ids].sort()};
  if (existing) requireMatch(digest(existing)===digest(marker),'本机已有另一份来源退役记录。');
  else requireMatch(retire.size>0,'没有指定现存的本机目标来源。');
  const root=directory(dirname(stateDir));
  const wiki=directory(join(root,'wiki'));
  const library=directory(libraryStatePath(wiki,identity));
  const sourceDir=directory(join(library,'sources'));
  const receiptDir=directory(join(library,'imports'),true);
  const store=createWikiStore(wiki,identity,{readOnly:true});
  const inventory=retirementInventory(store);
  requireMatch(Object.keys(before?.sources ?? {}).every(id=>!ids.has(id) || retire.has(id)),
    '退役清单遗漏了本机来源。');
  verifyRetirementInventory(before,inventory,retire,{inProgress:true});
  const pendingRemove=[];
  for (const [id,record] of Object.entries(records)) {
    const path=join(sourceDir,id+'.json');
    const bytes=rawFile(path);
    if (!bytes) {
      requireMatch(existing,'迁移前的本机目标快照已缺失：'+id);
      continue;
    }
    const current=store.getSource(id);
    requireMatch(record.digest===digest(current) && record.hash===current.hash && record.sourceId===current.sourceId &&
      record.version===current.version && record.createdAt===current.createdAt,'来源快照已改变：'+id);
    pendingRemove.push({path,sha256:hash(bytes)});
  }
  const receiptFiles=[];
  for (const [name,record] of Object.entries(receipts)) {
    requireMatch(/^[a-f0-9]{64}\.json$/.test(name) && retire.has(record?.id) && validDigest(record.sha256),
      '导入收据清单无效：'+name);
    const path=receiptDir && join(receiptDir,name);
    const bytes=path && rawFile(path);
    if (!bytes) {
      requireMatch(existing,'迁移前的本机目标收据已缺失：'+name);
      continue;
    }
    const receipt=JSON.parse(bytes);
    const source=records[record.id];
    requireMatch(hash(bytes)===record.sha256 && receipt.id===record.id && receipt.sourceId===source.sourceId &&
      receipt.version===source.version && receipt.createdAt===source.createdAt,'导入收据已改变：'+name);
    receiptFiles.push({path,sha256:record.sha256});
  }
  if (receiptDir) for (const name of readdirSync(receiptDir)) {
    if (!/^[a-f0-9]{64}\.json$/.test(name) || Object.hasOwn(receipts,name)) continue;
    const data=JSON.parse(rawFile(join(receiptDir,name)));
    requireMatch(!ids.has(data.id),'出现未核准的退役来源收据：'+name);
  }
  for (const [key,record] of Object.entries(bindings)) {
    const current=Object.hasOwn(state.sources,key) ? state.sources[key] : null;
    requireMatch(retire.has(record?.id) && validDigest(record.digest) &&
      ((current && current.id===record.id && digest(current)===record.digest) || (existing && !current)),
    '来源绑定已改变：'+key);
  }
  const sources=Object.fromEntries(Object.entries(state.sources).filter(([key,binding])=>{
    if (!ids.has(binding.id)) return true;
    requireMatch(Object.hasOwn(bindings,key),'出现未核准的退役来源绑定：'+key);
    return false;
  }));
  const references=[...store.listProposals(),...store.events()].map(record=>JSON.stringify(record)).join('\n');
  for (const id of ids) requireMatch(!references.includes(id),'历史资料仍引用退役来源：'+id);
  return {marker,sources,snapshots:pendingRemove,receipts:receiptFiles,
    verify:()=>verifyRetirementInventory(before,retirementInventory(store),retire)};
}

export function retireSourceFiles({identity,stateDir,state,manifest,manifestSha256,dryRun}) {
  const existing=readRetiredSources(stateDir,identity);
  const change=checkSourceRetirement({identity,stateDir,state,manifest,manifestSha256,existing});
  const result={sources:change.sources,targets:change.marker.ids.length,
    snapshots:change.snapshots.length,receipts:change.receipts.length};
  if (dryRun) return result;
  if (!existing) {
    const path=retiredSourcePath(stateDir,identity), temp=path+'.'+randomUUID();
    writeFileSync(temp,JSON.stringify(change.marker)+'\n',{mode:0o600,flag:'wx'});
    try { linkSync(temp,path); } finally { unlinkSync(temp); }
  }
  for (const {path,sha256} of [...change.snapshots,...change.receipts]) {
    const bytes=rawFile(path);
    requireMatch(bytes && hash(bytes)===sha256,'退役前文件已改变：'+path);
    unlinkSync(path);
  }
  change.verify();
  return result;
}
