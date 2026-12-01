import { fromMarkdown } from 'mdast-util-from-markdown';
import { disciplinesFromTags, tagsFromNodes, mapConcurrent } from './card-list.mjs';
import { normalize, readableMarkdown } from './reading-markdown.mjs';
import { cardScope } from './library-scope.mjs';
import { fail } from './read-contract.mjs';
import { buildScenarioAtlas, cardExcerpt, catalogTitle, parseCatalog } from './scenario-view.mjs';

export { buildScenarioAtlas, cardExcerpt, catalogTitle, parseCatalog };
const cardLimit = 10000;
const nodesOf = markdown => fromMarkdown(readableMarkdown(normalize(markdown))).children;

export async function readScenarioAtlas(api, { origin, signal }) {
  const stop = new AbortController();
  const options = { signal: signal ? AbortSignal.any([signal, stop.signal]) : stop.signal };
  const check = () => options.signal.throwIfAborted();
  check();
  await api.identity(options);
  check();
  const rows = await api.sql(`SELECT b.id,b.content FROM blocks b WHERE ${cardScope(api.c)} ORDER BY b.id LIMIT ${cardLimit + 1}`, options);
  check();
  if (rows.length > cardLimit) fail('scenario_limit', '图鉴最多读取 10000 张知识卡。');
  const available = new Set(rows.map(row => row.id));
  const catalogs = rows.filter(row => row.content === catalogTitle);
  const uniqueCatalog = catalogs.length === 1 ? catalogs[0] : undefined;
  const catalogNodes = uniqueCatalog ? nodesOf(await api.markdown(uniqueCatalog.id, options)) : undefined;
  check();
  const catalog = catalogNodes && parseCatalog(catalogNodes, available, origin);
  const index = await mapConcurrent(rows, async ({ id, content: title }) => {
    try {
      check();
      const nodes = id === uniqueCatalog?.id ? catalogNodes : nodesOf(await api.markdown(id, options));
      check();
      return {
        id, title, summary: cardExcerpt(nodes),
        disciplines: disciplinesFromTags(tagsFromNodes(nodes, { proseOnly: true })),
        catalog: id === uniqueCatalog?.id ? catalog : undefined,
      };
    } catch (error) {
      stop.abort(error);
      throw error;
    }
  });
  return buildScenarioAtlas(index);
}
