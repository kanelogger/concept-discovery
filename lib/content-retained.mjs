import { lstatSync, readFileSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { canonical, hash, validBlockID } from './read-contract.mjs';

const check = (condition, message) => { if (!condition) throw new Error(message); };

export function registerRetainedDocuments({tree, prior, missing, matched, refs, reserved, prohibited}) {
  const activeRefs = new Set(prior.targets.map(([ref])=>ref));
  const previousRefs = new Set(prior.manifest.reservedIdentities.map(([ref])=>ref));
  for (const [ref,{doc}] of refs) {
    if (doc.archived || activeRefs.has(ref)) continue;
    check(!previousRefs.has(ref),'不能通过保留模式恢复已隐藏的身份 ' + ref);
  }
  if (!missing.length) return [];
  check(prior.documents.some(row=>!row.parentId && matched.has(row.id) && !refs.get(row.id)?.doc.archived),
    '作者原稿与上版没有共同的活动卡，无法确认两个知识库的对应关系');
  const mains = new Set(missing.map(row=>row.id));
  const retained = prior.documents.filter(row=>mains.has(row.parentId ?? row.id));
  const docs = new Map();
  tree.retainedPaths = new Map();
  for (const row of retained) {
    check(typeof row.searchText === 'string','上版缺少可保留的搜索正文 ' + row.id);
    check(row.rawPath && !tree.files.has(row.rawPath) && !tree.retainedPaths.has(row.rawPath),'上版独有文档路径与原稿冲突 ' + row.rawPath);
    const doc = {id:row.id,path:row.rawPath,name:row.title,parentId:row.parentId};
    docs.set(row.id,doc);
    tree.retainedPaths.set(doc.path,'/?id=' + encodeURIComponent(doc.id));
    if (!row.parentId) {
      check(row.slug && !tree.byId.has(row.slug),'上版独有卡标识冲突 ' + row.slug);
      tree.byId.set(row.slug,{id:row.slug,path:doc.path,name:doc.name,metadata:{}});
    }
  }
  for (const target of prior.targets) {
    const [ref,id,anchor,parent] = target, doc = docs.get(id);
    if (!doc) continue;
    const witness = reserved.get(ref);
    check(!refs.has(ref) && !prohibited.has(ref) && witness?.every((value,i)=>target[i] === value) &&
      parent === (doc.parentId ?? ''),'上版独有卡身份与已封存归属不符 ' + ref);
    refs.set(ref,{doc,anchor});
  }
  for (const row of retained) {
    check(refs.get(row.id)?.doc === docs.get(row.id) && (!row.slug || refs.get(row.slug)?.doc === docs.get(row.id)),
      '上版独有卡缺少公开身份 ' + row.id);
  }
  return retained;
}

function appendRetainedAssets(assets, retained, prior) {
  const owners = new Set(retained.map(row=>row.parentId ? row.rawPath : row.slug));
  const byPath = new Map(assets.map(row=>[row.path,row]));
  const routes = new Map();
  function register(row) {
    for (const route of ['assets/' + row.filename,row.legacyPath].filter(Boolean)) {
      check(!routes.has(route) || routes.get(route) === row.hash,'保留附件地址指向不同内容 ' + route);
      routes.set(route,row.hash);
    }
  }
  for (const item of assets) register(item);
  for (const row of prior.assets) {
    const activeOwners = row.owners.filter(owner=>owners.has(owner));
    if (!activeOwners.length) continue;
    register(row);
    const current = byPath.get(row.path);
    if (current) {
      check(current.hash === row.hash && current.filename === row.filename && current.mime === row.mime &&
        (!row.legacyPath || !current.legacyPath || current.legacyPath === row.legacyPath),'保留附件与原稿的内容或地址冲突 ' + row.path);
      current.owners = [...new Set([...current.owners,...activeOwners])].sort();
      if (row.legacyPath) current.legacyPath = row.legacyPath;
    } else {
      const path = 'assets/' + row.filename;
      check(prior.manifest.files.some(file=>file.path === path && file.sha256 === row.hash),'上版独有附件未由清单核准 ' + row.path);
      const file = join(prior.directory,path);
      check(realpathSync(file) === file && lstatSync(file).isFile(),'上版独有附件文件身份不符 ' + row.path);
      const bytes = readFileSync(file);
      check(hash(bytes) === row.hash,'上版独有附件已变更 ' + row.path);
      const asset = {...row,owners:activeOwners,bytes};
      assets.push(asset);
      byPath.set(row.path,asset);
    }
  }
  assets.sort((a,b)=>a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
}

export function appendRetainedContent({compiled, materials, index, prior}) {
  for (const row of index.retained) {
    for (const {ref,fragment} of row.references) {
      const target = index.refs.get(ref), anchor = index.refs.get(fragment);
      check(target && !target.doc.archived && (!validBlockID(fragment) || (anchor?.doc === target.doc && anchor.anchor === fragment)),
        '上版独有卡的引用已经失效 ' + row.id + ' → ' + ref);
    }
    (row.parentId ? compiled.readings : compiled.cards).push(row);
  }
  appendRetainedAssets(materials.assets,index.retained,prior);
}

export function checkRetainedGraph(retained, previous, current) {
  const ids = new Set(retained.filter(row=>!row.parentId).map(row=>row.id));
  const outgoing = graph => canonical(graph.edges.filter(edge=>ids.has(edge.source)));
  check(JSON.stringify(outgoing(previous)) === JSON.stringify(outgoing(current)), '无法原样保留上版独有卡的图谱引用');
}
