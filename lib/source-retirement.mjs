import { lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { canonical, fail, hash } from './siyuan.mjs';

export const sourceRetirementDigest = /^[a-f0-9]{64}$/;
export const sourceRetirementId = /^src_(?:[a-f0-9]{16,64}|[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12})$/;

export function libraryStatePath(root, identity) {
  return join(root, hash(canonical(identity)));
}

export function retiredSourcePath(root, identity) {
  return join(libraryStatePath(root, identity), 'retired-sources.json');
}

export function readRetiredSources(root, identity) {
  const path = retiredSourcePath(root, identity);
  const stat = lstatSync(path, {throwIfNoEntry:false});
  if (!stat) return null;
  if (!stat.isFile()) fail('content_conflict', '来源退役记录需要是普通文件。');
  const record = JSON.parse(readFileSync(path, 'utf8'));
  if (record?.version !== 1 || record.identity !== identity || !sourceRetirementDigest.test(record.manifestSha256 ?? '') ||
      !Array.isArray(record.ids) || !record.ids.length || new Set(record.ids).size !== record.ids.length ||
      !record.ids.every(id => typeof id === 'string' && sourceRetirementId.test(id)))
    fail('content_conflict', '来源退役记录无效或属于其他库。');
  return record;
}

export function rejectRetiredSource(retired, ids) {
  if (!retired) return;
  const blocked = new Set(retired.ids);
  for (const id of ids) {
    if (blocked.has(id)) fail('content_conflict', '来源快照已退役：' + id);
  }
}

export function sourceReferences(markdown) {
  if (typeof markdown!=='string') return [];
  const ids=markdown.match(/src_[a-f0-9-]{16,64}/g) ?? [];
  for (const [,value] of markdown.matchAll(/(?:[?&]|&amp;)source=([^\s<>"'\x60)&#]+)/g)) {
    try { ids.push(decodeURIComponent(value)); } catch { /* A malformed URL cannot resolve a snapshot ID. */ }
  }
  return ids.filter(id=>sourceRetirementId.test(id));
}
