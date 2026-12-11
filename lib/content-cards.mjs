import { compileRawCard } from './raw-format.mjs';
import { documentTags, disciplinesFromTags } from './card-list.mjs';
import { hash } from './read-contract.mjs';
import { headingQuestion } from './reading-markdown.mjs';
import { rawSections, sectionOwner } from './content-sections.mjs';
import { rawFixedFields } from './content-fixed-fields.mjs';
import { restoreBookmarks } from './content-bookmarks.mjs';
import { renderCardReferences } from '../server/card-references.mjs';
import { validBlockID } from '../server/render.mjs';

const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const cardLink = id => id === 'new' ? '/?id=new' : '/cards/' + encodeURIComponent(id);

function requireInput(ok, path, reason) {
  if (!ok) throw new Error(path + ': ' + reason);
}

export function documentRefs(refs) {
  return new Map([...refs].map(([ref, { doc }]) => [ref, {
    path: doc.path, name: doc.name, bookmark: '/?id=' + encodeURIComponent(ref),
  }]));
}

function renderDocument(doc, markdown, origin) {
  const { html, references } = renderCardReferences(markdown, {
    origin,
    id: doc.id,
    sourceLines: Boolean(doc.addSection),
    legacyFixedFields: doc.legacyFixedFields,
  });
  return {
    id: doc.id,
    title: doc.name,
    updated: doc.updated,
    rawPath: doc.path,
    // Keep requiresFreeze: false so compatible rollback images still accept this SQLite payload.
    requiresFreeze: false,
    revision: hash([doc.name, markdown]),
    markdown,
    ...rawSections(restoreBookmarks(html, doc.bookmarks), markdown, doc),
    references,
    tags: documentTags(markdown),
    question: headingQuestion(markdown),
    ...(doc.rawSha256 && { rawSha256: doc.rawSha256 }),
  };
}

export function compileContentCards(tree, metadata, { sourceUrl, assetUrl }, documentIndex) {
  const { docs, refs, relations } = documentIndex;
  const origin = metadata?.origin ?? 'https://local.invalid';
  const raw = { ...tree, byDocument: documentRefs(refs), contentOrigin: origin };
  const urlFor = doc => doc.archived ? null : cardLink(doc.id);
  const urls = {
    sourceUrl,
    assetUrl,
    cardUrl: slug => urlFor(refs.get(slug).doc),
    readingUrl: path => urlFor(docs.get(path)),
  };
  const cards = [], readings = [];
  for (const card of tree.cards) {
    const doc = docs.get(card.path);
    if (doc.archived) continue;
    const compiled = compileRawCard(raw, card, urls);
    const body = renderDocument(doc, compiled.markdown, origin);
    const legacyKeys = [doc.legacyId, doc.legacyMeta?.id].filter(Boolean);
    const cardRelations = doc.previousRelations ?? relations.filter(r =>
      legacyKeys.includes(r.source_concept_id) || legacyKeys.includes(r.target_concept_id));
    const children = compiled.readings.map(reading => docs.get(reading.path));
    const updated = compiled.readings.reduce((latest, reading) => {
      const childDate = docs.get(reading.path).updated;
      return childDate > latest ? childDate : latest;
    }, body.updated);
    const childRows = compiled.readings.map((reading, position) => ({
      ...renderDocument(children[position], reading.markdown, origin),
      parentId: doc.id,
      position,
    }));
    let authoredGet;
    if (doc.fieldSections) {
      const { content, sections } = rawFixedFields(card, body.markdown, doc.fieldSections);
      doc.content = content;
      body.sections = sections;
      authoredGet = {
        ...doc.legacyMeta,
        id: doc.id,
        documentId: doc.id,
        schema: 1,
        legacyId: doc.legacyId,
        title: content.name,
        summary: content.description,
        sources: content.source_text,
        markdown: body.markdown,
        hash: hash(body.markdown),
        hashSource: 'raw-markdown',
        content,
        relations: cardRelations,
        sections: [...sections, ...childRows.flatMap(child => child.sections)],
        readings: childRows.map(({ id, title, markdown }) => ({ id, title, markdown })),
        url: origin + '/?id=' + doc.id,
      };
    }
    cards.push({
      ...body,
      updated,
      slug: card.id,
      url: cardLink(doc.id),
      description: card.metadata.description ?? '',
      aliases: card.metadata.aliases ?? [],
      disciplines: disciplinesFromTags(body.tags),
      relations: cardRelations,
      ...(authoredGet && { authoredGet, frozenOrigin: origin }),
      ...(doc.content && { content: doc.content }),
      legacyFixedFields: doc.legacyFixedFields,
      ...(doc.legacyMeta && { legacyMeta: doc.legacyMeta }),
      ...(doc.legacyId && { legacyId: doc.legacyId }),
    });
    readings.push(...childRows);
  }
  // Imported raw links may name a native block at the right URL but under the
  // wrong parent. Its fragment must actually be owned by that destination.
  for (const doc of [...cards, ...readings]) {
    for (const { ref, fragment } of doc.references) {
      const target = refs.get(ref);
      requireInput(target && !target.doc.archived, doc.rawPath, '引用没有活动归属 ' + ref);
      if (validBlockID(fragment) || sectionOwner(fragment)) {
        const anchor = refs.get(fragment);
        requireInput(anchor?.anchor === fragment && anchor.doc === target.doc, doc.rawPath, '块引用归属不符 ' + fragment);
      }
    }
  }
  const reservedIdentities = [...refs]
    .map(([ref, { doc, anchor }]) => ({ ref, id: doc.id, anchor, ...(doc.parentId && { parentId: doc.parentId }) }))
    .sort((a, b) => compare(a.ref, b.ref));
  const identities = reservedIdentities.filter(({ ref }) => !refs.get(ref).doc.archived);
  return { cards, readings, identities, reservedIdentities };
}
