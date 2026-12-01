import { readFileSync, statSync } from 'node:fs';
import { posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual, parseArgs } from 'node:util';
import { parse } from 'yaml';
import { loadStandaloneRawTree } from '../../../scripts/build-raw-content.mjs';
import { rawDisciplineDirectory } from '../../../lib/raw-disciplines.mjs';
import { canonical, hash } from '../../../lib/read-contract.mjs';
import {
  sourceSnapshotByteLimit, sourceSnapshotId, validateSourceSnapshot,
} from '../../../lib/source-snapshot.mjs';

const defaultRaw = fileURLToPath(new URL('../../../raw', import.meta.url));
const captureHeader = /^\uFEFF?---\r?\n([\s\S]+?)\r?\n---[ \t]*\r?\n/u;
const fail = message => { throw new Error(message); };

function readCapture(path) {
  const file = statSync(path);
  if (!file.isFile() || file.size > sourceSnapshotByteLimit)
    fail('导入文件必须是 1 MiB 内的 UTF-8 Markdown。');
  const markdown = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path));
  const match = captureHeader.exec(markdown);
  const meta = match && parse(match[1]);
  if (typeof meta?.title !== 'string' || !meta.title.trim() || !markdown.slice(match[0].length).trim() ||
      typeof meta.url !== 'string' || typeof meta.fetched_at !== 'string')
    fail('需要完整正文以及 title、url、fetched_at 来源字段。');
  const url = new URL(meta.url);
  if (url.protocol !== 'https:' || url.username || url.password || url.port)
    fail('网页来源需要不含凭据或自定义端口的 HTTPS URL。');
  return { markdown, title: meta.title.trim(), author: meta.author, url: url.href, createdAt: meta.fetched_at };
}

function existingSource(tree, path) {
  const metadata = tree.sourceMetadata.get(path);
  if (!metadata) fail('旧来源缺少可核实的快照旁注。');
  validateSourceSnapshot({ ...metadata, markdown: tree.files.get(path).toString('utf8') });
  return metadata;
}

function plan(variables) {
  const rawRoot = resolve(variables['raw-root'] ?? defaultRaw);
  const tree = loadStandaloneRawTree(rawRoot);
  const card = tree.byId.get(variables.card);
  if (!card || card.metadata.kind === 'source' || card.metadata.status === 'archived')
    fail('找不到活动的目标卡片。');
  const folder = posix.dirname(card.path);
  const input = readCapture(variables.markdown);
  const captures = card.sources.filter(path => tree.sourceMetadata.get(path)?.url === input.url);
  const body = input.markdown.replace(captureHeader, '');
  const identical = captures.find(path => {
    const meta = tree.sourceMetadata.get(path);
    const savedBody = tree.files.get(path).toString('utf8').replace(captureHeader, '');
    return savedBody === body && meta.title === input.title && (input.author === undefined || input.author === meta.author);
  });
  let oldPath = variables.replaces && tree.bySnapshot.get(variables.replaces);
  if (variables.replaces && !card.sources.includes(oldPath)) {
    if (!oldPath || !identical) fail('指定快照未列在目标卡片的来源中。');
    const previous = existingSource(tree, oldPath);
    const current = existingSource(tree, identical);
    if (previous.sourceId !== current.sourceId || previous.version >= current.version)
      fail('指定快照未列在目标卡片的来源中。');
    oldPath = undefined;
  }
  if (!variables.replaces && captures.length && !identical)
    fail('卡片已有同一 URL 的来源。确认是同一篇文章后用 --replaces 指定旧快照。');

  const old = oldPath && existingSource(tree, oldPath);
  let metadata;
  let path = identical;
  let reuse = Boolean(identical);
  if (path) {
    metadata = existingSource(tree, path);
  } else {
    const sourceId = old?.sourceId ?? 'src_' + hash(canonical({ card: card.id, url: input.url })).slice(0, 32);
    const versions = [...tree.sourceMetadata.values()].filter(record => record.sourceId === sourceId);
    const { markdown, ...fields } = input;
    const payload = { ...fields, sourceId, author: input.author ?? old?.author ?? '' };
    const id = sourceSnapshotId({ ...payload, markdown });
    if (tree.retiredSourceIds.has(id)) fail('该来源快照已退役：' + id);
    metadata = {
      id, ...payload, version: Math.max(0, ...versions.map(record => record.version)) + 1, hash: hash(markdown),
    };
    validateSourceSnapshot({ ...metadata, markdown });
    path = posix.join(folder, 'assets', 'source-' + id.slice(4) + '.md');
    const saved = tree.files.get(path);
    const sidecar = tree.files.get(path.replace(/\.md$/u, '.json'));
    const registered = tree.bySnapshot.get(id);
    if (saved || sidecar || registered) {
      if (!saved?.equals(Buffer.from(markdown)) || !sidecar ||
          !isDeepStrictEqual(JSON.parse(sidecar), metadata) || (registered && registered !== path))
        fail('目标快照的文件、旁注或路径与计划不符。请核对已有文件。');
      reuse = true;
    }
  }

  const source = { path, relativePath: posix.relative(folder, path), metadata, reuse };
  if (!oldPath || oldPath === path) return { rawRoot, card: card.path, source };

  const shared = [...(tree.inbound.get(oldPath) ?? [])].some(referrer => referrer !== card.path);
  const owned = oldPath.startsWith(folder + '/assets/');
  const previous = { path: oldPath, relativePath: posix.relative(folder, oldPath), id: old.id };
  if (owned && !shared) {
    const historyFolder = posix.join(rawDisciplineDirectory('未归档'), 'source-' + old.id.slice(4));
    const article = posix.join(historyFolder, 'article.md');
    const relativePath = posix.join('assets', posix.basename(oldPath));
    const path = posix.join(historyFolder, relativePath);
    if (tree.byPath.has(article) || tree.files.has(path) || tree.files.has(posix.join(posix.dirname(path), posix.parse(path).name + '.json')))
      fail('旧快照的归档路径已存在，请核对是否为同一材料。');
    previous.archive = { article, path, relativePath };
  }
  return { rawRoot, card: card.path, source, previous };
}

try {
  const { values } = parseArgs({ options: {
    card: { type: 'string' }, markdown: { type: 'string' },
    replaces: { type: 'string' }, 'raw-root': { type: 'string' }, help: { type: 'boolean' },
  } });
  if (values.help) {
    console.log('用法：node plan-source.mjs --card <标识> --markdown <文件> [--replaces <快照ID>] [--raw-root <目录>]');
  } else {
    if (!values.card || !values.markdown) fail('需要 --card 和 --markdown。');
    console.log(JSON.stringify(plan(values), null, 2));
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
