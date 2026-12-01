import { lstatSync, readFileSync, realpathSync, statSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { isStandaloneRawInput, loadRawFiles, readRawFiles } from '../lib/raw-format.mjs';
import { compileContentCards, documentRefs } from '../lib/content-cards.mjs';
import { compileContentMaterials } from '../lib/content-materials.mjs';
import { appendRetainedContent, checkRetainedGraph } from '../lib/content-retained.mjs';
import { rawDocumentIndex } from '../lib/content-raw-documents.mjs';
import { buildContentViews } from '../lib/content-views.mjs';
import { openContentStore } from '../lib/content-reader-store.mjs';
import { writeContentRelease } from '../lib/content-release-writer.mjs';
import { canonical, hash } from '../lib/read-contract.mjs';
import { sourceSnapshotId } from '../lib/source-snapshot.mjs';
import { openContentReader } from '../server/content-reader.mjs';

const historyKinds = ['sources','proposals','events'];
// An impossible document key stores build provenance inside the inventory sealed by SQLite.
const rawReceipt = ':raw-content';
const origin = 'https://local.invalid';
const check = (condition, message) => { if (!condition) throw new Error(message); };

// Resolve existing ancestor symlinks before allowing a new output directory.
function physicalDestination(path) {
  return lstatSync(path,{throwIfNoEntry:false}) ? realpathSync(path)
    : resolve(physicalDestination(dirname(path)),relative(dirname(path),path));
}

function previousInputs(previous, previousSha256, retainUnmatched) {
  if (!previous) {
    check(!previousSha256,'上版清单摘要需要 --previous');
    return null;
  }
  const directory = realpathSync(previous);
  const bytes = readFileSync(join(directory,'manifest.json'));
  const manifest = JSON.parse(bytes), sha256 = hash(bytes);
  check(!previousSha256 || previousSha256 === sha256,'上版清单与预期摘要不同');
  const receipt = manifest.authoredDocuments?.[rawReceipt];
  const local = manifest.inputs?.format === 'raw' && receipt?.version === 1 && receipt.requiresApproval === false;
  check(local || previousSha256,'接续已发布的内容库需要 --previous-sha256 及已核准摘要');
  // Pin one release and check the complete database, immutable files and sealed
  // identity inventory before transferring anything to a new publication.
  const reader = openContentReader({directory,libraryId:manifest.libraryId,manifestSha256:sha256,origin});
  let store;
  try {
    store = openContentStore(join(directory,'knowledge.sqlite'));
    const witnesses = Object.values(manifest.authoredDocuments ?? {}).filter(row=>row.archivedWithoutRaw);
    if (witnesses.length || manifest.archiveMigration) {
      const migration = manifest.archiveMigration;
      check(migration && witnesses.length && witnesses.every(row=>row.archivedWithoutRaw === hash(canonical(migration))) &&
        migration.frozenArchivesSha256 === manifest.inputs.frozenArchives && Array.isArray(migration.refs) && migration.refs.length,
      '上版归档迁移凭据不符');
    }
    const history = Object.fromEntries(historyKinds.map(kind=>[kind,store.records(kind)]));
    for (const kind of historyKinds) {
      const actual = Object.fromEntries(history[kind].map(row=>[row.id,hash(canonical(row))]));
      check(JSON.stringify(canonical(actual)) === JSON.stringify(canonical(manifest.history?.[kind])),'上版历史库存不符 ' + kind);
    }
    return {manifest,sha256,receipt,history,documents:store.buildDocuments(retainUnmatched),assets:store.buildAssets(),
      ...(retainUnmatched && {directory,targets:store.buildTargets(),graph:store.view('graph')})};
  } finally {
    store?.close();
    reader.close();
  }
}

function sourceFiles(tree, rawRoot, baseline, bindings, libraryId) {
  const descriptions = Object.create(null);
  for (const path of tree.sourceFiles) {
    if (tree.sourceMetadata.has(path)) continue;
    const article = tree.byPath.get(path);
    const markdown = article?.markdown ?? tree.files.get(path).toString('utf8');
    const old = bindings[path];
    if (old?.hash === hash(markdown)) {
      descriptions[path] = old;
      continue;
    }
    const sourceId = old?.sourceId ?? 'src_' + hash([libraryId,path]).slice(0,32);
    const title = article?.name ?? old?.title ?? basename(path);
    const versions = baseline.sources.filter(row=>row.sourceId === sourceId);
    const previous = versions.find(row=>row.title === title && row.markdown === markdown);
    if (previous) {
      descriptions[path] = previous;
    } else {
      const record = {sourceId,title,markdown,author:old?.author ?? '',url:old?.url ?? '',
        version:1+Math.max(0,...versions.map(row=>row.version)),createdAt:statSync(join(rawRoot,path)).mtime.toISOString(),hash:hash(markdown)};
      descriptions[path] = {...record,id:sourceSnapshotId(record)};
    }
  }
  return descriptions;
}

function releasedAssets(tree, prior, sync, sameLibrary) {
  const bindings = new Map(Object.entries(sameLibrary ? sync.assets ?? {} : {}));
  if (prior) {
    // A subject-directory rename preserves the old URL if the content digest
    // names exactly one old route. Never assign an ambiguous route by basename.
    const byHash = new Map(), byPath = new Map();
    for (const row of prior.assets) {
      if (!row.legacyPath) continue;
      byPath.set(row.path,row);
      byHash.set(row.hash,byHash.has(row.hash) && byHash.get(row.hash)?.legacyPath !== row.legacyPath ? null : row);
    }
    for (const path of tree.assets) {
      const sha256 = hash(tree.files.get(path));
      const samePath = byPath.get(path);
      const old = samePath?.hash === sha256 ? samePath : byHash.get(sha256);
      if (old) bindings.set(path,{remotePath:old.legacyPath,sha256});
    }
  }
  for (const [path,binding] of bindings) {
    if (!tree.assets.has(path) || hash(tree.files.get(path)) !== binding.sha256) bindings.delete(path);
  }
  return Object.fromEntries(bindings);
}

function prepareRawContent(raw, prior, previousSha256, retainUnmatched) {
  const baseline = {version:1,...Object.fromEntries(historyKinds.map(kind=>[kind,prior?.history[kind] ?? []]))};
  let index, libraryId, original, receipt;
  const inputs = new Map([...readRawFiles(raw)].filter(([path])=>isStandaloneRawInput(path)));
  const tree = loadRawFiles(inputs,{references:true,registerReferences(tree) {
    const sync = JSON.parse(tree.files.get('.sync.json') ?? '{}');
    const book = JSON.parse(tree.files.get('.bookmarks.json') ?? '{}');
    check(!tree.files.has('.sync.json') || (sync.version === 1 && typeof sync.identity === 'string' && sync.identity),'原稿绑定缺少知识库身份');
    check(!tree.files.has('.bookmarks.json') || (book.version === 1 && book.documents && typeof book.documents === 'object' &&
      (!sync.identity || !book.libraryId || book.libraryId === sync.identity)),'书签清单版本或库身份不符');
    const authorLibrary = sync.identity ?? book.libraryId ?? prior?.receipt?.authorLibrary ?? prior?.manifest.libraryId ?? 'local-raw';
    libraryId = prior?.manifest.libraryId ?? authorLibrary;
    const sameLibrary = authorLibrary === libraryId;
    check(sameLibrary || previousSha256,'跨库构建需要 --previous-sha256 及已核准摘要');
    const previousRetirements = prior?.receipt?.retiredSourceIds ?? {};
    const retired = book.retiredSourceIds ?? [];
    check(Array.isArray(retired) && (!retired.length || typeof book.libraryId === 'string') &&
      retired.every(id=>/^src_[a-f0-9]{16,64}$/.test(id)) && new Set(retired).size===retired.length,'已退役来源清单无效');
    const retiredSourceIds = {...previousRetirements};
    retiredSourceIds[authorLibrary] = [...new Set([...(Object.hasOwn(previousRetirements,authorLibrary) ? previousRetirements[authorLibrary] : []),...retired])].sort();
    receipt = {version:1,authorLibrary,retiredSourceIds,
      requiresApproval:Boolean(prior && (!prior.receipt || prior.receipt.requiresApproval || previousSha256 || !sameLibrary))};
    tree.retiredSourceIds = new Set(retiredSourceIds[authorLibrary]);
    if (tree.retiredSourceIds.size) for (const [path,bytes] of tree.files) {
      if (!path.includes('/assets/') || !path.endsWith('.json')) continue;
      let record;
      try {record=JSON.parse(bytes);} catch {continue;}
      if (typeof record?.sourceId === 'string' && tree.retiredSourceIds.has(record.id)) throw new Error('原稿重新引入已退役来源 ' + record.id + '：' + path);
    }
    index = rawDocumentIndex({tree,rawRoot:raw,sync,book,prior,sameLibrary,retainUnmatched});
    tree.byDocument = documentRefs(index.refs);
    baseline.sourceFiles = sourceFiles(tree,raw,baseline,sameLibrary ? sync.sources ?? {} : {},libraryId);
    tree.frozenSourceMetadata = new Map(Object.entries(baseline.sourceFiles));
    tree.historicalSnapshots = new Set([...baseline.sources,...Object.values(baseline.sourceFiles)].map(row=>row.id));
    tree.contentOrigin = origin;
    original = {assets:releasedAssets(tree,prior,sync,sameLibrary),sources:sameLibrary ? sync.sources ?? {} : {}};
  }});
  const materials = compileContentMaterials(tree,baseline,original);
  const banned = new Set(Object.hasOwn(receipt.retiredSourceIds,libraryId) ? receipt.retiredSourceIds[libraryId] : []);
  for (const row of materials.sources) check(!banned.has(row.id),'内容包重新引入同库已退役来源 ' + row.id);
  const compiled = compileContentCards(tree,{origin},materials,index);
  return {tree,inputs,index,libraryId,materials,compiled,receipt};
}

export function loadStandaloneRawTree(rawRoot) {
  return prepareRawContent(realpathSync(rawRoot)).tree;
}

export function checkRawContent(rawRoot='raw') {
  const tree = loadStandaloneRawTree(rawRoot);
  return {cards:tree.cards.length,sources:tree.sourceFiles.size,sourceFolders:tree.sources.length,
    readings:tree.readingPaths.size,assets:tree.assets.size,valid:true};
}

export function buildRawContent({rawRoot='raw', output, previous, previousSha256, retainUnmatched=false} = {}) {
  check(output,'需要 --out 新目录');
  const raw = realpathSync(rawRoot), destination = resolve(output);
  check(!lstatSync(destination,{throwIfNoEntry:false}),'输出目录已存在，请使用新目录');
  const physicalOutput = physicalDestination(destination);
  for (const root of [raw,...(previous ? [realpathSync(previous)] : [])]) {
    const tail = relative(root,physicalOutput);
    check(isAbsolute(tail) || tail === '..' || tail.startsWith('..' + sep),'输出目录不能位于原稿或上一内容包中');
  }
  check(!retainUnmatched || (previous && previousSha256),'保留上版独有卡需要 --previous 和 --previous-sha256 已核准清单摘要');
  const prior = previousInputs(previous,previousSha256,retainUnmatched);
  const {inputs,index,libraryId,materials,compiled,receipt} = prepareRawContent(raw,prior,previousSha256,retainUnmatched);
  if (index.retained?.length) appendRetainedContent({compiled,materials,index,prior});
  const retainedOrigins = new Map((index.retained ?? []).filter(row=>row.frozenOrigin).map(row=>[row.id,row.frozenOrigin]));
  const views = buildContentViews({...compiled,origin,retainedOrigins});
  if (index.retained?.length) checkRetainedGraph(index.retained,prior.graph,views.graph);
  const rawFiles = [...inputs.keys()].sort().map(path=>[path,hash(inputs.get(path))]);
  const reservedIdentities = [...index.reserved.values()].sort(([a],[b])=>a<b?-1:a>b?1:0);
  const history = Object.fromEntries(historyKinds.map(kind=>[kind,Object.fromEntries(materials[kind].map(row=>[row.id,hash(canonical(row))]))]));
  const last = prior?.manifest;
  const manifestData = {version:1,libraryId,history,reservedIdentities,inputs:{format:'raw',raw:hash(rawFiles),
    ...(index.retained?.length && {retainedMainIds:index.retained.filter(row=>!row.parentId).map(row=>row.id).sort()}),
    ...(prior && {previousManifest:prior.sha256}),...(last?.archiveMigration && {frozenArchives:last.inputs.frozenArchives})},
    authoredDocuments:{...last?.authoredDocuments,[rawReceipt]:receipt},...(last?.archiveMigration && {archiveMigration:last.archiveMigration})};
  return writeContentRelease(destination,{compiled,materials,views,manifestData});
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  try {
    const {values} = parseArgs({options:{'raw-root':{type:'string'},out:{type:'string'},previous:{type:'string'},
      'previous-sha256':{type:'string'},'retain-unmatched':{type:'boolean'},help:{type:'boolean'}}});
    if (values.help) console.log('npm run build:raw -- --out 新目录 [--raw-root raw] [--previous 上版目录 --previous-sha256 已核准清单摘要 [--retain-unmatched]]');
    else {
      check(!values.previous || values['previous-sha256'],'命令行 --previous 需要配套的 --previous-sha256 已核准清单摘要');
      console.log(JSON.stringify(buildRawContent({rawRoot:values['raw-root'],output:values.out,previous:values.previous,
        previousSha256:values['previous-sha256'],retainUnmatched:values['retain-unmatched']}).counts,null,2));
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
