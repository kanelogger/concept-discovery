const fieldNames = new Map([
  ["名称", "name"],
  ["别名", "aliases"],
  ["标签", "tags"],
  ["理解", "understanding"],
  ["核心理解", "understanding"],
  ["适用情境", "situation"],
  ["适用任务", "situation"],
]);

const normalizeText = value => value.replace(/\u200b/g, "").trim().normalize("NFC");
const headingLevel = node => /^H[1-6]$/.test(node.tagName) ? Number(node.tagName[1]) : 0;
const emptyAnchor = node => node.tagName === "SPAN" && node.id && !node.hasChildNodes();

function spanStart(nodes, index) {
  while (index > 0) {
    const previous = nodes[index - 1];
    if (!emptyAnchor(previous) && !(previous.nodeType === 3 && !previous.textContent.trim())) break;
    index--;
  }
  return index;
}

function locateHeadings(nodes) {
  return nodes.flatMap((node, index) => {
    const level = headingLevel(node);
    return level ? [{ node, level, index, start: spanStart(nodes, index) }] : [];
  });
}

function inlineText(node, allowParagraphs = false) {
  return [...node.querySelectorAll("*")].every(child =>
    /^(EM|STRONG|CODE|S)$/.test(child.tagName) || emptyAnchor(child) || (allowParagraphs && child.tagName === "P"));
}

function matchesTags(elements, tags) {
  const values = [];
  for (const node of elements) {
    if (node.tagName === "P" && inlineText(node)) {
      values.push(...node.textContent.split(/[、\n]+/));
    } else if (/^(UL|OL)$/.test(node.tagName) && [...node.children].every(item => item.tagName === "LI" && inlineText(item, true))) {
      values.push(...[...node.children].map(item => item.textContent));
    } else {
      return false;
    }
  }
  const names = values.map(value => normalizeText(value).replace(/^#+/, "").trim()).filter(Boolean);
  return names.length > 0 && names.every(name => tags.includes(name));
}

function anchorIds(nodes) {
  return nodes.filter(node => node.nodeType === 1)
    .flatMap(node => [node.id, ...[...node.querySelectorAll("[id]")].map(child => child.id)])
    .filter(Boolean);
}

// Keep the original anchors and links on the page, including in folded sources.
// The summary contains the original heading, so a directory jump can open it.
const foldable = new Set(["作品全文", "参考资料", "参考链接", "相关模型", "相关卡片", "出处与延伸阅读", "摘要"]);

function indexChapters(fragment, sections) {
  const nodes = [...fragment.content.childNodes];
  const headings = locateHeadings(nodes);
  let parent, until = 0;
  for (const [i, { node, level, index, start }] of headings.entries()) {
    if (!node.id) continue;
    const label = normalizeText(node.textContent).replace(/\s+/g, " ");
    if (i >= until) parent = undefined;
    sections.push({ id: node.id, label, parent });
    if (parent || level > 2 || !foldable.has(label) || node.querySelector("a, img")) continue;
    until = i + 1;
    while (until < headings.length && headings[until].level > level) until++;
    const contents = nodes.slice(index + 1, headings[until]?.start ?? nodes.length);
    if (!contents.some(child => child.nodeType === 1 || child.textContent.trim())) continue;
    const disclosure = document.createElement("details");
    parent = "reader-chapter-" + node.id;
    disclosure.id = parent;
    const summary = document.createElement("summary");
    node.before(disclosure);
    // Legacy bookmark spans preceding a heading also need to reveal this fold.
    node.prepend(...nodes.slice(start, index).filter(emptyAnchor));
    summary.append(node);
    disclosure.append(summary, ...contents);
  }
}

function prepareOpening(fragment) {
  const paragraph = fragment?.content.querySelector("p");
  const text = paragraph?.textContent ?? "";
  const answer = text.trim();
  if (!answer) return "";
  const heading = fragment.content.querySelector("h1,h2,h3,h4,h5,h6");
  if (!heading.querySelector("a, img")) heading.classList.add("reader-lead-heading");
  // Emphasise the first sentence only when this can be done without rewriting
  // any authored inline markup, including anchors for old paragraph links.
  const sentence = /^.{1,48}?[。？！](?=.{8})/u.exec(text)?.[0];
  if (sentence && !paragraph.children.length) {
    const lead = document.createElement("span");
    lead.className = "reader-lead";
    lead.textContent = sentence;
    paragraph.replaceChildren(lead, text.slice(sentence.length));
  } else if (answer.length <= 100) {
    paragraph.classList.add("reader-lead");
  }
  return answer;
}

export function prepareCardBody(card) {
  // Reorder the sanitized view alone. Assign synthetic heading IDs before
  // moving sections so previously bookmarked IDs keep pointing to the same text.
  const template = document.createElement("template");
  template.innerHTML = card?.html || "<p>这张卡片暂无正文。</p>";
  const nodes = [...template.content.childNodes];
  const headings = locateHeadings(nodes);
  const ids = new Set(anchorIds(nodes));
  let nextId = 1;
  for (const { node } of headings) {
    if (!node.textContent.trim()) continue;
    if (!node.id) {
      while (ids.has(`cd-section-${nextId}`)) nextId++;
      node.id = `cd-section-${nextId++}`;
      ids.add(node.id);
    }
    node.tabIndex = -1;
  }

  const promoted = { aliases: null, understanding: null, situation: null };
  const metadata = { name: [], tags: [] };
  for (let index = 0; index < headings.length; index++) {
    const { node, index: headingIndex, level, start } = headings[index];
    const kind = fieldNames.get(normalizeText(node.textContent).replace(/^中文\s*[·・]\s*/, ""));
    if (!kind || promoted[kind]) continue;
    let next = index + 1;
    while (next < headings.length && headings[next].level > level) next++;
    const end = headings[next]?.start ?? nodes.length;
    const contents = nodes.slice(headingIndex + 1, end);
    const elements = contents.filter(child => child.nodeType === 1 && !emptyAnchor(child));
    if (!contents.some(child => normalizeText(child.textContent) || child.matches?.("img, hr, table") || child.querySelector?.("img"))) continue;

    const section = nodes.slice(start, end);
    if (kind === "name" || kind === "tags") {
      // Only replace content that the header can express in full.
      if (contents.some(child => child.nodeType === 3 && normalizeText(child.textContent))) continue;
      const matches = kind === "name"
        ? elements.length === 1 && elements[0].tagName === "P" && inlineText(elements[0]) &&
          normalizeText(elements[0].textContent) === normalizeText(card.title)
        : matchesTags(elements, card.tags ?? []);
      if (!matches) continue;
      metadata[kind].push(...anchorIds(section));
      section.forEach(child => child.remove());
    } else {
      const field = document.createElement("template");
      field.content.append(...section);
      if (kind === "aliases") {
        const values = document.createElement("div");
        values.className = "prose reader-alias-values";
        values.append(...contents);
        for (const list of values.children) {
          if (list.tagName === "UL") list.setAttribute("role", "list");
        }
        field.content.append(values);
      }
      promoted[kind] = field;
    }
    index = next - 1;
  }

  const answer = prepareOpening(promoted.understanding);
  const sections = [];
  for (const fragment of [promoted.understanding, promoted.situation]) {
    if (!fragment) continue;
    for (const node of fragment.content.children) {
      if (headingLevel(node) && node.id && normalizeText(node.textContent)) {
        sections.push({ id: node.id, label: normalizeText(node.textContent).replace(/\s+/g, " "), overview: true });
      }
    }
  }
  indexChapters(template, sections);
  return {
    html: template.innerHTML.trim(),
    aliases: promoted.aliases?.innerHTML ?? "",
    understanding: promoted.understanding?.innerHTML ?? "",
    situation: promoted.situation?.innerHTML ?? "",
    metadata,
    answer,
    sections,
  };
}
