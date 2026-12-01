import { parseFragment } from 'parse5';
import { hash, validBlockID } from './read-contract.mjs';

const elements = new Set(['p','h1','h2','h3','h4','h5','h6','li','ul','ol','pre','blockquote','table','tr','td','th','img','hr']);
const attribute = (node, name) => node.attrs?.find(attr => attr.name === name)?.value;

// Old and new links can have different destinations in the two editions of a card.
// Match their displayed words. For repeated paragraphs and separators, also require
// the adjacent visible blocks to agree. An ambiguous bookmark stays with its card.
function locations(html, positions) {
  const nodes = [], matches = new Map();
  function record(key, node) {
    matches.set(key, matches.has(key) ? null : node);
  }
  function visit(node) {
    if (node.nodeName === '#text') return node.value;
    if (node.tagName === 'br') return '\n';
    const entry = elements.has(node.tagName) ? {node} : null;
    if (entry) nodes.push(entry);
    const text = node.tagName === 'img' ? attribute(node,'alt') ?? '' : (node.childNodes ?? []).map(visit).join('');
    if (entry) {
      entry.text = text.replaceAll('\u200b','').replace(/\s+/gu,' ').trim();
      entry.digest = hash([node.tagName,entry.text]);
      if (entry.text) record(entry.digest,node);
    }
    return text;
  }
  visit(parseFragment(html,{sourceCodeLocationInfo:positions}));
  for (const [i,entry] of nodes.entries()) {
    entry.context = hash(['between',entry.digest,nodes[i-1]?.digest ?? '',nodes[i+1]?.digest ?? '']);
    record(entry.context,entry.node);
  }
  return {nodes,matches};
}

export function bookmarkDigests(html) {
  const result = new Map();
  const {nodes,matches} = locations(html,false);
  for (const entry of nodes) {
    const id = attribute(entry.node,'id');
    if (!id || !validBlockID(id)) continue;
    const key = matches.get(entry.digest) === entry.node ? entry.digest : entry.context;
    if (matches.get(key) === entry.node) result.set(id,key);
  }
  return result;
}

export function restoreBookmarks(html, anchors) {
  if (!anchors.size) return html;
  const {matches} = locations(html,true), byNode = new Map();
  for (const [id,digest] of anchors) {
    if (!validBlockID(id) || (digest !== null && !/^[a-f0-9]{64}$/.test(digest))) throw new Error('旧书签定位记录无效');
    const node = matches.get(digest);
    if (node) byNode.set(node,byNode.has(node) ? null : id);
  }
  const edits = [];
  for (const [node,id] of byNode) {
    if (id && !attribute(node,'id')) edits.push([node.sourceCodeLocation.startTag.startOffset + node.tagName.length + 1, id]);
  }
  const parts = [];
  let cursor = 0;
  for (const [offset,id] of edits.sort(([a],[b]) => a-b)) {
    parts.push(html.slice(cursor,offset),' id="'+id+'"');
    cursor=offset;
  }
  return parts.join('') + html.slice(cursor);
}
