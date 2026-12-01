import { statSync } from 'node:fs';
import { join } from 'node:path';
import { hash, validBlockID } from './read-contract.mjs';
import { registerRetainedDocuments } from './content-retained.mjs';
import { bookmarkDigests } from './content-bookmarks.mjs';

function changeTime(mtime, previous) {
  const timestamp = compactDate(mtime);
  if (!previous || timestamp > previous) return timestamp;
  const utc = previous.replace(/^(....)(..)(..)(..)(..)(..)$/, '$1-$2-$3T$4:$5:$6+08:00');
  return compactDate(new Date(Date.parse(utc) + 1000));
}

const publicId = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const digest = /^[0-9a-f]{64}$/;
const compactDate = date => new Date(date.getTime() + 8 * 3600_000).toISOString().slice(0,19).replace(/[-T:]/g,'');
const check = (condition, message) => { if (!condition) throw new Error(message); };

export function rawDocumentIndex({tree, rawRoot, sync, book, prior, sameLibrary, retainUnmatched}) {
  const docs = new Map(), refs = new Map(), oldDocuments = new Map(), oldTargets = new Map(), reserved = new Map();
  const oldByReading = new Map(), matched = new Set();
  for (const row of prior?.documents ?? []) {
    oldDocuments.set(row.id,row);
    if (row.parentId) {
      const key = JSON.stringify([row.parentId,row.rawPath?.split('/assets/').at(-1)]);
      check(!oldByReading.has(key),'上版补读路径重复');
      oldByReading.set(key,row);
    }
  }
  for (const entry of prior?.manifest.reservedIdentities ?? []) {
    check(Array.isArray(entry) && entry.length === 4 && entry.every(v => typeof v === 'string') &&
      !reserved.has(entry[0]),'上版保留身份清单无效');
    const [ref,id] = entry;
    reserved.set(ref,entry);
    if (!oldTargets.has(id)) oldTargets.set(id,[]);
    oldTargets.get(id).push(entry);
  }
  const prohibited = new Set(prior?.manifest.archiveMigration?.refs ?? []);
  function register({path, name, id, slug, parentId, archived, binding, evidence}) {
    check(publicId.test(id),path + ' 的公开 ID 无效');
    const previous = oldDocuments.get(id);
    check(!retainUnmatched || archived || previous || !reserved.has(id),'不能通过保留模式恢复已隐藏的文档 ' + id);
    if (previous) {
      check(!matched.has(id) && (previous.parentId ?? '') === (parentId ?? ''),'旧文档身份或父卡冲突 ' + id);
      matched.add(id);
    }
    const rawSha256 = hash(tree.files.get(path));
    const reference = previous?.rawSha256 ? previous : evidence;
    const date = reference?.rawSha256 === rawSha256 ? reference.updated : null;
    const updated = date ?? changeTime(statSync(join(rawRoot,path)).mtime,previous?.updated ?? evidence?.updated);
    check(/^\d{14}$/.test(updated),'原稿更新时间无效 ' + path);
    const bookmarks = new Map();
    for (const [anchor,hint] of Object.entries(evidence?.anchors ?? {})) {
      check(validBlockID(anchor) && (hint === null || digest.test(hint)),'旧书签记录无效 ' + anchor);
      bookmarks.set(anchor,hint);
    }
    if (previous) {
      const oldHints = bookmarkDigests(previous.html);
      for (const [ref,,anchor] of oldTargets.get(id) ?? []) {
        if (validBlockID(anchor)) bookmarks.set(anchor,oldHints.get(anchor) ?? bookmarks.get(anchor) ?? null);
      }
    }
    const oldGet = previous?.authoredGet ?? previous?.frozenGet;
    const fieldSections = previous ? oldGet?.schema === 1 && Object.fromEntries(oldGet.sections.filter(s=>s.key!=='reading').map(s=>[s.key,s.id])) : evidence?.fieldSections;
    const doc = {path,name,id,parentId,archived,updated,rawSha256,bookmarks,blocks:[],requiresFreeze:false,fieldSections,legacyFixedFields:Boolean(fieldSections),
      legacyId:previous?.legacyId ?? binding?.legacyId,legacyMeta:previous?.legacyMeta ?? binding?.legacyMeta};
    // Structured relations belong to the deployed library. Authoring-library
    // row numbers and edges cannot replace its approved inventory.
    if (!sameLibrary && previous) doc.previousRelations = oldGet?.relations ?? previous.relations ?? [];
    function add(ref,anchor='') {
      check(typeof ref === 'string' && ref && !/[\s\x00-\x1f\x7f]/u.test(ref),'文档别名无效 ' + path);
      const target = [ref,id,anchor,parentId ?? ''];
      const old = reserved.get(ref), current = refs.get(ref);
      check(!prohibited.has(ref) && (!old || old.every((v,i)=>v===target[i])) &&
        (!current || (current.doc === doc && current.anchor === anchor)),'原稿重用了其他文档、归档或段落的身份 ' + ref);
      reserved.set(ref,target);
      refs.set(ref,{doc,anchor});
    }
    doc.addSection = ref=>add(ref,ref);
    for (const ref of [id,slug,doc.legacyId,doc.legacyMeta?.id,...(evidence?.aliases ?? [])].filter(Boolean)) add(ref);
    for (const [ref,,anchor] of oldTargets.get(id) ?? []) add(ref,anchor);
    for (const [anchor] of bookmarks) add(anchor,anchor);
    for (const ref of Object.values(fieldSections || {})) check(bookmarks.has(ref) || oldTargets.get(id)?.some(row=>row[2]===ref),'旧字段章节无所属文档证据 ' + ref);
    docs.set(path,doc);
    return doc;
  }
  for (const card of tree.cards) {
    const bound = sync.cards?.[card.id];
    const authorId = card.metadata.siyuan_id ?? bound?.remoteId;
    check(!bound || !card.metadata.siyuan_id || bound.remoteId === card.metadata.siyuan_id,'原稿身份与绑定冲突 ' + card.path);
    const old = reserved.get(card.id);
    const oldByAuthor = sameLibrary && authorId && reserved.get(authorId);
    check(!old || !oldByAuthor || old[1] === oldByAuthor[1], '原稿的旧 ID 与标识归属冲突 ' + card.id);
    // A new card in a different deployed library receives the author's stable slug.
    const publicCard = old?.[1] ?? oldByAuthor?.[1] ?? (sameLibrary ? authorId : null) ?? card.id;
    check(!old || (!old[2] && !old[3]),'主卡标识已被块或补读占用 ' + card.id);
    const status = card.metadata.status;
    check(status === undefined || ['archived','active'].includes(status),'未知卡片状态 ' + card.path);
    check(!card.metadata.archived_at || status === 'archived','归档时间需要归档状态 ' + card.path);
    const archived = status === 'archived';
    const doc = register({id:publicCard,path:card.path,name:card.name,slug:card.id,archived,
      binding:sameLibrary ? bound : undefined,evidence:sameLibrary && book.documents?.[publicCard]});
    for (const reading of card.readings) {
      const key = JSON.stringify([doc.id,reading.path.split('/assets/').at(-1)]);
      const boundReading = sameLibrary && sync.readings?.[reading.path];
      const id = oldByReading.get(key)?.id || boundReading?.remoteId || 'reading-' + hash(key).slice(0,24);
      check(!boundReading || !boundReading.parent || boundReading.parent === doc.id,'补读父卡与绑定不符 ' + reading.path);
      register({path:reading.path,name:reading.title,id,archived,parentId:doc.id,binding:boundReading,
        evidence:sameLibrary && book.documents?.[id]});
    }
  }
  const missing = [...oldDocuments.values()].filter(row=>!row.parentId && !matched.has(row.id));
  if (!retainUnmatched) check(!missing.length,'上版活动卡缺少对应原稿，无法确认下线：' + missing.map(row=>`${row.slug} (${row.id})`).join('、'));
  const retained = retainUnmatched ? registerRetainedDocuments({tree,prior,missing,matched,refs,reserved,prohibited}) : [];
  return {docs,refs,relations:sync.relations ?? [],reserved,retained};
}
