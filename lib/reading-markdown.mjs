import { fromMarkdown } from "mdast-util-from-markdown";
import { markdownStart } from "./markdown.mjs";
import { imageMarkdown } from "./image-markdown.mjs";

// Native attributes may contain quoted braces. Literal Markdown spans keep the
// original bytes, including line endings, trailing spaces and dollar signs.
function attributeEnd(source, start, literals, nextLiteral) {
  // A native attribute list ends on its opening line, even inside a quoted
  // value, an escape, or a Markdown literal spanning several lines.
  const lineBreak = /[\r\n]/;
  let quoteChar = null;
  for (let i = start; i < source.length; i++) {
    const literal = literals[nextLiteral];
    if (literal && i === literal.start) {
      if (lineBreak.test(source.slice(i, literal.end))) return -1;
      i = literal.end - 1;
      nextLiteral++;
      continue;
    }
    const ch = source[i];
    if (lineBreak.test(ch)) return -1;
    if (ch === "\\") {
      i++;
      if (lineBreak.test(source[i])) return -1;
    } else if (quoteChar) {
      if (ch === quoteChar) quoteChar = null;
    } else if (ch === '"' || ch === "'") quoteChar = ch;
    else if (ch === "}") return i + 1;
  }
  return -1;
}

export function normalize(source) {
  source = source.replace(/^\uFEFF/, "");
  const literals = [];
  function visit(node) {
    if (["code", "inlineCode", "html"].includes(node.type)) {
      literals.push({ start: markdownStart(source, node), end: node.position.end.offset });
    } else {
      for (const child of node.children ?? []) visit(child);
    }
  }
  visit(fromMarkdown(source));

  const prefix = /(?<!\\)\{: id="\d{14}-[a-z0-9]{7}"/g;
  const pieces = [];
  let prose = "", cursor = 0, nextLiteral = 0, attribute = prefix.exec(source);
  while (attribute || nextLiteral < literals.length) {
    const literal = literals[nextLiteral];
    if (literal && (!attribute || literal.start <= attribute.index)) {
      prose += source.slice(cursor, literal.start);
      pieces.push(prose.replace(/\r\n?/g, "\n"), source.slice(literal.start, literal.end));
      prose = "";
      cursor = literal.end;
      nextLiteral++;
    } else {
      const end = attributeEnd(source, prefix.lastIndex, literals, nextLiteral);
      if (end !== -1) {
        prose += source.slice(cursor, attribute.index);
        cursor = end;
        while (literals[nextLiteral]?.start < end) nextLiteral++;
      }
      prefix.lastIndex = Math.max(prefix.lastIndex, cursor);
      attribute = prefix.exec(source);
      continue;
    }
    if (attribute && attribute.index < cursor) {
      prefix.lastIndex = cursor;
      attribute = prefix.exec(source);
    }
  }
  pieces.push((prose + source.slice(cursor)).replace(/\r\n?/g, "\n"));
  pieces[0] = pieces[0].trimStart();
  pieces[pieces.length - 1] = pieces.at(-1).trimEnd();
  return pieces.join("");
}

const text = (n) =>
  typeof n.value === "string" ? n.value : (n.children ?? []).map(text).join("");
export function readableMarkdown(markdown) {
  if (!markdown.includes("{{{") && !markdown.includes("}}}")) return markdown;
  const spans = [];
  function visit(n) {
    if (["code", "inlineCode", "html"].includes(n.type)) {
      spans.push([n.position.start.offset, n.position.end.offset]);
      return;
    }
    for (const c of n.children ?? []) visit(c);
  }
  visit(fromMarkdown(markdown));
  let offset = 0;
  const withoutLayout = markdown
    .split("\n")
    .filter((line) => {
      const start = offset;
      offset += line.length + 1;
      return (
        spans.some(([a, b]) => start >= a && start < b) ||
        !/^\s*(?:\{\{\{(?:row|col)?|\}\}\})\s*$/.test(line)
      );
    })
    .join("\n");
  return normalize(withoutLayout);
}
export function compactSummary(markdown) {
  const nodes = fromMarkdown(markdown).children;
  const firstSection = nodes.findIndex(
    (n) => n.type === "heading" && n.depth === 2,
  );
  const paragraph = nodes
    .slice(0, firstSection < 0 ? nodes.length : firstSection)
    .find((n) => n.type === "paragraph");
  const sourceIndex = nodes.findIndex(
    (n) => n.type === "heading" && n.depth === 2 && text(n) === "出处",
  );
  let sources = "";
  if (sourceIndex >= 0) {
    for (let i = sourceIndex + 1; i < nodes.length; i++) {
      if (nodes[i].type === "heading" && nodes[i].depth <= 2) break;
      const n = nodes[i];
      sources +=
        markdown.slice(n.position.start.offset, n.position.end.offset) +
        "\n\n";
    }
  }
  return {summary:paragraph ? text(paragraph).replace(/\u200b/g, "").trim() : "", sources:sources.trim()};
}

export const documentMarkdown = (value) => imageMarkdown(readableMarkdown(normalize(value))).replace(/^\u200b$/, "");

export function headingQuestion(markdown) {
  const nodes = fromMarkdown(markdown).children;
  const nodeText = node => node.value ?? (node.children ?? []).map(nodeText).join("");
  for (let at = 0; at < nodes.length; at++) {
    if (nodes[at].type !== "heading") continue;
    const title = nodeText(nodes[at]).trim().replace(/^中文\s*[·・]\s*/, "");
    const direct = /^(?:自测|问题)[：:]\s*(.+)$/.exec(title);
    if (direct) return direct[1];
    if (/^(?:自测|自问|问题)$/.test(title)) {
      const next = nodes[at + 1];
      if (next && next.type !== "heading") return nodeText(next).trim().split("\n")[0].slice(0, 600);
    }
  }
  return "";
}
