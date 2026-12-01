import { parseFragment } from 'parse5';
import { hash, validBlockID } from './read-contract.mjs';

// The owner is encoded so a raw checkout can resolve links to a newly written
// paragraph before its destination card has been rendered. The finished index
// subsequently verifies that the paragraph really exists in that card.
export function sectionOwner(id) {
  return /^part-([a-z0-9]+(?:-[a-z0-9]+)*)--[a-f0-9]{24}(?:-\d+)?$/.exec(id)?.[1];
}

export function rawSections(html, markdown, doc) {
  const lines = markdown.replace(/\r\n?/g,'\n').split('\n');
  const edits = [], blocks = [], occurrences = new Map();
  function visit(node) {
    const attribute = key=>node.attrs?.find(attr=>attr.name === key)?.value;
    const range = attribute('data-raw-lines');
    if (range) {
      const [start,end] = range.split('-').map(Number);
      const text = lines.slice(start,end).join('\n').trim();
      let id = attribute('id');
      const location = node.sourceCodeLocation.attrs['data-raw-lines'];
      let replacement = '';
      if (!id && text && attribute('data-raw-level') === '0') {
        const key = hash([node.tagName,text]).slice(0,24);
        const count = (occurrences.get(key) ?? 0)+1;
        occurrences.set(key,count);
        id = `part-${doc.id}--${key}${count===1 ? '' : '-'+count}`;
        doc.addSection(id);
        replacement = ` id="${id}"`;
      }
      edits.push([location.startOffset-1,location.endOffset,replacement]);
      const level = node.sourceCodeLocation.attrs['data-raw-level'];
      edits.push([level.startOffset-1,level.endOffset,'']);
      if (text && id && (validBlockID(id) || sectionOwner(id) === doc.id)) blocks.push({id,markdown:text});
    }
    for (const child of node.childNodes ?? []) visit(child);
  }
  visit(parseFragment(html,{sourceCodeLocationInfo:true}));
  let cursor=0;
  const parts=[];
  for (const [start,end,text] of edits.sort(([a],[b])=>a-b)) {
    parts.push(html.slice(cursor,start),text);
    cursor=end;
  }
  parts.push(html.slice(cursor));
  return {html:parts.join(''),blocks,sections:blocks.map(({id,markdown})=>({id,key:doc.parentId ? 'reading':'body',markdown,hash:hash(markdown)}))};
}
