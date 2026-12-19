import {illustration,presentation} from './reading-art.mjs';
import {hash, splitQuery} from './read-contract.mjs';

// Use only text rendered in the public document. Frozen search indexes can
// contain extra terms which must never be copied into the result snippet.
// The compiler emits escaped, sanitised HTML. Only derive plain strings for
// text nodes here. The sealed SQLite reader runs without a Markdown/HTML parser.
const characters = {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
function visibleText(html) {
  return html.replace(/<[^>]*>/g,tag=>{
    if (/^<img\b/i.test(tag)) return /\salt="([^"]*)"/i.exec(tag)?.[1] ?? '';
    return /^<\/?(?:p|li|h[1-6]|td|th|pre|br|div)\b/i.test(tag) ? '\n' : '';
  }).replace(/&(amp|lt|gt|quot|apos|nbsp|#\d+|#x[\da-fA-F]+);/g,(raw,key)=>{
    if (key[0]!=='#') return characters[key];
    const n=key[1]==='x'?parseInt(key.slice(2),16):Number(key.slice(1));
    return n<=0x10ffff?String.fromCodePoint(n):raw;
  });
}

function situation(html) {
  const heading = /<h([1-6])\b[^>]*>\s*(?:中文\s*[·・]\s*)?适用(?:情境|任务)\s*<\/h\1>/u.exec(html);
  if (!heading) return '';
  const block = html.slice(heading.index+heading[0].length).split(/<h[1-6]\b/,1)[0];
  return Array.from(visibleText(block).replace(/\s+/g,' ').trim()).slice(0,200).join('');
}

export function publicExcerpt(query, documents) {
  const terms=splitQuery(query).map(t=>t.toLowerCase());
  for (const {html} of documents) {
    for(const text of visibleText(html).split(/\n+/)) {
      const line=text.trim(), folded=line.toLowerCase();
      const term=terms.find(word=>folded.includes(word));
      if(!term)continue;
      const points=Array.from(line);
      const start=Math.max(0,Array.from(folded.slice(0,folded.indexOf(term))).length-26);
      return (start?'…':'')+points.slice(start,start+120).join('')+(start+120<points.length?'…':'');
    }
  }
  return '';
}

// Existing sealed releases already have both views. Join them in memory on
// opening the release, so changing the reader never mutates the content file.
export function readingIndex(store, libraryId, graph, atlas) {
  const scope=hash(['reader',libraryId]).slice(0,24);
  const related=new Map(graph.nodes.map(c=>[c.id,new Set()]));
  for(const {source,target} of graph.edges) related.get(source)?.add(target);
  for(const {source,target} of graph.edges) related.get(target)?.add(source);
  const excerpts=new Map(graph.nodes.map(c=>[c.id,c.summary]));
  const cards=store.readingCards().map(c=>{
    const token=hash([scope,c.id]).slice(0,24);
    return {
      id:c.id,title:c.title,slug:c.slug,updated:c.updated,aliases:c.aliases??[],
      disciplines:c.disciplines??[],tags:c.tags??[],question:c.question??'',
      token,art:illustration(c.title,c.disciplines?.[0],token),...presentation(c.slug),
      excerpt:excerpts.get(c.id)||c.description?.slice(0,160)||'',
      situation:situation(c.html),related:[...(related.get(c.id)??[])].slice(0,8),
    };
  });
  return {...atlas,scope,cards};
}
