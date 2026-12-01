import { fromMarkdown } from 'mdast-util-from-markdown';
import { readValue, escapeText } from './markdown.mjs';
import { documentTags } from './card-list.mjs';
import { hash } from './read-contract.mjs';

const headings = new Map(Object.entries({封面:'cover_image',图片:'cover_images',参考链接:'wiki_url',适用情境:'trigger',自问:'questions',
  例子:'examples',边界:'avoid_when',行动步骤:'transform',使用提示:'agent_instruction',来源:'source_text'}));
const arrays = new Set(['aliases','tags','cover_images','trigger','questions','examples','avoid_when','transform']);

// The three surviving structured cards store their scalar/list values as YAML
// or labelled Markdown sections. Read the current source on every build.
export function rawFixedFields(card, markdown, fieldSections) {
  const visibleTags = documentTags(markdown);
  const tags = [...new Set([...(card.metadata.tags ?? []).filter(tag=>visibleTags.includes(tag)),...visibleTags])];
  const content = {name:card.name,description:card.metadata.description ?? '',aliases:card.metadata.aliases ?? [],tags};
  const bodies = new Map(Object.entries(content).map(([key,value])=>[key,Array.isArray(value) ? value.map(item=>'- ' + escapeText(item)).join('\n') : escapeText(value)]));
  const nodes = fromMarkdown(markdown).children;
  for (const [i,node] of nodes.entries()) {
    if (node.type !== 'heading' || node.depth !== 2) continue;
    const name = node.children.map(n=>n.value ?? '').join('').trim().replace(/^中文\s*[·・]\s*/, '');
    const key = headings.get(name);
    if (!key) continue;
    if (bodies.has(key)) throw new Error(card.path + ' 固定字段标题重复 ' + name);
    const next = nodes.slice(i+1).find(item=>item.type === 'heading' && item.depth <= 2);
    const body = markdown.slice(node.position.end.offset,next?.position.start.offset ?? markdown.length).trim();
    bodies.set(key,body);
    content[key] = readValue(body,arrays.has(key));
  }
  for (const key of headings.values()) if (!Object.hasOwn(content,key)) content[key] = arrays.has(key) ? [] : '';
  const sections = Object.entries(fieldSections).map(([key,id])=>{
    if (!Object.hasOwn(content,key)) throw new Error(card.path + ' 无法对应旧章节字段 ' + key);
    const markdown = bodies.get(key) ?? '';
    return {id,key,markdown,hash:hash(markdown)};
  });
  return {content,sections};
}
