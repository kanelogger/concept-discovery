import { fromMarkdown } from 'mdast-util-from-markdown';
import { disciplinesFromTags, tagsFromNodes } from '../lib/card-list.mjs';
import { cardExcerpt, catalogTitle, parseCatalog } from '../lib/scenario-view.mjs';
import { fail, validBlockID } from '../lib/read-contract.mjs';
import { renderCardReferences } from './card-references.mjs';

export function graphDocument({ markdown, id, title, legacyFixedFields, blocks }, available, origin, resolveDocumentId) {
  const body = fromMarkdown(markdown).children;
  const tags = tagsFromNodes(body, { proseOnly: true });
  const disciplines = disciplinesFromTags(tags);
  const catalog = title === catalogTitle ? parseCatalog(body, available, origin, resolveDocumentId) : undefined;
  const { references } = renderCardReferences(markdown, {
    origin, id, legacyFixedFields, blocks, membershipLines: catalog?.membershipLines, annotate: false,
  });
  return { categories: disciplines.length ? disciplines : tags, disciplines, summary: cardExcerpt(body), references, catalog };
}

export function buildKnowledgeGraph(cards, documents, resolve, blockOwner) {
  const nodes = cards.map(({ id, title }, index) => ({
    id, title, categories: documents[index]?.categories ?? [], summary: documents[index]?.summary ?? '',
  }));
  const scanned = documents.filter(Boolean).length;
  if (!scanned && nodes.length) fail('graph_read_failed', '未能读取知识卡正文，请稍后重试。');

  const available = new Set(nodes.map(node => node.id));
  const edges = [];
  for (const [index, doc] of documents.entries()) {
    const source = nodes[index].id;
    const outgoing = new Map();
    for (const { ref, fragment, anchor, excerpt } of doc?.references ?? []) {
      const identity = resolve(ref);
      const target = identity?.id;
      if (!available.has(target) || source === target) continue;
      if (validBlockID(fragment) && blockOwner(fragment) !== target) continue;
      if (!outgoing.has(target)) {
        const edge = { source, target, occurrences: [] };
        outgoing.set(target, edge);
        edges.push(edge);
      }
      const targetBlock = validBlockID(fragment) ? fragment : identity.anchor;
      outgoing.get(target).occurrences.push({ anchor, excerpt, ...(targetBlock && { targetBlock }), ...(fragment && { targetFragment: fragment }) });
    }
  }
  return { nodes, edges, complete: scanned === nodes.length, scanned, total: nodes.length };
}
