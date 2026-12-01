import { registerHooks } from 'node:module';

// Apply to the launcher, compiler, background reader and CLI child processes.
// Resolve exact project modules so dependencies and unrelated files are unaffected.
const adapters = new Set([
  'lib/siyuan.mjs', 'lib/library-scope.mjs', 'lib/commands.mjs', 'lib/wiki-store.mjs',
  'lib/raw-write.mjs', 'lib/documents.mjs', 'lib/knowledge.mjs', 'lib/compact.mjs',
  'server/legacy-reader.mjs', 'scripts/raw-connection.mjs', 'scripts/service-start.mjs',
].map(path => new URL('../../' + path, import.meta.url).href));

registerHooks({ load(url, context, nextLoad) {
  if (adapters.has(url)) throw new Error('独立阅读流程加载了旧后端模块：' + url);
  return nextLoad(url, context);
} });
